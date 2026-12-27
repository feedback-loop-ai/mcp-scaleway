/**
 * specs/scaleway-api/file-storage/api-reference.md#snapshots
 * GET, POST /file/v1alpha1/regions/{region}/snapshots
 * GET, PATCH, DELETE /file/v1alpha1/regions/{region}/snapshots/{snapshot_id}
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../../src/server.js";
import { resetClient } from "../../../src/shared/client.js";
import {
	ListSnapshotsResponse,
	Snapshot,
	SnapshotStatus,
} from "../../../src/tools/file-storage/types.js";

const { fetchMock } = vi.hoisted(() => {
	const fetchMock = vi.fn<typeof fetch>();
	vi.stubGlobal("fetch", fetchMock);
	return { fetchMock };
});

const project = "00000000-0000-4000-8000-000000000001";
const organization = "00000000-0000-4000-8000-000000000002";
const filesystemId = "00000000-0000-4000-8000-000000000003";
const snapshotId = "00000000-0000-4000-8000-000000000004";
const secret = "00000000-0000-4000-8000-000000000005";
const region = "fr-par";
const collection = `https://api.scaleway.com/file/v1alpha1/regions/${region}/snapshots`;
const member = `${collection}/${snapshotId}`;
const target = { region, snapshotId };
const snapshot = {
	id: snapshotId,
	name: "daily",
	parent_filesystem: { id: filesystemId, name: "data" },
	size: 25000000000,
	status: "available",
	project_id: project,
	organization_id: organization,
	tags: ["backup"],
	created_at: "2026-12-25T12:00:00Z",
	updated_at: null,
	region,
	srn: `srn://file.snapshot/regions/${region}/snapshots/${snapshotId}`,
};
const reads = ["file_storage_get_snapshot", "file_storage_list_snapshots"];
const writes = [
	"file_storage_create_snapshot",
	"file_storage_update_snapshot",
	"file_storage_delete_snapshot",
];

let client: Client;
let server: ReturnType<typeof createServer>;
let requests: Request[];
let response: Response;

async function connect(readOnly = false) {
	const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
	server = createServer({ mode: "both", filters: { toolsets: ["file-storage"], readOnly } });
	client = new Client({ name: "snapshots", version: "1" });
	await server.connect(serverSide);
	await client.connect(clientSide);
}

beforeEach(() => {
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", secret);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", project);
	vi.stubEnv("SCW_DEFAULT_ORGANIZATION_ID", organization);
	requests = [];
	response = Response.json(snapshot);
	fetchMock.mockReset().mockImplementation(async (input, init) => {
		requests.push(new Request(input, init));
		return response;
	});
});

afterEach(async () => {
	await client.close();
	await server.close();
	resetClient();
	vi.unstubAllEnvs();
});

async function invoke(name: string, args: Record<string, unknown>) {
	const result = await client.callTool({ name, arguments: args });
	return result.structuredContent as { data: unknown };
}

function setResponse(value: Response) {
	response = value;
}

async function request(method: string, url: string, body?: object) {
	expect(requests).toHaveLength(1);
	const [sent] = requests;
	expect(sent.method).toBe(method);
	expect(sent.headers.get("x-auth-token")).toBe(secret);
	expect(sent.url.split("?")[0]).toBe(url);
	if (body) {
		expect(sent.headers.get("content-type")).toContain("application/json");
		expect(await sent.json()).toEqual(body);
	} else {
		expect(await sent.text()).toBe("");
	}
	return new URL(sent.url).searchParams;
}

describe("regional File Storage snapshots", () => {
	it("discovers all five operations and marks deletion destructive", async () => {
		await connect();
		const { tools } = await client.listTools();
		const ids = [...reads, ...writes];
		for (const op of ids) {
			expect(tools.find((t) => t.name === `scaleway_${op}`)?.annotations).toMatchObject({
				readOnlyHint: reads.includes(op),
				destructiveHint: writes.includes(op),
			});
		}
		const { data } = await invoke("scaleway_search", { area: "file-storage", query: "snapshot" });
		expect(data).toMatchObject({
			total: 5,
			operations: expect.arrayContaining(ids.map((op) => expect.objectContaining({ op }))),
		});
		const described = await invoke("scaleway_describe", { ops: ids });
		expect(described.data).toMatchObject({
			operations: ids.map((op) => ({ op, readOnly: reads.includes(op) })),
		});
		for (const op of writes) {
			const denied = await invoke("scaleway_read", { op });
			expect(denied.data).toMatchObject({ error: { type: "permission_denied" } });
		}
		expect(requests).toHaveLength(0);
	});

	it("filters writes from both discovery surfaces and blocks execution in read-only mode", async () => {
		await connect(true);
		const { tools } = await client.listTools();
		const { data } = await invoke("scaleway_search", { area: "file-storage", query: "snapshot" });
		expect(data).toMatchObject({ total: 2, operations: reads.map((op) => ({ op })) });
		for (const op of writes) {
			expect(tools.map((t) => t.name)).not.toContain(`scaleway_${op}`);
			expect((await invoke("scaleway_call", { op })).data).toMatchObject({
				error: { type: "not_found" },
			});
		}
		expect(requests).toHaveLength(0);
	});

	it("lists a page with repeated filters and preserves the upstream total", async () => {
		await connect();
		const response = { snapshots: [snapshot], total_count: 21 };
		setResponse(Response.json(response));
		const params = {
			region,
			filesystemId,
			projectId: secret,
			snapshotIds: [snapshotId, filesystemId],
			name: "daily + weekly",
			tags: ["backup", "prod"],
			orderBy: "name_desc",
			page: 2,
			pageSize: 10,
		};
		const { data } = await invoke("scaleway_read", { op: reads[1], params });
		expect(ListSnapshotsResponse.parse(response)).toEqual(response);
		expect(data).toEqual({ items: [snapshot], totalCount: 21, page: 2, pageSize: 10 });
		const query = await request("GET", collection);
		expect([...query].sort()).toEqual(
			[
				["filesystem_id", filesystemId],
				["project_id", secret],
				["snapshot_ids", snapshotId],
				["snapshot_ids", filesystemId],
				["name", params.name],
				["tags", "backup"],
				["tags", "prod"],
				["order_by", "name_desc"],
				["page", "2"],
				["page_size", "10"],
			].sort(),
		);
	});

	it.each([
		[{}, "project_id", project],
		[{ organizationId: organization }, "organization_id", organization],
	] as const)("resolves a single list scope for %j", async (params, key, value) => {
		await connect();
		setResponse(Response.json({ snapshots: [], total_count: 0 }));
		const { data } = await invoke("scaleway_file_storage_list_snapshots", { region, ...params });
		expect(data).toEqual({ items: [], totalCount: 0, page: 1, pageSize: 50 });
		const query = await request("GET", collection);
		expect(Object.fromEntries(query)).toEqual({ [key]: value, page: "1", page_size: "50" });
	});

	it("sends the largest signed 32-bit page through flat mode", async () => {
		await connect();
		setResponse(Response.json({ snapshots: [], total_count: 0 }));
		const page = 2147483647;
		const { data } = await invoke("scaleway_file_storage_list_snapshots", { region, page });
		expect(data).toMatchObject({ page, pageSize: 50 });
		expect((await request("GET", collection)).get("page")).toBe(String(page));
	});

	it.each([{ name: "" }, { tags: [""] }, { tags: ["backup", ""] }])(
		"rejects empty list filter strings before dispatch on both surfaces: %j",
		async (filter) => {
			await connect();
			const params = { region, ...filter };
			expect((await invoke("scaleway_read", { op: reads[1], params })).data).toMatchObject({
				error: { type: "invalid_input" },
			});
			expect(
				await client.callTool({
					name: "scaleway_file_storage_list_snapshots",
					arguments: params,
				}),
			).toMatchObject({ isError: true });
			expect(fetchMock).not.toHaveBeenCalled();
		},
	);

	it.each([
		{ op: writes[0], params: { region, filesystemId, name: "daily", project_id: organization } },
		{ op: writes[1], params: { ...target, name: "renamed", tag: "backup" } },
		{ op: writes[2], params: { ...target, dryRun: true } },
	])("rejects unknown $op arguments on both surfaces before dispatch", async ({ op, params }) => {
		await connect();
		const flat = await client.callTool({ name: `scaleway_${op}`, arguments: params });
		const gateway = await invoke("scaleway_call", { op, params });
		expect(fetchMock).not.toHaveBeenCalled();
		expect(flat.isError).toBe(true);
		expect(gateway.data).toMatchObject({ error: { type: "invalid_input" } });
	});

	it("rejects conflicting scopes, bad IDs, invalid pagination and empty patches locally", async () => {
		await connect();
		for (const params of [
			{ region, projectId: project, organizationId: organization },
			{ region, snapshotIds: ["invalid"] },
			{ region, pageSize: 101 },
			{ region, page: 2147483648 },
			{ region: "nl-ams" },
			{ region, orderBy: "bad" },
		]) {
			expect((await invoke("scaleway_read", { op: reads[1], params })).data).toMatchObject({
				error: { type: "invalid_input" },
			});
		}
		expect(
			await client.callTool({
				name: "scaleway_file_storage_list_snapshots",
				arguments: { region, page: 2147483648 },
			}),
		).toMatchObject({ isError: true });
		expect((await invoke("scaleway_call", { op: writes[1], params: target })).data).toMatchObject({
			error: { type: "invalid_input" },
		});
		expect((await invoke("scaleway_file_storage_update_snapshot", target)).data).toMatchObject({
			error: { type: "invalid_input" },
		});
		expect(requests).toHaveLength(0);
	});

	it.each([
		[
			{ projectId: organization, tags: ["backup"] },
			{ project_id: organization, tags: ["backup"] },
		],
		[{}, { project_id: project }],
	])("creates with %j and returns the creating state", async (input, body) => {
		await connect();
		const creating = { ...snapshot, status: "creating" };
		setResponse(Response.json(creating));
		const { data } = await invoke("scaleway_call", {
			op: writes[0],
			params: { region, filesystemId, name: "daily", ...input },
		});
		expect(data).toEqual(creating);
		await request("POST", collection, { filesystem_id: filesystemId, name: "daily", ...body });
	});

	it("gets a snapshot with a deleted parent and preserves nullable fields", async () => {
		await connect();
		const detached = { ...snapshot, parent_filesystem: null, size: null, status: "cloning" };
		setResponse(Response.json(detached));
		expect((await invoke("scaleway_file_storage_get_snapshot", target)).data).toEqual(detached);
		await request("GET", member);
	});

	it.each([{ name: "renamed" }, { tags: [] }, { name: "renamed", tags: ["weekly"] }])(
		"patches only %j",
		async (patch) => {
			await connect();
			const updated = { ...snapshot, ...patch };
			setResponse(Response.json(updated));
			expect(
				(await invoke("scaleway_file_storage_update_snapshot", { ...target, ...patch })).data,
			).toEqual(updated);
			await request("PATCH", member, patch);
			requests = [];
			setResponse(Response.json(updated));
			const { data } = await invoke("scaleway_call", {
				op: writes[1],
				params: { ...target, ...patch },
			});
			expect(data).toEqual(updated);
			await request("PATCH", member, patch);
		},
	);

	it("returns the deleting snapshot without polling", async () => {
		await connect();
		const deleting = { ...snapshot, status: "deleting" };
		setResponse(Response.json(deleting));
		expect((await invoke("scaleway_call", { op: writes[2], params: target })).data).toEqual(
			deleting,
		);
		await request("DELETE", member);
	});

	it("maps a failed deletion without leaking provider details", async () => {
		await connect();
		setResponse(Response.json({ message: "private details" }, { status: 403 }));
		const result = await invoke("scaleway_file_storage_delete_snapshot", target);
		expect(result.data).toMatchObject({ error: { type: "permission_denied", statusCode: 403 } });
		expect(JSON.stringify(result)).not.toContain("private details");
		await request("DELETE", member);
	});

	it("keeps invalid SDK credentials out of read-only gateway and flat results", async () => {
		vi.stubEnv("SCW_SECRET_KEY", `${secret}\n`);
		await connect(true);
		for (const result of [
			await client.callTool({
				name: "scaleway_read",
				arguments: { op: reads[1], params: { region } },
			}),
			await client.callTool({
				name: "scaleway_file_storage_list_snapshots",
				arguments: { region },
			}),
		]) {
			expect(result.isError).toBe(true);
			expect(result.structuredContent).toMatchObject({
				data: {
					error: {
						type: "server_error",
						statusCode: 500,
						message: expect.stringContaining("Check the server's SDK configuration"),
					},
				},
			});
			expect(JSON.stringify(result.content)).toContain("Check the server's SDK configuration");
			expect(JSON.stringify(result)).not.toContain(secret);
		}
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("sanitizes unexpected transport exceptions on both surfaces", async () => {
		await connect();
		fetchMock.mockRejectedValue(new Error(`Transport failed with ${secret}`));
		for (const result of [
			await client.callTool({ name: "scaleway_read", arguments: { op: reads[0], params: target } }),
			await client.callTool({ name: "scaleway_file_storage_get_snapshot", arguments: target }),
		]) {
			expect(result.isError).toBe(true);
			expect(JSON.stringify(result)).toContain(
				"Check the region, scope, permissions and connection",
			);
			expect(JSON.stringify(result)).not.toContain(secret);
		}
	});

	it("warns about an uncertain write after POST dispatch on both surfaces", async () => {
		await connect();
		fetchMock.mockImplementation(async (input, init) => {
			requests.push(new Request(input, init));
			throw new Error(`Lost response for ${secret}`);
		});
		const params = { region, filesystemId, name: "daily" };
		for (const result of [
			await client.callTool({ name: "scaleway_call", arguments: { op: writes[0], params } }),
			await client.callTool({ name: "scaleway_file_storage_create_snapshot", arguments: params }),
		]) {
			expect(result.isError).toBe(true);
			const guidance = "Check the snapshot state before retrying";
			expect(result.structuredContent).toMatchObject({
				data: {
					error: {
						type: "server_error",
						statusCode: 500,
						message: expect.stringContaining(guidance),
					},
				},
			});
			expect(JSON.stringify(result.content)).toContain(guidance);
			expect(JSON.stringify(result)).not.toContain(secret);
		}
		expect(requests.map((request) => request.method)).toEqual(["POST", "POST"]);
	});

	it.each([
		{ id: "invalid" },
		{ parent_filesystem: { ...snapshot.parent_filesystem, id: "invalid" } },
		{ project_id: "invalid" },
		{ organization_id: "invalid" },
	])("rejects malformed response IDs in get and list: %j", async (fields) => {
		await connect();
		const invalid = { ...snapshot, ...fields };
		setResponse(Response.json(invalid));
		expect((await invoke("scaleway_file_storage_get_snapshot", target)).data).toMatchObject({
			error: { statusCode: 502 },
		});
		setResponse(Response.json({ snapshots: [snapshot, invalid], total_count: 2 }));
		expect(
			(await invoke("scaleway_read", { op: reads[1], params: { region } })).data,
		).toMatchObject({
			error: { statusCode: 502 },
		});
	});

	it("accepts all documented lifecycle states and rejects an unknown wire value", async () => {
		await connect();
		expect(SnapshotStatus.options).toEqual([
			"unknown_status",
			"available",
			"error",
			"creating",
			"deleting",
			"deleted",
			"locked",
			"cloning",
		]);
		for (const status of SnapshotStatus.options) {
			const current = { ...snapshot, status };
			setResponse(Response.json(current));
			expect((await invoke("scaleway_file_storage_get_snapshot", target)).data).toEqual(
				Snapshot.parse(current),
			);
		}
		setResponse(Response.json({ ...snapshot, status: "unexpected" }));
		expect((await invoke("scaleway_file_storage_get_snapshot", target)).data).toMatchObject({
			error: { statusCode: 502 },
		});
	});
});
