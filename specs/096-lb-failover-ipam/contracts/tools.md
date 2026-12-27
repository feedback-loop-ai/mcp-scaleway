# LB tool contracts

Flat names prepend `scaleway_` to the gateway IDs. All IDs in inputs are UUIDs. Gateway and flat calls reject unknown input keys. The supported zones are `fr-par-1`, `fr-par-2`, `nl-ams-1`, `nl-ams-2`, `nl-ams-3`, `pl-waw-1`, `pl-waw-2` and `pl-waw-3`.

| Gateway ID | Input | Result |
|---|---|---|
| `lb_list_failover_groups` | Optional `zone`, `project_id`, `lb_id`, `ipam_id`, `order_by` (created_at_asc or created_at_desc), `page` (1–4294967295), `pageSize` (1–100) | `{ items, totalCount, page, pageSize }` with group objects and a safe integer count (0–9007199254740991) |
| `lb_attach_ipam_ip` | Required `zone`, `lb_id`, `ipam_ip_ids` (one or more UUIDs) | LB JSON with its ID and validated optional fields |
| `lb_move_regional_ipam_ip` | Required `zone`, `lb_id`, `ipam_id` | `{ success: true }` on empty 204 |

The list uses configured zone and project defaults and page 1 of size 50. Only listing is read-only. See the [wire contract](../../scaleway-api/lb/api-reference.md#failover-groups-and-public-ipam) for errors and traffic effects.
