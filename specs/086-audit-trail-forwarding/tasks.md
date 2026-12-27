# Issue 86 checkpoints

- [x] T001 Check pinned SDK and supporting mirror, specify inputs, responses and failure handling.
- [x] T002 Register four operations, map requests and generate SDK projection, parity, evidence, metadata and examples.
- [x] T003 Verify HTTP, schema validation, permissions, discovery and sanitized errors with offline fixtures.
- [x] T004 Run build, typecheck, coverage, lint, parity and package smoke checks.

## Verification

Bun 1.3.6 passed the frozen offline install, build, typecheck, lint, 12,553 tests with 100% line and branch coverage, and 5,276 parity checks. With npm unavailable, Bun packed the tarball for isolated extraction alongside a copy of the supplied dependencies. The smoke assertions passed on Node 22.23.2 for the library import and all three stdio listings (4 gateway, 731 flat, 735 combined).

## Review repairs

- [x] T005 Verify both MCP modes reject conflicting forwarding keys and unsupported regions before HTTP. Exercise exact set and clear bodies in both modes.
- [x] T006 Accept one non-null operator group with an omitted or null inactive group. Reject missing, double and malformed groups. Verify sanitized HTTP, response validation and transport failures.
- [x] T007 Regenerate contracts, metadata and examples, and reconcile the unreleased catalog counts.

The offline review run passed build, typecheck, lint, 12,576 tests with 100% line and branch coverage, and 5,276 parity checks. Bun 1.3.6 packed the release for isolated extraction with the supplied dependencies. The package smoke assertions passed on Node 22.23.2 for library import and the gateway, flat and combined listings (4, 731 and 735 tools).
