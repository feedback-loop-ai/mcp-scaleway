/**
 * Current Scaleway requests through the real SDK and injected HTTP (no live mutations).
 * References: specs/scaleway-api/{rdb,containers,k8s,key-manager,audit-trail,edge-services}/api-reference.md
 */
import { createAdvancedClient, withHTTPClient, withProfile } from "@scaleway/sdk-client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerGatewayTools } from "../../../src/gateway/index.js";
import { createOperationRegistry, registerFlatTools } from "../../../src/gateway/registry.js";
import { validateUpstreamResponse } from "../../../src/shared/response-validation.js";
import {
	assertScwPathAllowed,
	currentOperation,
	withRouteContext,
} from "../../../src/shared/route-guard.js";
import { connect, server, textJson } from "../../unit/gateway/fixtures.js";

const ID = "11111111-1111-4111-8111-111111111111";
const { http, getClient } = vi.hoisted(() => ({ http: vi.fn(), getClient: vi.fn() }));
vi.mock("../../../src/shared/client.js", () => ({ createScalewayClient: getClient }));
vi.mock("../../../src/shared/auth.js", () => ({
	loadAuthConfig: () => ({
		accessKey: "SCWXXXXXXXXXXXXXXXXX",
		secretKey: "00000000-0000-4000-8000-000000000000",
		defaultProjectId: "11111111-1111-4111-8111-111111111111",
		defaultRegion: "fr-par",
		defaultZone: "fr-par-1",
	}),
}));

const registry = createOperationRegistry();

async function call(name: string, args: { [key: string]: unknown }) {
	const tool = `scaleway_${name}`;
	const record = registry.get(tool);
	if (!record) throw new Error(`Missing registration or metadata: ${tool}`);
	return withRouteContext(tool, record.api, () =>
		record.callback(record.schema.parse(args), {} as Parameters<typeof record.callback>[1]),
	);
}
function request(): Request {
	return http.mock.lastCall?.[0] as Request;
}
const json = (body: unknown) =>
	new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

beforeEach(() => {
	http.mockReset();
	http.mockImplementation(async () => json({ id: ID, firing: false }));
	const client = createAdvancedClient(
		withProfile({
			accessKey: "SCWXXXXXXXXXXXXXXXXX",
			secretKey: "00000000-0000-4000-8000-000000000000",
			defaultRegion: "fr-par",
			defaultProjectId: ID,
		}),
		withHTTPClient((async (request: Request) => {
			const response = await http(request);
			if (!request.url.includes("/audit-trail/")) return response;
			const operation = currentOperation();
			if (!operation) throw new Error("Missing Audit Trail route context");
			return validateUpstreamResponse(operation, request.url, request.method, response);
		}) as typeof fetch),
	);
	const innerFetch = client.fetch;
	client.fetch = <T>(...args: Parameters<typeof innerFetch<T>>) => {
		assertScwPathAllowed(args[0].path, args[0].method);
		return innerFetch<T>(...args);
	};
	getClient.mockReturnValue(client);
});

describe("RDB snapshot API routes", () => {
	it("places instance_id in the path and only snapshot fields in the body", async () => {
		const result = await call("rdb_create_snapshot", {
			instance_id: ID,
			name: "before-upgrade",
			expires_at: "2026-12-31T00:00:00Z",
		});
		expect(result.isError).not.toBe(true);
		expect(new URL(request().url).pathname).toBe(
			`/rdb/v1/regions/fr-par/instances/${ID}/snapshots`,
		);
		expect(request().method).toBe("POST");
		expect(await request().json()).toEqual({
			name: "before-upgrade",
			expires_at: "2026-12-31T00:00:00Z",
		});
	});
	it("restores through create-instance with the current high availability mode", async () => {
		const result = await call("rdb_restore_snapshot", {
			snapshot_id: ID,
			instance_name: "restored",
			node_type: "db-gp-xs",
			high_availability_mode: "multiple_zone",
		});
		expect(result.isError).not.toBe(true);
		expect(new URL(request().url).pathname).toBe(
			`/rdb/v1/regions/fr-par/snapshots/${ID}/create-instance`,
		);
		expect(await request().json()).toEqual({
			instance_name: "restored",
			node_type: "db-gp-xs",
			high_availability_mode: "multiple_zone",
		});
	});
});

