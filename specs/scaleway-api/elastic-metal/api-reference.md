# Scaleway Elastic Metal (Bare Metal) API Reference

> **Provenance (D3).**
> - schema-url: https://www.scaleway.com/en/developers/api/elastic-metal/v1/schema.yml
> - version: v1
> - fetched: 2026-09-11
> - sha256: 62fd3167e1c20c2554f81271593e76bebeae5501cd94a3eb1b72241962ea76ab

> **Envelope boundary (Decision 1).** Upstream Scaleway JSON is snake_case and is
> passed through by this server without renaming — `total_count` and any other
> `*count*` field in a response body is the upstream field, verbatim. The MCP
> list envelope is this server's own camelCase boundary and is defined once in
> `src/shared/pagination.ts` (`buildPaginatedResponse`): `{ items, totalCount,
> page, pageSize }`. Wherever this document says `total_count`, that is the
> upstream field on the wire; wherever it says `totalCount`, that is the MCP
> envelope field. `total_pages` is neither: it belongs to the MCP envelope only
> when this server computes it — it is not an upstream Scaleway field.

Base URLs:
- Servers, offers, OS, BMC and private networks: `https://api.scaleway.com/baremetal/v1/zones/{zone}`
- Flexible IPs: `https://api.scaleway.com/flexible-ip/v1alpha1/zones/{zone}`

- Official docs: https://www.scaleway.com/en/developers/api/elastic-metal/
- API versions: Bare Metal **v1**; Flexible IP **v1alpha1**
- Scope: **zonal**. Zones include `fr-par-1`, `fr-par-2`, `nl-ams-1`, `nl-ams-2`, `pl-waw-2`, `pl-waw-3` (validated by `ScalewayZone`).
- Transport note: handlers call `client.fetch({ method, path, urlParams?, body?, headers? })` from `@scaleway/sdk-client` with a **relative** `path` (`/baremetal/v1/zones/{zone}/...` or `/flexible-ip/v1alpha1/zones/{zone}/...`) — the SDK prefixes `https://api.scaleway.com` verbatim, so the path must start with `/`. Query strings are passed as `URLSearchParams` via `urlParams`; JSON bodies are pre-serialised strings sent with `Content-Type: application/json`. The SDK resolves with the parsed JSON body, resolves `undefined` on `204 No Content` (normalized to `{}` by the handlers), and throws `ScalewayError` (`.status`) on non-2xx, which `mapScalewayError` turns into the error types below.

## Authentication

- Header: `X-Auth-Token: <secret_key>` (injected by `@scaleway/sdk-client`).

## Pagination

- Query params: `page` (int, 1-indexed), `page_size` (int). Tool defaults `page=1`, `page_size=50`.
- List responses include `total_count`; the tool wraps collections with `buildPaginatedResponse()`.

## Servers

### List Servers
`GET /baremetal/v1/zones/{zone}/servers`
- Tool: `scaleway_elastic_metal_list_servers`
- Query: `project_id`, `name`, `tags` (repeatable), `status`, `order_by`, `page`, `page_size`
- Response: `{ servers: Server[], total_count: number }`

### Get Server
`GET /baremetal/v1/zones/{zone}/servers/{server_id}`
- Tool: `scaleway_elastic_metal_get_server`
- Response: `Server` object (id, name, offer_id, status, ips, domain, boot_type, install, options, tags, …)

### Create Server
`POST /baremetal/v1/zones/{zone}/servers`
- Tool: `scaleway_elastic_metal_create_server`
- Body: `{ offer_id (required), name (required), description, tags, project_id? }` (API also accepts `option_ids`; not sent by the tool)
- Response: `Server` object (status typically `delivering`)

### Delete Server
`DELETE /baremetal/v1/zones/{zone}/servers/{server_id}`
- Tool: `scaleway_elastic_metal_delete_server`
- Response: `Server` object (status `deleting`)

