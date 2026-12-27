# Implementation plan — IAM SCIM token metadata

**Branch** `brokkr/93-iam` · **Date** 2026-12-27 · [Specification](spec.md)

See the [data model](data-model.md) for field mappings and validation rules.

## Technical context and constitution check

Use strict TypeScript, Bun, Zod, the Scaleway SDK client and offline Vitest tests. The stateless IAM handler uses the existing authenticated transport, route guard, response validation, error envelope and server health checks. One GET requires no persistence or additional dependencies.

- AI-first and contract-first (I–III). Define the [contract](contracts/get-scim-token.md) and [service reference](../scaleway-api/iam/api-reference.md#scim-token-metadata) before registering the tool. Use one operation ID across discovery and execution.
- Reliability and simplicity (IV–V). Reuse IAM identifier validation and the shared SDK error mapping. Project the five fields explicitly at the output boundary to prevent disclosure of additional fields. Use a separate SDK projection to preserve the September source receipt.
- Development, type safety and parity (VI–VIII). Regenerate contracts, operations and examples offline. Exercise the real MCP and SDK boundaries over mocked HTTP. Verify existing IAM tests, full coverage, parity, lint, type checking, build, health and package smoke.

## Layout

Update `src/tools/iam`, the IAM contract overlay under `scripts/contract-overrides`, generated catalogs and `tests/parity-matrix.json`. Extend the IAM transport suite and use the independent catalog tests for the wire contract. The [tasks](tasks.md) track delivery.
