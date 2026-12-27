# Tasks for #94

## Contract and setup

- [x] T001 Verify the pinned SDK and mirror, then document contracts and provenance.
- [x] T002 Add the SDK projection and four parity entries.

## US1 · Find capacity

- [x] T003 Test the two cursor lists and pool detail in `tests/contract/tools/instances/`.
- [x] T004 Implement the three reads in `src/tools/instances/`.

## US2 · Change metadata

- [x] T005 Test selective updates, clearing and read-only rejection.
- [x] T006 Implement the patch and register the four operations.

## Verification

- [x] T007 Regenerate metadata, contracts and examples. Reconcile documentation counts.
- [x] T008 Verify discovery, validation, authentication and sanitized errors.
- [x] T009 Run build, typecheck, lint, parity, coverage, health and package smoke.

The offline package check used `bun pm pack` and extracted the tarball into an isolated copy
of the supplied dependencies because npm and a populated registry cache were unavailable.
The package file list, Node library import and all three stdio catalogs passed.
