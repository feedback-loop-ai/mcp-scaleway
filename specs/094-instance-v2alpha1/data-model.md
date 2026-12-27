# Dedicated pool data model

Each request targets a zone. The caller supplies the organization for discovery and
uses a summary's `id` as `dedicated_pool_id` for the other three operations.
The server retains no pool data or pagination state.

| Model | Wire fields and relationships |
| --- | --- |
| Pool summary | Each entry in `dedicated_pools` describes one pool with `id`, `srn`, `organization_id`, `zone`, `name`, `tags`, `created_at` and `updated_at`. |
| Pool detail | GET and PATCH return the pool object directly. It adds `physical_hosts`, a collection of host objects with string IDs. |
| Server type | Each entry in `server_types` describes capacity in the selected pool. `slots_available` counts additional instances that can start now. The type also describes its name, SKU, availability, architecture, compute resources, limits and service status. |

Each list has its own cursor. Keep the scope and ordering fixed and copy the opaque
`next_page_token` into the next request's `page_token`. A null or omitted token ends
the list. `total_count` describes the whole collection.

PATCH requires at least one of `name` and `tags`. Omit either field to preserve its
value. A supplied tag array replaces the entire set, and `"tags": []` clears it.
The zone and pool ID identify the target in the path.

The [service reference](../scaleway-api/instances/api-reference.md#dedicated-pools-v2alpha1)
records the pinned SDK evidence and validation rules. The [tool contract](contracts/dedicated-pools.md)
defines the input constraints.
