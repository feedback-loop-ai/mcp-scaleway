/**
 * Real SDK / fake HTTP transport contracts for containers v1.
 * Official OpenAPI: https://www.scaleway.com/en/developers/api/serverless-containers/v1/schema.yml
 * Verified with @scaleway/sdk-container@2.13.1 v1 api/types/marshalling.
 * Spec: specs/scaleway-api/containers/api-reference.md
 * Regional CA: GET /containers/v1/regions/{region}/private-endpoint-ca
 * Spec: specs/scaleway-api/containers/api-reference.md#regional-private-endpoint-ca
 * Traceability: tests/parity-matrix.json#containers (one case per registered tool).
 */
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createAdvancedClient, withHTTPClient, withProfile } from "@scaleway/sdk-client";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../../src/server.js";
import { registerContainersTools } from "../../../src/tools/containers/index.js";

const { http, auth } = vi.hoisted(() => {
	// Fail closed even if client construction changes: never permit real network.
	vi.stubGlobal(
		"fetch",
		vi.fn(() => {
			throw new Error("Real network is forbidden in container contracts");
		}),
	);
	return { http: vi.fn(), auth: vi.fn() };
});
vi.mock("../../../src/shared/auth.js", () => ({ loadAuthConfig: auth }));
// Only replace client construction to inject HTTP. client.fetch, Request building,
// auth interceptors, JSON/204 parsing and .status errors are the REAL SDK.
vi.mock("../../../src/shared/client.js", () => ({
	createScalewayClient: (config: Record<string, string>) =>
		createAdvancedClient(
			withProfile(config),
			withHTTPClient(http as unknown as typeof globalThis.fetch),
		),
}));

const ID = "00000000-0000-0000-0000-000000000001";
const PROJECT = "00000000-0000-0000-0000-000000000002";
const SECRET = "00000000-0000-0000-0000-000000000000";
const BASE = "/containers/v1/regions/fr-par";
const namespace = {
	id: ID,
	name: "ns",
	project_id: PROJECT,
	status: "creating",
	secret_environment_variables: {},
	region: "fr-par",
};
const container = {
	id: ID,
	namespace_id: ID,
	name: "app",
	status: "ready",
	image: "example/app:1",
	memory_limit_bytes: 536870912,
	mvcpu_limit: 1000,
	public_endpoint: "https://example.invalid",
	https_connections_only: true,
	secret_environment_variables: {},
	region: "fr-par",
};
const trigger = {
	id: ID,
	container_id: ID,
	name: "cron",
	source_type: "cron",
	status: "ready",
	destination_config: { http_path: "/", http_method: "post" },
	cron_config: {
		schedule: "0 * * * *",
		timezone: "UTC",
		body: "{}",
		headers: { "Content-Type": "application/json" },
	},
};
const domain = { id: ID, container_id: ID, hostname: "example.invalid", status: "creating" };
interface Result {
	content: { type: string; text: string }[];
	isError?: boolean;
}
type Handler = (params: Record<string, unknown>) => Promise<Result>;
const handlers: Record<string, Handler> = {};
registerContainersTools({
	registerTool: (name: string, _config: unknown, handler: Handler) => {
		handlers[name] = handler;
	},
	tool: (name: string, _description: string, _schema: unknown, handler: Handler) => {
		handlers[name] = handler;
	},
} as unknown as McpServer);

interface Case {
	op: string;
	method: string;
	path: string;
	input: Record<string, unknown>;
	body?: Record<string, unknown>;
	query?: Record<string, string>;
	response: Record<string, unknown>;
	collection?: string;
}
// Each method + relative path below is the exact official v1 endpoint in the spec.
const caOp = "get_private_endpoint_ca";
const caId = `containers_${caOp}`;
const caTool = `scaleway_${caId}`;
const pem = readFileSync(new URL("./synthetic-ca.pem", import.meta.url));
const der = new X509Certificate(pem).raw;
const leaf = readFileSync(new URL("./synthetic-leaf.pem", import.meta.url));
const caFile = {
	name: "private-ca.pem",
	content_type: "application/x-pem-file",
	content: pem.toString("base64"),
};

