# Scaleway API additions for [epic #85](https://github.com/feedback-loop-ai/mcp-scaleway/issues/85)

The [SDK upgrade](https://github.com/feedback-loop-ai/mcp-scaleway/pull/84) established a baseline of 727 operation IDs.
These twelve stories add **32 operations** across the existing 50 services.
The combined [catalog](../tests/parity-matrix.json) has 759 IDs, of which
753 are callable. The same six [unavailable IDs](../src/shared/unavailable-operations.json)
return 501 locally. Existing operation IDs, routes and read classifications are unchanged.

Each story was developed against the same baseline. Counts and test results in its
specification and task log refer to that story in isolation.

| Story | Service reference | Contract | Reads | Writes |
| --- | --- | --- | ---: | ---: |
| [#86](https://github.com/feedback-loop-ai/mcp-scaleway/issues/86) | [Audit Trail](scaleway-api/audit-trail/api-reference.md) | [Custom alert discovery and trail forwarding](086-audit-trail-forwarding/contracts/audit-trail.md) | 3 | 1 |
| [#87](https://github.com/feedback-loop-ai/mcp-scaleway/issues/87) | [Autoscaling](scaleway-api/autoscaling/api-reference.md) | [Group refresh after a template change](087-autoscaling-refresh/contracts/refresh-group.md) | 0 | 1 |
| [#88](https://github.com/feedback-loop-ai/mcp-scaleway/issues/88) | [Billing](scaleway-api/billing/api-reference.md) | [Invoice and discount lines](088-billing-invoice-lines/contracts/invoice-lines.md) | 2 | 0 |
| [#89](https://github.com/feedback-loop-ai/mcp-scaleway/issues/89) | [Serverless Containers](scaleway-api/containers/api-reference.md) | [Private endpoint CA retrieval](089-containers-private-endpoint-ca/contracts/private-endpoint-ca.md) | 1 | 0 |
| [#90](https://github.com/feedback-loop-ai/mcp-scaleway/issues/90) | [Domain Registrar](scaleway-api/domain-registrar/api-reference.md) | [Contact creation](090-domain-registrar-contact/contracts/create-contact.md) | 0 | 1 |
| [#91](https://github.com/feedback-loop-ai/mcp-scaleway/issues/91) | [Elastic Metal](scaleway-api/elastic-metal/api-reference.md) | [Server commitment changes](091-elastic-metal-commitment/contracts/commitment.md) | 0 | 2 |
| [#92](https://github.com/feedback-loop-ai/mcp-scaleway/issues/92) | [File Storage](scaleway-api/file-storage/api-reference.md) | [Snapshot lifecycle](092-file-storage-snapshots/contracts/snapshots.md) | 2 | 3 |
| [#93](https://github.com/feedback-loop-ai/mcp-scaleway/issues/93) | [IAM](scaleway-api/iam/api-reference.md) | [SCIM token metadata](093-iam-scim-token/contracts/get-scim-token.md) | 1 | 0 |
| [#94](https://github.com/feedback-loop-ai/mcp-scaleway/issues/94) | [Instances](scaleway-api/instances/api-reference.md) | [Dedicated pool discovery and updates](094-instance-v2alpha1/contracts/dedicated-pools.md) | 3 | 1 |
| [#95](https://github.com/feedback-loop-ai/mcp-scaleway/issues/95) | [Key Manager](scaleway-api/key-manager/api-reference.md) | [External key import parameters](095-key-manager-import-parameters/contracts/import-parameters.md) | 0 | 1 |
| [#96](https://github.com/feedback-loop-ai/mcp-scaleway/issues/96) | [Load Balancer](scaleway-api/lb/api-reference.md) | [Failover groups and public IPAM addresses](096-lb-failover-ipam/contracts/tools.md) | 1 | 2 |
| [#97](https://github.com/feedback-loop-ai/mcp-scaleway/issues/97) | [Mailbox](scaleway-api/mailbox/api-reference.md) | [Forwarding rules and mailbox settings](097-mailbox-forwarding/contracts/forwarding.md) | 3 | 4 |
| **Total** | | | **16** | **16** |

## Evidence and verification

Each new method and path maps to one operation in the [pinned Scaleway Go SDK](https://github.com/scaleway/scaleway-sdk-go/tree/38737a87b19ff8b28890d249267979fbbcd2b663/api).
The [generated contracts](../src/shared/response-contracts.json) record the source
URL and digest. They cover 758 request mappings because some operations make
multiple requests. The [service review](scaleway-service-review.md) explains
the baseline and the limits of the converted OpenAPI snapshot.

Use `scaleway_read` for permitted reads and `scaleway_call` for writes. Both accept
`op` and optional `params`. Unknown fields beside them fail before dispatch.
For an unconfirmed write, inspect the resource before trying again. A malformed
success response yields a 502 with a validation reason and omits the provider payload.

## Shared safeguards

All 32 new operations reject undeclared arguments in both gateway and flat
modes. A misspelled filter or an unsupported option such as `dryRun`
fails before HTTP. Existing operations retain their original parsing behavior.

Missing required credentials or invalid SDK configuration produce a sanitized
500 with setup guidance before dispatch for Mailbox forwarding, Audit Trail
and the Containers private endpoint CA.

The new JSON operations use the guarded HTTP path for MCP dispatch. It checks
the declared route, rejects redirects and validates the response before the
handler can use it. This keeps private fields out of SDK debug logs without
changing the caller's logger. The contact lookup and list operations share
the same protection. The [transport tests](../tests/contract/transport/guarded-json.contract.test.ts)
exercise both input and output handling with the SDK logger enabled.

The new list operations accept `total_count` from 0 through 9007199254740991.
The same bound applies to snapshot sizes, dedicated pool server memory and uint64
limits, Elastic Metal commitment bandwidths and partition sizes, and contact
domain counts. Larger values yield `502 invalid_schema` to prevent rounding.
Snapshot IDs, including the parent filesystem, project and organization IDs,
must be bare 36-character UUIDs in both single and list responses.

Dedicated pool summaries and GET and PATCH responses require a bare UUID in `id`
for reuse as `dedicated_pool_id`. Both dedicated pool lists require a nonempty
string for a continuation token.
An omitted or null token ends pagination. An empty string yields `502 invalid_schema`.

The new RFC 3339 fields accept lowercase `t` and `z`. Numeric offsets require a
colon. This applies to contact publication dates, invoice lines, snapshot and
custom alert timestamps, SCIM metadata, Mailbox forwarding, group refreshes,
server commitments, dedicated pools and Load Balancer attachment responses.

## Offline checks

The contract suite uses mocked HTTP. Run `bun run test:parity` to check the
catalog, examples, requests, errors and response schemas. Run `bun run test`
for the service and gateway tests, including filtering and read-only access.
No cloud resources are needed for these checks.
