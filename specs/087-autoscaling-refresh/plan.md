# Implementation plan

Use the existing TypeScript, Bun, Zod, Scaleway client and Vitest stack. Register an explicit group action in Autoscaling. Resolve zone through the existing auth configuration. The parity matrix supplies the POST classification for gateway and flat permissions. The shared client validates the recorded response before returning the original JSON.

## Constitution checks

- I–III. Document the operator impact, input, output and official endpoint before registration. Keep the spec, data model, contract and test checkpoints traceable to #87.
- IV–VII. Use the existing stateless client, error envelope and schema validation. Exercise the request through local HTTP fixtures with no cloud resources.
- VIII. Regenerate the catalog, examples and evidence. Verify parity, 100% coverage, lint, type checking, build and packed stdio modes.

## Evidence

Pin the Go SDK projection separately from the older JS SDK alert supplement. Reuse the reviewed Group component shapes with a pinned base digest and require the core group fields. See the [service reference](../scaleway-api/autoscaling/api-reference.md#refresh-group).