### Install Server
`POST /baremetal/v1/zones/{zone}/servers/{server_id}/install`
- Tool: `scaleway_elastic_metal_install_server`
- Body: `{ os_id (required), hostname (required), ssh_key_ids (required, min 1), password?, service_user?, service_password? }` (API also accepts `user`; not sent by the tool)
- Response: `Server` object

## Server Actions

The Bare Metal API exposes **separate** action endpoints (not a single `/action` endpoint).

### Reboot Server
`POST /baremetal/v1/zones/{zone}/servers/{server_id}/reboot`
- Tool: `scaleway_elastic_metal_reboot_server`
- Body: `{ boot_type? }` (e.g. `normal`, `rescue`)
- Response: `Server` object

### Start Server
`POST /baremetal/v1/zones/{zone}/servers/{server_id}/start`
- Tool: `scaleway_elastic_metal_start_server`
- Body: `{ boot_type? }`
- Response: `Server` object

### Stop Server
`POST /baremetal/v1/zones/{zone}/servers/{server_id}/stop`
- Tool: `scaleway_elastic_metal_stop_server`
- Body: `{}`
- Response: `Server` object

## Server commitments

Both requests require `zone` and `server_id` in the path, the standard `X-Auth-Token` header and a JSON body. There are no query parameters or pagination. Both require write access. Scaleway determines eligibility. The server reports errors using the mappings below, omits provider error details and sends each change once. The transport rejects redirects to prevent replaying a paid change.

The supported zones are `fr-par-1`, `fr-par-2`, `nl-ams-1`, `nl-ams-2`, `pl-waw-2` and `pl-waw-3`. [API.Zones](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L2520)

Both MCP surfaces reject unsupported zones and extra arguments such as `dryRun` before dispatch. Supplying both `period` and `auto_renewal` also fails validation.

### Update Server Commitment

`POST /baremetal/v1/zones/{zone}/servers/{server_id}/update-commitment`

- Tool for #91 is `scaleway_elastic_metal_update_server_commitment`.
- Body is `{"auto_renewal": false}` or `{"auto_renewal": true}`. Enabling automatic renewal can extend billing beyond the current term.
- Returns the updated `Server`. [UpdateServerCommitment](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L3109)

### Upgrade Server Commitment

`POST /baremetal/v1/zones/{zone}/servers/{server_id}/upgrade-commitment`

- Tool for #91 is `scaleway_elastic_metal_upgrade_server_commitment`.
- Body is `{"period": "one_year"}` with an explicit choice of `one_month`, `six_months`, `one_year`, `two_years` or `three_years`. Starting or upgrading can incur charges for the selected term.
- Returns the resulting `Server`. [UpgradeServerCommitment](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L3073)

### Response and evidence

The [Server](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L1430) is returned directly. The executable contract requires a nonempty string `id` and validates the other documented fields when present. The optional [commitment](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L1124) contains `period` (including the response sentinel `unknown_period`), `auto_renewal` (boolean), `discount_rate_percent` (uint32) and nullable timestamps `started_at`, `renew_at`, `end_at`.

The SDK represents `user_data` as a byte slice pointer, serialized as a single base64 string (including the empty string) or null. Both `install` and `rescue_server` can be null. An installation can include a string `network_boot_url`, a boolean `network_boot_persistent` and a nullable `partitioning_schema`. The partitioning schema accepts a ZFS object or null for `zfs`. Each option's `type` follows the SDK OptionType enum. Exactly one of `license`, `public_bandwidth`, `private_network`, `remote_access` and `certification` must contain an object. [Schema](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L1037) · [Server](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L1479) · [ServerInstall and ServerOption](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/baremetal/v1/baremetal_sdk.go#L1146)

Partition sizes and public and private option bandwidths must be integers from 0 through 9007199254740991. Larger values yield `502 invalid_schema`.

Client initialization failures give configuration guidance before dispatch. An invalid HTTP 200 response can follow a successful billable change. If the outcome is uncertain, check the server's current commitment with `scaleway_elastic_metal_get_server`. Its older response contract can reject base64 `user_data` or a null `rescue_server`. If GET fails or the commitment is missing, ask Scaleway Support to confirm the term, renewal setting and billing outcome using the zone, server ID and request time. Do not retry while the billing outcome remains unknown.

