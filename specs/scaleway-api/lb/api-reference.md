# Scaleway Load Balancer API Reference (Zoned)

Official reference: https://www.scaleway.com/en/developers/api/load-balancer/zoned-api/

Base URL: `https://api.scaleway.com/lb/v1/zones/{zone}`

- **API version:** v1, **zoned** variant (the tools target the zoned API, not the `/lb/v1/regions/{region}` regional/multi-zone variant).
- **Locality:** zonal (e.g. `fr-par-1`, `nl-ams-1`, `pl-waw-1`). Zone defaults to `loadAuthConfig().defaultZone`.
- **Authentication:** header `X-Auth-Token: <secret_key>`.
- **Pagination:** query `page` / `page_size`; list responses return `{ <collection>: [...], total_count }`. Failover groups use the MCP pagination envelope. Other LB lists return the raw Scaleway body.
- **Update method convention:** LB/frontend/backend/route/certificate updates use **PUT** (full replace); IP-address updates use PATCH. Create + actions use POST.

## Load Balancers

| Tool | Method + Path |
|------|---------------|
| `scaleway_lb_list_lbs` | `GET /lb/v1/zones/{zone}/lbs` — query `page`, `page_size`, `name`, `project_id`, `order_by`, `tags` |
| `scaleway_lb_get_lb` | `GET /lb/v1/zones/{zone}/lbs/{lb_id}` |
| `scaleway_lb_create_lb` | `POST /lb/v1/zones/{zone}/lbs` |
| `scaleway_lb_update_lb` | `PUT /lb/v1/zones/{zone}/lbs/{lb_id}` |
| `scaleway_lb_delete_lb` | `DELETE /lb/v1/zones/{zone}/lbs/{lb_id}` — query `release_ip` |
| `scaleway_lb_migrate_lb` | `POST /lb/v1/zones/{zone}/lbs/{lb_id}/migrate` — body `{ type }` |

- **Create LB body:** `{ name, project_id?, description?, ip_ids?: string[], assign_flexible_ip?, assign_flexible_ipv6?, type?, tags?, ssl_compatibility_level? }`
- **Fixed (2026-07):** the handler now sends `ip_ids` (array of IP IDs), matching the current zoned CreateLB request. The deprecated single `ip_id` field was replaced. Verified against the Scaleway Go SDK `api/lb/v1/lb_sdk.go` (`ZonedAPICreateLBRequest`).
- **Update LB body:** `{ name, description, tags?, ssl_compatibility_level? }` (name + description required by the schema).

## Frontends

| Tool | Method + Path |
|------|---------------|
| `scaleway_lb_list_frontends` | `GET /lb/v1/zones/{zone}/lbs/{lb_id}/frontends` |
| `scaleway_lb_get_frontend` | `GET /lb/v1/zones/{zone}/frontends/{frontend_id}` |
| `scaleway_lb_create_frontend` | `POST /lb/v1/zones/{zone}/lbs/{lb_id}/frontends` |
| `scaleway_lb_update_frontend` | `PUT /lb/v1/zones/{zone}/frontends/{frontend_id}` |
| `scaleway_lb_delete_frontend` | `DELETE /lb/v1/zones/{zone}/frontends/{frontend_id}` |

- **Create/Update frontend body:** `{ name, inbound_port, backend_id, timeout_client?, certificate_id?, certificate_ids?, enable_http3? }`

## Backends

| Tool | Method + Path |
|------|---------------|
| `scaleway_lb_list_backends` | `GET /lb/v1/zones/{zone}/lbs/{lb_id}/backends` |
| `scaleway_lb_get_backend` | `GET /lb/v1/zones/{zone}/backends/{backend_id}` |
| `scaleway_lb_create_backend` | `POST /lb/v1/zones/{zone}/lbs/{lb_id}/backends` |
| `scaleway_lb_update_backend` | `PUT /lb/v1/zones/{zone}/backends/{backend_id}` |
| `scaleway_lb_delete_backend` | `DELETE /lb/v1/zones/{zone}/backends/{backend_id}` |
| `scaleway_lb_add_backend_servers` | `POST /lb/v1/zones/{zone}/backends/{backend_id}/servers` — body `{ server_ip: string[] }` |
| `scaleway_lb_remove_backend_servers` | `DELETE /lb/v1/zones/{zone}/backends/{backend_id}/servers` — body `{ server_ip: string[] }` |
| `scaleway_lb_set_backend_servers` | `PUT /lb/v1/zones/{zone}/backends/{backend_id}/servers` — body `{ server_ip: string[] }` |

