# Brokkr for mcp-scaleway

Use Brokkr 0.20.0 from the repository root. The CLI discovers `.brokkr/`.
The [realm map](../realms.json) points to this checkout, uses `main` as its
default branch and loads [CLAUDE.md](../../CLAUDE.md). The Spec Kit dialect
uses `specify` 0.8.7.

## Existing checkouts

Brokkr refuses the old root `.forge/` directory alongside `.brokkr/`. Stop
active runs before moving state. If `.brokkr/state/` does not yet exist,
move `.forge/` to `.brokkr/state/` as a directory, keeping the journal and
its SQLite sidecar files together. If both directories already contain data,
back them up and reconcile them before opening either journal. Never overwrite
an existing journal. Move local `scw-<area>.yml` files from the old scratch
directory into `.brokkr/state/schema-inputs/`. Schema reports now go under
`.brokkr/state/reports/`.

The shared map contains only this project. Additional personal worktrees
belong in a separate map passed with `--realms`. Use `brokkr doctor` in
place of the old `brokkr doctor --bundle .`.

## Toolchain

Use the repository's Bun version (1.3.6 in CI) and Node 20.20.2 or newer.
Install dependencies in the checkout before verification. The Linux namespace
can use a system-wide Node and Bun from `/usr/local/bin` or `/usr/bin`.
For a user-local Bun installation, copy the actual executable into this
checkout's ignored toolchain directory. Run the following from the project
root with Bun available on your host PATH.

```bash
mkdir -p .brokkr/state/toolchain
install -m 755 "$(command -v bun)" .brokkr/state/toolchain/bun
export PATH="$PWD/.brokkr/state/toolchain:$PATH"
bun install --frozen-lockfile
```

If your version manager exposes a shim, use its resolved Bun binary as the
source of the copy. The verifier prefers the local copy. Refresh it when
changing Bun versions. It does not install dependencies or use the network.

## Check the configuration

These commands check the setup without starting a model session.

```bash
brokkr doctor
brokkr system realms
brokkr library agents list
brokkr library compile --bundle .brokkr
brokkr library compile --bundle .brokkr/recipes/delivery-codex
brokkr library compile --bundle .brokkr/recipes/fast-codex
brokkr library compile --bundle .brokkr/recipes/reconcile
brokkr library compile --bundle .brokkr/recipes/reconcile-qwen
```

## Delivery

```bash
brokkr run --feature "Describe the change and its acceptance criteria"
```

The [bundle](../bundle.json) and [policy](../policy.json) keep the review gate
protected. Intake records the task under `.brokkr/state/tasks/`. Implementation
commits changes locally. The [verifier](../scripts/verify-seat.sh) runs build,
type check, tests with coverage (up to four workers) and lint. The reviewer
is read-only. The [ship script](../scripts/ship-seat.sh) uses `brokkr stats ledger`
and checks the recorded HEAD and working tree. Push and merge remain manual.

The adapter declarations come from the Brokkr v0.20.0 release with the
project's Claude tool map. The model chains and effort choices live in
the agent definitions. Claude handles intake and implementation. Review
and reconciliation use Opus with Sol as a fallback. Brokkr requires trusted
judges on these gates. The Qwen surveyor runs as a work seat with Opus as
fallback. Its workspace, the reconciliation gates and the reviewer have
network access disabled. Keep provider credentials outside the repository.

## Codex-only delivery

Select [delivery-codex](../recipes/delivery-codex/bundle.json) for a run that
uses the local Codex CLI for every model step, including fallbacks. The
default recipe stays available. Prepare dependencies in the checkout first.

```bash
brokkr doctor --bundle .brokkr/recipes/delivery-codex
brokkr run --recipe delivery-codex --feature "Describe the change and its acceptance criteria"
```

| Step | First choice | Fallback | Effort |
| --- | --- | --- | --- |
| Intake | Terra | Luna | Medium |
| Implementation | Sol | Astra | High |
| Read-only review | Astra | Sol | Extra high |

Workspace commands run offline. Supply any issue text and source evidence
the run needs up front. For example, after reviewing a GitHub story, use
the host CLI to pass its title and body into the feature description.

```bash
feature="$(gh issue view 88 --json title,body --jq '.title + "\n\n" + .body')" &&
  brokkr run --recipe delivery-codex --feature "$feature"
```

Verification and delivery use the shared project scripts. Brokkr 0.20
requires the recipe to carry its own [policy](../recipes/delivery-codex/policy.json).
Keep it in sync with the project policy. The recipe tests check the policy,
the shared gates and the provider of every model in each chain.

### Fast Codex delivery

For an existing story with acceptance criteria, use
[fast-codex](../recipes/fast-codex/bundle.json). This adaptation of Brokkr's
`fast` recipe starts with Sol implementation and skips intake. It uses the
same Codex fallbacks, offline Bun verification, read-only Astra review and
local ledger as `delivery-codex`. It leaves the Codex service tier unchanged.

```bash
brokkr doctor --bundle .brokkr/recipes/fast-codex
brokkr run --recipe fast-codex --feature "Describe the task, acceptance criteria and any previous findings"
```

The [fast policy](../recipes/fast-codex/policy.json) returns a failed check
or a non-security finding to implementation for up to two repair passes.
Each repair goes through full verification and review. A security finding
stops delivery. Use one clean worktree per concurrent run and launch from
that worktree so each seat can write its result locally.

## Reconciliation

```bash
brokkr run --recipe reconcile --feature "Reconcile the iam service"
brokkr run --recipe reconcile-qwen --feature "Reconcile the iam service"
```

Both recipes start with a blind code survey and write observed behavior
and drift reports under `.brokkr/state/tasks/`. Neither edits `specs/`.
The `reconcile` recipe also compares official references when available
locally and records inaccessible sources as unreachable. The
`reconcile-qwen` recipe compares code and the written record only.
