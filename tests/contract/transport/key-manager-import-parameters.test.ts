/**
 * POST /key-manager/v1alpha1/regions/{region}/keys/{key_id}/import-parameters
 * specs/scaleway-api/key-manager/api-reference.md — Generate import parameters (#95).
 */
import { createClient, enableConsoleLogger, setLogger } from "@scaleway/sdk-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../../src/server.js";
import { resetClient } from "../../../src/shared/client.js";
import type { ToolsetConfig } from "../../../src/shared/toolsets.js";
import { handleGenerateKeyMaterialImportParameters } from "../../../src/tools/key-manager/handlers.js";
import { connect, textJson } from "../../unit/gateway/fixtures.js";

const http = vi.hoisted(() => {
	const fetch = vi.fn<(request: Request) => Promise<Response>>();
	// The SDK captures fetch during module initialization.
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const op = "key_manager_generate_key_material_import_parameters";
const tool = `scaleway_${op}`;
const keyId = "11111111-1111-4111-8111-111111111111";
const secret = "00000000-0000-4000-8000-000000000002";
const algorithms = [
	"rsa_oaep_2048_sha256",
	"rsa_oaep_3072_sha256",
	"rsa_oaep_4096_sha256",
] as const;
const params = { keyId, wrappingAlgorithm: algorithms[0] };
const response = {
	key_id: keyId,
	public_key: "cGxhY2Vob2xkZXIta2V5",
	import_token: "cGxhY2Vob2xkZXItdG9rZW4=",
};
const gatewayCall = { name: "scaleway_call", arguments: { op, params } };

beforeEach(() => {
	http.mockReset();
	vi.stubGlobal("fetch", http);
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", secret);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", keyId);
	vi.stubEnv("SCW_DEFAULT_REGION", "nl-ams");
	vi.spyOn(process.stderr, "write").mockReturnValue(true);
});

afterEach(() => {
	resetClient();
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

async function session(filters: ToolsetConfig = { toolsets: ["security"] }) {
	return connect(createServer({ mode: "both", filters }));
}

describe("Key Manager import parameters", () => {
	it("publishes the write contract on both surfaces and denies scaleway_read", async () => {
		const client = await session();
		try {
			const flat = (await client.listTools()).tools.find((item) => item.name === tool);
			expect(flat?.annotations?.readOnlyHint).toBe(false);
			const search = textJson(
				await client.callTool({
					name: "scaleway_search",
					arguments: { area: "key-manager", query: "import parameters" },
				}),
			);
			expect(search.operations).toContainEqual(expect.objectContaining({ op, readOnly: false }));
			const details = textJson(
				await client.callTool({
					name: "scaleway_describe",
					arguments: { ops: [op] },
				}),
			);
			expect(details.operations[0].inputSchema).toEqual(flat?.inputSchema);
			expect(flat?.inputSchema.additionalProperties).toBe(false);
			expect(flat?.inputSchema.properties?.wrappingAlgorithm).toMatchObject({ enum: algorithms });
			const denied = await client.callTool({ ...gatewayCall, name: "scaleway_read" });
			expect(textJson(denied).error.type).toBe("permission_denied");
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it.each([
		{ toolsets: ["key-manager"], readOnly: true },
		{ toolsets: ["key-manager"], excludeTools: [tool] },
		{ toolsets: ["compute"] },
	] satisfies ToolsetConfig[])(
		"enforces filters %j for discovery and execution",
		async (filters) => {
			const client = await session(filters);
			try {
				expect((await client.listTools()).tools.map((item) => item.name)).not.toContain(tool);
				expect(
					(await client.callTool({ name: "scaleway_describe", arguments: { ops: [op] } })).isError,
				).toBe(true);
				expect((await client.callTool(gatewayCall)).isError).toBe(true);
				expect((await client.callTool({ name: tool, arguments: params })).isError).toBe(true);
				expect(http).not.toHaveBeenCalled();
			} finally {
				await client.close();
			}
		},
	);

	it.each(algorithms)("sends one authenticated POST for %s", async (wrappingAlgorithm) => {
		const client = await session();
		try {
			const input = { keyId, wrappingAlgorithm, region: "pl-waw" };
			http.mockResolvedValueOnce(Response.json({ ...response, extra: "private" }));
			const result = await client.callTool({
				name: "scaleway_call",
				arguments: { op, params: input },
			});
			expect(textJson(result)).toEqual(response);
			expect(result.structuredContent).toEqual({ format: "json", data: response });
			expect(http).toHaveBeenCalledTimes(1);
			const [request] = http.mock.calls[0];
			expect(request.method).toBe("POST");
			expect(request.url).toBe(
				`https://api.scaleway.com/key-manager/v1alpha1/regions/pl-waw/keys/${keyId}/import-parameters`,
			);
			expect(request.headers.get("x-auth-token")).toBe(secret);
			expect(request.headers.get("content-type")).toBe("application/json");
			expect(await request.json()).toEqual({ wrapping_algorithm: wrappingAlgorithm });
			expect(JSON.stringify(vi.mocked(process.stderr.write).mock.calls)).not.toContain(
				response.import_token,
			);
			expect(JSON.stringify(vi.mocked(process.stderr.write).mock.calls)).not.toContain(
				response.public_key,
			);
		} finally {
			await client.close();
		}
	});

	it("keeps an invalid server region private on both surfaces", async () => {
		vi.stubEnv("SCW_DEFAULT_REGION", "private-region-value");
		const client = await session();
		try {
			for (const request of [gatewayCall, { name: tool, arguments: params }]) {
				const result = await client.callTool(request);
				expect(result.isError).toBe(true);
				expect(textJson(result).error).toMatchObject({
					type: "server_error",
					statusCode: 500,
					message: expect.stringContaining("SCW_DEFAULT_REGION"),
				});
				expect(JSON.stringify(result)).not.toContain("private-region-value");
			}
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it("uses the configured region for flat calls", async () => {
		const client = await session();
		try {
			http.mockResolvedValueOnce(Response.json(response));
			expect(textJson(await client.callTool({ name: tool, arguments: params }))).toEqual(response);
			expect(http.mock.calls[0][0].url).toContain("/regions/nl-ams/");
		} finally {
			await client.close();
		}
	});

	it.each([
		{ wrappingAlgorithm: "unknown_wrapping_algorithm" },
		{ wrappingAlgorithm: "rsa_oaep_1024_sha256" },
		{ wrappingAlgorithm: undefined },
		{ keyId: "invalid" },
		{ region: "it-mil" },
		{ dryRun: true },
		{ wrapping_algorithm: algorithms[2] },
	])("rejects invalid input %j before transport", async (changes) => {
		const client = await session();
		try {
			const input = { ...params, ...changes };
			expect((await client.callTool({ name: tool, arguments: input })).isError).toBe(true);
			expect(
				(await client.callTool({ name: "scaleway_call", arguments: { op, params: input } }))
					.isError,
			).toBe(true);
			expect(http).not.toHaveBeenCalled();
		} finally {
			await client.close();
		}
	});

	it("keeps successful and mismatched responses out of SDK debug logs", async () => {
		const log = vi.fn();
		setLogger({ logLevel: "debug", debug: log, info: log, warn: log, error: log });
		const client = await session();
		try {
			createClient();
			expect(log).toHaveBeenCalled();
			http.mockResolvedValueOnce(Response.json(response));
			http.mockResolvedValueOnce(Response.json({ ...response, key_id: secret }));
			expect(textJson(await client.callTool(gatewayCall))).toEqual(response);
			const rejected = await client.callTool({ name: tool, arguments: params });
			expect(textJson(rejected).error.statusCode).toBe(502);
			const output = JSON.stringify([log.mock.calls, rejected]);
			expect(output).not.toContain(response.import_token);
			expect(output).not.toContain(response.public_key);
		} finally {
			enableConsoleLogger("silent");
			await client.close();
		}
	});

	it("preserves the status of direct HTTP failures without reading the error body", async () => {
		http.mockResolvedValueOnce(Response.json(response, { status: 403 }));
		const result = await handleGenerateKeyMaterialImportParameters(params);
		expect(textJson(result).error).toMatchObject({ statusCode: 403, type: "permission_denied" });
		expect(JSON.stringify(result)).not.toContain(response.import_token);
	});

	it("rejects malformed data outside the gateway response guard", async () => {
		http.mockResolvedValueOnce(Response.json({ ...response, import_token: null }));
		const result = await handleGenerateKeyMaterialImportParameters(params);
		expect(textJson(result).error.statusCode).toBe(502);
		expect(JSON.stringify(result)).not.toContain(response.public_key);
	});

	it.each(["SCW_ACCESS_KEY", "SCW_SECRET_KEY", "SCW_DEFAULT_PROJECT_ID"])(
		"guides both surfaces when %s is missing before transport",
		async (variable) => {
			vi.stubEnv(variable, undefined);
			const client = await session();
			try {
				for (const request of [gatewayCall, { name: tool, arguments: params }]) {
					const result = await client.callTool(request);
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({
						type: "server_error",
						statusCode: 500,
						message: expect.stringContaining(variable),
					});
					const output = JSON.stringify([result, vi.mocked(process.stderr.write).mock.calls]);
					expect(output).not.toContain("environment variable is required");
					expect(output).not.toContain(secret);
				}
				expect(http).not.toHaveBeenCalled();
			} finally {
				await client.close();
			}
		},
	);

	it.each([
		[500, "connectivity"],
		[503, "service availability"],
	] as const)(
		"guides both surfaces and redacts transport failures (%i)",
		async (status, guidance) => {
			const client = await session();
			try {
				const privateDetails = JSON.stringify({ ...response, secret });
				for (const request of [gatewayCall, { name: tool, arguments: params }]) {
					if (status === 500) {
						http.mockRejectedValueOnce(new Error(privateDetails));
					} else {
						http.mockResolvedValueOnce(Response.json({ ...response, secret }, { status }));
					}
					const result = await client.callTool(request);
					expect(result.isError).toBe(true);
					expect(textJson(result).error).toMatchObject({
						type: "server_error",
						statusCode: status,
						message: expect.stringContaining(guidance),
					});
					const output = JSON.stringify([result, vi.mocked(process.stderr.write).mock.calls]);
					expect(output).not.toContain(response.public_key);
					expect(output).not.toContain(response.import_token);
					expect(output).not.toContain(secret);
				}
				expect(http).toHaveBeenCalledTimes(2);
			} finally {
				await client.close();
			}
		},
	);

	it.each([
		[400, { ...response, message: "private origin details" }, "external origin"],
		[403, { ...response, message: "private permission details" }, "IAM permissions"],
		[401, response, "credentials"],
		[404, response, "key ID and region"],
		[429, response, "Wait"],
		[200, { ...response, key_id: secret }],
		[200, { ...response, key_id: undefined }],
		[200, { ...response, public_key: "" }],
		[200, { ...response, public_key: 42 }],
		[200, { ...response, import_token: undefined }],
		[200, { ...response, import_token: "invalid!" }],
	] as const)(
		"sanitizes HTTP %i with invalid or denied response",
		async (status, body, guidance?: string) => {
			const client = await session();
			try {
				http.mockResolvedValueOnce(Response.json(body, { status }));
				const result = await client.callTool(gatewayCall);
				expect(result.isError).toBe(true);
				expect(textJson(result).error.statusCode).toBe(status === 200 ? 502 : status);
				expect(textJson(result).error.message).toContain(guidance ?? "invalid response");
				expect(textJson(result).error.message).not.toContain("private");
				const output = JSON.stringify([result, vi.mocked(process.stderr.write).mock.calls]);
				expect(output).not.toContain(response.public_key);
				expect(output).not.toContain(response.import_token);
				expect(http).toHaveBeenCalledTimes(1);
			} finally {
				await client.close();
			}
		},
	);
});
