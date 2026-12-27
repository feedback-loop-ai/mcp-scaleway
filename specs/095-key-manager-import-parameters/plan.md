# Implementation plan — #95

See the [data model](data-model.md) for field mappings and validation rules.

## Context and constitution check

Use strict TypeScript, Bun, Zod, the Scaleway SDK client and Vitest. Keep the
stateless server and its existing authorization, routing, error and output boundaries.
Document the endpoint before coding, use synthetic fixtures and verify full coverage
and request/response parity offline. No new dependencies or persistent state.

## Design

1. Record the Go SDK projection and [service contract](../scaleway-api/key-manager/api-reference.md).
2. Register the input and single POST in Key Manager. Use the guarded HTTP transport
   with the configured region and credentials. The SDK debug logger dumps response
   bodies before the key ID check. Validate the response before returning the three fields.
3. Derive write classification from POST. Generate operation metadata, evidence and
   examples from the matrix and schema. Verify both MCP surfaces and the packaged server.

## Validation

Exercise the guarded HTTP path with placeholder responses, including identity mismatch
and sensitive error bodies. Run build, typecheck, parity, coverage, lint, health and
offline package smoke checks. Keep upstream inputs local.
