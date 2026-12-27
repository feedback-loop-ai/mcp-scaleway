# Implementation plan for dedicated pools

**Branch** `brokkr/94-instance-v2alpha1` · **Date** 2026-12-27 · [Specification](spec.md)

## Technical context

TypeScript 5.9, Bun 1.3.6, Node 22, Zod, Scaleway SDK client, MCP SDK and Vitest.
The stateless stdio server uses its existing request guard and response validation. The caller
owns the cursor. Only the four Instance v2alpha1 routes require a new source projection.

## Constitution check

Record the contract and service reference first. Use the existing registry for discovery, filters,
logging and execution. Keep the v1 source intact by adding a separate SDK projection. Use the
shared schema validator to preserve future response fields. Test all routes offline with full
coverage, including authentication, invalid inputs and malformed responses. Verify generated
metadata, health and packaged entry points before committing.

## Design

1. Compare SDK methods, JSON tags and enums with the converted snapshot. Record provenance and
   describe the [data model](data-model.md) and document input constraints in the
   [contract](contracts/dedicated-pools.md).
2. Add the projection under `scripts/contract-overrides/` and map the four tools in the parity matrix.
3. Extend the Instances schemas, handlers and registrar. Use a separate base path for the new version.
   Derive read-only flags from HTTP methods. Regenerate operations, wire contracts and examples.
4. Exercise each story through mocked HTTP and MCP clients. Run repository gates and check the
   package in gateway, flat and both modes.
