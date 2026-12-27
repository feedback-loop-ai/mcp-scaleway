# Commitment tools

Both tools require `zone` (one of `fr-par-1`, `fr-par-2`, `nl-ams-1`, `nl-ams-2`, `pl-waw-2`, `pl-waw-3`) and `server_id` (UUID). The gateway ID drops the `scaleway_` prefix. Use `scaleway_call` or the corresponding flat tool. Both are writes.

| Flat tool | Required choice | POST suffix | Billing impact |
| --- | --- | --- | --- |
| `scaleway_elastic_metal_update_server_commitment` | `auto_renewal` (boolean) | `update-commitment` | Enabling renewal can extend future charges |
| `scaleway_elastic_metal_upgrade_server_commitment` | `period` (one of `one_month`, `six_months`, `one_year`, `two_years`, `three_years`) | `upgrade-commitment` | Starting or upgrading can commit the owner to charges for the selected term |

Each sends only its choice as JSON. Supplying both choices rejects the call before dispatch. Success returns the validated Server as JSON text and the standard structured output. Invalid input fails locally. HTTP failures retain the mapped error type and status with a sanitized message. Local setup failures direct the operator to check SDK configuration. For an unconfirmed change, check the current commitment. If the lookup fails, ask Scaleway Support to verify the change. Do not retry while the billing outcome remains unknown. See the [API reference](../../scaleway-api/elastic-metal/api-reference.md#server-commitments).
