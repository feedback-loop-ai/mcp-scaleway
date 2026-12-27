# Tasks — #95

## Contract
- [x] T001 Verify the pinned Go SDK and supporting mirror. Document the endpoint and MCP mapping.
- [x] T002 Add the SDK projection and parity entry.

## P1 — Generate parameters
- [x] T003 Add the input, handler and registration in src/tools/key-manager/.
- [x] T004 Regenerate contracts, operations and examples. Reconcile catalog counts.
- [x] T005 Test HTTP serialization, authentication, failure redaction, discovery and access restrictions.

## Verification
- [x] T006 Run offline build, typecheck, parity, full coverage, lint, health and packaged stdio checks.

## Verification record

Offline checks passed on 2026-12-27. The catalog contains 728 operations across
50 services, including 722 callable operations and six unavailable legacy IDs.
The package smoke check used Bun packing and a temporary copy of the supplied
dependencies because npm was absent. The tarball contents, Node library import
and stdio discovery assertions passed for gateway (4), flat (728) and both (732).
