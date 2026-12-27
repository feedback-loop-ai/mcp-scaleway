/**
 * POST /baremetal/v1/zones/{zone}/servers/{server_id}/update-commitment
 * POST /baremetal/v1/zones/{zone}/servers/{server_id}/upgrade-commitment
 * specs/scaleway-api/elastic-metal/api-reference.md#server-commitments
 * specs/091-elastic-metal-commitment/contracts/commitment.md
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../../../src/server.js";
import { resetClient } from "../../../../src/shared/client.js";
import contracts from "../../../../src/shared/response-contracts.json";
import { connect, textJson } from "../../../unit/gateway/fixtures.js";

const http = vi.hoisted(() => {
	const fetch = vi.fn<(request: Request) => Promise<Response>>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const target = { zone: "nl-ams-2", server_id: "11111111-1111-4111-8111-111111111111" };
const token = "00000000-0000-4000-8000-000000000002";
const update = "elastic_metal_update_server_commitment";
const upgrade = "elastic_metal_upgrade_server_commitment";
const zones = ["fr-par-1", "fr-par-2", "nl-ams-1", "nl-ams-2", "pl-waw-2", "pl-waw-3"];
const periods = ["one_month", "six_months", "one_year", "two_years", "three_years"];
const actions = [
	{
		op: update,
		choice: { auto_renewal: false },
		path: "update-commitment",
		choices: [{ auto_renewal: false }, { auto_renewal: true }],
		invalid: [{ auto_renewal: "false" }, { auto_renewal: 0 }],
	},
	{
		op: upgrade,
		choice: { period: "one_year" },
		path: "upgrade-commitment",
		choices: periods.map((period) => ({ period })),
		invalid: [{ period: "unknown_period" }, { period: "monthly" }, { period: 12 }],
	},
];

beforeEach(() => {
	http.mockReset();
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", token);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", target.server_id);
});

afterEach(() => {
	resetClient();
	vi.unstubAllEnvs();
});

describe("Elastic Metal commitments", () => {
	it("restricts both generated path contracts to the supported zones", () => {
		const paths = contracts.documents["elastic-metal-commitments-go-sdk"].paths;
		for (const { post } of Object.values(paths)) {
			expect(post.parameters).toContainEqual({
				name: "zone",
				in: "path",
				required: true,
				schema: { type: "string", enum: zones },
			});
		}
	});

	it("publishes the required billing choices in gateway and flat discovery", async () => {
		const client = await connect(createServer({ mode: "both" }));
		try {
			const { tools } = await client.listTools();
			const { operations } = textJson(
				await client.callTool({
					name: "scaleway_describe",
					arguments: { ops: [update, upgrade] },
				}),
			);
			for (const { op, choice } of actions) {
				const flat = tools.find((tool) => tool.name === `scaleway_${op}`);
				const described = operations.find((item: { op: string }) => item.op === op);
				expect(described.readOnly).toBe(false);
				expect(described.description).toMatch(/charges/);
				expect(flat?.description).toMatch(/charges/);
				expect(flat?.annotations?.readOnlyHint).toBe(false);
				expect(flat?.inputSchema).toEqual(described.inputSchema);
				expect(described.inputSchema.additionalProperties).toBe(false);
				expect(described.inputSchema.properties.zone.enum).toEqual(zones);
				const fields = ["zone", "server_id", ...Object.keys(choice)];
				expect(Object.keys(described.inputSchema.properties)).toEqual(fields);
				expect(flat?.inputSchema.required).toEqual(fields);
			}
			expect(operations[1].inputSchema.properties.period.enum).toEqual(periods);
		} finally {
			await client.close();
		}
	});

	it("excludes both writes from read-only discovery and execution", async () => {
		const client = await connect(createServer({ mode: "both", filters: { readOnly: true } }));
		try {
			const { tools } = await client.listTools();
			const search = textJson(
				await client.callTool({
					name: "scaleway_search",
					arguments: { area: "elastic-metal", query: "commitment" },
				}),
			);
			for (const { op, choice } of actions) {
				expect(tools.map((tool) => tool.name)).not.toContain(`scaleway_${op}`);
				expect(JSON.stringify(search)).not.toContain(op);
				const denied = await client.callTool({
					name: "scaleway_call",
					arguments: { op, params: { ...target, ...choice } },
				});
				expect(denied.isError).toBe(true);
			}
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it.each(actions)(
		"sends only the chosen field for $op once without redirects and returns the Server",
		async ({ op, path, choice, choices }) => {
			const client = await connect(createServer({ mode: "both" }));
			try {
				for (const body of choices) {
					const server = {
						id: target.server_id,
						zone: target.zone,
						commitment: { period: "one_year", auto_renewal: false, ...body },
					};
					http.mockResolvedValueOnce(Response.json(server));
					const result = await client.callTool({
						name: "scaleway_call",
						arguments: { op, params: { ...target, ...body } },
					});
					expect(textJson(result)).toEqual(server);
					const request = http.mock.calls[http.mock.calls.length - 1][0];
					expect(request.method).toBe("POST");
					expect(request.url).toBe(
						`https://api.scaleway.com/baremetal/v1/zones/${target.zone}/servers/${target.server_id}/${path}`,
					);
					expect(request.headers.get("x-auth-token")).toBe(token);
					expect(request.headers.get("content-type")).toBe("application/json");
					expect(await request.json()).toEqual(body);
				}
				expect(http).toHaveBeenCalledTimes(choices.length);
				http.mockResolvedValueOnce(Response.json({ id: target.server_id }));
				const flat = await client.callTool({
					name: `scaleway_${op}`,
					arguments: { ...target, ...choice },
				});
				expect(textJson(flat)).toEqual({ id: target.server_id });
				expect(await http.mock.calls.at(-1)?.[0].json()).toEqual(choice);
				expect(http).toHaveBeenCalledTimes(choices.length + 1);
				for (const [request] of http.mock.calls) {
					expect(request.redirect).toBe("error");
				}
			} finally {
				await client.close();
			}
		},
	);

	it.each(actions)(
		"preserves SDK byte data and nullable Server fields for $op",
		async ({ op, choice }) => {
			const client = await connect(createServer({ mode: "both" }));
			try {
				const params = { ...target, ...choice };
				const server = {
					id: target.server_id,
					user_data: "eA==",
					install: {
						network_boot_url: "https://boot.example/pxe",
						network_boot_persistent: false,
						partitioning_schema: null,
					},
					options: [{ type: "private_network", private_network: { bandwidth_in_bps: 1000 } }],
					rescue_server: null,
				};
				http.mockResolvedValueOnce(Response.json(server));
				expect(
					textJson(await client.callTool({ name: "scaleway_call", arguments: { op, params } })),
				).toEqual(server);

				const empty = { id: target.server_id, user_data: null, install: null, rescue_server: null };
				http.mockResolvedValueOnce(Response.json(empty));
				expect(
					textJson(await client.callTool({ name: `scaleway_${op}`, arguments: params })),
				).toEqual(empty);
				expect(http).toHaveBeenCalledTimes(2);
			} finally {
				await client.close();
			}
		},
	);

	it.each(actions)("validates the entire base64 value for $op", async ({ op, choice }) => {
		const client = await connect(createServer({ mode: "both" }));
		try {
			const params = { ...target, ...choice };
			const calls = [
				() => client.callTool({ name: "scaleway_call", arguments: { op, params } }),
				() => client.callTool({ name: `scaleway_${op}`, arguments: params }),
			];
			for (const call of calls) {
				http.mockClear();
				for (const user_data of [null, "", "YWJj", "eA=="]) {
					const server = { id: target.server_id, user_data };
					http.mockResolvedValueOnce(Response.json(server));
					expect(textJson(await call())).toEqual(server);
				}
				for (const user_data of ["eA==\ninvalid!", "invalid!\r\nYWJj", "eA==\n"]) {
					http.mockResolvedValueOnce(Response.json({ id: target.server_id, user_data }));
					const result = await call();
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({ type: "server_error", statusCode: 502 });
				}
				expect(http).toHaveBeenCalledTimes(7);
			}
		} finally {
			await client.close();
		}
	});

	it.each(actions)("validates partitioning and option variants for $op", async ({ op, choice }) => {
		const client = await connect(createServer({ mode: "both" }));
		try {
			const params = { ...target, ...choice };
			const call = async (server: object) => {
				http.mockResolvedValueOnce(Response.json({ id: target.server_id, ...server }));
				const gateway = await client.callTool({ name: "scaleway_call", arguments: { op, params } });
				http.mockResolvedValueOnce(Response.json({ id: target.server_id, ...server }));
				const flat = await client.callTool({ name: `scaleway_${op}`, arguments: params });
				return [gateway, flat];
			};
			const server = {
				install: { partitioning_schema: { disks: [], raids: [], filesystems: [], zfs: null } },
				options: [
					{ type: "license", license: { os_id: target.server_id }, private_network: null },
					{ type: "private_network", private_network: { bandwidth_in_bps: 1000 } },
					{ type: "public_bandwidth", public_bandwidth: { bandwidth_in_bps: 2000 } },
					{ type: "remote_access", remote_access: {} },
					{ type: "certification", certification: {} },
				],
			};
			for (const result of await call(server)) {
				expect(textJson(result)).toEqual({ id: target.server_id, ...server });
			}
			for (const invalid of [
				{ install: { partitioning_schema: { zfs: 42 } } },
				{ options: [{ type: "license" }] },
				{ options: [{ type: "license", license: null }] },
				{ options: [{ type: "license", license: {}, private_network: {} }] },
			]) {
				for (const result of await call(invalid)) {
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({ type: "server_error", statusCode: 502 });
				}
			}
			expect(http).toHaveBeenCalledTimes(10);
		} finally {
			await client.close();
		}
	});

	it.each(actions)(
		"distinguishes setup failure from an unconfirmed POST for $op",
		async ({ op, choice }) => {
			const client = await connect(createServer({ mode: "both" }));
			try {
				const params = { ...target, ...choice };
				const calls = [
					() => client.callTool({ name: "scaleway_call", arguments: { op, params } }),
					() => client.callTool({ name: `scaleway_${op}`, arguments: params }),
				];
				vi.stubEnv("SCW_SECRET_KEY", undefined);
				for (const call of calls) {
					const result = await call();
					expect(result.isError).toBe(true);
					expect(textJson(result).error.message).toMatch(/Check the server's SDK configuration/);
				}
				expect(http).not.toHaveBeenCalled();
				vi.stubEnv("SCW_SECRET_KEY", token);
				for (const call of calls) {
					http.mockClear();
					http.mockResolvedValueOnce(Response.json({ message: token }));
					const result = await call();
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({
						statusCode: 502,
						message: expect.stringContaining(
							"Check the server's current commitment before retrying",
						),
					});
					expect(JSON.stringify(result)).not.toContain(token);
					expect(http).toHaveBeenCalledTimes(1);
				}
			} finally {
				await client.close();
			}
		},
	);

	it.each(actions)(
		"rejects invalid input and read access before dispatch for $op",
		async ({ op, choice, invalid }) => {
			const client = await connect(createServer({ mode: "both" }));
			try {
				for (const params of [
					target,
					{ ...target, period: "one_year", auto_renewal: false },
					{ ...target, ...choice, dryRun: true },
					{ ...target, ...choice, zone: "fr-par-3" },
					...invalid.map((value) => ({ ...target, ...value })),
					{ ...choice, zone: target.zone },
					{ ...choice, ...target, zone: "invalid" },
					{ ...choice, ...target, server_id: "invalid" },
					{ ...choice, server_id: target.server_id },
				]) {
					const result = await client.callTool({
						name: "scaleway_call",
						arguments: { op, params },
					});
					expect(result.isError).toBe(true);
					expect(textJson(result).error.type).toBe("invalid_input");
					const flat = await client.callTool({ name: `scaleway_${op}`, arguments: params });
					expect(flat.isError).toBe(true);
				}
				const denied = await client.callTool({
					name: "scaleway_read",
					arguments: { op, params: { ...target, ...choice } },
				});
				expect(textJson(denied).error.type).toBe("permission_denied");
				expect(http).not.toHaveBeenCalled();
			} finally {
				await client.close();
			}
		},
	);

	it.each(actions)(
		"validates the Server and sanitizes single-attempt failures for $op",
		async ({ op, choice }) => {
			const client = await connect(createServer({ mode: "both" }));
			try {
				const call = () =>
					client.callTool({ name: `scaleway_${op}`, arguments: { ...target, ...choice } });
				for (const body of [
					{},
					{ id: 42 },
					{ id: target.server_id, user_data: { value: "eA==" } },
					{ id: target.server_id, user_data: "invalid!" },
					{ id: target.server_id, install: { network_boot_url: 12 } },
					{ id: target.server_id, install: { network_boot_persistent: "false" } },
					{ id: target.server_id, options: [{ type: 1, license: {} }] },
					{ id: target.server_id, options: [{ type: "unsupported", license: {} }] },
					{ id: "" },
					{ id: target.server_id, commitment: { auto_renewal: "false" } },
					{ id: target.server_id, commitment: { period: "bad" } },
				]) {
					http.mockResolvedValueOnce(Response.json(body));
					const result = await call();
					expect(result.isError).toBe(true);
					expect(textJson(result).error.type).toBe("server_error");
				}
				for (const [status, type] of [
					[400, "invalid_input"],
					[403, "permission_denied"],
				] as const) {
					http.mockClear();
					http.mockResolvedValueOnce(
						Response.json({ message: `Ineligible commitment ${token}` }, { status }),
					);
					const result = await call();
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({ type, statusCode: status });
					expect(JSON.stringify(result)).not.toContain(token);
					expect(JSON.stringify(result)).not.toContain("Ineligible");
					expect(http).toHaveBeenCalledTimes(1);
				}
			} finally {
				await client.close();
			}
		},
	);
});