- **Create backend body:** `{ name, forward_protocol (tcp|http), forward_port, forward_port_algorithm?, sticky_sessions?, sticky_sessions_cookie_name?, health_check?, server_ip?, timeout_server?, timeout_connect?, timeout_tunnel?, on_marked_down_action?, proxy_protocol?, failover_host?, ssl_bridging?, ignore_ssl_server_verify?, redispatch_attempt_count?, max_retries?, max_connections?, timeout_queue? }`
  - `health_check`: `{ port, check_delay?, check_timeout?, check_max_retries?, tcp_config?, http_config?, https_config? }`
- **Update backend body:** same as create minus `health_check` and `server_ip`.

## Routes

| Tool | Method + Path |
|------|---------------|
| `scaleway_lb_list_routes` | `GET /lb/v1/zones/{zone}/routes` — query `frontend_id?`, `order_by?` |
| `scaleway_lb_get_route` | `GET /lb/v1/zones/{zone}/routes/{route_id}` |
| `scaleway_lb_create_route` | `POST /lb/v1/zones/{zone}/routes` — body `{ frontend_id, backend_id, match_sni?, match_host_header? }` |
| `scaleway_lb_update_route` | `PUT /lb/v1/zones/{zone}/routes/{route_id}` — body `{ backend_id, match_sni?, match_host_header? }` |
| `scaleway_lb_delete_route` | `DELETE /lb/v1/zones/{zone}/routes/{route_id}` |

## Certificates

| Tool | Method + Path |
|------|---------------|
| `scaleway_lb_list_certificates` | `GET /lb/v1/zones/{zone}/lbs/{lb_id}/certificates` |
| `scaleway_lb_get_certificate` | `GET /lb/v1/zones/{zone}/certificates/{certificate_id}` |
| `scaleway_lb_create_certificate` | `POST /lb/v1/zones/{zone}/lbs/{lb_id}/certificates` |
| `scaleway_lb_update_certificate` | `PUT /lb/v1/zones/{zone}/certificates/{certificate_id}` — body `{ name }` |
| `scaleway_lb_delete_certificate` | `DELETE /lb/v1/zones/{zone}/certificates/{certificate_id}` |

- **Create certificate body:** `{ name, letsencrypt?: { common_name, subject_alternative_name? }, custom_certificate?: { certificate_chain } }`

## Stats & Types

| Tool | Method + Path |
|------|---------------|
| `scaleway_lb_get_lb_stats` | `GET /lb/v1/zones/{zone}/lbs/{lb_id}/stats` — query `backend_id?` |
| `scaleway_lb_list_lb_types` | `GET /lb/v1/zones/{zone}/lb-types` — query `page`, `page_size` |

