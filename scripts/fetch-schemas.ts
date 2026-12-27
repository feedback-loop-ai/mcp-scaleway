/**
 * Public upstream freshness alarm. Changes exit 0; fetch/checker failures exit 1.
 * Never rewrites parity-matrix provenance or the reviewed semantic baseline.
 * Optional --output <directory> writes review artifacts only.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
	type SchemaObject,
	type SemanticDiff,
	diffSchemas,
	semanticSchema,
} from "./schema-diff.js";

const SourceSchema = z.object({
	url: z
		.string()
		.url()
		.refine((value) => {
			const url = new URL(value);
			return (
				url.protocol === "https:" &&
				url.hostname === "www.scaleway.com" &&
				!url.username &&
				!url.password &&
				!url.port &&
				!url.search &&
				!url.hash &&
				/^\/en\/developers\/api\/[a-z0-9_/-]+\/schema\.yml$/.test(url.pathname)
			);
		}, "Expected an official public Scaleway schema URL"),
	sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
export const SourcesSchema = z
	.record(z.string().regex(/^[a-z0-9_-]+$/), SourceSchema)
	.refine((sources) => Object.keys(sources).length > 0, "No schema sources recorded");
export type Sources = z.infer<typeof SourcesSchema>;
export type Baselines = Record<string, { sha256: string; schema: SchemaObject }>;

export interface SchemaCheck {
	area: string;
	url: string;
	recordedSha256: string;
	currentSha256?: string;
	status: "unchanged" | "changed" | "failed";
	diff?: SemanticDiff;
	note?: string;
	error?: string;
}
export interface FreshnessReport {
	checkedAt: string;
	comparison: "official-bytes" | "local-structure";
	checks: SchemaCheck[];
	summary: { unchanged: number; changed: number; failed: number };
}

// Supplemental APIs share some URLs with primary areas. Prefer the reviewed
// matrix baseline for those URLs and fetch every other official document once.
export async function loadSchemaInputs() {
	const matrix = JSON.parse(
		await readFile(new URL("../tests/parity-matrix.json", import.meta.url), "utf8"),
	);
	const sources = SourcesSchema.parse(matrix.meta?.schemaFiles);
	const baselines: Baselines = Object.fromEntries(
		await Promise.all(
			Object.keys(sources).map(async (area) => [
				area,
				JSON.parse(
					await readFile(new URL(`./schema-baselines/${area}.json`, import.meta.url), "utf8"),
				),
			]),
		),
	);
	const catalog = JSON.parse(
		await readFile(new URL("../src/shared/response-contracts.json", import.meta.url), "utf8"),
	);
	const urls = new Set(Object.values(sources).map(({ url }) => url));
	for (const [area, entry] of Object.entries(
		catalog.sources as Record<string, { kind: string; url: string }>,
	)) {
		if (entry.kind !== "official-openapi" || urls.has(entry.url)) continue;
		if (Object.hasOwn(sources, area)) throw new Error(`Conflicting schema URLs for ${area}`);
		const source = SourceSchema.parse(entry);
		const { sdkSchemas, ...schema } = catalog.documents[area];
		sources[area] = source;
		baselines[area] = { sha256: source.sha256, schema };
		urls.add(source.url);
	}
	return { sources: SourcesSchema.parse(sources), baselines };
}

// Converted snapshots can establish structural differences only. Never fetch
// URLs from a manifest or use its bytes to update official source digests.
async function localReader(directory: string) {
	const entries = z
		.array(z.object({ url: z.string(), output: z.string() }).passthrough())
		.parse(JSON.parse(await readFile(resolve(directory, "_manifest.json"), "utf8")));
	const files = new Map<string, string>();
	for (const { url, output, source } of entries) {
		if (source !== undefined) continue;
		if (files.has(url)) throw new Error(`Duplicate snapshot URL: ${url}`);
		files.set(url, output);
	}
	return async (url: string) => {
		const file = files.get(url);
		if (!file || !/^[a-zA-Z0-9_-]+\.json$/.test(file))
			throw new Error("Missing or invalid local schema filename");
		return readFile(resolve(directory, file), "utf8");
	};
}

/** Dependency injection keeps transport regressions testable without cloud calls. */
export async function checkSchemas(
	input: Sources,
	baselines: Baselines,
	request: typeof fetch = fetch,
	readLocal?: (url: string) => Promise<string>,
): Promise<FreshnessReport> {
	const sources = SourcesSchema.parse(input);
	const checks: SchemaCheck[] = [];
	const pending = Object.entries(sources).sort(([a], [b]) => a.localeCompare(b));
	async function worker() {
		for (;;) {
			const entry = pending.shift();
			if (!entry) return;
			const [area, { url, sha256 }] = entry;
			const check: SchemaCheck = { area, url, recordedSha256: sha256, status: "failed" };
			try {
				let schema: SchemaObject;
				if (readLocal) {
					schema = semanticSchema(await readLocal(url));
				} else {
					const response = await request(url, {
						headers: { "User-Agent": "mcp-scaleway-provenance" },
						signal: AbortSignal.timeout(30_000),
						redirect: "error",
					});
					if (!response.ok) throw new Error(`HTTP ${response.status}`);
					const bytes = new Uint8Array(await response.arrayBuffer());
					schema = semanticSchema(new TextDecoder().decode(bytes));
					check.currentSha256 = createHash("sha256").update(bytes).digest("hex");
					check.status = check.currentSha256 === sha256 ? "unchanged" : "changed";
				}
				const baseline = baselines[area];
				if (baseline?.sha256 === sha256) {
					check.diff = diffSchemas(baseline.schema, schema);
					if (readLocal) check.status = check.diff.changedFields.length ? "changed" : "unchanged";
				} else if (readLocal) {
					throw new Error("No matching semantic baseline for local comparison");
				} else {
					check.note =
						"No semantic baseline matching the recorded digest; only byte freshness is comparable.";
				}
			} catch (error) {
				check.status = "failed";
				check.error = error instanceof Error ? error.message : "Schema check failed";
			}
			checks.push(check);
		}
	}
	await Promise.all(Array.from({ length: Math.min(4, pending.length) }, () => worker()));
	checks.sort((a, b) => a.area.localeCompare(b.area));
	return {
		checkedAt: new Date().toISOString(),
		comparison: readLocal ? "local-structure" : "official-bytes",
		checks,
		summary: {
			unchanged: checks.filter((check) => check.status === "unchanged").length,
			changed: checks.filter((check) => check.status === "changed").length,
			failed: checks.filter((check) => check.status === "failed").length,
		},
	};
}

