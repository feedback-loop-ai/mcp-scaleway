import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Keep these checks independent of a local Brokkr installation or provider account.
const config = (path: string) =>
	JSON.parse(readFileSync(new URL(`../../../.brokkr/${path}.json`, import.meta.url), "utf8"));
const project = config("bundle");
const recipe = config("recipes/delivery-codex/bundle");
const fast = config("recipes/fast-codex/bundle");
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

	it("starts fast delivery at implementation and retains the Codex and offline gates", () => {
		const { intake: _intake, ...seats } = recipe.seats;
		expect(fast.seats).toEqual(seats);
		expect(fast.protected_phase).toBe("review");
		const policy = config("recipes/fast-codex/policy");
		expect(policy.initial).toBe("implement");
		expect(policy.phases).not.toContain("intake");
		const rules = policy.rules as { from: string; result: string; next?: string }[];
		for (const [phase, result] of [
			["verify", "fail"],
			["review", "residual"],
		]) {
			expect(rules.filter((r) => r.from === phase && r.result === result)).toMatchObject([
				{ when: { visits_implement_gte: 3 }, next: "stop" },
				{ next: "implement" },
			]);
		}
		expect(rules.find((r) => r.result === "security-hold")?.next).toBe("stop");
		expect(rules.filter((r) => r.next === "ship" && r.from !== "ship")).toMatchObject([
			{ from: "review", result: "clean", when: { fixes_applied: false } },
		]);
	});

	it("confirms delivery only for a clean checkout and its recorded commit", () => {
		const root = mkdtempSync(join(tmpdir(), "brokkr-ledger-"));
		const script = fileURLToPath(new URL("../../../.brokkr/scripts/ship-seat.sh", import.meta.url));
		const prompt = join(root, "prompt");
		const output = join(root, "result.json");
		const cwd = join(root, "checkout");
		const ledger = join(cwd, ".brokkr/state/ledger");
		// Isolate all Git calls, including those made by the delivery script, from the host checkout.
		const options = {
			cwd,
			env: {
				PATH: process.env.PATH,
				HOME: root,
				GIT_CONFIG_NOSYSTEM: "1",
				GIT_CONFIG_GLOBAL: "/dev/null",
				GIT_TERMINAL_PROMPT: "0",
			},
			encoding: "utf8" as const,
			timeout: 10_000,
		};
		const confirm = (expectedStatus: number) => {
			const result = spawnSync("bash", [script, prompt], options);
			if (result.error) throw result.error;
			expect(result.status).toBe(expectedStatus);
			return result.stderr;
		};
		try {
			mkdirSync(ledger, { recursive: true });
			const git = (...args: string[]) => execFileSync("git", args, options).trim();
			git("init", "--quiet");
			writeFileSync(join(cwd, ".gitignore"), ".brokkr/state/\n");
			git("add", ".gitignore");
			git(
				"-c",
				"user.name=Test",
				"-c",
				"user.email=test@example.invalid",
				"-c",
				"commit.gpgsign=false",
				"commit",
				"-qm",
				"fixture",
			);
			const context = { run_id: "fixture", ruling: { rule_id: "fast__SHIP-READY" } };
			writeFileSync(
				prompt,
				["```json", JSON.stringify(context, null, 2), "```", output, ""].join("\n"),
			);
			expect(confirm(2)).toContain("missing ledger");
			const record = (head: string) =>
				writeFileSync(join(ledger, "fixture.md"), `Repository head: \`${head}\`\n`);
			record("stale");
			expect(confirm(2)).toContain("does not match HEAD");
			record(git("rev-parse", "HEAD"));
			writeFileSync(join(cwd, "dirty"), "changed");
			expect(confirm(2)).toContain("worktree is dirty");
			expect(existsSync(output)).toBe(false);
			rmSync(join(cwd, "dirty"));
			confirm(0);
			expect(JSON.parse(readFileSync(output, "utf8")).result).toBe("shipped");
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	}, 30_000);
});