The [SDK projection](../../../scripts/contract-overrides/elastic-metal-commitments.json) uses the pinned official Go SDK reviewed offline on 2026-12-27 (SHA-256 `23da10335056bda58d8fd47e4a1346e4a89b711932cee7b3bf7841077174ec05`) and the September Server component for shared fields. The [December 25 converted mirror](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs) corroborates the routes, zone lists and HTTP 200 response (converted.json SHA-256 `c74804b669063275e976496963309af0d93d8a04c87ad100e79151090cce7d11`). Live availability remains unverified.

## Offers & OS

### List Offers
`GET /baremetal/v1/zones/{zone}/offers`
- Tool: `scaleway_elastic_metal_list_offers`
- Query: `subscription_period`, `page`, `page_size`
- Response: `{ offers: Offer[], total_count: number }`

### List OS
`GET /baremetal/v1/zones/{zone}/os`
- Tool: `scaleway_elastic_metal_list_oss`
- Query: `offer_id`, `page`, `page_size`
- Response: `{ os: OS[], total_count: number }` — the API wrapper key is `os` (`ListOSResponse` in the official OpenAPI schema and `unmarshalListOSResponse` in `@scaleway/sdk-js`); the tool name keeps the historical `list_oss` spelling

## BMC Access

### Get BMC Access
`GET /baremetal/v1/zones/{zone}/servers/{server_id}/bmc-access`
- Tool: `scaleway_elastic_metal_get_bmc_access`
- Response: `BMCAccess` object (url, login, password, expires_at). Access is time-limited.

## Flexible IPs

Flexible IPs for Elastic Metal use a **separate API**, not `/baremetal/v1/.../ips`.

- Official docs: https://www.scaleway.com/en/developers/api/elastic-metal/flexible-ip/
- Verified against the official Flexible IP OpenAPI schema, version `v1alpha1`
  (`scaleway.flexible_ip.v1alpha1.ListFlexibleIPsResponse` / `FlexibleIP`).
- Operations: `ListFlexibleIPs`, `CreateFlexibleIP`, `DeleteFlexibleIP`.
- Compatibility: tool names and inputs remain unchanged. List input `server_id` maps to
  the API's one-element `server_ids` array; delete input `ip_id` supplies path `fip_id`.
- Transport contracts: `tests/contract/tools/elastic-metal/flexible-ip.transport.test.ts`
  exercises these handlers with the real SDK client and an in-memory HTTP transport
  (no real credentials or network), including URL, auth, query/body, responses and errors.

### FlexibleIP object

Fields: `id`, `organization_id`, `project_id`, `description`, `tags`, `created_at`,
`updated_at`, `status`, `ip_address` (CIDR), `mac_address`, `server_id` (nullable),
`reverse`, `zone`. Status is `unknown` | `ready` | `updating` | `attached` | `error` |
`detaching` | `locked`. Create returns this object directly, with no `ip` wrapper.

### List IPs
`GET /flexible-ip/v1alpha1/zones/{zone}/fips`
- Tool: `scaleway_elastic_metal_list_ips`
- Query sent by the tool: `project_id`, `server_ids` (repeatable array query parameter,
  one occurrence for the compatible singular `server_id` input), `order_by`, `page`,
  `page_size`. Never sends the unsupported singular query parameter `server_id`.
- `order_by`: `created_at_asc` | `created_at_desc` (API default `created_at_asc`). The
  existing string input is retained for compatibility; unsupported values are rejected
  by the API.
- API also accepts `organization_id`, `tags`, `status`; not exposed by this tool.
- Response (`200`): `{ flexible_ips: FlexibleIP[], total_count: number }`, **not** `ips`.
  The tool returns the `flexible_ips` collection as `items` with `totalCount`, `page`,
  `pageSize` from `buildPaginatedResponse()`. An empty collection stays `[]`.

