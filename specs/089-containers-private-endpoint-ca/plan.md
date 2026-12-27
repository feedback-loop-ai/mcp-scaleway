# Implementation plan

Use the existing TypeScript containers registrar, regional path builder and authenticated SDK fetch. A separate SDK projection supplies the missing path to the wire validator. Generate operation metadata, input examples and contract evidence from the matrix and projection.

## Constitution check

- I–III. Define the [contract](contracts/private-endpoint-ca.md) and [service reference](../scaleway-api/containers/api-reference.md#regional-private-endpoint-ca) first. Use the existing stateless gateway and flat dispatch with strict Zod validation.
- IV–V. Retain shared logging, status mapping and scope filters. Select sanitized messages by failure type and validate the file in memory.
- VI–VIII. Use pinned Bun and offline Vitest transport fixtures. Check malformed inputs, authentication, permissions, round-trip fidelity, parity, full coverage, build, type checking, lint and packed stdio discovery.

## Design

See the [data model](data-model.md). The official Go SDK establishes the route and result type. The installed official JS client supplies the file encoding. The converted snapshot corroborates the route and fields. Keep source receipts separate from the historical OpenAPI baseline.
