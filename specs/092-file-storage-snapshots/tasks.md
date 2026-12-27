# Tasks for #92

## US1 · Manage regional snapshots

- [x] T001 Verify the SDK and mirror evidence in `specs/scaleway-api/file-storage/api-reference.md` and define `contracts/snapshots.md`.
- [x] T002 Add the SDK projection in `scripts/contract-overrides/file-storage.json` and map the five methods in `tests/parity-matrix.json`.
- [x] T003 Implement regional list, get, create, update and delete in `src/tools/file-storage/{types,handlers,index}.ts`.
- [x] T004 Verify registration in `tests/unit/tools/file-storage.test.ts` and HTTP behavior, discovery and permissions in `tests/contract/file-storage/snapshots.contract.test.ts`.
- [x] T005 Regenerate `src/gateway/{operations,examples}.json`, `src/shared/response-contracts.json` and `tests/contract-evidence.json`. Reconcile counts in `README.md`, `CLAUDE.md` and the unreleased changelog.
- [x] T006 Run offline build, typecheck, parity, coverage and lint. Exercise the packed library and all three stdio modes with the provided dependencies.
