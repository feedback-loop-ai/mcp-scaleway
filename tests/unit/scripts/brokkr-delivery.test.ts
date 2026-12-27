import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Keep these checks independent of a local Brokkr installation or provider account.
const config = (path: string) =>
	JSON.parse(readFileSync(new URL(`../../../.brokkr/${path}.json`, import.meta.url), "utf8"));
const project = config("bundle");
const recipe = config("recipes/delivery-codex/bundle");
const codex = config("adapters/codex");

describe("Codex-only Brokkr delivery", () => {
	it("uses only Codex models, including every fallback and trusted reviewer", () => {
		expect(codex.provider).toBe("codex");
		for (const phase of ["intake", "implement", "review"]) {
			const agent = config(`agents/${recipe.seats[phase].agent}`);
			expect(agent.models.length).toBeGreaterThan(0);
			for (const model of agent.models) {
				expect(Object.hasOwn(codex.models, model)).toBe(true);
				if (phase === "review") expect(codex.judges).toContain(model);
			}
			expect(agent.hands).toMatchObject({ kind: "workspace", network: false });
			if (phase === "review") expect(agent.access).toBe("read-only");
		}
	});

	it("changes only model assignments and delegates the two script gates to the project", () => {
		expect(recipe.protected_phase).toBe("review");
		expect(config("recipes/delivery-codex/policy")).toEqual(config("policy"));
		expect(Object.keys(recipe.seats).sort()).toEqual(Object.keys(project.seats).sort());
		for (const phase of ["verify", "ship"]) {
			expect(recipe.seats[phase]).toEqual({ ...project.seats[phase], from: "folder" });
		}
		for (const phase of ["intake", "implement", "review"]) {
			expect(recipe.seats[phase]).toEqual({
				...project.seats[phase],
				agent: `${project.seats[phase].agent}-codex`,
			});
		}
	});
});
