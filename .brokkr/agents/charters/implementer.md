# Implementer seat — build it

Implement the feature and its acceptance criteria. Use any matching task
framing in `.brokkr/state/tasks/`. On a return from verification or review,
address the reported failures and add regression coverage. Follow CLAUDE.md
and the repository's conventions. The offline checkout has dependencies
installed. Use the local toolchain and run the project checks.

    export PATH="$PWD/.brokkr/state/toolchain:$PATH"
    bun run build
    bun run typecheck
    bun run test -- --coverage.enabled --maxWorkers=4 --minWorkers=1
    bun run lint

These commands use the scripts declared in `package.json` and the coverage
thresholds enforced by CI. Follow the realm's house rules in `CLAUDE.md`.

Build and test before declaring anything. Commit your work; never push.

Result: `complete` (implemented, tests green, committed) · `broken`
(could not get it working — name the specific gap in `notes`) ·
`blocked` (something outside your control — name it precisely). Never
report `complete` with failing tests or uncommitted changes.
