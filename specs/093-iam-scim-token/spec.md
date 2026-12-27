# IAM SCIM token metadata (#93)

**Branch** `brokkr/93-iam` · **Created** 2026-12-27 · **Input** [#93](https://github.com/feedback-loop-ai/mcp-scaleway/issues/93)

## P1 — Identify a token's integration and expiration

An IAM administrator with a token ID needs the associated SCIM integration and expiry to plan rotation. Independently test this by looking up one token with a read-only IAM client against a mocked endpoint.

1. Given an authorized client, when it looks up a valid ID, then it receives the ID, SCIM ID, SRN and creation and expiration timestamps. A null timestamp remains null.
2. Given a path escape or missing identifier, when the client invokes the lookup, then validation stops it before HTTP.
3. Given extra credential fields, when the service returns metadata, then only the five documented fields reach the client.
4. Given malformed metadata, forbidden access or a missing token, when the client invokes the lookup, then it receives a sanitized error with the corresponding status.

## Requirements and success criteria

- FR-001. Expose one global GET in IAM with the same discovery and execution filters in gateway and flat modes.
- FR-002. Validate a single path segment and return only the metadata defined in the [contract](contracts/get-scim-token.md).
- FR-003. Preserve existing tool IDs and IAM policy and API key behavior. The scope ends at metadata retrieval.
- SC-001. One authenticated HTTP request per successful call, zero for rejected inputs and zero provider secrets exposed in the tested responses.
- SC-002. The catalog grows from 727 to 728 IDs and from 721 to 722 supported operations with full parity, line and branch coverage.
