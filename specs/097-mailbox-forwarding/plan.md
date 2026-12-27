# Implementation plan for #97

Use the pinned Go SDK for the seven global routes. Record a separate SDK projection alongside the September schema. See the [API reference](../scaleway-api/mailbox/api-reference.md) for provenance.

## Constitution checks

- I–III Define machine-readable inputs, stable names and precise wire behavior in the [contract](contracts/forwarding.md) before implementation.
- IV–VII Reuse the stateless SDK client, Zod inputs, shared response validation, pagination and error mapping. Keep edits in Mailbox and catalog artifacts.
- VIII Add independent HTTP fixtures and exercise registration, filtering, validation and errors. Regenerate metadata, evidence and examples offline. Check build, lint, types, parity, coverage and packed stdio discovery.

## Design

Extend the three Mailbox modules. Resolve list scope before dispatch and reject empty updates before dispatch. Serialize supplied PATCH fields with JSON.stringify to preserve false and omit absent flags. Use the existing HTTP response interceptor to validate required fields while preserving additional upstream fields. Derive read permissions from the matrix methods.
