import { createClient, enableConsoleLogger, setLogger } from "@scaleway/sdk-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import examples from "../../../src/gateway/examples.json";
import { createServer } from "../../../src/server.js";
import { loadAuthConfig } from "../../../src/shared/auth.js";
import { createScalewayClient, resetClient } from "../../../src/shared/client.js";
import { usesGuardedJson } from "../../../src/shared/response-validation.js";
import { withRouteContext } from "../../../src/shared/route-guard.js";
import { successFixture, wireCatalog, wireValue } from "../../helpers/wire-fixtures.js";
import { connect, textJson } from "../../unit/gateway/fixtures.js";

// The SDK binds its HTTP implementation when imported, before beforeEach runs.
const http = vi.hoisted(() => {
	const fetch = vi.fn<typeof globalThis.fetch>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const project = "00000000-0000-4000-8000-000000000003";
const auth = "00000000-0000-4000-8000-000000000004";
const contact = "sensitive-contact@example.invalid";
const diagnostic = "synthetic-provider-only";
const password = "synthetic-rescue-password";
const scim = "synthetic-private-field";
const lookup = examples.scaleway_iam_get_scim_token;
const metadata = {
	id: lookup.scim_token_id,
	srn: `srn://iam.example/scim-tokens/${lookup.scim_token_id}`,
	scim_id: "integration-1",
	created_at: null,
	expires_at: null,
};
const commitment = examples.scaleway_elastic_metal_update_server_commitment;
const server = { id: commitment.server_id, rescue_server: { user: "root", password } };

beforeEach(() => {
	http.mockReset();
	vi.stubGlobal("fetch", http);
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", auth);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", project);
});
afterEach(() => {
	enableConsoleLogger("silent");
	resetClient();
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

describe("guarded JSON transport", () => {
	it.each([false, true])(
		"keeps request and response data out of SDK debug logs with flat=%s",
		async (flat) => {
			const log = vi.fn();
			setLogger({ logLevel: "debug", debug: log, info: log, warn: log, error: log });
			const client = await connect(createServer({ mode: "both" }));
			function invoke(op: string, params: Record<string, unknown>) {
				return client.callTool(
					flat
						? { name: `scaleway_${op}`, arguments: params }
						: { name: "scaleway_call", arguments: { op, params } },
				);
			}
			try {
				createClient();
				expect(log).toHaveBeenCalled();
				log.mockClear();
				http
					.mockResolvedValueOnce(Response.json(server))
					.mockResolvedValueOnce(Response.json({ ...metadata, token: scim }))
					.mockResolvedValueOnce(Response.json({ message: diagnostic }, { status: 403 }));
				expect(
					textJson(await invoke("elastic_metal_update_server_commitment", commitment)),
				).toEqual(server);
				expect(textJson(await invoke("iam_get_scim_token", lookup))).toEqual(metadata);
				const failed = await invoke("domain_registrar_create_contact", {
					...examples.scaleway_domain_registrar_create_contact,
					email: contact,
				});
				expect(textJson(failed).error.statusCode).toBe(403);
				expect(http).toHaveBeenCalledTimes(3);
				for (const [input, init] of http.mock.calls) {
					const request = new Request(input, init);
					expect(request.redirect).toBe("error");
					expect(request.headers.get("x-auth-token")).toBe(auth);
				}
				const logs = JSON.stringify(log.mock.calls);
				for (const value of [password, scim, contact, diagnostic, auth])
					expect(logs).not.toContain(value);
				// A request must never mute or replace the caller's SDK logger.
				log.mockClear();
				createClient();
				expect(log).toHaveBeenCalled();
			} finally {
				await client.close();
			}
		},
	);

	it("runs an SDK unwrapper after checking the response", async () => {
		const client = createScalewayClient(loadAuthConfig());
		http.mockResolvedValueOnce(Response.json(metadata));
		const unwrap = vi.fn(() => metadata.id);
		const result = await withRouteContext(
			"scaleway_iam_get_scim_token",
			"GET /iam/v1alpha1/scim-tokens/{scim_token_id}",
			() =>
				client.fetch({ method: "GET", path: `/iam/v1alpha1/scim-tokens/${metadata.id}` }, unwrap),
		);
		expect(result).toBe(metadata.id);
		expect(unwrap).toHaveBeenCalledWith(metadata);
	});

	it("keeps unregistered names out of the guarded JSON route selection", () => {
		expect(usesGuardedJson("unknown")).toBe(false);
	});
});

// The operation keys select the exact method and path in tests/parity-matrix.json
// and the corresponding entry in specs/scaleway-api/<service>/api-reference.md.
describe("epic #85 response and setup boundaries", () => {
	const inputs: Record<string, Record<string, unknown>> = examples;
	async function invokeBoth(
		op: string,
		check: (invoke: () => Promise<Record<string, unknown>>) => Promise<void>,
	) {
		const name = `scaleway_${op}`;
		const params = inputs[name];
		const method = wireCatalog.routes[name][0].method;
		const client = await connect(createServer({ mode: "both", filters: { tools: [op] } }));
		try {
			await check(() =>
				client.callTool({
					name: method === "GET" ? "scaleway_read" : "scaleway_call",
					arguments: { op, params },
				}),
			);
			await check(() => client.callTool({ name, arguments: params }));
		} finally {
			await client.close();
		}
	}

	it.each([
		"mailbox_create_forwarding",
		"mailbox_list_forwardings",
		"mailbox_get_forwarding",
		"mailbox_update_forwarding",
		"mailbox_delete_forwarding",
		"mailbox_get_mailbox_forwarding",
		"mailbox_update_mailbox_forwarding",
		"audit_trail_list_custom_alert_rule_fields",
		"audit_trail_get_custom_alert_rule",
		"audit_trail_get_trail",
		"audit_trail_update_trail",
		"containers_get_private_endpoint_ca",
	])("reports invalid local SDK configuration before dispatch for %s", async (op) => {
		vi.stubEnv("SCW_DEFAULT_ZONE", diagnostic);
		await invokeBoth(op, async (invoke) => {
			const result = await invoke();
			const error = {
				type: "server_error",
				statusCode: 500,
				message: "Cannot initialize the Scaleway client. Check the server's SDK configuration.",
			};
			expect(result.isError).toBe(true);
			expect(result.structuredContent).toMatchObject({ data: { error } });
			expect(textJson(result)).toEqual({ error });
			expect(JSON.stringify(result)).not.toContain(diagnostic);
		});
		expect(http).not.toHaveBeenCalled();
	});

	it.each([
		["instances_list_dedicated_pools", "dedicated_pools"],
		["instances_list_dedicated_pool_server_types", "server_types"],
		["file_storage_list_snapshots", "snapshots"],
		["mailbox_list_forwardings", "forwardings"],
		["audit_trail_list_custom_alert_rule_fields", "fields"],
	])("preserves safe totals and rejects rounded raw JSON counts for %s", async (op, collection) => {
		await invokeBoth(op, async (invoke) => {
			const respond = (count: string) =>
				http.mockResolvedValueOnce(
					new Response(`{"${collection}":[],"total_count":${count}}`, {
						headers: { "content-type": "application/json" },
					}),
				);
			respond("9007199254740991");
			const page = textJson(await invoke());
			expect(page.totalCount ?? page.total_count).toBe(Number.MAX_SAFE_INTEGER);
			for (const count of ["9007199254740992", "9007199254740993", "18446744073709551616"]) {
				respond(count);
				const result = await invoke();
				expect(result.isError).toBe(true);
				expect(textJson(result).error).toMatchObject({
					statusCode: 502,
					message: expect.stringContaining("invalid_schema"),
				});
			}
		});
	});

	const timestamps = ["created_at", "updated_at"];
	it.each([
		{ op: "file_storage_create_snapshot", fields: timestamps },
		{ op: "file_storage_update_snapshot", fields: timestamps },
		{ op: "file_storage_delete_snapshot", fields: timestamps },
		{ op: "file_storage_get_snapshot", fields: timestamps },
		{ op: "audit_trail_get_custom_alert_rule", fields: timestamps },
		{
			op: "file_storage_list_snapshots",
			fields: timestamps,
			collection: "snapshots",
			model: "Snapshot",
		},
		{
			op: "billing_list_invoice_lines",
			fields: ["start_date", "stop_date"],
			collection: "invoice_lines",
			model: "scaleway.billing.v2beta1.InvoiceLine",
		},
	])("checks RFC 3339 offsets on $op", async ({ op, fields, collection, model }) => {
		const [route] = wireCatalog.routes[`scaleway_${op}`];
		const contract =
			wireCatalog.documents[route.area].paths[route.sourcePath][route.method.toLowerCase()];
		const fixture = successFixture(route.area, contract);
		const body = JSON.parse(fixture.body as string);
		const item = collection
			? wireValue(route.area, { $ref: `#/components/schemas/${model}` })
			: body;
		if (collection) {
			body[collection] = [{ ...item }, item];
			body.total_count = 2;
		}
		await invokeBoth(op, async (invoke) => {
			for (const field of fields) {
				item[field] = "2027-01-02T03:04:05+0530";
				http.mockResolvedValueOnce(Response.json(body));
				const result = await invoke();
				expect(result.isError).toBe(true);
				expect(textJson(result).error).toMatchObject({
					statusCode: 502,
					message: expect.stringContaining("invalid_schema"),
				});
				item[field] = "2027-01-02t03:04:05+05:30";
			}
			http.mockResolvedValueOnce(Response.json(body));
			const result = await invoke();
			expect(result.isError).not.toBe(true);
			expect(JSON.stringify(result.structuredContent)).toContain("2027-01-02t03:04:05+05:30");
		});
	});
});
