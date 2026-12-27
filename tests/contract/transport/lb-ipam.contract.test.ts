/**
 * specs/scaleway-api/lb/api-reference.md#failover-groups-and-public-ipam
 * tests/parity-matrix.json lb.list_failover_groups, lb.attach_ipam_ip, lb.move_regional_ipam_ip
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../../src/server.js";
import { resetClient } from "../../../src/shared/client.js";
import { IpamZone } from "../../../src/tools/lb/types.js";
import { connect, textJson } from "../../unit/gateway/fixtures.js";

const http = vi.hoisted(() => {
	const fetch = vi.fn<typeof globalThis.fetch>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const project = "00000000-0000-4000-8000-000000000001";
const ipam = "00000000-0000-4000-8000-000000000002";
const target = { zone: "nl-ams-2", lb_id: "00000000-0000-4000-8000-000000000003" };
const list = "lb_list_failover_groups";
const attach = "lb_attach_ipam_ip";
const move = "lb_move_regional_ipam_ip";
const tools: [string, ...string[]] = [list, attach, move];
const base = "https://api.scaleway.com/lb/v1/zones/nl-ams-2";
const group = { ipam_id: ipam, lbs: [{ lb_id: target.lb_id, lb_zone: target.zone, active: true }] };
const attachment = { ...target, ipam_ip_ids: [ipam, project] };
const movement = { ...target, ipam_id: ipam };

beforeEach(() => {
	http.mockReset();
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", project);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", target.lb_id);
	vi.stubEnv("SCW_DEFAULT_ZONE", "fr-par-1");
	vi.stubEnv("SCW_DEFAULT_REGION", "fr-par");
});
afterEach(() => {
	resetClient();
	vi.unstubAllEnvs();
});

async function invoke(op: string, params: Record<string, unknown>, flat = false) {
	const client = await connect(
		createServer({ mode: "both", filters: { toolsets: ["core"], tools } }),
	);
	try {
		return await client.callTool(
			flat
				? { name: `scaleway_${op}`, arguments: params }
				: { name: "scaleway_call", arguments: { op, params } },
		);
	} finally {
		await client.close();
	}
}

function rawCount(count: string) {
	return new Response(`{"failover_groups":[],"total_count":${count},"detail":"private"}`, {
		headers: { "Content-Type": "application/json" },
	});
}

function request() {
	expect(http).toHaveBeenCalledTimes(1);
	const req = new Request(...http.mock.calls[0]);
	expect(req.headers.get("x-auth-token")).toBe(project);
	return req;
}

describe("zoned LB IPAM transport", () => {
	it("GET /lb/v1/zones/{zone}/failover-groups preserves peers and the full count", async () => {
		http.mockResolvedValueOnce(Response.json({ failover_groups: [group], total_count: 9 }));
		const result = await invoke(list, {
			...target,
			project_id: project,
			ipam_id: ipam,
			order_by: "created_at_desc",
			page: 2,
			pageSize: 4,
		});
		expect(textJson(result)).toEqual({ items: [group], totalCount: 9, page: 2, pageSize: 4 });
		const req = request();
		const url = new URL(req.url);
		expect(req.method).toBe("GET");
		expect(url.origin + url.pathname).toBe(`${base}/failover-groups`);
		expect(Object.fromEntries(url.searchParams)).toEqual({
			project_id: project,
			lb_id: target.lb_id,
			ipam_id: ipam,
			order_by: "created_at_desc",
			page: "2",
			page_size: "4",
		});
	});

	it.each(IpamZone.options.flatMap((zone) => [false, true].map((flat) => ({ zone, flat }))))(
		"moves a listed IPAM address to its listed peer in $zone with flat=$flat",
		async ({ zone, flat }) => {
			const peer = { ...group.lbs[0], lb_zone: zone };
			http.mockResolvedValueOnce(
				Response.json({ failover_groups: [{ ...group, lbs: [peer] }], total_count: 1 }),
			);
			const { ipam_id, lbs } = textJson(await invoke(list, {}, flat)).items[0];
			const { lb_id, lb_zone } = lbs[0];
			http.mockResolvedValueOnce(new Response(null, { status: 204 }));
			expect(textJson(await invoke(move, { zone: lb_zone, lb_id, ipam_id }, flat))).toEqual({
				success: true,
			});
			expect(http).toHaveBeenCalledTimes(2);
			const req = new Request(...http.mock.calls[1]);
			expect(req.method).toBe("POST");
			expect(req.url).toBe(
				`https://api.scaleway.com/lb/v1/zones/${zone}/lbs/${target.lb_id}/move-regional-ipam-ip`,
			);
			expect(await req.json()).toEqual({ ipam_id: ipam });
		},
	);

	it.each([
		{ ...group, ipam_id: "ip-1" },
		{ ...group, ipam_id: `urn:uuid:${ipam}` },
		{ ...group, lbs: [{ ...group.lbs[0], lb_id: "lb-1" }] },
		{ ...group, lbs: [{ ...group.lbs[0], lb_id: `urn:uuid:${target.lb_id}` }] },
		{ ...group, lbs: [{ ...group.lbs[0], lb_zone: " " }] },
		{ ...group, lbs: [{ ...group.lbs[0], lb_zone: "fr-par-3" }] },
	])("rejects unusable failover group IDs and peer zones %j", async (invalid) => {
		for (const flat of [false, true]) {
			http.mockResolvedValueOnce(
				Response.json({ failover_groups: [group, invalid], total_count: 2 }),
			);
			const result = await invoke(list, {}, flat);
			expect(result.isError).toBe(true);
			expect(textJson(result).error).toMatchObject({
				statusCode: 502,
				message: expect.stringContaining("invalid_schema"),
			});
		}
	});

	it.each([false, true])("sends the maximum uint32 page with flat=%s", async (flat) => {
		const page = 2 ** 32 - 1;
		http.mockResolvedValueOnce(Response.json({ failover_groups: [], total_count: 7 }));
		expect(textJson(await invoke(list, { page }, flat))).toEqual({
			items: [],
			totalCount: 7,
			page,
			pageSize: 50,
		});
		expect(new URL(request().url).searchParams.get("page")).toBe(String(page));
	});

	it.each([false, true])("preserves the largest safe total count with flat=%s", async (flat) => {
		http.mockResolvedValueOnce(rawCount("9007199254740991"));
		expect(textJson(await invoke(list, {}, flat))).toEqual({
			items: [],
			totalCount: Number.MAX_SAFE_INTEGER,
			page: 1,
			pageSize: 50,
		});
		expect(http).toHaveBeenCalledTimes(1);
	});

	it.each(["9007199254740992", "9007199254740993", "18446744073709551616"])(
		"rejects unsafe raw total_count %s before pagination",
		async (count) => {
			for (const flat of [false, true]) {
				http.mockResolvedValueOnce(rawCount(count));
				const result = await invoke(list, {}, flat);
				expect(result.isError).toBe(true);
				expect(textJson(result).error.statusCode).toBe(502);
				expect(textJson(result).error.message).toContain("invalid_schema");
				expect(JSON.stringify(result)).not.toContain("private");
				expect(JSON.stringify(result)).not.toContain(count);
			}
			expect(http).toHaveBeenCalledTimes(2);
		},
	);

	it("rejects an unsupported configured default zone before HTTP", async () => {
		vi.stubEnv("SCW_DEFAULT_ZONE", "fr-par-3");
		expect(textJson(await invoke(list, {})).error.statusCode).toBe(400);
		expect(http).not.toHaveBeenCalled();
	});

	it.each([
		{ total_count: 1 },
		{ failover_groups: {}, total_count: 1 },
		{ failover_groups: [null], total_count: 1 },
		{ failover_groups: [{ ...group, lbs: [{ ...group.lbs[0], active: "yes" }] }], total_count: 1 },
		{ failover_groups: [] },
		{ failover_groups: [], total_count: -1 },
		{ failover_groups: [], total_count: 1.5 },
		{ failover_groups: [], total_count: "1" },
	])("rejects malformed group data %j", async (body) => {
		http.mockResolvedValueOnce(Response.json(body));
		const result = await invoke(list, {});
		expect(result.isError).toBe(true);
		expect(textJson(result).error.statusCode).toBe(502);
	});

	it("POST /lb/v1/zones/{zone}/lbs/{lb_id}/attach-ipam-ip sends only the address list", async () => {
		const lb = {
			id: target.lb_id,
			instances: [{ id: project, status: "ready", created_at: "2026-01-02T03:04:05Z" }],
			ip: [{ ip_address: "192.0.2.2", lb_id: null }],
			ipam_ips: [{ id: ipam, ip_address: "192.0.2.1" }],
			subscriber: null,
		};
		http.mockResolvedValueOnce(Response.json(lb));
		expect(textJson(await invoke(attach, attachment, true))).toEqual(lb);
		const req = request();
		expect(req.method).toBe("POST");
		expect(req.url).toBe(`${base}/lbs/${target.lb_id}/attach-ipam-ip`);
		expect(req.headers.get("content-type")).toBe("application/json");
		expect(await req.json()).toEqual({ ipam_ip_ids: [ipam, project] });
	});

	it.each(["unknown", "intermediate", "modern", "old"])(
		"accepts the SDK SSL compatibility level %s after attaching",
		async (level) => {
			const lb = { id: target.lb_id, ssl_compatibility_level: `ssl_compatibility_level_${level}` };
			for (const flat of [false, true]) {
				http.mockResolvedValueOnce(Response.json(lb));
				expect(textJson(await invoke(attach, attachment, flat))).toEqual(lb);
			}
			expect(http).toHaveBeenCalledTimes(2);
		},
	);

	const email_config = { email: "ops@example.com" };
	const webhook_config = { uri: "https://example.com/alerts" };

	it.each([
		{ email_config: {} },
		{ webhook_config: {} },
		{ email_config },
		{ email_config, webhook_config: null },
		{ webhook_config },
		{ webhook_config, email_config: null },
	])("accepts a subscriber with just one alert channel %j", async (subscriber) => {
		const lb = { id: target.lb_id, subscriber };
		for (const flat of [false, true]) {
			http.mockResolvedValueOnce(Response.json(lb));
			expect(textJson(await invoke(attach, attachment, flat))).toEqual(lb);
		}
		expect(http).toHaveBeenCalledTimes(2);
	});

	it.each([
		[list, {}],
		[attach, attachment],
		[move, movement],
	] as const)("identifies missing configuration before attempting %s", async (op, params) => {
		vi.stubEnv("SCW_SECRET_KEY", undefined);
		for (const flat of [false, true]) {
			const result = await invoke(op, params, flat);
			expect(textJson(result).error.message).toContain("SDK configuration");
			expect(JSON.stringify(result)).not.toContain("SCW_SECRET_KEY");
		}
		expect(http).not.toHaveBeenCalled();
	});

	it.each([
		[list, {}],
		[attach, attachment],
		[move, movement],
	] as const)("keeps transport failures private for %s without retries", async (op, params) => {
		const detail = "private-transport-diagnostic";
		for (const flat of [false, true]) {
			http.mockRejectedValueOnce(new TypeError(detail));
			const result = await invoke(op, params, flat);
			expect(result.isError).toBe(true);
			expect(textJson(result).error.statusCode).toBe(500);
			expect(JSON.stringify(result)).not.toContain(detail);
		}
		expect(http).toHaveBeenCalledTimes(2);
	});

	it.each([
		{ instances: false },
		{ instances: [{ status: false }] },
		{ ip: "bad" },
		{ ip: [{ ip_address: 42 }] },
		{ subscriber: 42 },
		{ subscriber: {} },
		{ subscriber: { email_config, webhook_config } },
		{ subscriber: { email_config: null, webhook_config: null } },
		{ subscriber: { webhook_config: { uri: false } } },
		{ ssl_compatibility_level: "modern" },
		{ subscriber: { email_config: { email: false } } },
		{ created_at: "invalid" },
		{ ssl_compatibility_level: false },
	])("rejects malformed attach LB fields %j", async (fields) => {
		for (const flat of [false, true]) {
			http.mockResolvedValueOnce(Response.json({ id: target.lb_id, ...fields }));
			const result = await invoke(attach, attachment, flat);
			expect(result.isError).toBe(true);
			expect(textJson(result).error.statusCode).toBe(502);
			expect(textJson(result).error.message).toContain("invalid_schema");
			expect(JSON.stringify(result)).not.toContain(target.lb_id);
		}
		expect(http).toHaveBeenCalledTimes(2);
	});

	it("POST /lb/v1/zones/{zone}/lbs/{lb_id}/move-regional-ipam-ip accepts empty 204", async () => {
		http.mockResolvedValueOnce(new Response(null, { status: 204 }));
		expect(textJson(await invoke(move, movement))).toEqual({ success: true });
		const req = request();
		expect(req.method).toBe("POST");
		expect(req.url).toBe(`${base}/lbs/${target.lb_id}/move-regional-ipam-ip`);
		expect(req.headers.get("content-type")).toBe("application/json");
		expect(await req.json()).toEqual({ ipam_id: ipam });
	});

	it.each([attach, move])("rejects an unexpected success payload for %s", async (op) => {
		http.mockResolvedValueOnce(Response.json({}));
		const result = await invoke(op, op === attach ? attachment : movement);
		expect(result.isError).toBe(true);
		expect(textJson(result).error.statusCode).toBe(502);
	});

	it.each([attach, move])("sanitizes conflicts for %s", async (op) => {
		http.mockResolvedValueOnce(
			Response.json({ message: "private provider details", secret: project }, { status: 409 }),
		);
		const result = await invoke(op, op === attach ? attachment : movement, op === move);
		expect(result.isError).toBe(true);
		expect(textJson(result).error.statusCode).toBe(409);
		expect(JSON.stringify(result)).not.toContain("private provider details");
		expect(JSON.stringify(result)).not.toContain(project);
	});

	it.each([
		[list, { lbId: target.lb_id }],
		[move, { ...movement, ipam_ip_ids: [ipam] }],
		[attach, { ...attachment, ipam_id: ipam }],
		[list, { page: 2 ** 32 }],
		[list, { zone: "fr-par-3" }],
		[attach, { ...attachment, zone: "fr-par-3" }],
		[move, { ...movement, zone: "fr-par-3" }],
	] as const)("rejects invalid %s inputs on both surfaces before HTTP", async (op, params) => {
		const gateway = await invoke(op, params);
		expect(gateway.isError).toBe(true);
		expect(textJson(gateway).error.statusCode).toBe(400);
		expect((await invoke(op, params, true)).isError).toBe(true);
		expect(http).not.toHaveBeenCalled();
	});

	it.each([
		[attach, { ...attachment, zone: undefined }],
		[move, { ...movement, zone: "bad" }],
		[attach, { ...attachment, lb_id: "bad" }],
		[move, { ...movement, lb_id: undefined }],
		[attach, { ...attachment, ipam_ip_ids: [] }],
		[attach, { ...attachment, ipam_ip_ids: [ipam, "bad"] }],
		[move, { ...movement, ipam_id: [ipam] }],
		[move, { ...movement, ipam_id: "bad" }],
		[list, { order_by: "name_asc" }],
		[list, { page: 0 }],
		[list, { pageSize: 101 }],
	] as const)("rejects invalid %s inputs before HTTP", async (op, params) => {
		const result = await invoke(op, params);
		expect(result.isError).toBe(true);
		expect(textJson(result).error.statusCode).toBe(400);
		expect(http).not.toHaveBeenCalled();
	});
});

describe("LB IPAM discovery and permissions", () => {
	it("limits the LB scope and honors explicit exclusions", async () => {
		const client = await connect(
			createServer({ mode: "both", filters: { toolsets: ["lb"], excludeTools: [move] } }),
		);
		try {
			const names = (await client.listTools()).tools.map((t) => t.name);
			expect(names).toContain(`scaleway_${list}`);
			expect(names).toContain(`scaleway_${attach}`);
			expect(names).not.toContain(`scaleway_${move}`);
			expect(names).not.toContain("scaleway_instances_list_servers");
			const result = await client.callTool({
				name: "scaleway_describe",
				arguments: { ops: [move] },
			});
			expect(result.isError).toBe(true);
		} finally {
			await client.close();
		}
	});

	it.each([false, true])(
		"filters gateway and flat discovery with readOnly=%s",
		async (readOnly) => {
			const client = await connect(
				createServer({ mode: "both", filters: { toolsets: ["core"], tools, readOnly } }),
			);
			try {
				const allowed = readOnly ? [list] : tools;
				const flat = (await client.listTools()).tools.filter((t) =>
					t.name.startsWith("scaleway_lb_"),
				);
				expect(flat.map((t) => t.name).sort()).toEqual(
					allowed.map((op) => `scaleway_${op}`).sort(),
				);
				for (const tool of flat)
					expect(tool.annotations?.readOnlyHint).toBe(tool.name === `scaleway_${list}`);
				const search = textJson(
					await client.callTool({ name: "scaleway_search", arguments: { area: "lb" } }),
				);
				expect(search.operations.map((entry: { op: string }) => entry.op).sort()).toEqual(
					[...allowed].sort(),
				);
				const described = textJson(
					await client.callTool({ name: "scaleway_describe", arguments: { ops: allowed } }),
				);
				expect(described.operations).toHaveLength(allowed.length);
				for (const op of described.operations) {
					const tool = flat.find((t) => t.name === op.tool);
					expect(tool?.inputSchema).toEqual(op.inputSchema);
					expect(op.inputSchema.additionalProperties).toBe(false);
					expect(op.inputSchema.properties.zone.enum).toEqual([
						"fr-par-1",
						"fr-par-2",
						"nl-ams-1",
						"nl-ams-2",
						"nl-ams-3",
						"pl-waw-1",
						"pl-waw-2",
						"pl-waw-3",
					]);
				}
				for (const op of [attach, move]) {
					const result = await client.callTool({
						name: readOnly ? "scaleway_call" : "scaleway_read",
						arguments: { op, params: op === attach ? attachment : movement },
					});
					expect(result.isError).toBe(true);
					expect(textJson(result).error.statusCode).toBe(readOnly ? 404 : 403);
				}
				expect(http).not.toHaveBeenCalled();
			} finally {
				await client.close();
			}
		},
	);
});