describe("Serverless Containers public endpoint control", () => {
	it.each([false, true])(
		"preserves enableDefaultPublicEndpoint=%s on create and update",
		async (enabled) => {
			for (const [action, args] of [
				["create", { namespaceId: ID, name: "endpoint-test", registryImage: "nginx:latest" }],
				["update", { containerId: ID }],
			] as const) {
				const result = await call(`containers_${action}_container`, {
					...args,
					enableDefaultPublicEndpoint: enabled,
				});
				expect(result.isError).not.toBe(true);
				expect((await request().json()).enable_default_public_endpoint).toBe(enabled);
			}
		},
	);
});

describe("Kubernetes kubeconfig endpoint selection", () => {
	it.each([undefined, "public", "vpc"])(
		"serializes endpoint %s without changing the default",
		async (endpoint) => {
			await call("k8s_get_cluster_kubeconfig", { region: "fr-par", cluster_id: ID, endpoint });
			expect(new URL(request().url).searchParams.get("endpoint")).toBe(endpoint ?? null);
		},
	);
	it("rejects unknown endpoints before transport", async () => {
		await expect(
			call("k8s_get_cluster_kubeconfig", {
				region: "fr-par",
				cluster_id: ID,
				endpoint: "internal",
			}),
		).rejects.toThrow();
		expect(http).not.toHaveBeenCalled();
	});
});

describe("Edge Services Load Balancer origins", () => {
	it.each([undefined, "http", "tcp"])(
		"serializes the optional health check mode %s on create and update",
		async (healthCheckMode) => {
			for (const action of ["create", "update"]) {
				const result = await call(`edge_services_${action}_backend_stage`, {
					pipelineId: ID,
					...(action === "update" ? { backendStageId: ID } : {}),
					scalewayLb: {
						lbs: [{ id: ID, zone: "fr-par-1", frontendId: ID }],
						healthCheckMode,
					},
				});
				expect(result.isError).not.toBe(true);
				expect(await request().json()).toStrictEqual({
					...(action === "update" ? { pipeline_id: ID } : {}),
					scaleway_lb: {
						lbs: [{ id: ID, zone: "fr-par-1", frontend_id: ID }],
						...(healthCheckMode ? { health_check_mode: healthCheckMode } : {}),
					},
				});
			}
		},
	);

	it("rejects unknown modes before transport", async () => {
		await expect(
			call("edge_services_create_backend_stage", {
				pipelineId: ID,
				scalewayLb: { lbs: [], healthCheckMode: "udp" },
			}),
		).rejects.toThrow();
		expect(http).not.toHaveBeenCalled();
	});
});

describe("Key Manager list filters", () => {
	it("forwards the key encapsulation usage filter to the selected region", async () => {
		http.mockResolvedValueOnce(json({ keys: [], total_count: 0 }));
		const result = await call("key_manager_list_keys", {
			region: "pl-waw",
			usage: "key_encapsulation",
		});
		expect(result.isError).not.toBe(true);
		const url = new URL(request().url);
		expect(url.pathname).toBe("/key-manager/v1alpha1/regions/pl-waw/keys");
		expect(url.searchParams.get("usage")).toBe("key_encapsulation");
	});

	it("rejects an unsupported Key Manager region before transport", async () => {
		await expect(call("key_manager_list_keys", { region: "it-mil" })).rejects.toThrow();
		expect(http).not.toHaveBeenCalled();
	});
});

