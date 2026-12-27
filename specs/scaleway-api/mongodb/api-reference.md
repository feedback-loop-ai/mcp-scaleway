# Scaleway Managed MongoDB® API Reference (v1 — GA)

> **Provenance (D3).**
> - schema-url: https://www.scaleway.com/en/developers/api/managed-database-mongodb/v1/schema.yml
> - version: v1
> - fetched: 2026-09-11
> - sha256: 410038b539a20ca2e93ea3ffd2a3bf42c81850c5e7829beda87d7e61202ea698

Official reference: https://www.scaleway.com/en/developers/api/managed-database-mongodb
Cross-checked against the Go SDK: https://pkg.go.dev/github.com/scaleway/scaleway-sdk-go/api/mongodb/v1

Base URL: `https://api.scaleway.com/mongodb/v1/regions/{region}`

Tools live in `src/tools/mongodb/`. Each endpoint below is annotated with the MCP
tool that invokes it. Verified against the implementation in
`src/tools/mongodb/handlers.ts`.

## Migration note: v1alpha1 → v1

This area was migrated from the deprecated `mongodb/v1alpha1` API to the GA
`mongodb/v1` API. Notable renames vs v1alpha1:

- Base path `/mongodb/v1alpha1/regions` → `/mongodb/v1/regions`.
- Instance node count field `node_number` → `node_amount`
  (Create Instance and Restore Snapshot request bodies).
- Volume detail fields `{ volume_type, volume_size }` → `{ type, size_bytes }`
  (Create Instance request body / Instance response).
- Restore Snapshot no longer takes a full `volume` object; it takes a single
  `volume_type` (a `VolumeType` enum value).
- List Node Types query parameter `include_disabled_types` → `include_disabled`.
- Create Instance gained an optional `endpoints` array (EndpointSpec).
- Update Instance gained snapshot-schedule fields
  (`snapshot_schedule_frequency_hours`, `snapshot_schedule_retention_days`,
  `is_snapshot_schedule_enabled`).

Snapshots remain **region-level** in v1 (`/snapshots`), i.e. list / create /
get / delete / restore are not nested under an instance path; the instance is
referenced by `instance_id` in the query (list) or body (create).

## Authentication
- Header: `X-Auth-Token: <secret_key>`

## Pagination
- Query params: `page` (int, 1-indexed), `page_size` (int, max 100).
- List responses: `{ <collection>: T[], total_count: number }`.

## Enums

- `InstanceStatus`: unknown_status, ready, provisioning, configuring, deleting,
  error, initializing, locked, snapshotting
- `MaintenanceStatus`: unknown_status, planned, done, cancelled, ongoing, error
- `SnapshotStatus`: unknown_status, creating, ready, restoring, deleting, error,
  locked
- `VolumeType`: sbs_5k, sbs_15k

## Input formats

- For instance creation and version filtering, use `major.minor` (e.g. `7.0`).
  Call `scaleway_mongodb_list_versions` to find available versions.
- Instance names, snapshot names, usernames and instance creation node types
  accept ASCII letters, digits, hyphens and underscores. Instance creation
  and list filters also allow `=` in tags.

## Instances

### List Instances — `scaleway_mongodb_list_instances`
`GET /instances`
- Query: `page` (int), `page_size` (int), `name` (string), `tags` (string[]),
  `project_id` (string), `organization_id` (string), `order_by` (string:
  created_at_asc|created_at_desc|name_asc|name_desc|status_asc|status_desc)
- The API also supports `has_maintenance` (bool). The tool omits this filter.
- Response: `{ instances: Instance[], total_count: number }`

### Get Instance — `scaleway_mongodb_get_instance`
`GET /instances/{instance_id}`
- Response: Instance object

### Create Instance — `scaleway_mongodb_create_instance`
`POST /instances`
- Body: `{ project_id, name, version, node_type, node_amount, user_name,
  password, tags?, volume?, endpoints? }`
