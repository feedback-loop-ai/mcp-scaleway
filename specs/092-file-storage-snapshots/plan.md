# Implementation plan for #92

Use TypeScript, Zod, the existing Scaleway client and the Bun 1.3.6 toolchain. Each operation makes one regional request. The server stores no snapshot state.

## Contract and design

Use the [snapshot contract](contracts/snapshots.md) and [File Storage reference](../scaleway-api/file-storage/api-reference.md#snapshots) for the five mappings. Project the pinned SDK into `scripts/contract-overrides/file-storage.json` for offline generation. The shared transport validates successful responses before the handlers format them.

Extend `src/tools/file-storage` with request and entity schemas, handlers and registrations. Resolve project defaults through the shared configuration. Check cross-field constraints before HTTP dispatch. JSON serialization omits undefined fields and retains empty arrays.

Regenerate operations, wire contracts, evidence and examples from the matrix and registered schemas. The existing gateway contracts map search, describe, read and call through the matrix's `meta.gateway_tools` entries. The HTTP verbs drive read-only filtering and destructive hints.

## Constitution check

Keep existing IDs and apply the same filters to discovery and execution. Use structured errors, shared authentication and operation logging. Test the five endpoints through mocked HTTP, verify permissions with an in-memory MCP client and enforce parity and full line and branch coverage. Verify the packed Node entry points offline.
