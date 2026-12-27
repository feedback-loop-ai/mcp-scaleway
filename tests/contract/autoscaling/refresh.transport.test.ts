/**
 * POST /autoscaling/v1alpha2/zones/{zone}/groups/{group_id}/refresh
 * Spec: specs/scaleway-api/autoscaling/api-reference.md#refresh-group
 * SDK: https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/autoscaling/v1alpha2/autoscaling_sdk.go#L1083
 * Template isolation: specs/scaleway-api/autoscaling/api-reference.md#update-template
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../../src/server.js";
import { resetClient } from "../../../src/shared/client.js";
import { resolveToolFilters } from "../../../src/shared/toolsets.js";
import { connect, textJson } from "../../unit/gateway/fixtures.js";

const http = vi.hoisted(() => {
	const fetch = vi.fn<(request: Request) => Promise<Response>>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const op = "autoscaling_refresh_instance_group";
const tool = `scaleway_${op}`;
const id = "11111111-1111-4111-8111-111111111111";
const secret = "00000000-0000-4000-8000-000000000002";
const group = {
	id,
	project_id: id,
	template_id: id,
	name: "web",
	tags: [],
	status: "refreshing",
	current_size: 2,
	target_size: 3,
	open_alerts: [],
	scaling_policy: null,
	load_balancer_configuration: null,
};
const policy = {
	minimum_size: 1,
	maximum_size: 5,
	scale_in_step: 1,
	scale_out_step: 1,
};
const params = { instanceGroupId: id };
const gateway = { name: "scaleway_call", arguments: { op, params } };
const flat = { name: tool, arguments: { ...params, zone: "nl-ams-1" } };

beforeEach(() => {
	resetClient();
	http.mockReset();
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", secret);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", id);
	vi.stubEnv("SCW_DEFAULT_ZONE", "fr-par-2");
});

afterEach(() => {
	resetClient();
	vi.unstubAllEnvs();
});

describe("explicit Autoscaling refresh across MCP surfaces", () => {
	it("rejects misplaced controls before gateway dispatch", async () => {
		const client = await connect(createServer({ mode: "both" }));
		try {
			for (const extra of [{ dryRun: true }, { zone: "nl-ams-2" }]) {
				const result = await client.callTool({
					name: gateway.name,
					arguments: { ...gateway.arguments, ...extra },
				});
				expect(result.isError).toBe(true);
			}
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it.each([gateway, flat])("keeps transport failures private via $name", async (call) => {
		const client = await connect(createServer({ mode: "both" }));
		try {
			http.mockRejectedValueOnce(new Error("private-transport-diagnostic"));
			const result = await client.callTool(call);
			expect(result.isError).toBe(true);
			expect(textJson(result).error.message).toContain("before retrying");
			expect(JSON.stringify(result)).not.toContain("private-transport-diagnostic");
			expect(http).toHaveBeenCalledTimes(1);
		} finally {
			await client.close();
		}
	});

	it("advertises a disruptive write via compute discovery and flat annotations", async () => {
		const client = await connect(
			createServer({ mode: "both", filters: { toolsets: ["compute"] } }),
		);
		try {
			const result = await client.callTool({
				name: "scaleway_search",
				arguments: { query: op, limit: 1 },
			});
			expect(textJson(result).operations[0]).toMatchObject({
				op,
				readOnly: false,
				required: ["instanceGroupId"],
				optional: ["zone"],
				description: expect.stringMatching(/replace all instances.*current template/),
			});
			const { tools } = await client.listTools();
			expect(tools.find((entry) => entry.name === tool)).toMatchObject({
				description: expect.stringMatching(/replace all instances/),
				annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
			});
			expect(
				tools.find((entry) => entry.name === "scaleway_autoscaling_list_instance_group_events")
					?.description,
			).toMatch(/deprecated upstream.*Cockpit/);
			const denied = await client.callTool({ ...gateway, name: "scaleway_read" });
			expect(textJson(denied).error.type).toBe("permission_denied");
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it.each([
		{ call: gateway, zone: "fr-par-2" },
		{ call: flat, zone: "nl-ams-1" },
	])("sends one authenticated empty POST via $call.name in $zone", async ({ call, zone }) => {
		const client = await connect(
			createServer({ mode: "both", filters: { toolsets: ["autoscaling"] } }),
		);
		try {
			const response = { ...group, zone };
			http.mockResolvedValueOnce(Response.json(response));
			const result = await client.callTool(call);
			expect(result.isError).not.toBe(true);
			expect(textJson(result)).toEqual(response);
			expect(http).toHaveBeenCalledTimes(1);
			const request = http.mock.calls[0][0];
			expect(request.method).toBe("POST");
			expect(request.redirect).toBe("error");
			expect(request.url).toBe(
				`https://api.scaleway.com/autoscaling/v1alpha2/zones/${zone}/groups/${id}/refresh`,
			);
			expect(request.headers.get("x-auth-token")).toBe(secret);
			expect(request.headers.get("content-type")).toBe("application/json");
			expect(await request.text()).toBe("{}");
		} finally {
			await client.close();
		}
	});

	it.each([
		{},
		{ instanceGroupId: "invalid" },
		{ ...params, dryRun: true },
		{ ...params, templateId: id },
	])("rejects invalid arguments %o before HTTP", async (input) => {
		const client = await connect(createServer({ mode: "both" }));
		try {
			const result = await client.callTool({
				name: gateway.name,
				arguments: { op, params: input },
			});
			expect(textJson(result).error.type).toBe("invalid_input");
			expect((await client.callTool({ name: tool, arguments: input })).isError).toBe(true);
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it.each([{ SCW_READ_ONLY: "1" }, { SCW_EXCLUDE_TOOLS: tool }, { SCW_TOOLSETS: "instances" }])(
		"hides and denies refresh with %o",
		async (env) => {
			const client = await connect(
				createServer({ mode: "both", filters: resolveToolFilters(env) }),
			);
			try {
				expect((await client.listTools()).tools.some((entry) => entry.name === tool)).toBe(false);
				const search = await client.callTool({ name: "scaleway_search", arguments: { query: op } });
				expect(textJson(search).operations).not.toContainEqual(expect.objectContaining({ op }));
				expect((await client.callTool(gateway)).isError).toBe(true);
				expect((await client.callTool(flat)).isError).toBe(true);
				expect(http).not.toHaveBeenCalled();
			} finally {
				await client.close();
			}
		},
	);

	it.each([gateway, flat])("keeps SDK configuration errors private via $name", async (call) => {
		const malformed = "synthetic-malformed-secret-canary";
		vi.stubEnv("SCW_SECRET_KEY", malformed);
		const client = await connect(createServer({ mode: "both" }));
		try {
			const result = await client.callTool(call);
			expect(result.isError).toBe(true);
			const error = textJson(result).error;
			expect(error).toEqual({
				type: "server_error",
				statusCode: 500,
				message: "Cannot initialize the Scaleway client. Check the server's SDK configuration.",
			});
			expect(result.structuredContent).toEqual({ format: "json", data: { error } });
			expect(JSON.stringify(result)).not.toContain(malformed);
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it.each([gateway, flat])(
		"accepts exactly one populated scaling target via $name",
		async (call) => {
			const client = await connect(createServer({ mode: "both" }));
			try {
				for (const target of [
					{ fixed_size: { size: 2 } },
					{ cpu_target: { target_avg_percent: 60 }, fixed_size: null },
					{ memory_target: { target_avg_percent: 75 }, cpu_target: null },
				]) {
					const response = { ...group, scaling_policy: { ...policy, ...target } };
					http.mockResolvedValueOnce(Response.json(response));
					const result = await client.callTool(call);
					expect(result.isError).not.toBe(true);
					expect(textJson(result)).toEqual(response);
				}
				expect(http).toHaveBeenCalledTimes(3);
			} finally {
				await client.close();
			}
		},
	);

	it.each([gateway, flat])(
		"surfaces sanitized conflicts and malformed Groups without replay via $name",
		async (call) => {
			const client = await connect(createServer({ mode: "both" }));
			try {
				const privateDetail = "provider-private-detail";
				for (const [response, statusCode] of [
					[Response.json({ message: privateDetail }, { status: 409 }), 409],
					[Response.json({ id, message: privateDetail }), 502],
					[Response.json({ ...group, status: privateDetail }), 502],
					[Response.json({ ...group, id: `urn:uuid:${id}` }), 502],
					[Response.json({ ...group, project_id: `urn:uuid:${id}` }), 502],
					[Response.json({ ...group, template_id: `urn:uuid:${id}` }), 502],
					[
						Response.json({
							...group,
							open_alerts: [
								{ group_id: `urn:uuid:${id}`, type: "out_of_stock", failing_quotas: [] },
							],
						}),
						502,
					],
					[Response.json({ ...group, id: privateDetail }), 502],
					[Response.json({ ...group, project_id: privateDetail }), 502],
					[Response.json({ ...group, template_id: privateDetail }), 502],
					[
						Response.json({
							...group,
							open_alerts: [{ group_id: privateDetail, type: "out_of_stock", failing_quotas: [] }],
						}),
						502,
					],
					[Response.json({ ...group, scaling_policy: policy, message: privateDetail }), 502],
					[
						Response.json({
							...group,
							scaling_policy: {
								...policy,
								fixed_size: { size: 2 },
								cpu_target: { target_avg_percent: 60 },
							},
							message: privateDetail,
						}),
						502,
					],
					[Response.redirect("https://example.invalid/refresh", 307), 307],
					[Response.redirect("https://example.invalid/refresh", 308), 308],
				] as const) {
					http.mockClear();
					http.mockResolvedValueOnce(response);
					const result = await client.callTool(call);
					expect(result.isError).toBe(true);
					expect(textJson(result).error.statusCode).toBe(statusCode);
					expect(JSON.stringify(result)).not.toContain(privateDetail);
					expect(JSON.stringify(result)).not.toContain(secret);
					expect(http).toHaveBeenCalledTimes(1);
				}
			} finally {
				await client.close();
			}
		},
	);

	it("only patches the template when an operator edits it", async () => {
		const client = await connect(createServer());
		try {
			http.mockResolvedValueOnce(Response.json({ id, name: "web-v2" }));
			const result = await client.callTool({
				name: "scaleway_call",
				arguments: {
					op: "autoscaling_update_instance_template",
					params: { zone: "fr-par-1", instanceTemplateId: id, name: "web-v2" },
				},
			});
			expect(result.isError).not.toBe(true);
			expect(http).toHaveBeenCalledTimes(1);
			const request = http.mock.calls[0][0];
			expect(request.method).toBe("PATCH");
			expect(new URL(request.url).pathname).toBe(
				`/instance/v2alpha1/zones/fr-par-1/templates/${id}`,
			);
		} finally {
			await client.close();
		}
	});
});