describe("Key Manager rotation operations", () => {
	it("lists rotations with repeated status filters, order and pagination", async () => {
		http.mockResolvedValueOnce(
			json({
				rotations: [{ key_id: ID, index: 2, status: "enabled", manually_rotated: true }],
				total_count: 1,
			}),
		);
		const result = await call("key_manager_list_key_rotations", {
			keyId: ID,
			region: "fr-par",
			page: 2,
			pageSize: 7,
			orderBy: "created_at_desc",
			status: ["enabled", "deleted"],
		});
		expect(result.isError).not.toBe(true);
		const url = new URL(request().url);
		expect(url.pathname).toBe(`/key-manager/v1alpha1/regions/fr-par/keys/${ID}/rotations`);
		expect(url.searchParams.get("page_size")).toBe("7");
		expect(url.searchParams.get("page")).toBe("2");
		expect(url.searchParams.get("order_by")).toBe("created_at_desc");
		expect(url.searchParams.getAll("status")).toEqual(["enabled", "deleted"]);
		expect(JSON.parse((result.content[0] as { text: string }).text)).toMatchObject({
			totalCount: 1,
			page: 2,
			pageSize: 7,
			items: [{ keyId: ID, index: 2 }],
		});
	});
	it.each([undefined, 0, 4_294_967_295])(
		"deletes imported key material at rotation %s and normalizes 204",
		async (keyRotationIndex) => {
			http.mockResolvedValueOnce(new Response(null, { status: 204 }));
			const result = await call("key_manager_delete_key_material", { keyId: ID, keyRotationIndex });
			expect(result.isError).not.toBe(true);
			expect(new URL(request().url).pathname).toBe(
				`/key-manager/v1alpha1/regions/fr-par/keys/${ID}/delete-key-material`,
			);
			expect(request().method).toBe("POST");
			expect(request().headers.get("content-type")).toContain("application/json");
			expect(await request().json()).toEqual(
				keyRotationIndex === undefined ? {} : { key_rotation_index: keyRotationIndex },
			);
			expect(JSON.parse((result.content[0] as { text: string }).text)).toMatchObject({ keyId: ID });
		},
	);
	it.each([-1, 1.5, 4_294_967_296])(
		"rejects invalid rotation %s before transport",
		async (keyRotationIndex) => {
			await expect(
				call("key_manager_delete_key_material", { keyId: ID, keyRotationIndex }),
			).rejects.toThrow();
			expect(http).not.toHaveBeenCalled();
		},
	);
	it.each(["list_key_rotations", "delete_key_material"])(
		"preserves a failed %s request",
		async (operation) => {
			http.mockResolvedValueOnce(
				new Response(JSON.stringify({ message: "Forbidden" }), { status: 403 }),
			);
			const result = await call(`key_manager_${operation}`, { keyId: ID });
			expect(result.isError).toBe(true);
			expect(JSON.parse((result.content[0] as { text: string }).text).error.statusCode).toBe(403);
		},
	);
});

describe("Audit Trail custom alert evaluation", () => {
	it.each([undefined, "300s"])(
		"evaluates a rule with window %s without creating it",
		async (evaluationWindow) => {
			const result = await call("audit_trail_test_custom_alert_rule", {
				region: "fr-par",
				organizationId: ID,
				query: "true",
				occurrences: 1,
				evaluationWindow,
			});
			expect(result.isError).not.toBe(true);
			expect(new URL(request().url).pathname).toBe(
				"/audit-trail/v1alpha1/regions/fr-par/test-custom-alert-rule",
			);
			expect(request().method).toBe("POST");
			expect(await request().json()).toEqual({
				organization_id: ID,
				query: "true",
				occurrences: 1,
				...(evaluationWindow === undefined ? {} : { evaluation_window: evaluationWindow }),
			});
			expect(JSON.parse((result.content[0] as { text: string }).text)).toMatchObject({
				firing: false,
			});
		},
	);
	it("reports server errors without treating a failed evaluation as false", async () => {
		http.mockResolvedValueOnce(
			new Response(JSON.stringify({ message: "Invalid query" }), { status: 400 }),
		);
		const result = await call("audit_trail_test_custom_alert_rule", {
			region: "fr-par",
			organizationId: ID,
			query: "bad",
			occurrences: 1,
		});
		expect(result.isError).toBe(true);
		expect(JSON.parse((result.content[0] as { text: string }).text).error.statusCode).toBe(400);
	});
	it.each([{ evaluationWindow: "5m" }, { occurrences: -1 }, { occurrences: 1.5 }, { query: "" }])(
		"rejects invalid rule input %j",
		async (invalid) => {
			await expect(
				call("audit_trail_test_custom_alert_rule", {
					region: "fr-par",
					organizationId: ID,
					query: "true",
					occurrences: 1,
					...invalid,
				}),
			).rejects.toThrow();
			expect(http).not.toHaveBeenCalled();
		},
	);
});

