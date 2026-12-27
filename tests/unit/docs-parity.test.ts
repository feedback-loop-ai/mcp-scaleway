/**
 * Documentation parity (feature 060 SC-006 / FR-015): the parity matrix, the generated
 * runtime metadata, README's operation reference and the user-facing counts must agree.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import metadata from "../../src/gateway/operations.json";
import unavailable from "../../src/shared/unavailable-operations.json";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const matrix = JSON.parse(readFileSync(resolve(root, "tests/parity-matrix.json"), "utf8"));
const readme = readFileSync(resolve(root, "README.md"), "utf8");
const claude = readFileSync(resolve(root, "CLAUDE.md"), "utf8");

const matrixTools = new Set<string>();
for (const [area, ops] of Object.entries<Record<string, { tool: string }>>(matrix)) {
	if (area === "meta") continue;
	for (const entry of Object.values(ops)) matrixTools.add(entry.tool);
}
const gatewayTools = new Set(
	[
		...(matrix.meta.gateway_tools as Array<{ tool: string }>),
		...(matrix.meta.optional_gateway_tools as Array<{ tool: string }>),
	].map((t) => t.tool),
);
const documented = new Set(
	readme.match(/`(scaleway_[a-z0-9_]+)`/g)?.map((m) => m.slice(1, -1)) ?? [],
);

describe("documentation parity", () => {
	it("README documents every operation in the parity matrix", () => {
		const missing = [...matrixTools].filter((t) => !documented.has(t));
		expect(missing, `operations missing from README: ${missing.join(", ")}`).toEqual([]);
	});
	it("README documents no operation that is not in the matrix (except the gateway tools)", () => {
		const stale = [...documented].filter((t) => !matrixTools.has(t) && !gatewayTools.has(t));
		expect(stale, `stale README entries: ${stale.join(", ")}`).toEqual([]);
	});
	it("generated runtime metadata matches the matrix exactly", () => {
		expect(metadata.map((m) => m.tool).sort()).toEqual([...matrixTools].sort());
	});
	it("user-facing operation counts match the matrix", () => {
		const callable = [...matrixTools].filter((tool) => !Object.hasOwn(unavailable, tool));
		const unreleased = readFileSync(resolve(root, "CHANGELOG.md"), "utf8").split(/^## /m)[1];
		const excluded = Object.keys(unavailable);
		expect(excluded).toHaveLength(6);
		for (const tool of excluded) expect(matrixTools.has(tool)).toBe(true);
		for (const source of [readme, claude, unreleased]) {
			const doc = source.replace(/\s+/g, " ");
			expect(doc).toContain(`${matrixTools.size} operations`);
			expect(doc).toContain(`${callable.length} callable operations`);
			expect(doc).toContain("six unavailable legacy IDs");

			// A second, stale total can coexist with the expected counts.
			for (const [, total] of doc.matchAll(
				/\bcatalog (?:now )?(?:has|contains|includes) (\d+) (?:operations|entries)\b/gi,
			)) {
				expect(Number(total)).toBe(matrixTools.size);
			}
			for (const [, count] of doc.matchAll(
				/\b(\d+) (?:callable|supported|available) operations\b/g,
			)) {
				expect(Number(count)).toBe(callable.length);
			}
		}
	});
	it("keeps service reference totals in sync", () => {
		for (const area of ["mailbox", "instances"]) {
			const count = metadata.filter(
				(op) => op.area === area && !Object.hasOwn(unavailable, op.tool),
			).length;
			const reference = readFileSync(
				resolve(root, "specs/scaleway-api", area, "api-reference.md"),
				"utf8",
			);
			expect(reference).toContain(
				area === "mailbox"
					? `Mailbox has ${count} callable operations`
					: `Instances supports ${count} operations`,
			);
		}
	});
	it("matches each documented service count to its own catalog entries", () => {
		const areas = new Set(metadata.map((op) => op.area));
		const tables = [...readme.matchAll(/<details>([\s\S]*?)<\/details>/g)];
		expect(tables).toHaveLength(areas.size);
		for (const [, section] of tables) {
			const tools = [...section.matchAll(/^\| `(scaleway_[a-z0-9_]+)` \|/gm)].map((m) => m[1]);
			const area = metadata.find((op) => op.tool === tools[0])?.area;
			expect(area).toBeDefined();
			if (area) expect(areas.delete(area)).toBe(true);
			const expected = metadata.filter((op) => op.area === area).map((op) => op.tool);
			expect(tools.sort()).toEqual(expected.sort());
			const callable = tools.filter((tool) => !Object.hasOwn(unavailable, tool));
			const count =
				callable.length === tools.length
					? `${tools.length} tools`
					: `${tools.length} catalog entries, ${callable.length} callable`;
			expect(section).toContain(`</strong> (${count})`);
		}
	});
});