- `volume`: `{ type: VolumeType, size_bytes: number }`
- `endpoints`: `EndpointSpec[]` where EndpointSpec is
  `{ private_network?: { private_network_id }, public_network?: {} }`
- Response: Instance object (status: provisioning)

### Update Instance — `scaleway_mongodb_update_instance`
`PATCH /instances/{instance_id}`
- Body: `{ name?, tags?, snapshot_schedule_frequency_hours?,
  snapshot_schedule_retention_days?, is_snapshot_schedule_enabled? }`
- Response: Instance object

### Delete Instance — `scaleway_mongodb_delete_instance`
`DELETE /instances/{instance_id}`
- Response: Instance object (status: deleting)

### Instance object (response shape)
`{ id, srn, name, project_id, organization_id, status, version, tags, node_amount,
node_type, volume, endpoints, created_at, region, snapshot_schedule, settings,
upgradable_versions, maintenances }`

Each entry in `maintenances` includes its own `region`, `srn` and `status`
(`MaintenanceStatus`). A status of `error` indicates a failed maintenance
operation. The `workflow` identifies an `engine_upgrade`, a `service_update`
or an `infrastructure_update` with a `kubernetes_version_name`.

## Users

### List Users — `scaleway_mongodb_list_users`
`GET /instances/{instance_id}/users`
- Query: `page` (int), `page_size` (int), `name` (string), `order_by` (string:
  name_asc|name_desc)
- Response: `{ users: User[], total_count: number }`

### Create User — `scaleway_mongodb_create_user`
`POST /instances/{instance_id}/users`
- Body: `{ name, password }`
- Response: User object

### Update User — `scaleway_mongodb_update_user`
`PATCH /instances/{instance_id}/users/{name}`
- Body: `{ password? }`
- Response: User object

### Delete User — `scaleway_mongodb_delete_user`
`DELETE /instances/{instance_id}/users/{name}`
- Response: empty (204)

## Snapshots (region-level)

### List Snapshots — `scaleway_mongodb_list_snapshots`
`GET /snapshots`
- Query: `page` (int), `page_size` (int), `instance_id` (string), `name`
  (string), `project_id` (string), `organization_id` (string), `order_by`
  (string: created_at_asc|created_at_desc|name_asc|name_desc)
- Response: `{ snapshots: Snapshot[], total_count: number }`

### Create Snapshot — `scaleway_mongodb_create_snapshot`
`POST /snapshots`
- Body: `{ instance_id, name, expires_at? }` (expires_at is ISO 8601)
- Response: Snapshot object (status: creating)

### Restore Snapshot — `scaleway_mongodb_restore_snapshot`
`POST /snapshots/{snapshot_id}/restore`
- Body: `{ instance_name, node_type, node_amount, volume_type }`
- Response: Instance object (the newly restored instance)

### Delete Snapshot — `scaleway_mongodb_delete_snapshot`
`DELETE /snapshots/{snapshot_id}`
- Response: Snapshot object (status: deleting)

### Snapshot object (response shape)
`{ id, srn, instance_id, name, status, size_bytes, expires_at, created_at,
updated_at, instance_name, node_type, volume_type, region }`

## Reference

### List Node Types — `scaleway_mongodb_list_node_types`
`GET /node-types`
- Query: `page` (int), `page_size` (int), `include_disabled` (bool)
- The API also supports `project_id` (string). The tool omits this filter.
- Response: `{ node_types: NodeType[], total_count: number }`
- NodeType: `{ name, stock_status, description, vcpus, memory_bytes,
  available_volume_types, disabled, beta, instance_range }`

### List Versions — `scaleway_mongodb_list_versions`
`GET /versions`
- Query: `page` (int), `page_size` (int), `version` (string, `major.minor`)
- Response: `{ versions: Version[], total_count: number }`

## Error codes
Standard Scaleway error envelope. Mapped by `src/shared/errors.ts`:
- 400 → invalid_input
- 401/403 → permission_denied
- 404 → not_found
- 429 → rate_limited
- 5xx → server_error
