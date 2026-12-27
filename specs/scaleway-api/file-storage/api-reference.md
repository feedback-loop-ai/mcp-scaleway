# Scaleway File Storage API Reference

> **Provenance (D3).**
> - schema-url: https://www.scaleway.com/en/developers/api/file-storage/v1alpha1/schema.yml
> - version: v1alpha1
> - fetched: 2026-09-11
> - sha256: 3f4707d4c1c1f543b02d2ee5ce808c02f3c784ed7b1de68c7762e86f7a9257f9

Official reference: https://www.scaleway.com/en/developers/api/file-storage/
Cross-checked against the Scaleway SDK definition (`scaleway-sdk-go/api/file/v1alpha1`).

Product status: **Beta**. API version: **v1alpha1**.

Base URL: `https://api.scaleway.com/file/v1alpha1/regions/{region}`

All endpoints are **region-scoped** (e.g. `fr-par`, `nl-ams`, `pl-waw`). File Storage
provides managed network filesystems (POSIX file systems) that can be attached to
compute resources such as Instances within the same region.

Tools live in `src/tools/file-storage/`. Each endpoint below is annotated with the
MCP tool that invokes it. Verified against `src/tools/file-storage/handlers.ts`.

## Authentication
- Header: `X-Auth-Token: <secret_key>` (applied by the shared Scaleway client)

## Pagination
- Query params: `page` (int, 1-indexed), `page_size` (int, max 100)
- List responses include `total_count` (integer) alongside the item array.

## Entities

### FileSystem
| Field | Type | Notes |
|-------|------|-------|
| `id` | string (uuid) | File system ID |
| `name` | string | |
| `size` | integer | Size in **bytes** |
| `status` | FileSystemStatus | see enum below |
| `project_id` | string (uuid) | |
| `organization_id` | string (uuid) | |
| `tags` | string[] | |
| `number_of_attachments` | integer | Count of resources the FS is attached to |
| `region` | string | |
| `created_at` | string (RFC 3339) | |
| `updated_at` | string (RFC 3339) | |

### Attachment
| Field | Type | Notes |
|-------|------|-------|
| `id` | string (uuid) | Attachment ID |
| `filesystem_id` | string (uuid) | |
| `resource_id` | string (uuid) | Attached resource ID |
| `resource_type` | AttachmentResourceType | see enum below |
| `zone` | string \| null | Zone of the attached resource |

## Enums

### FileSystemStatus
`unknown_status`, `available`, `error`, `creating`, `updating`, `snapshotting`

### AttachmentResourceType
`unknown_resource_type`, `instance_server`

### ListFileSystemsRequestOrderBy
`created_at_asc` (default), `created_at_desc`, `name_asc`, `name_desc`

## File Systems

### List File Systems — `scaleway_file_storage_list_filesystems`
`GET /filesystems`
- Query: `page` (int), `page_size` (int), `project_id` (string), `organization_id` (string), `name` (string), `tags` (string[], repeatable), `order_by` (string)
- Response: `{ filesystems: FileSystem[], total_count: number }`

### Get File System — `scaleway_file_storage_get_filesystem`
`GET /filesystems/{filesystem_id}`
- Response: FileSystem object

### Create File System — `scaleway_file_storage_create_filesystem`
`POST /filesystems`
- Body: `{ name, size, project_id?, tags? }` (`size` in bytes; must respect product min/max)
- Response: FileSystem object (status: `creating`)

### Update File System — `scaleway_file_storage_update_filesystem`
`PATCH /filesystems/{filesystem_id}`
- Body: `{ name?, size?, tags? }` (`size` can only be increased; drives the resize action)
- Response: FileSystem object

### Delete File System — `scaleway_file_storage_delete_filesystem`
`DELETE /filesystems/{filesystem_id}`
- Deletes a **detached** file system.
- Response: 204 No Content (the MCP tool returns `{ deleted: true, id }`)

## Attachments

### List Attachments — `scaleway_file_storage_list_attachments`
`GET /attachments`
- Query: `page` (int), `page_size` (int), `filesystem_id` (string), `resource_id` (string), `resource_type` (string), `zone` (string)
- Response: `{ attachments: Attachment[], total_count: number }`

## Snapshots