Scaleway [deprecated GetLBStats](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L6160-L6182).
[Monitor load balancer metrics in Cockpit](https://www.scaleway.com/en/docs/load-balancer/how-to/monitor-lb-cockpit/).

## Endpoints present in the official API but NOT exposed as tools
- ACL sub-resource (`/frontends/{frontend_id}/acls`), IP flexible-IP list/attach/detach, private-network attach/detach, alert-subscribers, TLS/SSL-compat listing.

## Enums (from `src/tools/lb/types.ts`)
- `forward_protocol`: `tcp`, `http`
- `forward_port_algorithm`: `roundrobin`, `leastconn`, `first`
- `sticky_sessions`: `none`, `cookie`, `table`
- `proxy_protocol`: `proxy_protocol_unknown|none|v1|v2|v2_ssl|v2_ssl_cn`
- `on_marked_down_action`: `on_marked_down_action_none`, `shutdown_sessions`
- `ssl_compatibility_level`: `ssl_compatibility_level_unknown`, `ssl_compatibility_level_intermediate`, `ssl_compatibility_level_modern`, `ssl_compatibility_level_old`
- **Fixed (2026-07):** the internal `CertificateType` enum typo `letsencryt` was corrected to `letsencrypt` (the official literal). The enum is not exposed on any tool input, so no wire format changed. Verified against the Scaleway Go SDK `api/lb/v1/lb_sdk.go` (`CertificateTypeLetsencrypt = "letsencrypt"`).

## Error codes
- 400 invalid input · 401/403 permission denied · 404 not found · 409 conflict · 429 rate limited · 500 server error.

## Failover groups and public IPAM

| Tool | Method and path | Wire contract |
|---|---|---|
| `scaleway_lb_list_failover_groups` | `GET /lb/v1/zones/{zone}/failover-groups` | Query `project_id`, `page`, `page_size`, optional `lb_id`, `ipam_id`, `order_by`. HTTP 200 returns `{ failover_groups, total_count }`. |
| `scaleway_lb_attach_ipam_ip` | `POST /lb/v1/zones/{zone}/lbs/{lb_id}/attach-ipam-ip` | JSON `{ ipam_ip_ids: string[] }`. HTTP 200 returns the LB, including its `id` and attached `ipam_ips` when present. |
| `scaleway_lb_move_regional_ipam_ip` | `POST /lb/v1/zones/{zone}/lbs/{lb_id}/move-regional-ipam-ip` | JSON `{ ipam_id: string }`. Empty HTTP 204 yields `{ success: true }` in MCP. |

Listing defaults to the configured project and zone, page 1 and page size 50. The MCP page range is 1–4294967295, within the SDK’s [uint32 page field](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L4210-L4232). The provider defaults to `created_at_asc` and accepts `created_at_desc`. Each group contains `ipam_id` and `lbs` with `lb_id`, `lb_zone` and boolean `active`. Both IDs must be bare UUIDs and each peer must use a supported LB zone. A malformed ID or unsupported peer zone yields 502 with `invalid_schema` before pagination. The [SDK response](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L2731-L2735) defines `total_count` as uint64. MCP accepts counts from 0 through 9007199254740991, the largest safe JavaScript integer. Larger counts yield a sanitized 502 before pagination to prevent rounding. MCP returns `{ items, totalCount, page, pageSize }` with the original group fields.

All three tools reject unknown keys in gateway and flat calls. The [SDK zone list](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L4876-L4878) and the converted mirror agree on `fr-par-1`, `fr-par-2`, `nl-ams-1`, `nl-ams-2`, `nl-ams-3`, `pl-waw-1`, `pl-waw-2` and `pl-waw-3`. This also applies to the configured default for listing.

The [SDK LB response](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L1388-L1453) supplies the attach projection. It requires a nonempty `id` and validates known fields when present, including arrays of `instances`, `ip` and `ipam_ips`, the nullable `subscriber` object, timestamps, status and [SSL compatibility](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L1084-L1090). A non-null [subscriber](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L1291-L1297) has exactly one non-null configuration object, `email_config` or `webhook_config`. The other field may be absent or null. The [SDK destination fields](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L1148-L1157) are strings. The converted mirror leaves them optional, so the selected object may be empty. When present, `email_config.email` and `webhook_config.uri` must be strings. If an address change returns an error, inspect the load balancer before retrying.

Both writes require an explicit zone and target LB UUID. Attaching one or more public IPAM addresses enables public traffic on them. A regional address can be shared by at most one LB per zone. Moving one regional IP redirects its traffic to the target peer. Only listing is available in read-only mode.

Invalid inputs fail locally. HTTP 400, 401/403, 404, 409 and 429 retain their status in the structured error. Provider details are suppressed. Malformed success payloads yield 502.

The [pinned Scaleway Go SDK](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go) defines the zoned request and response types and methods [ListFailoverGroups](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L5446), [AttachIpamIP](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L5159) and [MoveRegionalIpamIP](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/lb/v1/lb_sdk.go#L5412). The SDK passes a nil response destination for move. The [December 25 converted mirror](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs) supports the 200/204 status codes. Its supplied JSON has SHA-256 `4cb76c1ce9c9706e022c9e6a9b7e4dcffafadacd332017155d3086f0a00fa175`. The [SDK projection](../../../scripts/contract-overrides/lb.json) records the official source digest. Live availability remains unverified.