export function renderReport(report: FreshnessReport): string {
	const { unchanged, changed, failed } = report.summary;
	const lines = [
		report.comparison === "local-structure"
			? "# Local Scaleway snapshot comparison\n\nStructural differences only. Official bytes and snapshot freshness are unverified."
			: "# Scaleway schema freshness",
		"",
		`Checked ${report.checkedAt}: ${unchanged} unchanged, ${changed} changed, ${failed} failed.`,
		"",
		"Upstream changes are an alarm for review; they do not update accepted provenance or fail this check. Fetch and checker failures do fail it.",
		"Field changes use JSON pointers and include request/response schemas, refs, required fields, enums and constraints. Prose and examples are omitted. Changes are not automatically classified as breaking.",
	];
	for (const check of report.checks) {
		if (check.status === "unchanged" && !check.note) continue;
		lines.push(
			"",
			`## ${check.area}: ${check.status}`,
			"",
			`[Official schema](${check.url})`,
			...(report.comparison === "official-bytes"
				? [
						`Recorded: \`${check.recordedSha256}\`; current: \`${check.currentSha256 ?? "unavailable"}\`.`,
					]
				: []),
		);
		if (check.error) lines.push(`Failure: ${check.error}`);
		if (check.note) lines.push(check.note);
		if (check.diff) {
			lines.push(
				`Endpoints: +${check.diff.addedEndpoints.length} / -${check.diff.removedEndpoints.length}; field changes: ${check.diff.changedFields.length}.`,
				"",
			);
			for (const endpoint of check.diff.addedEndpoints) lines.push(`- Added \`${endpoint}\``);
			for (const endpoint of check.diff.removedEndpoints) lines.push(`- Removed \`${endpoint}\``);
			for (const field of check.diff.changedFields.slice(0, 100))
				lines.push(`- Changed \`${field.path}\``);
			if (check.diff.changedFields.length > 100)
				lines.push("- Remaining field changes are in report.json.");
		}
	}
	return `${lines.join("\n")}\n`;
}

export async function main(args = process.argv.slice(2)): Promise<number> {
	let options: { output?: string; "snapshot-dir"?: string };
	try {
		options = parseArgs({
			args,
			options: { output: { type: "string" }, "snapshot-dir": { type: "string" } },
		}).values;
		if (options.output === "" || options["snapshot-dir"] === "") throw new Error();
	} catch {
		throw new Error(
			"Usage: bun run fetch:schemas [--output <artifact-directory>] [--snapshot-dir <directory>]",
		);
	}
	const { sources, baselines } = await loadSchemaInputs();
	const readLocal = options["snapshot-dir"]
		? await localReader(options["snapshot-dir"])
		: undefined;
	const report = await checkSchemas(sources, baselines, fetch, readLocal);
	const markdown = renderReport(report);
	if (options.output) {
		const directory = resolve(options.output);
		await mkdir(directory, { recursive: true });
		await writeFile(resolve(directory, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
		await writeFile(resolve(directory, "report.md"), markdown);
	}
	console.log(markdown);
	return report.summary.failed ? 1 : 0;
}

if (import.meta.main) {
	try {
		process.exitCode = await main();
	} catch (error) {
		console.error("Schema freshness checker failed:", error);
		process.exitCode = 1;
	}
}