The five routes use the official [Scaleway Go SDK at 38737a87](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go) as their primary source. The offline `file_sdk.go` SHA-256 is `1232a84d866a0b5305f7182599542396bc53b28accf0e4d54ec68aa9f5384a89`. The [December 25 converted mirror](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs) corroborates the paths and HTTP 200 response schemas. Its `converted.json` SHA-256 is `0d834b68fd50c075b61dfb3923182a89bd25063ab1b4d4653554070399d091b3`. The [SDK projection](../../../scripts/contract-overrides/file-storage.json) records the executable contract. This offline review establishes SDK support. Live availability remains unverified.

All five snapshot paths require `fr-par`, the sole region in [API.Regions()](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go#L783) and each converted path enum. All calls use the regional base URL and authentication above. The MCP inputs use camelCase. The wire fields below use snake_case. The server passes through snapshot fields verbatim and wraps lists in its own camelCase pagination envelope.

Both flat and gateway calls reject unknown arguments to create, update and delete before sending an HTTP request. For example, passing `dryRun: true` to delete fails validation and leaves the snapshot untouched.

### Snapshot

The [SDK entity](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go#L394) contains the following fields.

| Wire fields | Type |
| --- | --- |
| `id`, `project_id`, `organization_id` | Bare 36-character UUID strings |
| `name`, `region`, `srn` | Strings |
| `parent_filesystem` | Object with a bare 36-character UUID `id` and string `name`, or null after parent deletion |
| `size` | Byte count from 0 through 9007199254740991 or null |
| `created_at`, `updated_at` | RFC 3339 timestamps or null |
| `tags` | Array of strings |
| `status` | `unknown_status`, `available`, `error`, `creating`, `deleting`, `deleted`, `locked`, `cloning` |

### List snapshots

[GET /snapshots](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go#L1178) · `scaleway_file_storage_list_snapshots`

- Supply one of `project_id` or `organization_id`. The required server configuration `SCW_DEFAULT_PROJECT_ID` supplies the project when both are omitted. Supplying both returns `invalid_input`.
- Optional filters include `filesystem_id` and `name`. Repeat `snapshot_ids` and `tags` for multiple values. Each array matches any of its supplied values. A supplied name and each tag must be nonempty because the SDK drops empty query values.
- `order_by` accepts `created_at_asc` (upstream default), `created_at_desc`, `name_asc` or `name_desc`. The signed 32-bit `page` ranges from 1 to 2147483647. The MCP defaults are `page=1` and `page_size=50` with a maximum size of 100. The SDK documents an upstream size default of 20.
- HTTP 200 returns `{ snapshots: Snapshot[], total_count: number }`. MCP returns `{ items, totalCount, page, pageSize }`.

### Create snapshot

[POST /snapshots](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go#L1233) · `scaleway_file_storage_create_snapshot`

The filesystem must be available. The JSON body contains `filesystem_id`, a nonempty `name`, `project_id` (defaults to the configured project) and optional string array `tags`. HTTP 200 returns a Snapshot, potentially in `creating` state.

### Get snapshot

[GET /snapshots/{snapshot_id}](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go#L1098) · `scaleway_file_storage_get_snapshot`

The path requires a snapshot UUID. HTTP 200 returns its current Snapshot.

### Update snapshot

[PATCH /snapshots/{snapshot_id}](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go#L1301) · `scaleway_file_storage_update_snapshot`

Supply a nonempty `name`, replacement `tags`, or both in the JSON body. Omitted fields keep their values. An empty tags array clears all tags. HTTP 200 returns the Snapshot.

### Delete snapshot

[DELETE /snapshots/{snapshot_id}](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/file/v1alpha1/file_sdk.go#L1270) · `scaleway_file_storage_delete_snapshot`

This destructive write returns the HTTP 200 Snapshot, including a possible `deleting` state. Use get to check progress. Read-only mode excludes create, update and delete.

## Error Codes
Standard Scaleway HTTP error codes, mapped by the shared error handler:
- `400` invalid_input — malformed request / invalid size
- `401` / `403` permission_denied — missing or insufficient credentials
- `404` not_found — file system, snapshot or attachment does not exist
- `429` rate_limited — too many requests
- `5xx` server_error

## Out of Scope (owned by other APIs)
- **Attaching / detaching** a file system to an Instance is performed via the Instance
  API (`POST /instance/v1/zones/{zone}/servers/{server_id}/attach-filesystem` and the
  corresponding detach action), not the File Storage API. Those operations belong to the
  `instances` tool area and are therefore not exposed by this vertical. The File Storage
  API only lets you *list* attachments.