describe("Audit Trail alert inspection and forwarding", () => {
	const region = "nl-ams";
	const params = { region, organizationId: ID };
	const project = "22222222-2222-4222-8222-222222222222";
	const cockpit = { target_project_id: project };
	const base = "/audit-trail/v1alpha1/regions/nl-ams";
	const trailPath = `/trails/${ID}`;

	async function check(
		operation: string,
		input: { [key: string]: unknown },
		path: string,
		response: unknown,
		body?: unknown,
	) {
		http.mockResolvedValueOnce(json(response));
		const result = await call(`audit_trail_${operation}`, input);
		expect(result.isError).not.toBe(true);
		expect(JSON.parse((result.content[0] as { text: string }).text)).toEqual(response);
		expect(request().url).toBe(`https://api.scaleway.com${base}${path}`);
		expect(request().headers.get("x-auth-token")).toBe("00000000-0000-4000-8000-000000000000");
		expect(request().method).toBe(body ? "PATCH" : "GET");
		if (body) {
			expect(request().headers.get("content-type")).toContain("application/json");
			expect(await request().text()).toBe(JSON.stringify(body));
		} else {
			expect(request().body).toBeNull();
		}
	}

	// GET /audit-trail/v1alpha1/regions/{region}/custom-alert-rule-fields
	// specs/scaleway-api/audit-trail/api-reference.md#list-custom-alert-rule-fields
	it("filters CEL fields by organization and preserves both operator groups", async () => {
		await check(
			"list_custom_alert_rule_fields",
			params,
			`/custom-alert-rule-fields?organization_id=${ID}`,
			{
				fields: [
					{
						name: "productName",
						type: "field_type_string",
						string_operators: { operators: ["string_equal"] },
						int_operators: null,
					},
					{
						name: "status",
						type: "field_type_int",
						int_operators: { operators: ["int_greater_than"] },
						string_operators: null,
					},
				],
				total_count: 2,
			},
		);
	});

	it.each([
		{ string_operators: { operators: ["string_equal"] } },
		{ int_operators: { operators: ["int_equal"] } },
	])("accepts an omitted inactive group %j", async (group) => {
		await check(
			"list_custom_alert_rule_fields",
			params,
			`/custom-alert-rule-fields?organization_id=${ID}`,
			{
				fields: [{ name: "field", type: "unknown_field_type", ...group }],
				total_count: 1,
			},
		);
	});

	it.each([
		{},
		{ string_operators: null, int_operators: null },
		{
			string_operators: { operators: ["string_equal"] },
			int_operators: { operators: ["int_equal"] },
		},
		{ string_operators: { operators: ["private-value"] }, int_operators: null },
	])("rejects malformed operator groups %j without exposing response data", async (group) => {
		http.mockResolvedValueOnce(
			json({
				fields: [{ name: "private-value", type: "field_type_string", ...group }],
				total_count: 1,
			}),
		);
		const result = await call("audit_trail_list_custom_alert_rule_fields", params);
		expect(result.isError).toBe(true);
		expect(JSON.stringify(result.content)).not.toContain("private-value");
		expect(JSON.parse((result.content[0] as { text: string }).text).error.statusCode).toBe(502);
	});

	// GET /audit-trail/v1alpha1/regions/{region}/custom-alert-rules/{custom_alert_rule_id}
	// specs/scaleway-api/audit-trail/api-reference.md#get-custom-alert-rule
	it("looks up the rule by ID without an organization query", async () => {
		await check(
			"get_custom_alert_rule",
			{ region, customAlertRuleId: ID },
			`/custom-alert-rules/${ID}`,
			{
				id: ID,
				region,
				name: "failures",
				description: null,
				status: "enabled",
				srn: `srn://audit-trail.${ID}/regions/${region}/custom-alert-rules/${ID}`,
				query: "status >= 400",
				evaluation_window: "300s",
				occurrences: 2,
				severity: "warning",
				created_at: "2026-12-25T00:00:00Z",
				updated_at: null,
			},
		);
	});

	// GET /audit-trail/v1alpha1/regions/{region}/trails/{organization_id}
	// specs/scaleway-api/audit-trail/api-reference.md#get-trail
	it.each([{ cockpit }, { cockpit: null }, {}])(
		"reads the regional destination %j",
		async (destination) => {
			await check("get_trail", params, trailPath, { organization_id: ID, ...destination });
		},
	);

	// PATCH /audit-trail/v1alpha1/regions/{region}/trails/{organization_id}
	// specs/scaleway-api/audit-trail/api-reference.md#update-trail
	it.each([
		{ forwarding: { action: "set", targetProjectId: project }, body: { cockpit } },
		{ forwarding: { action: "clear" }, body: { cockpit: null } },
	])("sends the exact destination for $forwarding.action", async ({ forwarding, body }) => {
		await check(
			"update_trail",
			{ ...params, forwarding },
			trailPath,
			{ organization_id: ID, ...body },
			body,
		);
	});

	it.each([
		{ forwarding: { action: "set", targetProjectId: project }, body: { cockpit } },
		{ forwarding: { action: "clear" }, body: { cockpit: null } },
	])(
		"preserves $forwarding.action through gateway and flat dispatch",
		async ({ forwarding, body }) => {
			const instance = server();
			registerGatewayTools(instance, registry);
			registerFlatTools(instance, registry);
			const client = await connect(instance);
			const response = { organization_id: ID, ...body };
			const input = { ...params, forwarding };
			try {
				for (const request of [
					{ name: "scaleway_call", arguments: { op: "audit_trail_update_trail", params: input } },
					{ name: "scaleway_audit_trail_update_trail", arguments: input },
				]) {
					http.mockResolvedValueOnce(json(response));
					const result = await client.callTool(request);
					expect(result.isError).not.toBe(true);
					expect(textJson(result)).toEqual(response);
				}
				expect(http).toHaveBeenCalledTimes(2);
				for (const [sent] of http.mock.calls) {
					expect(sent.method).toBe("PATCH");
					expect(await sent.text()).toBe(JSON.stringify(body));
				}
			} finally {
				await client.close();
				await instance.close();
			}
		},
	);

	it.each([
		["list_custom_alert_rule_fields", { region }],
		["get_custom_alert_rule", { region, customAlertRuleId: "../other" }],
		["get_trail", { ...params, organizationId: "invalid" }],
		["update_trail", params],
		["update_trail", { ...params, forwarding: {} }],
		["update_trail", { ...params, forwarding: { action: "set" } }],
		["update_trail", { ...params, forwarding: { action: "set", targetProjectId: "invalid" } }],
		["update_trail", { ...params, forwarding: { action: "clear", targetProjectId: project } }],
	] as const)("rejects invalid %s input before HTTP", async (operation, input) => {
		await expect(call(`audit_trail_${operation}`, input)).rejects.toThrow();
		expect(http).not.toHaveBeenCalled();
	});

	const operations = [
		["list_custom_alert_rule_fields", params],
		["get_custom_alert_rule", { region, customAlertRuleId: ID }],
		["get_trail", params],
		["update_trail", { ...params, forwarding: { action: "clear" } }],
	] as const;

	it.each(operations)("reports a denied %s request", async (operation, input) => {
		http.mockResolvedValueOnce(
			new Response(JSON.stringify({ message: "Forbidden private-value" }), { status: 403 }),
		);
		const result = await call(`audit_trail_${operation}`, input);
		expect(result.isError).toBe(true);
		expect(JSON.stringify(result.content)).not.toContain("private-value");
		expect(JSON.parse((result.content[0] as { text: string }).text).error.statusCode).toBe(403);
	});

	it.each(operations)("sanitizes transport exceptions for %s", async (operation, input) => {
		http.mockRejectedValueOnce(new Error("private-value"));
		const result = await call(`audit_trail_${operation}`, input);
		expect(result.isError).toBe(true);
		expect(JSON.stringify(result.content)).not.toContain("private-value");
	});
});
