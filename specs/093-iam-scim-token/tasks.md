# Tasks — #93

## Setup and evidence

- [x] T001 Verify the pinned Go request, response and source digest against the offline inputs.
- [x] T002 Record the contract and provenance in `contracts/get-scim-token.md` and the IAM reference.

## P1 — Read token metadata

- [x] T003 [US1] Cover identifier confinement, discovery, filtering, response projection and errors in `tests/contract/iam-path-confinement.test.ts`.
- [x] T004 [US1] Add the SDK projection and `GetScimToken` parity entry.
- [x] T005 [US1] Register the IAM query, validate its input and project the metadata.
- [x] T006 [US1] Generate wire evidence, operations and examples. Reconcile catalog counts.

## Verification

- [x] T007 Run build, typecheck, lint, parity, health, full coverage and offline package smoke. Verify IAM regressions and commit locally.
