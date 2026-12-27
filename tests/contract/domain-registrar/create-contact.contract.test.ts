/**
 * POST /domain/v2beta1/contacts and GET /domain/v2beta1/contacts/{contact_id}
 * GET /domain/v2beta1/contacts (list_contacts) for recovery after an uncertain write
 * specs/scaleway-api/domain-registrar/api-reference.md#contacts
 * tests/parity-matrix.json → domain-registrar.create_contact
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import Ajv from "ajv";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import projection from "../../../scripts/contract-overrides/domain-registrar.json";
import { createServer } from "../../../src/server.js";
import { resetClient } from "../../../src/shared/client.js";
import type { ToolsetConfig } from "../../../src/shared/toolsets.js";

const http = vi.hoisted(() => {
	const fetch = vi.fn<(request: Request) => Promise<Response>>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const op = "domain_registrar_create_contact";
const tool = `scaleway_${op}`;
const endpoint = "https://api.scaleway.com/domain/v2beta1/contacts";
const project = "11111111-1111-4111-8111-111111111111";
const otherProject = "22222222-2222-4222-8222-222222222222";
const secret = "00000000-0000-4000-8000-000000000002";
const input = {
	legal_form: "individual",
	firstname: "Synthetic",
	lastname: "Sample",
	email: "private@example.invalid",
	phone_number: "+1.2025550199",
	address_line_1: "2 Fiction Lane",
	zip: "00000",
	city: "Sampletown",
	country: "US",
};
const defaults = {
	project_id: project,
	lang: "unknown_language_code",
	resale: false,
	whois_opt_in: false,
};
const contact = {
	...input,
	...defaults,
	id: "33333333-3333-4333-8333-333333333333",
	status: "pending",
	email_status: "not_validated",
	extension_fr: null,
	extension_eu: null,
	extension_nl: null,
	extension_it: null,
};
const association = (publication_jo: string | null) => ({
	mode: "association",
	association_info: { publication_jo, publication_jo_page: 1 },
});
const malformedPublicationDates = [
	"T03:04:05Z",
	"2026-01-01T00:00Z",
	"2026-01-01T00:00:00+99:99",
	"2026-01-01T00:00:00-24:00",
	"2026-01-01T00:00:00+01:60",
	"2026-01-01T00:00:00+0100",
	"2026-01-01T00:00:00+01",
];
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let client: Client;
let server: ReturnType<typeof createServer>;
async function connect(filters: ToolsetConfig = { toolsets: ["domain-registrar"] }) {
	server = createServer({ mode: "both", filters });
	client = new Client({ name: "registrar-contract", version: "1" });
	const [local, remote] = InMemoryTransport.createLinkedPair();
	await server.connect(remote);
	await client.connect(local);
}

const call = (name: string, args: Record<string, unknown>) =>
	client.callTool({ name, arguments: args });
const create = (params: Record<string, unknown>) => call("scaleway_call", { op, params });

beforeEach(() => {
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", secret);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", project);
	http.mockReset().mockImplementation(async () => json(contact));
	vi.spyOn(process.stderr, "write").mockReturnValue(true);
});

afterEach(async () => {
	await client.close();
	await server.close();
	resetClient();
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
});

describe("project contact through the MCP server and SDK transport", () => {
	it("posts an authenticated global request and reads the returned ID", async () => {
		await connect();
		const result = await create(input);
		expect(result.structuredContent).toEqual({ format: "json", data: contact });
		const [request] = http.mock.calls[0];
		expect(request.method).toBe("POST");
		expect(request.url).toBe(endpoint);
		expect(request.headers.get("x-auth-token")).toBe(secret);
		expect(request.headers.get("content-type")).toContain("application/json");
		expect(await request.json()).toStrictEqual({ ...input, ...defaults });
		const id = (result.structuredContent as { data: { id: string } }).data.id;
		const read = await call("scaleway_domain_registrar_get_contact", { contact_id: id });
		expect(read.structuredContent).toEqual({ format: "json", data: contact });
		const [get] = http.mock.calls[1];
		expect(get.method).toBe("GET");
		expect(get.url).toBe(`${endpoint}/${contact.id}`);
		expect(get.headers.get("x-auth-token")).toBe(secret);
		expect(http).toHaveBeenCalledTimes(2);
		expect(JSON.stringify(vi.mocked(process.stderr.write).mock.calls)).not.toContain(input.email);
	});

	it.each(["individual", "corporate", "association", "other", "legal_form_unknown"])(
		"preserves %s and explicit fields in flat mode",
		async (legal_form) => {
			await connect();
			const params = {
				...input,
				legal_form,
				project_id: otherProject,
				lang: "fr_FR",
				company_name: "Example Corp",
				email_alt: "",
				fax_number: "",
				state: "",
				address_line_2: "",
				company_identification_code: "000",
				vat_identification_code: "",
				resale: false,
				whois_opt_in: true,
			};
			http.mockResolvedValueOnce(json({ ...contact, ...params }));
			const result = await call(tool, params);
			expect(result.structuredContent).toEqual({ format: "json", data: { ...contact, ...params } });
			expect(await http.mock.calls[0][0].json()).toStrictEqual(params);
		},
	);

	it.each([
		{ extension_fr: { mode: "individual", individual_info: { whois_opt_in: false } } },
		{ extension_fr: { mode: "duns", duns_info: { duns_id: "000", local_id: "" } } },
		{
			extension_fr: {
				mode: "association",
				association_info: { publication_jo: "2026-01-01T00:00:00Z", publication_jo_page: 0 },
			},
		},
		{ extension_fr: { mode: "trademark", trademark_info: { trademark_inpi: "sample" } } },
		{
			extension_fr: {
				mode: "code_auth_afnic",
				code_auth_afnic_info: { code_auth_afnic: "sample" },
			},
		},
		{ extension_eu: { european_citizenship: "FR" } },
		{ extension_nl: { legal_form: "natural_person", legal_form_registration_number: "" } },
		{ extension_it: { pin: "sample", tax_code: "", european_citizenship: "IT" } },
	])("preserves registry details %j", async (extension) => {
		await connect();
		const params = { ...input, ...extension, project_id: "", resale: true, whois_opt_in: false };
		expect((await create(params)).isError).not.toBe(true);
		expect(await http.mock.calls[0][0].json()).toStrictEqual({
			...defaults,
			...params,
			project_id: project,
		});
	});

	it("accepts every Dutch legal form from the SDK projection", async () => {
		await connect();
		const forms =
			projection.document.components.schemas[
				"scaleway.domain.v2beta1.Contact.ExtensionNL.LegalForm"
			].enum;
		for (const legal_form of forms) {
			const extension_nl = { legal_form, legal_form_registration_number: "000" };
			expect((await create({ ...input, extension_nl })).isError).not.toBe(true);
			expect(await http.mock.lastCall?.[0].json()).toMatchObject({ extension_nl });
		}
	});

	it.each([
		{ legal_form: "corporate" },
		{ legal_form: "corporate", company_name: " " },
		{ email: "not-an-email" },
		{ phone_number: "123" },
		{ country: "USA" },
		{ firstname: "" },
		{ resale: "false" },
		{ extension_fr: { mode: "individual" } },
		{
			extension_fr: {
				mode: "individual",
				individual_info: {},
				trademark_info: { trademark_inpi: "X" },
			},
		},
		{ extension_it: { pin: "sample", extra: "private" } },
		{ extension_nl: { legal_form: "incorrect", legal_form_registration_number: "" } },
	])("rejects invalid parameters %j before HTTP", async (invalid) => {
		await connect();
		const result = await create({ ...input, ...invalid });
		expect(result.isError).toBe(true);
		expect(result.structuredContent).toMatchObject({
			data: { error: { type: "invalid_input", statusCode: 400 } },
		});
		expect(http).not.toHaveBeenCalled();
	});

	it("keeps supplied values and unknown keys out of validation errors", async () => {
		await connect();
		for (const params of [
			{ ...input, projectId: otherProject },
			{ ...input, [input.email]: "hidden" },
			{ ...input, legal_form: input.email },
			{ ...input, extension_it: { pin: "sample", [input.email]: "hidden" } },
		]) {
			for (const result of [await create(params), await call(tool, params)]) {
				expect(result.isError).toBe(true);
				expect(JSON.stringify(result)).not.toContain(input.email);
				expect(JSON.stringify(result)).not.toContain("projectId");
				expect(JSON.stringify(result)).not.toContain(otherProject);
			}
		}
		expect(http).not.toHaveBeenCalled();
	});

	it.each(["project_id", "projectId", input.email])(
		"rejects an unexpected gateway field %s without disclosing contact or project data",
		async (key) => {
			await connect();
			const result = await call("scaleway_call", { op, params: input, [key]: otherProject });
			expect(result.isError).toBe(true);
			expect(http).not.toHaveBeenCalled();
			const output = JSON.stringify([result, vi.mocked(process.stderr.write).mock.calls]);
			for (const value of [key, otherProject, ...Object.values(input)]) {
				expect(output).not.toContain(value);
			}
		},
	);

	it.each([
		[400, "invalid_input"],
		[401, "permission_denied"],
		[403, "permission_denied"],
		[429, "rate_limited"],
		[500, "server_error"],
	] as const)("sanitizes HTTP %i", async (statusCode, type) => {
		await connect();
		http.mockImplementation(async () => json({ message: JSON.stringify(input) }, statusCode));
		for (const result of [await create(input), await call(tool, input)]) {
			expect(result.isError).toBe(true);
			expect(result.structuredContent).toMatchObject({ data: { error: { type, statusCode } } });
			for (const value of Object.values(input)) {
				expect(JSON.stringify(result)).not.toContain(value);
				expect(JSON.stringify(vi.mocked(process.stderr.write).mock.calls)).not.toContain(value);
			}
		}
	});

	it.each(malformedPublicationDates)(
		"rejects malformed French publication timestamp %s before HTTP",
		async (publication_jo) => {
			await connect();
			const params = { ...input, extension_fr: association(publication_jo) };
			for (const result of [await create(params), await call(tool, params)]) {
				expect(result.isError).toBe(true);
			}
			expect(http).not.toHaveBeenCalled();
		},
	);

	it.each([
		"2026-01-01T00:00:00Z",
		"2026-01-01T00:00:00.123+01:30",
		"2026-01-01T00:00:00-06:00",
		"2027-01-02t03:04:05+05:30",
		"2027-01-02t03:04:05z",
		null,
	])("round-trips the French publication date %s", async (publication_jo) => {
		await connect();
		const extension_fr = association(publication_jo);
		const stored = { ...contact, extension_fr };
		const entry = { contact: stored, roles: {}, domains_count: 0, compatibility_states: {} };
		for (const flat of [false, true]) {
			http
				.mockResolvedValueOnce(json(stored))
				.mockResolvedValueOnce(json(stored))
				.mockResolvedValueOnce(json({ contacts: [entry], total_count: 1 }));
			const params = { ...input, extension_fr };
			const result = flat ? await call(tool, params) : await create(params);
			expect(result.structuredContent).toEqual({ format: "json", data: stored });
			expect(await http.mock.calls.at(-1)?.[0].json()).toMatchObject({ extension_fr });
			const get = "domain_registrar_get_contact";
			const lookup = { contact_id: stored.id };
			const read = flat
				? await call(`scaleway_${get}`, lookup)
				: await call("scaleway_read", { op: get, params: lookup });
			expect(read.structuredContent).toEqual({ format: "json", data: stored });
			const list = "domain_registrar_list_contacts";
			const scope = { project_id: project };
			const page = flat
				? await call(`scaleway_${list}`, scope)
				: await call("scaleway_read", { op: list, params: scope });
			expect(page.structuredContent).toMatchObject({ data: { items: [entry] } });
		}
	});

	it.each([
		["SCW_DEFAULT_PROJECT_ID", ""],
		["SCW_DEFAULT_REGION", input.email],
	])("reports a local configuration error for %s before dispatch", async (key, value) => {
		vi.stubEnv(key, value);
		await connect();
		for (const result of [await create(input), await call(tool, input)]) {
			expect(result.structuredContent).toMatchObject({
				data: {
					error: { type: "server_error", message: expect.stringContaining("configuration") },
				},
			});
			expect(JSON.stringify(result)).not.toContain("before retrying");
			expect(JSON.stringify(result)).not.toContain(input.email);
		}
		expect(http).not.toHaveBeenCalled();
	});

	it("recovers an unconfirmed creation through project contacts with null extensions", async () => {
		await connect();
		const entry = { contact, roles: {}, domains_count: 0, compatibility_states: {} };
		http.mockRejectedValueOnce(new Error("Connection lost"));
		http.mockResolvedValueOnce(json({ contacts: [entry], total_count: 1 }));
		const result = await create(input);
		expect(JSON.stringify(result)).toContain("Check project contacts before retrying");
		const list = await call("scaleway_read", {
			op: "domain_registrar_list_contacts",
			params: { project_id: project },
		});
		expect(list.structuredContent).toEqual({
			format: "json",
			data: { items: [entry], totalCount: 1, page: 1, pageSize: 50 },
		});
		const [request] = http.mock.calls[1];
		expect(request.method).toBe("GET");
		expect(request.headers.get("x-auth-token")).toBe(secret);
		const url = new URL(request.url);
		expect(url.origin + url.pathname).toBe(endpoint);
		expect(url.searchParams.get("project_id")).toBe(project);
		expect(http).toHaveBeenCalledTimes(2);
	});

	it("sanitizes transport exceptions containing personal data", async () => {
		await connect();
		http.mockRejectedValueOnce(new Error(input.email));
		const result = await create(input);
		expect(result.structuredContent).toMatchObject({ data: { error: { type: "server_error" } } });
		expect(JSON.stringify(result)).not.toContain(input.email);
		expect(JSON.stringify(result)).toContain("Check project contacts before retrying");
	});

	it.each([
		{ id: "" },
		{ id: "  \t " },
		{ id: "bad/id" },
		...malformedPublicationDates.map((date) => ({ extension_fr: association(date) })),
		{ extension_fr: { mode: "individual" } },
		{ extension_fr: { mode: "individual", individual_info: null } },
		{
			extension_fr: {
				mode: "individual",
				individual_info: { whois_opt_in: false },
				duns_info: { duns_id: "000", local_id: "" },
			},
		},
	])("rejects a malformed Contact %j on create, get and list", async (invalid) => {
		await connect();
		const stored = { ...contact, ...invalid };
		http.mockImplementation(async () => json(stored));
		const result = await create(input);
		expect(result.structuredContent).toMatchObject({
			data: { error: { statusCode: 502, message: expect.stringContaining("invalid_schema") } },
		});
		expect(JSON.stringify(result)).toContain("Check project contacts before retrying");
		expect(JSON.stringify(result)).not.toContain(input.email);
		const read = await call("scaleway_domain_registrar_get_contact", { contact_id: contact.id });
		expect(read.structuredContent).toMatchObject({ data: { error: { statusCode: 502 } } });
		http.mockResolvedValueOnce(json({ contacts: [{ contact: stored }], total_count: 1 }));
		const list = await call("scaleway_domain_registrar_list_contacts", { project_id: project });
		expect(list.structuredContent).toMatchObject({ data: { error: { statusCode: 502 } } });
		expect(JSON.stringify([read, list])).not.toContain(input.email);
	});

	it("accepts a single French information object alongside null pointers on both routes", async () => {
		await connect();
		const stored = {
			...contact,
			extension_fr: {
				mode: "individual",
				individual_info: { whois_opt_in: false },
				duns_info: null,
				association_info: null,
				trademark_info: null,
				code_auth_afnic_info: null,
			},
		};
		http.mockImplementation(async () => json(stored));
		const result = await call(tool, {
			...input,
			extension_fr: { mode: "individual", individual_info: { whois_opt_in: false } },
		});
		expect(result.structuredContent).toEqual({ format: "json", data: stored });
		const read = await call("scaleway_domain_registrar_get_contact", { contact_id: stored.id });
		expect(read.structuredContent).toEqual({ format: "json", data: stored });
	});

	it("keeps the safe response category for malformed JSON without leaking the body", async () => {
		await connect();
		http.mockResolvedValueOnce(
			new Response(input.email, { headers: { "content-type": "application/json" } }),
		);
		const result = await call(tool, input);
		expect(result.structuredContent).toMatchObject({
			data: { error: { statusCode: 502, message: expect.stringContaining("invalid_json") } },
		});
		expect(JSON.stringify(result)).toContain("Check project contacts before retrying");
		expect(JSON.stringify(result)).not.toContain(input.email);
	});

	it("discovers a write in networking and denies scaleway_read", async () => {
		await connect({ toolsets: ["networking"] });
		const { tools } = await client.listTools();
		expect(tools.find((t) => t.name === tool)?.annotations).toMatchObject({
			readOnlyHint: false,
			idempotentHint: false,
		});
		const search = await call("scaleway_search", {
			area: "domain-registrar",
			query: "create contact",
		});
		expect(search.structuredContent).toMatchObject({
			data: { operations: [{ op, readOnly: false }] },
		});
		const describe = await call("scaleway_describe", { ops: [op] });
		expect(describe.structuredContent).toMatchObject({
			data: { operations: [{ op, tool, examples: [{ synthetic: true }] }] },
		});
		const flat = tools.find((t) => t.name === tool)?.inputSchema;
		const gateway = (
			describe.structuredContent as { data: { operations: { inputSchema: typeof flat }[] } }
		).data.operations[0].inputSchema;
		expect(gateway).toEqual(flat);
		expect(flat?.additionalProperties).toBe(false);
		if (!flat || !gateway) throw new Error("Missing contact schema");
		for (const schema of [flat, gateway]) {
			const validate = new Ajv({ strict: false, validateFormats: false }).compile(schema);
			for (const date of ["2027-01-02t03:04:05z", "2027-01-02T03:04:05.123+05:30", null]) {
				expect(validate({ ...input, extension_fr: association(date) })).toBe(true);
			}
			for (const date of malformedPublicationDates) {
				expect(validate({ ...input, extension_fr: association(date) })).toBe(false);
			}
		}
		const properties = flat?.properties as Record<string, { $ref?: string; description?: string }>;
		expect(properties.company_name.description).toBe("Required for corporate contacts");
		for (const key of [
			"address_line_2",
			"state",
			"vat_identification_code",
			"company_identification_code",
		]) {
			const field = properties[key];
			const resolved = field.$ref ? properties[field.$ref.replace("#/properties/", "")] : field;
			expect(resolved).toEqual({ type: "string" });
		}
		const denied = await call("scaleway_read", { op, params: input });
		expect(denied.structuredContent).toMatchObject({
			data: { error: { type: "permission_denied" } },
		});
		expect(http).not.toHaveBeenCalled();
	});

	it.each([
		{ toolsets: ["domain-registrar"], readOnly: true },
		{ toolsets: ["domain-registrar"], excludeTools: [tool] },
		{ toolsets: ["dns"], tools: ["domain_registrar_get_contact"] },
	] satisfies ToolsetConfig[])("filters discovery and execution with %j", async (filters) => {
		await connect(filters);
		expect((await client.listTools()).tools.map((t) => t.name)).not.toContain(tool);
		expect((await call("scaleway_describe", { ops: [op] })).isError).toBe(true);
		expect((await create(input)).isError).toBe(true);
		expect((await call(tool, input)).isError).toBe(true);
		expect(http).not.toHaveBeenCalled();
	});
});
