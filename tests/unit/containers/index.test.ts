import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import { registerContainersTools } from "../../../src/tools/containers/index.js";

vi.mock("../../../src/shared/auth.js", () => ({
	loadAuthConfig: () => ({
		accessKey: "SCWXXXXXXXXXXXXXXXXX",
		secretKey: "00000000-0000-0000-0000-000000000000",
		defaultProjectId: "00000000-0000-0000-0000-000000000001",
		defaultRegion: "fr-par",
		defaultZone: "fr-par-1",
	}),
}));

// Registration never issues a request; provide the same `{ fetch }` client shape
// the handlers rely on so an accidental call fails loudly instead of hitting the network.
vi.mock("../../../src/shared/client.js", () => ({
	createScalewayClient: vi.fn(() => ({ fetch: vi.fn() })),
}));

const EXPECTED_TOOLS = [
	"scaleway_containers_get_private_endpoint_ca",
	"scaleway_containers_list_namespaces",
	"scaleway_containers_get_namespace",
	"scaleway_containers_create_namespace",
	"scaleway_containers_update_namespace",
	"scaleway_containers_delete_namespace",
	"scaleway_containers_list_containers",
	"scaleway_containers_get_container",
	"scaleway_containers_create_container",
	"scaleway_containers_update_container",
	"scaleway_containers_delete_container",
	"scaleway_containers_list_crons",
	"scaleway_containers_create_cron",
	"scaleway_containers_update_cron",
	"scaleway_containers_delete_cron",
	"scaleway_containers_list_domains",
	"scaleway_containers_create_domain",
	"scaleway_containers_delete_domain",
];

function registrations() {
	const server = new McpServer({ name: "test", version: "0.0.1" });
	const tool = vi.spyOn(server, "tool");
	const register = vi.spyOn(server, "registerTool");
	registerContainersTools(server);
	const configured: [string, { description?: string; inputSchema?: unknown }, unknown][] =
		register.mock.calls;
	return [
		...configured.map(([name, config, handler], i) => ({
			name,
			description: config.description,
			schema: config.inputSchema,
			handler,
			order: register.mock.invocationCallOrder[i],
		})),
		...tool.mock.calls.map(([name, description, schema, handler], i) => ({
			name,
			description,
			schema,
			handler,
			order: tool.mock.invocationCallOrder[i],
		})),
	].sort((a, b) => a.order - b.order);
}

describe("containers/index", () => {
	it("registers exactly the 18 supported container tools", () => {
		const registeredNames = registrations().map(({ name }) => name);
		expect(registeredNames).toEqual(EXPECTED_TOOLS);
		for (const op of ["deploy_container", "create_token", "delete_token", "redeploy_container"]) {
			expect(registeredNames).not.toContain(`scaleway_containers_${op}`);
		}
	});

	it("registers tools with descriptions", () => {
		for (const { description } of registrations()) {
			expect(description?.length).toBeGreaterThan(10);
		}
	});

	it("registers tools with schemas and handlers", () => {
		for (const { schema, handler } of registrations()) {
			expect(schema).toBeDefined();
			expect(typeof handler).toBe("function");
		}
	});
});
