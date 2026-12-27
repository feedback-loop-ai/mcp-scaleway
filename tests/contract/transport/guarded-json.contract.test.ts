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
		extra: Record<string, unknown> = {},
	) {
		const name = `scaleway_${op}`;
		const params = { ...inputs[name], ...extra };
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
		["mailbox_list_forwardings", { organization_id: project }],
		["file_storage_list_snapshots", { project_id: project }],
		["instances_list_dedicated_pools", { pageToken: "next" }],
		["instances_list_dedicated_pool_server_types", { pageToken: "next" }],
		["billing_list_invoice_lines", { page_size: 10 }],
		["billing_list_discount_lines", { page_size: 10 }],
		["containers_get_private_endpoint_ca", { region_id: "fr-par" }],
		["file_storage_get_snapshot", { snapshot_id: project }],
		["instances_get_dedicated_pool", { dedicatedPoolId: project }],
		["mailbox_get_forwarding", { forwarding_id: project }],
		["mailbox_get_mailbox_forwarding", { mailbox_id: project }],
	] as const)("rejects undeclared read arguments before dispatch for %s", async (op, extra) => {
		await invokeBoth(
			op,
			async (invoke) => {
				expect((await invoke()).isError).toBe(true);
			},
			extra,
		);
		expect(http).not.toHaveBeenCalled();
	});

	const setupOperations = [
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
	];
	it.each(
		setupOperations.flatMap((op) =>
			["SCW_DEFAULT_ZONE", "SCW_ACCESS_KEY", "SCW_SECRET_KEY", "SCW_DEFAULT_PROJECT_ID"].map(
				(variable) => ({ op, variable }),
			),
		),
	)("reports invalid or missing $variable before dispatch for $op", async ({ op, variable }) => {
		vi.stubEnv(variable, variable === "SCW_DEFAULT_ZONE" ? diagnostic : undefined);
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

	async function checkUint64(op: string, body: object) {
		// Substitute the literal after serialization so the mock sends the exact wire digits.
		const template = JSON.stringify(body);
		await invokeBoth(op, async (invoke) => {
			const respond = (value: string) =>
				http.mockResolvedValueOnce(
					new Response(template.replace('"uint64"', value), {
						headers: { "content-type": "application/json" },
					}),
				);
			respond("9007199254740991");
			const valid = await invoke();
			expect(valid.isError).not.toBe(true);
			expect(JSON.stringify(valid.structuredContent)).toContain("9007199254740991");
			for (const value of ["9007199254740992", "9007199254740993", "18446744073709551616"]) {
				respond(value);
				const result = await invoke();
				expect(result.isError).toBe(true);
				expect(textJson(result).error).toMatchObject({
					statusCode: 502,
					message: expect.stringContaining("invalid_schema"),
				});
			}
		});
	}

	it.each([
		["instances_list_dedicated_pools", "dedicated_pools"],
		["instances_list_dedicated_pool_server_types", "server_types"],
		["file_storage_list_snapshots", "snapshots"],
		["mailbox_list_forwardings", "forwardings"],
		["audit_trail_list_custom_alert_rule_fields", "fields"],
	])("preserves safe totals and rejects rounded raw JSON counts for %s", async (op, collection) => {
		await checkUint64(op, { [collection]: [], total_count: "uint64" });
	});

	const rule = wireValue("audit-trail-sdk", {
		$ref: "#/components/schemas/CustomAlertRule",
	}) as Record<string, unknown>;
	it.each(["", "not-a-uuid", `urn:uuid:${project}`])(
		"rejects an invalid Audit Trail rule ID %j",
		async (id) => {
			await invokeBoth("audit_trail_get_custom_alert_rule", async (invoke) => {
				http.mockResolvedValueOnce(Response.json({ ...rule, id }));
				const result = await invoke();
				expect(result.isError).toBe(true);
				expect(textJson(result).error).toMatchObject({
					statusCode: 502,
					message: expect.stringContaining("invalid_schema"),
				});
			});
		},
	);

	it.each(["audit_trail_get_trail", "audit_trail_update_trail"])(
		"requires bare UUIDs and accepts disabled forwarding for %s",
		async (op) => {
			const trail = { organization_id: project };
			await invokeBoth(op, async (invoke) => {
				for (const body of [trail, { ...trail, cockpit: null }]) {
					http.mockResolvedValueOnce(Response.json(body));
					expect(textJson(await invoke())).toEqual(body);
				}
				for (const id of ["", "not-a-uuid", `urn:uuid:${project}`]) {
					for (const body of [
						{ organization_id: id },
						{ ...trail, cockpit: { target_project_id: id } },
					]) {
						http.mockResolvedValueOnce(Response.json(body));
						const result = await invoke();
						expect(result.isError).toBe(true);
						expect(textJson(result).error).toMatchObject({
							statusCode: 502,
							message: expect.stringContaining("invalid_schema"),
						});
					}
				}
			});
		},
	);

	const snapshot = wireValue("file-storage-sdk", {
		$ref: "#/components/schemas/Snapshot",
	}) as Record<string, unknown>;
	it.each(["file_storage_create_snapshot", "file_storage_list_snapshots"])(
		"requires bare UUIDs in every snapshot ID field for %s",
		async (op) => {
			const urn = `urn:uuid:${project}`;
			await invokeBoth(op, async (invoke) => {
				for (const fields of [
					{ id: urn },
					{ parent_filesystem: { id: urn, name: "parent" } },
					{ project_id: urn },
					{ organization_id: urn },
				]) {
					const invalid = { ...snapshot, ...fields };
					const body =
						op === "file_storage_list_snapshots"
							? { snapshots: [snapshot, invalid], total_count: 2 }
							: invalid;
					http.mockResolvedValueOnce(Response.json(body));
					const result = await invoke();
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({
						statusCode: 502,
						message: expect.stringContaining("invalid_schema"),
					});
				}
			});
		},
	);

	it("checks snapshot byte counts in single and list responses", async () => {
		const item = { ...snapshot, size: "uint64" };
		await checkUint64("file_storage_create_snapshot", item);
		await checkUint64("file_storage_list_snapshots", { snapshots: [item], total_count: 1 });
	});

	it.each([
		{ memory: "uint64" },
		{ gpu_info: { memory: "uint64" } },
		...[
			"private_network_bandwidth",
			"block_bandwidth",
			"internet_bandwidth",
			"l_ssd_size",
			"scratch_size",
		].map((field) => ({ limits: { [field]: "uint64" } })),
	])("checks dedicated pool server type integers in %j", async (item) => {
		await checkUint64("instances_list_dedicated_pool_server_types", {
			server_types: [{ name: "test", ...item }],
			total_count: 1,
		});
	});

	it.each(["public_bandwidth", "private_network"])(
		"checks %s on commitment responses",
		async (type) => {
			await checkUint64("elastic_metal_update_server_commitment", {
				id: commitment.server_id,
				options: [{ type, [type]: { bandwidth_in_bps: "uint64" } }],
			});
		},
	);

	it("checks partition sizes on commitment responses", async () => {
		await checkUint64("elastic_metal_upgrade_server_commitment", {
			id: commitment.server_id,
			install: { partitioning_schema: { disks: [{ partitions: [{ size: "uint64" }] }] } },
		});
	});

	it("checks the domain count for each contact", async () => {
		await checkUint64("domain_registrar_list_contacts", {
			contacts: [{ domains_count: "uint64" }],
			total_count: 1,
		});
	});

	it.each([
		["instances_list_dedicated_pools", "dedicated_pools", { id: project }],
		["instances_list_dedicated_pool_server_types", "server_types", { name: "test" }],
	] as const)("requires a usable continuation token for %s", async (op, collection, item) => {
		await invokeBoth(op, async (invoke) => {
			const page = { [collection]: [item], total_count: 2 };
			http.mockResolvedValueOnce(Response.json({ ...page, next_page_token: "" }));
			const result = await invoke();
			expect(result.isError).toBe(true);
			expect(textJson(result).error).toMatchObject({
				statusCode: 502,
				message: expect.stringContaining("invalid_schema"),
			});
			for (const last of [page, { ...page, next_page_token: null }]) {
				http.mockResolvedValueOnce(Response.json(last));
				expect(textJson(await invoke())).toEqual(last);
			}
		});
	});

	const timestamps = ["created_at", "updated_at"];
	const commitmentDates = ["started_at", "renew_at", "end_at"];
	it.each([
		{ op: "file_storage_create_snapshot", fields: timestamps },
		{ op: "file_storage_update_snapshot", fields: timestamps },
		{ op: "file_storage_delete_snapshot", fields: timestamps },
		{ op: "file_storage_get_snapshot", fields: timestamps },
		{ op: "audit_trail_get_custom_alert_rule", fields: timestamps },
		{ op: "instances_get_dedicated_pool", fields: timestamps },
		{ op: "instances_update_dedicated_pool", fields: timestamps },
		{ op: "lb_attach_ipam_ip", fields: timestamps },
		{ op: "elastic_metal_update_server_commitment", fields: commitmentDates, nested: "commitment" },
		{
			op: "elastic_metal_upgrade_server_commitment",
			fields: commitmentDates,
			nested: "commitment",
		},
		{
			op: "autoscaling_refresh_instance_group",
			fields: ["opened_at", "closed_at"],
			collection: "open_alerts",
			model: "scaleway.autoscaling.v1alpha2.Alert",
		},
		{ op: "lb_attach_ipam_ip", fields: timestamps, collection: "instances", model: "Instance" },
		{
			op: "autoscaling_refresh_instance_group",
			fields: [...timestamps, "last_scale_in_at", "last_scale_out_at"],
		},
		{
			op: "instances_list_dedicated_pools",
			fields: timestamps,
			collection: "dedicated_pools",
			model: "DedicatedPoolSummary",
		},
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
	])("checks RFC 3339 offsets on $op", async ({ op, fields, collection, model, nested }) => {
		const [route] = wireCatalog.routes[`scaleway_${op}`];
		const contract =
			wireCatalog.documents[route.area].paths[route.sourcePath][route.method.toLowerCase()];
		const fixture = successFixture(route.area, contract);
		const body = JSON.parse(fixture.body as string);
		const item = collection
			? wireValue(route.area, { $ref: `#/components/schemas/${model}` })
			: nested
				? body[nested]
				: body;
		if (collection) {
			body[collection] = [{ ...item }, item];
			if ("total_count" in body) body.total_count = 2;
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
