/**
 * Constitution I: tool descriptions MUST include usage examples.
 * These legacy inline examples are retained and validated. Whole-catalog generated
 * examples (issue #59) are independently gated by tests/unit/shared/examples.test.ts.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it } from "vitest";
import { registerAutoscalingTools } from "../../../src/tools/autoscaling/index.js";
import { registerCockpitTools } from "../../../src/tools/cockpit/index.js";
import { registerContainersTools } from "../../../src/tools/containers/index.js";
import { recordTools } from "../../helpers/record-tools.js";

const EXAMPLE = /\. Example: \{[^}]*\}/;

function descriptionsOf(register: (server: McpServer) => void): Map<string, string> {
	return new Map(recordTools(register).map(({ name, description }) => [name, description]));
}

describe("usage examples in tool descriptions", () => {
	it.each([
		["autoscaling", registerAutoscalingTools, 16],
		["containers", registerContainersTools, 18],
	] as const)("%s: every description carries an example", (_area, register, count) => {
		const descriptions = descriptionsOf(register);
		expect(descriptions.size).toBe(count);
		for (const [name, description] of descriptions) {
			expect(description, name).toMatch(EXAMPLE);
		}
	});

	it("cockpit: every deprecated description carries an example", () => {
		const deprecated = [...descriptionsOf(registerCockpitTools)].filter(([, d]) =>
			d.includes("(deprecated upstream)"),
		);
		expect(deprecated).toHaveLength(6);
		for (const [name, description] of deprecated) {
			expect(description, name).toMatch(EXAMPLE);
		}
	});
});

describe("examples validate against the registered contract", () => {
	it.each([registerAutoscalingTools, registerContainersTools, registerCockpitTools])(
		"validates required fields and rejects invented keys",
		(register) => {
			for (const { name, description, schema } of recordTools(register)) {
				const marker = ". Example: ";
				if (!description.includes(marker)) continue;
				// Parse the deliberately restricted object-literal examples as JSON, never eval.
				const source = description.slice(description.indexOf(marker) + marker.length);
				const json = source.replace(/'/g, '"').replace(/([{,]\s*)([a-zA-Z_$][\w$]*):/g, '$1"$2":');
				const args = JSON.parse(json);
				const result = schema.strict().safeParse(args);
				expect(result.success, name).toBe(true);
			}
		},
	);
});
