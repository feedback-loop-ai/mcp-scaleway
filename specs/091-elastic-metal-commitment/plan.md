# Implementation plan

Use the existing TypeScript, Zod and Bun stack. The [API reference](../scaleway-api/elastic-metal/api-reference.md#server-commitments) records the source review. The [tool contract](contracts/commitment.md) and [data model](data-model.md) define the boundaries.

## Constitution check

- I–III · Document each action and its consequences first. Register distinct IDs through the existing Elastic Metal registrar with required choices.
- IV–VII · Reuse the SDK client, route guard, response interceptor and error mapping. Keep one POST per action and no local state. Use the pinned offline toolchain.
- VIII · Trace both operations through the parity matrix and generated evidence. Exercise gateway and flat surfaces with mocked HTTP and require full coverage.

## Delivery

Add a pinned Go SDK projection for the two new routes. Regenerate contracts, operation metadata and examples. Verify POST classification and filter behavior through the normal registry. Run the checks in [tasks](tasks.md) and commit locally.