const cases: Case[] = [
	{
		op: caOp,
		method: "GET",
		path: "/private-endpoint-ca",
		input: {},
		response: caFile,
	},
	{
		op: "list_namespaces",
		method: "GET",
		path: "/namespaces",
		input: { page: 2, pageSize: 1, name: "name & +", projectId: PROJECT, organizationId: ID },
		query: {
			page: "2",
			page_size: "1",
			name: "name & +",
			project_id: PROJECT,
			organization_id: ID,
		},
		response: { namespaces: [namespace], total_count: 3 },
		collection: "namespaces",
	},
	{
		op: "get_namespace",
		method: "GET",
		path: `/namespaces/${ID}`,
		input: { namespaceId: ID },
		response: namespace,
	},
	{
		op: "create_namespace",
		method: "POST",
		path: "/namespaces",
		input: {
			name: "ns",
			description: "",
			environmentVariables: { keepCamel: "yes" },
			secretEnvironmentVariables: [{ key: "SECRET_KEY", value: "fake" }],
		},
		body: {
			name: "ns",
			project_id: PROJECT,
			description: "",
			environment_variables: { keepCamel: "yes" },
			secret_environment_variables: { SECRET_KEY: "fake" },
		},
		response: namespace,
	},
	{
		op: "update_namespace",
		method: "PATCH",
		path: `/namespaces/${ID}`,
		input: {
			namespaceId: ID,
			description: "",
			environmentVariables: {},
			secretEnvironmentVariables: [],
		},
		body: { description: "", environment_variables: {}, secret_environment_variables: {} },
		response: namespace,
	},
	{
		op: "delete_namespace",
		method: "DELETE",
		path: `/namespaces/${ID}`,
		input: { namespaceId: ID },
		response: namespace,
	},
	{
		op: "list_containers",
		method: "GET",
		path: "/containers",
		input: { namespaceId: ID, name: "app & tag", page: 2, pageSize: 1 },
		query: { page: "2", page_size: "1", namespace_id: ID, name: "app & tag" },
		response: { containers: [container], total_count: 3 },
		collection: "containers",
	},
	{
		op: "get_container",
		method: "GET",
		path: `/containers/${ID}`,
		input: { containerId: ID },
		response: container,
	},
	{
		op: "create_container",
		method: "POST",
		path: "/containers",
		input: {
			namespaceId: ID,
			name: "app",
			registryImage: "example/app:1",
			port: 8080,
			minScale: 0,
			maxScale: 4,
			memoryLimit: 512,
			cpuLimit: 1000,
			timeout: "2.5s",
			privacy: "private",
			protocol: "h2c",
			httpsConnectionsOnly: true,
			description: "",
			environmentVariables: { keepCamel: "yes" },
			secretEnvironmentVariables: [{ key: "SECRET_KEY", value: "fake" }],
		},
		body: {
			namespace_id: ID,
			name: "app",
			image: "example/app:1",
			port: 8080,
			min_scale: 0,
			max_scale: 4,
			memory_limit_bytes: 536870912,
			mvcpu_limit: 1000,
			timeout: "2.5s",
			privacy: "private",
			protocol: "h2c",
			https_connections_only: true,
			description: "",
			environment_variables: { keepCamel: "yes" },
			secret_environment_variables: { SECRET_KEY: "fake" },
		},
		response: container,
	},
	{
		op: "update_container",
		method: "PATCH",
		path: `/containers/${ID}`,
		input: {
			containerId: ID,
			registryImage: "example/app:2",
			port: 8081,
			minScale: 0,
			maxScale: 2,
			memoryLimit: 256,
			cpuLimit: 500,
			timeout: "30s",
			privacy: "public",
			protocol: "http1",
			httpsConnectionsOnly: false,
			description: "changed",
			environmentVariables: {},
			secretEnvironmentVariables: [],
		},
		body: {
			image: "example/app:2",
			port: 8081,
			min_scale: 0,
			max_scale: 2,
			memory_limit_bytes: 268435456,
			mvcpu_limit: 500,
			timeout: "30s",
			privacy: "public",
			protocol: "http1",
			https_connection_only: false,
			description: "changed",
			environment_variables: {},
			secret_environment_variables: {},
		},
		response: container,
	},
	{
		op: "delete_container",
		method: "DELETE",
		path: `/containers/${ID}`,
		input: { containerId: ID },
		response: container,
	},
	{
		op: "list_crons",
		method: "GET",
		path: "/triggers",
		input: { containerId: ID, page: 2, pageSize: 1 },
		query: { page: "2", page_size: "1", container_id: ID, trigger_type: "cron" },
		response: { triggers: [trigger], total_count: 3 },
		collection: "triggers",
	},
	{
		op: "create_cron",
		method: "POST",
		path: "/triggers",
		input: {
			containerId: ID,
			name: "cron",
			schedule: "0 * * * *",
			timezone: "Europe/Paris",
			args: { nested: { keepCamel: [1, false, null] } },
		},
		body: {
			container_id: ID,
			name: "cron",
			destination_config: { http_path: "/", http_method: "post" },
			cron_config: {
				schedule: "0 * * * *",
				timezone: "Europe/Paris",
				body: '{"nested":{"keepCamel":[1,false,null]}}',
				headers: { "Content-Type": "application/json" },
			},
		},
		response: trigger,
	},
	{
		op: "update_cron",
		method: "PATCH",
		path: `/triggers/${ID}`,
		input: {
			cronId: ID,
			name: "renamed",
			schedule: "5 * * * *",
			timezone: "Europe/Paris",
			args: {},
		},
		body: {
			name: "renamed",
			cron_config: { schedule: "5 * * * *", timezone: "Europe/Paris", body: "{}" },
		},
		response: trigger,
	},
	{
		op: "delete_cron",
		method: "DELETE",
		path: `/triggers/${ID}`,
		input: { cronId: ID },
		response: trigger,
	},
	{
		op: "list_domains",
		method: "GET",
		path: "/domains",
		input: { containerId: ID, page: 2, pageSize: 1 },
		query: { page: "2", page_size: "1", container_id: ID },
		response: { domains: [domain], total_count: 3 },
		collection: "domains",
	},
	{
		op: "create_domain",
		method: "POST",
		path: "/domains",
		input: { containerId: ID, hostname: "example.invalid" },
		body: { container_id: ID, hostname: "example.invalid" },
		response: domain,
	},
	{
		op: "delete_domain",
		method: "DELETE",
		path: `/domains/${ID}`,
		input: { domainId: ID },
		response: domain,
	},
];
function invoke(op: string, input: Record<string, unknown>) {
	return handlers[`scaleway_containers_${op}`](input);
}
function parsed(result: Result) {
	return JSON.parse(result.content[0].text);
}
beforeEach(() => {
	http.mockReset();
	auth.mockReset();
	auth.mockReturnValue({
		accessKey: "SCWXXXXXXXXXXXXXXXXX",
		secretKey: SECRET,
		defaultProjectId: PROJECT,
		defaultRegion: "fr-par",
		defaultZone: "fr-par-1",
	});
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => vi.unstubAllGlobals());

describe.each(cases)("containers.$op transport contract", (testCase) => {
	it(`${testCase.method} ${BASE}${testCase.path}: exact authenticated Request and raw v1 response`, async () => {
		http.mockResolvedValueOnce(
			new Response(JSON.stringify(testCase.response), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		);
		const result = await invoke(testCase.op, testCase.input);
		expect(result.isError).toBeUndefined();
		expect(http).toHaveBeenCalledTimes(1);
		const request = http.mock.calls[0][0] as Request;
		expect(request).toBeInstanceOf(Request);
		const url = new URL(request.url);
		expect(url.origin).toBe("https://api.scaleway.com");
		expect(url.pathname).toBe(BASE + testCase.path);
		expect(Object.fromEntries(url.searchParams)).toEqual(testCase.query ?? {});
		expect(request.method).toBe(testCase.method);
		expect(request.headers.get("X-Auth-Token")).toBe(SECRET);
		if (testCase.body !== undefined) {
			expect(request.headers.get("Content-Type")).toBe("application/json");
			expect(await request.json()).toEqual(testCase.body);
		} else {
			expect(request.body).toBeNull();
			expect(request.headers.get("Content-Type")).toBeNull();
		}
		expect(parsed(result)).toEqual(
			testCase.collection
				? { items: testCase.response[testCase.collection], totalCount: 3, page: 2, pageSize: 1 }
				: testCase.response,
		);
	});
	it.each([
		[400, "invalid_input"],
		[401, "permission_denied"],
		[403, "permission_denied"],
		[404, "not_found"],
		[409, "server_error"],
		[429, "rate_limited"],
		[500, "server_error"],
	])("maps real SDK HTTP %s errors", async (status, type) => {
		http.mockResolvedValueOnce(
			new Response(JSON.stringify({ message: `contract error ${SECRET}`, type: "test" }), {
				status: Number(status),
				headers: { "Content-Type": "application/json" },
			}),
		);
		const result = await invoke(testCase.op, testCase.input);
		expect(result.isError).toBe(true);
		expect(parsed(result).error).toMatchObject({ type, statusCode: status });
		if (testCase.op === caOp) expect(JSON.stringify(result)).not.toContain(SECRET);
		expect(http).toHaveBeenCalledTimes(1);
	});
	it("stops before HTTP when credentials are missing", async () => {
		auth.mockImplementation(() => {
			throw new Error("SCW_SECRET_KEY environment variable is required");
		});
		expect((await invoke(testCase.op, testCase.input)).isError).toBe(true);
		expect(http).not.toHaveBeenCalled();
	});
	it("handles a transport rejection", async () => {
		http.mockRejectedValueOnce(new Error("connection refused"));
		expect(parsed(await invoke(testCase.op, testCase.input)).error).toMatchObject({
			type: "server_error",
			statusCode: 500,
		});
	});
	const collection = testCase.collection;
	if (testCase.op === caOp) {
		it("rejects a 204 without a file", async () => {
			http.mockResolvedValueOnce(new Response(null, { status: 204 }));
			const result = await invoke(caOp, {});
			expect(result.isError).toBe(true);
			expect(parsed(result).error.statusCode).toBe(502);
		});
	} else if (!collection) {
		it("normalizes a real empty 204 response", async () => {
			http.mockResolvedValueOnce(new Response(null, { status: 204 }));
			expect(parsed(await invoke(testCase.op, testCase.input))).toEqual({});
		});
	} else {
		it("returns an empty page with default pagination", async () => {
			http.mockResolvedValueOnce(Response.json({ [collection]: [], total_count: 0 }));
			const input = { ...testCase.input, page: undefined, pageSize: undefined };
			expect(parsed(await invoke(testCase.op, input))).toEqual({
				items: [],
				totalCount: 0,
				page: 1,
				pageSize: 50,
			});
		});
	}
});

describe("regional private endpoint CA", () => {
	it("preserves the PEM file and requests the explicit region without resource IDs", async () => {
		http.mockResolvedValueOnce(Response.json(caFile));
		const result = await invoke(caOp, { region: "nl-ams" });
		expect(http).toHaveBeenCalledTimes(1);
		expect(http.mock.calls[0][0].url).toBe(
			"https://api.scaleway.com/containers/v1/regions/nl-ams/private-endpoint-ca",
		);
		expect(Buffer.from(parsed(result).content, "base64")).toEqual(pem);
	});

	it("preserves CRLF PEM and quoted media type parameters", async () => {
		const file = {
			name: "Autorité régionale.pem",
			content_type: 'application/x-pem-file; name="Regional CA.pem"',
			content: Buffer.from(pem.toString().replaceAll("\n", "\r\n")).toString("base64"),
		};
		http.mockResolvedValueOnce(Response.json(file));
		expect(parsed(await invoke(caOp, {}))).toEqual(file);
	});

	it.each([
		{},
		{ ...caFile, name: " " },
		{ ...caFile, name: `ca.pem\0${SECRET}` },
		{ ...caFile, name: "ca\n.pem" },
		{ ...caFile, name: "ca\u007f.pem" },
		{ ...caFile, content_type: "not a media type" },
		{ ...caFile, content_type: "application/" },
		{ ...caFile, content_type: "application/pkix-cert; charset" },
		{ ...caFile, content_type: 'application/pkix-cert; charset="open' },
		{ ...caFile, content_type: null },
		{ ...caFile, content: "" },
		{ ...caFile, content: 42 },
		{ ...caFile, content: `${caFile.content}!` },
		{ ...caFile, content: "AB==" },
		{ ...caFile, content: Buffer.from(SECRET).toString("base64") },
		{ ...caFile, unexpected: SECRET },
	])("rejects malformed file %# without exposing response data", async (file) => {
		http.mockResolvedValueOnce(Response.json(file));
		const result = await invoke(caOp, {});
		expect(result.isError).toBe(true);
		expect(parsed(result).error).toMatchObject({ type: "server_error", statusCode: 502 });
		expect(JSON.stringify(result)).not.toContain(SECRET);
		expect(JSON.stringify(result)).not.toContain(caFile.content);
	});

	it.each([
		["spaces before the PEM header", Buffer.concat([Buffer.from("  "), pem])],
		["a blank line between PEM rows", Buffer.from(pem.toString().replace(/\n(.+)\n/, "\n$1\n\n"))],
		["noncanonical PEM padding", Buffer.from(pem.toString().replace("=\n", "==\n"))],
		["truncated second PEM block", Buffer.concat([pem, pem.subarray(0, 60)])],
		["second certificate", Buffer.concat([pem, pem])],
		["trailing DER byte", Buffer.concat([der, Buffer.from([0])])],
		["trailing PEM data", Buffer.concat([pem, Buffer.from(SECRET)])],
		["non-CA certificate", leaf],
	])("rejects a file with %s on both MCP surfaces", async (_, bytes) => {
		const server = createServer({ mode: "both", filters: { tools: [caId] } });
		const client = new Client({ name: "regional-ca", version: "1" });
		const [ct, st] = InMemoryTransport.createLinkedPair();
		try {
			await Promise.all([client.connect(ct), server.connect(st)]);
			const file = { ...caFile, name: SECRET, content: bytes.toString("base64") };
			for (const request of [
				{ name: "scaleway_read", arguments: { op: caId, params: {} } },
				{ name: caTool, arguments: {} },
			]) {
				http.mockResolvedValueOnce(Response.json(file));
				const result = await client.callTool(request);
				expect(result.isError).toBe(true);
				expect(JSON.parse((result.content as Result["content"])[0].text).error).toEqual({
					type: "server_error",
					statusCode: 502,
					message:
						"Invalid upstream response (invalid_body). Scaleway returned an invalid private endpoint CA file.",
				});
				expect(JSON.stringify(result)).not.toContain(SECRET);
				expect(JSON.stringify(result)).not.toContain(file.content);
			}
			expect(http).toHaveBeenCalledTimes(2);
		} finally {
			await client.close();
			await server.close();
		}
	});

	it.each([
		[403, "Check Scaleway credentials and IAM permissions for the private endpoint CA."],
		[429, "Private endpoint CA rate limit exceeded. Back off before retrying."],
		[502, "Could not retrieve the private endpoint CA."],
	])("gives safe guidance for HTTP %s", async (status, message) => {
		http.mockResolvedValueOnce(Response.json({ message: SECRET }, { status }));
		const result = await invoke(caOp, {});
		expect(parsed(result).error).toMatchObject({ statusCode: status, message });
		expect(JSON.stringify(result)).not.toContain(SECRET);
	});

	it.each([{ namespaceId: ID }, { containerId: ID }])(
		"rejects resource IDs in the registered handler",
		async (params) => {
			await expect(invoke(caOp, params)).rejects.toThrow();
			expect(http).not.toHaveBeenCalled();
		},
	);

	it("sanitizes transport exceptions", async () => {
		http.mockRejectedValueOnce(new Error(SECRET));
		const result = await invoke(caOp, {});
		expect(parsed(result).error.statusCode).toBe(500);
		expect(JSON.stringify(result)).not.toContain(SECRET);
	});

	it.each([false, true])(
		"applies read-only discovery and execution with exclusion %s",
		async (excluded) => {
			const server = createServer({
				mode: "both",
				filters: {
					toolsets: ["serverless"],
					tools: [caId, "containers_create_container", "containers_get_container"],
					readOnly: true,
					excludeTools: excluded ? [caTool] : undefined,
				},
			});
			const client = new Client({ name: "regional-ca", version: "1" });
			const [ct, st] = InMemoryTransport.createLinkedPair();
			try {
				await Promise.all([client.connect(ct), server.connect(st)]);
				const { tools } = await client.listTools();
				expect(tools.map((tool) => tool.name)).not.toContain(
					"scaleway_containers_create_container",
				);
				const flat = tools.find((tool) => tool.name === caTool);
				const search = await client.callTool({
					name: "scaleway_search",
					arguments: { area: "containers" },
				});
				const describe = await client.callTool({
					name: "scaleway_describe",
					arguments: { ops: [caId] },
				});
				const read = () =>
					client.callTool({ name: "scaleway_read", arguments: { op: caId, params: {} } });
				if (excluded) {
					expect(flat).toBeUndefined();
					expect(JSON.stringify(search)).not.toContain(caId);
					expect(describe.isError).toBe(true);
					expect((await read()).isError).toBe(true);
					expect((await client.callTool({ name: caTool, arguments: {} })).isError).toBe(true);
					expect(http).not.toHaveBeenCalled();
					return;
				}
				expect(flat).toMatchObject({
					annotations: { readOnlyHint: true, destructiveHint: false },
					inputSchema: { properties: { region: expect.any(Object) } },
				});
				expect(search.structuredContent).toMatchObject({
					data: {
						operations: expect.arrayContaining([
							expect.objectContaining({
								op: caId,
								readOnly: true,
								required: [],
								optional: ["region"],
							}),
						]),
					},
				});
				expect(describe.structuredContent).toMatchObject({
					data: {
						operations: [
							{
								tool: caTool,
								readOnly: true,
								api: "GET /containers/v1/regions/{region}/private-endpoint-ca",
							},
						],
					},
				});
				const invalid = await client.callTool({
					name: "scaleway_read",
					arguments: { op: caId, params: { region: "invalid" } },
				});
				expect(invalid.isError).toBe(true);
				expect(http).not.toHaveBeenCalled();
				const file = {
					name: "Regional CA.der",
					content_type: 'Application/pkix-cert; version="1.0"; format=DER',
					content: der.toString("base64"),
				};
				http.mockResolvedValueOnce(Response.json(file)).mockResolvedValueOnce(Response.json(file));
				const gatewayResult = await read();
				const flatResult = await client.callTool({ name: caTool, arguments: {} });
				expect(gatewayResult.structuredContent).toEqual({ format: "json", data: file });
				expect(flatResult.structuredContent).toEqual(gatewayResult.structuredContent);
				expect(flatResult.content).toEqual(gatewayResult.content);
				expect(
					Buffer.from(
						JSON.parse((gatewayResult.content as Result["content"])[0].text).content,
						"base64",
					),
				).toEqual(der);
				expect(http).toHaveBeenCalledTimes(2);
			} finally {
				await client.close();
				await server.close();
			}
		},
	);
});

describe("removed tools at the MCP protocol boundary", () => {
	it("lists only the 18 supported tools and rejects removed names without auth or HTTP", async () => {
		const server = new McpServer({ name: "containers-contract", version: "0.0.1" });
		const client = new Client({ name: "containers-test", version: "0.0.1" });
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
		registerContainersTools(server);
		try {
			await server.connect(serverTransport);
			await client.connect(clientTransport);
			const { tools } = await client.listTools();
			const names = tools.map(({ name }) => name);
			expect(names).toHaveLength(18);
			expect(names.sort()).toEqual(cases.map(({ op }) => `scaleway_containers_${op}`).sort());
			for (const op of ["deploy_container", "create_token", "delete_token", "redeploy_container"]) {
				const name = `scaleway_containers_${op}`;
				expect(names).not.toContain(name);
				const result = await client.callTool({
					name,
					arguments: { containerId: ID, tokenId: ID },
				});
				expect(result).toMatchObject({
					isError: true,
					content: [{ type: "text", text: expect.stringContaining(`Tool ${name} not found`) }],
				});
			}
			expect(http).not.toHaveBeenCalled();
			expect(auth).not.toHaveBeenCalled();
		} finally {
			await client.close();
			await server.close();
		}
	});
});

describe("containers v1 matrix endpoint traceability", () => {
	it("maps exactly the 18 supported registered tools to real v1 endpoints and contract cases", () => {
		const matrix = JSON.parse(
			readFileSync(new URL("../../parity-matrix.json", import.meta.url), "utf8"),
		).containers;
		const covered = cases.map(({ op }) => `scaleway_containers_${op}`);
		expect(cases).toHaveLength(18);
		expect(new Set(covered).size).toBe(18);
		expect(covered.sort()).toEqual(Object.keys(handlers).sort());
		expect(Object.keys(matrix).sort()).toEqual(cases.map(({ op }) => op).sort());
		for (const testCase of cases) {
			const path = testCase.path.replace(
				ID,
				testCase.path.startsWith("/namespaces/")
					? "{namespace_id}"
					: testCase.path.startsWith("/containers/")
						? "{container_id}"
						: testCase.path.startsWith("/triggers/")
							? "{trigger_id}"
							: "{domain_id}",
			);
			expect(matrix[testCase.op]).toEqual({
				api: `${testCase.method} /containers/v1/regions/{region}${path}`,
				tool: `scaleway_containers_${testCase.op}`,
				contract_test: "tests/contract/containers/containers.contract.test.ts",
			});
		}
	});
});

describe("optional fields at the real SDK transport boundary", () => {
	it.each([
		{
			op: "create_container",
			input: { namespaceId: ID, name: "app", registryImage: "example/app:1" },
			expected: { namespace_id: ID, name: "app", image: "example/app:1" },
		},
		{ op: "update_container", input: { containerId: ID }, expected: {} },
		{
			op: "create_namespace",
			input: { name: "ns", projectId: ID },
			expected: { name: "ns", project_id: ID },
		},
		{ op: "update_namespace", input: { namespaceId: ID }, expected: {} },
		{ op: "update_cron", input: { cronId: ID, name: "renamed" }, expected: { name: "renamed" } },
		{
			op: "update_cron",
			input: { cronId: ID, args: { nested: { keepCamel: [false, null] } } },
			expected: { cron_config: { body: '{"nested":{"keepCamel":[false,null]}}' } },
		},
	])("$op omits unspecified fields in serialized JSON", async ({ op, input, expected }) => {
		http.mockResolvedValueOnce(Response.json({}));
		expect((await invoke(op, input)).isError).toBeUndefined();
		expect(http).toHaveBeenCalledTimes(1);
		expect(await (http.mock.calls[0][0] as Request).json()).toEqual(expected);
	});
	it("creates a nameless legacy cron as a named v1 trigger with complete UTC JSON POST settings", async () => {
		http.mockResolvedValueOnce(Response.json(trigger));
		expect(
			(await invoke("create_cron", { containerId: ID, schedule: "0 * * * *" })).isError,
		).toBeUndefined();
		expect(http).toHaveBeenCalledTimes(1);
		expect(await (http.mock.calls[0][0] as Request).json()).toEqual({
			container_id: ID,
			name: expect.stringMatching(/^cron-[0-9a-f-]{36}$/),
			destination_config: { http_path: "/", http_method: "post" },
			cron_config: {
				schedule: "0 * * * *",
				timezone: "UTC",
				body: "{}",
				headers: { "Content-Type": "application/json" },
			},
		});
	});
	it.each([
		{
			op: "create_container",
			input: {
				namespaceId: ID,
				name: "app",
				registryImage: "example/app:1",
				httpOption: "redirected",
			},
		},
		{ op: "update_container", input: { containerId: ID, httpOption: "doNotForce" } },
		{
			op: "update_container",
			input: { containerId: ID, httpOption: "enabled", httpsConnectionsOnly: true },
		},
		{ op: "update_cron", input: { cronId: ID, containerId: PROJECT } },
	])(
		"$op rejects incompatible semantics without authenticating or sending HTTP",
		async ({ op, input }) => {
			expect((await invoke(op, input)).isError).toBe(true);
			expect(auth).not.toHaveBeenCalled();
			expect(http).not.toHaveBeenCalled();
		},
	);
});