### Create IP
`POST /flexible-ip/v1alpha1/zones/{zone}/fips`
- Tool: `scaleway_elastic_metal_create_ip`
- JSON body: `{ project_id (required), description, tags, server_id? }`.
  Tool defaults: `description: ""`, `tags: []`; omitted `server_id` is not sent.
  The API also accepts `reverse`, `is_ipv6`; not exposed by this tool.
- Response (`200`): `FlexibleIP` object.

### Delete IP
`DELETE /flexible-ip/v1alpha1/zones/{zone}/fips/{fip_id}`
- Tool: `scaleway_elastic_metal_delete_ip` (input `ip_id` supplies `{fip_id}`).
- No request body or query parameters.
- Response: `204 No Content`. SDK resolves `undefined`; the tool normalizes this to
  an empty JSON object (`{}`) in a valid MCP text result.

All three operations use `X-Auth-Token` authentication. Non-2xx SDK errors expose
`.status` and are mapped using the Error Codes table below.

## Private Networks

Elastic Metal servers can be attached to Scaleway VPC Private Networks (L2, up to 8 per
server, 1 Gbps). This is the Bare Metal **Private Network API** (part of `baremetal/v1`).

- Official docs: https://www.scaleway.com/en/developers/api/elastic-metal/private-network/
- Verified against the Scaleway Go SDK (`api/baremetal/v1/baremetal_sdk.go`,
  `PrivateNetworkAPI`) — the authoritative source. Note the **list** operation uses a
  zone-level collection path (`/server-private-networks`), while add/set/delete are nested
  under `/servers/{server_id}/private-networks`.

### ServerPrivateNetwork object

Fields: `id`, `project_id`, `server_id`, `private_network_id`, `vlan` (uint32, nullable),
`status` (`unknown` | `attaching` | `attached` | `error` | `detaching` | `locked`),
`created_at`, `updated_at`.

### List Server Private Networks
`GET /baremetal/v1/zones/{zone}/server-private-networks`
- Tool: `scaleway_elastic_metal_list_server_private_networks`
- Query: `server_id`, `private_network_id`, `organization_id`, `project_id`, `order_by`
  (`created_at_asc` | `created_at_desc` | `updated_at_asc` | `updated_at_desc`),
  `page`, `page_size`
- Response: `{ server_private_networks: ServerPrivateNetwork[], total_count: number }`
  (wrapped by `buildPaginatedResponse()`)

### Add Server Private Network
`POST /baremetal/v1/zones/{zone}/servers/{server_id}/private-networks`
- Tool: `scaleway_elastic_metal_add_server_private_network`
- Body: `{ private_network_id (required) }`
- Response: `ServerPrivateNetwork` object (status typically `attaching`)

### Set Server Private Networks
`PUT /baremetal/v1/zones/{zone}/servers/{server_id}/private-networks`
- Tool: `scaleway_elastic_metal_set_server_private_networks`
- Body: `{ private_network_ids: string[] }` — replaces the full set; pass `[]` to detach all
- Response: `{ server_private_networks: ServerPrivateNetwork[] }` (no `total_count`)

### Delete Server Private Network
`DELETE /baremetal/v1/zones/{zone}/servers/{server_id}/private-networks/{private_network_id}`
- Tool: `scaleway_elastic_metal_delete_server_private_network`
- Response: empty body (`204`, normalized to `{}`)

## Error Codes

| HTTP | Mapped type          |
|------|----------------------|
| 400  | `invalid_input`      |
| 401  | `permission_denied`  |
| 403  | `permission_denied`  |
| 404  | `not_found`          |
| 429  | `rate_limited`       |
| 500  | `server_error`       |
| other| `server_error`       |

## Notes / Deviations

- Reboot/start/stop are **separate endpoints** per the official docs, matching the implementation. (An auto-summary of the docs at one point suggested a single `/action` endpoint — that is the *Instance* API pattern, not Bare Metal; it was ruled out by a targeted docs fetch.)
- `create_server` and `install_server` omit the optional `option_ids` / `user` fields the API accepts; not a correctness issue for the exposed tools.
