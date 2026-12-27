# Implementation plan for #88

[Specification](spec.md) · [MCP contracts](contracts/invoice-lines.md) · [Data model](data-model.md)

## Design

Use TypeScript, Bun 1.3.6, the existing MCP SDK and Scaleway client. Register
two read-only billing tools with a shared Zod input and a single GET handler.
Reuse the client's route guard, response interceptor, error mapping and JSON
output. The server stores no invoice data. Each call issues one paginated GET.

The [billing reference](../scaleway-api/billing/api-reference.md#invoice-line-evidence)
records the pinned SDK comparison. Project both methods into a dedicated
contract override and regenerate the runtime metadata, evidence and examples
offline. Keep the existing gateway contracts in [discovery](../059-discovery-token-reduction/)
and the parity matrix as the source for the underlying operation IDs.

## Constitution check

- I–III · Validate inputs and wire responses against explicit contracts.
  Document both routes and retain the standard gateway and flat names.
- IV–VII · Use existing dispatch logging, authenticated client, scoped
  registration and sanitized errors. Limit changes to billing and its catalog.
- VIII · Exercise both routes over intercepted HTTP and in-memory MCP.
  Verify parity, full branch and line coverage, lint, type checking, build,
  health and packaged discovery in all three modes.
