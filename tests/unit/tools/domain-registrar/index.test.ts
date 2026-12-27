import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it } from "vitest";
import { registerDomainRegistrarTools } from "../../../../src/tools/domain-registrar/index.js";
import { recordTools } from "../../../helpers/record-tools.js";

describe("registerDomainRegistrarTools", () => {
	it("registers without error", () => {
		const server = new McpServer({ name: "test", version: "0.0.1" });
		expect(() => registerDomainRegistrarTools(server)).not.toThrow();
	});

	const registrations = () => recordTools(registerDomainRegistrarTools);

	it("registers all 15 domain registrar tools", () => {
		expect(registrations()).toHaveLength(15);
	});

	it("registers tools with correct names", () => {
		const registeredNames = registrations().map(({ name }) => name);
		expect(registeredNames).toContain("scaleway_domain_registrar_list_domains");
		expect(registeredNames).toContain("scaleway_domain_registrar_get_domain");
		expect(registeredNames).toContain("scaleway_domain_registrar_register_domain");
		expect(registeredNames).toContain("scaleway_domain_registrar_renew_domain");
		expect(registeredNames).toContain("scaleway_domain_registrar_transfer_domain");
		expect(registeredNames).toContain("scaleway_domain_registrar_update_domain");
		expect(registeredNames).toContain("scaleway_domain_registrar_enable_auto_renew");
		expect(registeredNames).toContain("scaleway_domain_registrar_disable_auto_renew");
		expect(registeredNames).toContain("scaleway_domain_registrar_check_domain_availability");
		expect(registeredNames).toContain("scaleway_domain_registrar_list_contacts");
		expect(registeredNames).toContain("scaleway_domain_registrar_get_contact");
		expect(registeredNames).toContain("scaleway_domain_registrar_update_contact");
		expect(registeredNames).toContain("scaleway_domain_registrar_create_contact");
		expect(registeredNames).toContain("scaleway_domain_registrar_list_tlds");
		expect(registeredNames).toContain("scaleway_domain_registrar_get_tld");
	});

	it("registers tools with descriptions", () => {
		for (const { description } of registrations()) {
			expect(description).toBeTruthy();
			expect(typeof description).toBe("string");
			expect(description.length).toBeGreaterThan(10);
		}
	});
});
