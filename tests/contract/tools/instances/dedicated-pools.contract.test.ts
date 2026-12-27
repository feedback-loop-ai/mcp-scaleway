/**
 * specs/scaleway-api/instances/api-reference.md#dedicated-pools-v2alpha1
 * GET   /instance/v2alpha1/zones/{zone}/dedicated-pools
 * GET   /instance/v2alpha1/zones/{zone}/dedicated-pools/{dedicated_pool_id}
 * GET   /instance/v2alpha1/zones/{zone}/dedicated-pools/{dedicated_pool_id}/server-types
 * PATCH /instance/v2alpha1/zones/{zone}/dedicated-pools/{dedicated_pool_id}
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../../../src/server.js";
import { resetClient } from "../../../../src/shared/client.js";
import { connect, textJson } from "../../../unit/gateway/fixtures.js";

const http = vi.hoisted(() => {
	const fetch = vi.fn<(request: Request) => Promise<Response>>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const list = "instances_list_dedicated_pools";
const get = "instances_get_dedicated_pool";
const types = "instances_list_dedicated_pool_server_types";
const update = "instances_update_dedicated_pool";
const reads = [list, get, types];
const zone = "nl-ams-2";
const organization_id = "11111111-1111-4111-8111-111111111111";
const dedicated_pool_id = "22222222-2222-4222-8222-222222222222";
const secret = "33333333-3333-4333-8333-333333333333";
const collection = `https://api.scaleway.com/instance/v2alpha1/zones/${zone}/dedicated-pools`;
const detail = `${collection}/${dedicated_pool_id}`;
const poolInput = { zone, dedicated_pool_id };
const listInput = { zone, organization_id };
const summary = { id: dedicated_pool_id, organization_id, zone, name: "production", tags: ["web"] };
const pool = { ...summary, physical_hosts: [{ id: "host-1" }] };

beforeEach(() => {
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", secret);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", "44444444-4444-4444-8444-444444444444");
	vi.stubEnv("SCW_DEFAULT_ORGANIZATION_ID", "55555555-5555-4555-8555-555555555555");
	vi.stubEnv("SCW_DEFAULT_REGION", "fr-par");
	vi.stubEnv("SCW_DEFAULT_ZONE", "fr-par-1");
});
afterEach(() => {
	resetClient();
	http.mockReset();
	vi.unstubAllEnvs();
});

async function call(op: string, params: Record<string, unknown>, name = "scaleway_read") {
	const server = createServer({ mode: "both", filters: { tools: [op] } });
	const client = await connect(server);
	try {
		const args = name === `scaleway_${op}` ? params : { op, params };
		return await client.callTool({ name, arguments: args });
	} finally {
		await client.close();
		await server.close();
	}
}

describe("dedicated pools over mocked HTTP", () => {
	const operations = [
		[list, listInput],
		[get, poolInput],
		[types, poolInput],
		[update, { ...poolInput, tags: [] }],
	] as const;

	it.each(operations)(
		"keeps transport failures private without replaying %s on both surfaces",
		async (op, params) => {
			const detail = "private-transport-diagnostic";
			for (const name of ["scaleway_call", `scaleway_${op}`]) {
				http.mockRejectedValueOnce(new Error(detail)).mockResolvedValueOnce(
					new Response(
						new ReadableStream({
							start(controller) {
								controller.error(new Error(detail));
							},
						}),
						{ headers: { "Content-Type": "application/json" } },
					),
				);
				for (const attempt of [1, 2]) {
					const result = await call(op, params, name);
					expect(result.isError).toBe(true);
					expect(textJson(result).error.statusCode).toBe(500);
					expect(JSON.stringify(result)).not.toContain(detail);
					expect(http).toHaveBeenCalledTimes(attempt);
				}
				http.mockClear();
			}
		},
	);

	it.each(operations)(
		"hides invalid SDK credentials for %s on both surfaces",
		async (op, params) => {
			const invalidSecret = "malformed-private-secret";
			vi.stubEnv("SCW_SECRET_KEY", invalidSecret);
			for (const name of ["scaleway_call", `scaleway_${op}`]) {
				const result = await call(op, params, name);
				expect(result.isError).toBe(true);
				expect(textJson(result).error.message).toContain("Cannot initialize the Scaleway client");
				expect(JSON.stringify(result)).not.toContain(invalidSecret);
			}
			expect(http).not.toHaveBeenCalled();
		},
	);

	it.each(operations)(
		"rejects a mismatched response for %s on both surfaces",
		async (op, params) => {
			const invalid = {
				[list]: { server_types: [] },
				[types]: { dedicated_pools: [] },
				[get]: { dedicated_pool: pool },
				[update]: { dedicated_pool: pool },
			};
			for (const name of ["scaleway_call", `scaleway_${op}`]) {
				http.mockResolvedValueOnce(Response.json({ ...invalid[op], message: "private" }));
				const result = await call(op, params, name);
				expect(result.isError).toBe(true);
				expect(textJson(result).error.statusCode).toBe(502);
				expect(JSON.stringify(result)).not.toContain("private");
			}
		},
	);

	it.each(operations)(
		"distinguishes validation failures from a provider 502 for %s on both surfaces",
		async (op, params) => {
			const privateValue = "private-response-value";
			const valid = {
				[list]: { dedicated_pools: [summary] },
				[get]: pool,
				[types]: { server_types: [] },
				[update]: { ...pool, tags: [] },
			};
			const failures = [
				[
					"unexpected_status",
					() => Response.json(valid[op], { status: op === update ? 202 : 206 }),
				],
				[
					"invalid_json",
					() => new Response(privateValue, { headers: { "Content-Type": "application/json" } }),
				],
				[
					"invalid_schema",
					() => Response.json({ ...pool, physical_hosts: [{ id: 123 }], message: privateValue }),
				],
				["unexpected_content_type", () => new Response(privateValue)],
				[undefined, () => Response.json({ message: privateValue }, { status: 502 })],
			] as const;
			for (const name of ["scaleway_call", `scaleway_${op}`]) {
				for (const [reason, response] of failures) {
					http.mockResolvedValueOnce(response());
					const result = await call(op, params, name);
					expect(result.isError).toBe(true);
					const { statusCode, message } = textJson(result).error;
					expect(statusCode).toBe(502);
					if (reason) {
						expect(message).toContain(reason);
					} else {
						expect(message).not.toContain("Invalid upstream response");
					}
					if (op === update) expect(message).toContain("Inspect the pool before retrying");
					expect(JSON.stringify(result)).not.toContain(privateValue);
				}
			}
			expect(http).toHaveBeenCalledTimes(2 * failures.length);
		},
	);

	it("preserves flat cursor parameters and an explicit tag reset", async () => {
		for (const [op, params, response] of [
			[list, { ...listInput, order_by: "created_at_asc" }, { dedicated_pools: [] }],
			[types, poolInput, { server_types: [] }],
		] as const) {
			http.mockResolvedValueOnce(Response.json(response));
			const input = { ...params, page_size: 5, page_token: "next+/=" };
			expect(textJson(await call(op, input, `scaleway_${op}`))).toEqual(response);
			const [request] = http.mock.calls[http.mock.calls.length - 1];
			expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
				...(op === list ? { organization_id, order_by: "created_at_asc" } : {}),
				page_size: "5",
				page_token: "next+/=",
			});
		}
		const flat = `scaleway_${update}`;
		expect((await call(update, poolInput, flat)).isError).toBe(true);
		expect((await call(update, { ...poolInput, tags: null }, flat)).isError).toBe(true);
		expect(http).toHaveBeenCalledTimes(2);
		const cleared = { ...pool, tags: [] };
		http.mockResolvedValueOnce(Response.json(cleared));
		expect(textJson(await call(update, { ...poolInput, tags: [] }, flat))).toEqual(cleared);
		expect(await http.mock.calls[2][0].json()).toEqual({ tags: [] });
	});

	it.each([
		{
			op: list,
			url: collection,
			params: { ...listInput, order_by: "updated_at_asc" },
			query: { organization_id, order_by: "updated_at_asc" },
			key: "dedicated_pools",
			item: summary,
		},
		{
			op: types,
			url: `${detail}/server-types`,
			params: poolInput,
			query: {},
			key: "server_types",
			item: { name: "GPU-1", slots_available: 3, gpu_info: null, limits: { volume_count: 2 } },
		},
	])("continues $op until the final page", async ({ op, url, params, query, key, item }) => {
		const first = { [key]: [item], total_count: 1, next_page_token: "next+/=" };
		const last = { [key]: [], total_count: 1, next_page_token: null };
		http.mockResolvedValueOnce(Response.json(first)).mockResolvedValueOnce(Response.json(last));
		const input = { ...params, page_size: 1 };
		const page = textJson(await call(op, input));
		expect(page).toEqual(first);
		expect(textJson(await call(op, { ...input, page_token: page.next_page_token }))).toEqual(last);
		expect(http).toHaveBeenCalledTimes(2);
		const [start, end] = http.mock.calls.map(([request]) => {
			expect(request.method).toBe("GET");
			expect(request.headers.get("X-Auth-Token")).toBe(secret);
			expect(request.body).toBeNull();
			const sent = new URL(request.url);
			expect(sent.origin + sent.pathname).toBe(url);
			return Object.fromEntries(sent.searchParams);
		});
		expect(start).toEqual({ ...query, page_size: "1" });
		expect(end).toEqual({ ...start, page_token: first.next_page_token });
	});

	it.each([false, true])("reuses a listed pool ID in GET with flat=%s", async (flat) => {
		http
			.mockResolvedValueOnce(Response.json({ dedicated_pools: [summary] }))
			.mockResolvedValueOnce(Response.json(pool));
		const page = textJson(await call(list, listInput, flat ? `scaleway_${list}` : "scaleway_read"));
		const params = { zone, dedicated_pool_id: page.dedicated_pools[0].id };
		const result = await call(get, params, flat ? `scaleway_${get}` : "scaleway_read");
		expect(textJson(result)).toEqual(pool);
		expect(http.mock.calls[1][0].url).toBe(detail);
	});

	it.each([undefined, "", "pool-1", `urn:uuid:${dedicated_pool_id}`])(
		"rejects unusable pool ID %j on both surfaces",
		async (id) => {
			for (const [op, params, response] of [
				[list, listInput, { dedicated_pools: [{ ...summary, id }] }],
				[get, poolInput, { ...pool, id }],
				[update, { ...poolInput, tags: [] }, { ...pool, id }],
			] as const) {
				const gateway = op === update ? "scaleway_call" : "scaleway_read";
				for (const name of [gateway, `scaleway_${op}`]) {
					http.mockResolvedValueOnce(Response.json(response));
					const result = await call(op, params, name);
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({
						statusCode: 502,
						message: expect.stringContaining("invalid_schema"),
					});
				}
			}
		},
	);

	it("gets a bare pool with its physical hosts", async () => {
		http.mockResolvedValueOnce(Response.json(pool));
		expect(textJson(await call(get, poolInput))).toEqual(pool);
		const request = http.mock.calls[0][0];
		expect(request.url).toBe(detail);
		expect(request.method).toBe("GET");
		expect(request.headers.get("X-Auth-Token")).toBe(secret);
		expect(request.body).toBeNull();
	});

	it.each([{ name: "renamed" }, { tags: ["db"] }, { tags: [] }, { name: "new", tags: ["test"] }])(
		"patches only the selected fields %j",
		async (changes) => {
			const updated = { ...pool, ...changes };
			http.mockResolvedValueOnce(Response.json(updated));
			expect(textJson(await call(update, { ...poolInput, ...changes }, "scaleway_call"))).toEqual(
				updated,
			);
			const request = http.mock.calls[0][0];
			expect(request.method).toBe("PATCH");
			expect(request.url).toBe(detail);
			expect(request.headers.get("X-Auth-Token")).toBe(secret);
			expect(request.headers.get("Content-Type")).toBe("application/json");
			expect(await request.json()).toStrictEqual(changes);
		},
	);

	it("rejects unknown update parameters on both surfaces before HTTP", async () => {
		const params = { ...poolInput, tags: [], dry_run: true };
		const flat = await call(update, params, `scaleway_${update}`);
		const gateway = await call(update, params, "scaleway_call");
		expect(http).not.toHaveBeenCalled();
		expect(flat.isError).toBe(true);
		expect(gateway.isError).toBe(true);
		expect(textJson(gateway).error.type).toBe("invalid_input");
	});

	it("rejects empty updates, invalid filters and malformed identifiers before HTTP", async () => {
		for (const [op, params] of [
			[update, poolInput],
			[update, { ...poolInput, tags: null }],
			[get, { ...poolInput, dedicated_pool_id: "../other" }],
			[list, { zone }],
			[list, { ...listInput, order_by: "name" }],
			[types, { ...poolInput, page_size: 0 }],
		] as const) {
			const result = await call(op, params, "scaleway_call");
			expect(result.isError).toBe(true);
			expect(textJson(result).error.type).toBe("invalid_input");
		}
		expect(http).not.toHaveBeenCalled();
	});

	it.each([
		[list, listInput, { dedicated_pools: "private" }],
		[types, poolInput, { server_types: [{ slots_available: -1 }] }],
		[get, poolInput, { ...pool, physical_hosts: [{ id: 123 }] }],
		[update, { ...poolInput, tags: [] }, { ...pool, tags: "private" }],
	] as const)(
		"sanitizes malformed responses and permission failures for %s",
		async (op, params, invalid) => {
			http
				.mockResolvedValueOnce(Response.json({ ...invalid, message: "private" }))
				.mockResolvedValueOnce(Response.json({ message: "private" }, { status: 403 }));
			for (const statusCode of [502, 403]) {
				const result = await call(op, params, "scaleway_call");
				expect(result.isError).toBe(true);
				expect(textJson(result).error.statusCode).toBe(statusCode);
				expect(JSON.stringify(result)).not.toContain("private");
				expect(JSON.stringify(result)).not.toContain(secret);
			}
		},
	);
});

describe("dedicated pool discovery and permissions", () => {
	it.each([false, true])("applies readOnly=%s across gateway and flat tools", async (readOnly) => {
		const server = createServer({ mode: "both", filters: { toolsets: ["instances"], readOnly } });
		const client = await connect(server);
		try {
			const allowed = readOnly ? reads : [...reads, update];
			const flat = (await client.listTools()).tools.filter((tool) =>
				tool.name.includes("dedicated_pool"),
			);
			expect(flat.map((tool) => tool.name).sort()).toEqual(
				allowed.map((op) => `scaleway_${op}`).sort(),
			);
			const search = textJson(
				await client.callTool({
					name: "scaleway_search",
					arguments: { area: "instances", query: "dedicated pool" },
				}),
			);
			expect(search.operations.map((entry: { op: string }) => entry.op).sort()).toEqual(
				[...allowed].sort(),
			);
			for (const op of allowed) {
				const isRead = op !== update;
				expect(flat.find((tool) => tool.name === `scaleway_${op}`)?.annotations?.readOnlyHint).toBe(
					isRead,
				);
				expect(search.operations).toContainEqual(expect.objectContaining({ op, readOnly: isRead }));
			}
			const params = { ...poolInput, tags: [] };
			const denied = await client.callTool({
				name: "scaleway_read",
				arguments: { op: update, params },
			});
			expect(textJson(denied).error.type).toBe(readOnly ? "not_found" : "permission_denied");
			if (readOnly) {
				const blocked = await client.callTool({
					name: "scaleway_call",
					arguments: { op: update, params },
				});
				expect(textJson(blocked).error.type).toBe("not_found");
				expect(
					(await client.callTool({ name: `scaleway_${update}`, arguments: params })).isError,
				).toBe(true);
			}
			expect(http).not.toHaveBeenCalled();
			for (const op of reads) {
				const input = op === list ? listInput : poolInput;
				const response =
					op === list ? { dedicated_pools: [] } : op === types ? { server_types: [] } : pool;
				http.mockResolvedValueOnce(Response.json(response));
				expect(
					textJson(await client.callTool({ name: `scaleway_${op}`, arguments: input })),
				).toEqual(response);
			}
		} finally {
			await client.close();
			await server.close();
		}
	});
});
