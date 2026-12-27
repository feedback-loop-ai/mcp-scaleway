# Dedicated pool tool contracts

The gateway IDs below use the `instances_` prefix. Flat tools add `scaleway_`.
The [service reference](../../scaleway-api/instances/api-reference.md#dedicated-pools-v2alpha1)
defines HTTP mappings and response types. The [wire projection](../../../scripts/contract-overrides/instances-sdk.json)
supplies executable response schemas. The MCP [gateway contract](../../059-discovery-token-reduction/contracts/gateway-tools.md)
governs discovery and execution.

All inputs use Zod objects with a required `zone` (ScalewayZone). Pool and organization IDs
use UUID strings. Both lists accept optional `page_size` (positive uint32) and `page_token`
(nonempty string). Pass the returned token unchanged and stop when it is absent or null.

| Gateway ID | Additional inputs | Success data | Access |
| --- | --- | --- | --- |
| `instances_list_dedicated_pools` | `organization_id`, optional `order_by` | `dedicated_pools`, `total_count`, `next_page_token` | read |
| `instances_get_dedicated_pool` | `dedicated_pool_id` | DedicatedPool | read |
| `instances_list_dedicated_pool_server_types` | `dedicated_pool_id` | `server_types`, `total_count`, `next_page_token` | read |
| `instances_update_dedicated_pool` | `dedicated_pool_id` and at least one of `name` (nonempty string), `tags` (string array) | DedicatedPool | call |

The MCP result carries the upstream JSON in the standard success envelope. Errors use the
shared error mapping. Invalid inputs and denied operations issue no HTTP request.
A response validation failure returns 502 with a [stable reason](../../064-remaining-remediation/contracts/response-validation.md),
such as `invalid_json`, `invalid_schema` or `unexpected_content_type`. Provider and transport
diagnostics stay private. After an unconfirmed PATCH, inspect the pool before retrying.
