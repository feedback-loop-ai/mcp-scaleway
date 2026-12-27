# MCP snapshot contract

The gateway IDs below use the `file_storage_` prefix. Flat names add `scaleway_`. Every call requires `region` set to `fr-par`. List pages range from 1 to 2147483647. IDs are UUIDs. The [service reference](../../scaleway-api/file-storage/api-reference.md#snapshots) supplies the exact HTTP fields and source evidence.

| Gateway ID | Required additional inputs | Optional inputs | Result | Permission |
| --- | --- | --- | --- | --- |
| `file_storage_list_snapshots` | None | `projectId`, `organizationId`, `filesystemId`, `snapshotIds`, `name`, `tags`, `orderBy`, `page`, `pageSize` | Snapshot page | Read |
| `file_storage_get_snapshot` | `snapshotId` | None | Snapshot | Read |
| `file_storage_create_snapshot` | `filesystemId`, `name` | `projectId`, `tags` | Snapshot | Write |
| `file_storage_update_snapshot` | `snapshotId` and at least one of `name`, `tags` | Other metadata field | Snapshot | Write |
| `file_storage_delete_snapshot` | `snapshotId` | None | Snapshot | Destructive write |

The gateway accepts reads through `scaleway_read` and authorized operations through `scaleway_call`. Read-only mode excludes writes across both surfaces. A conflicting scope, empty list filter string or empty patch fails validation before transport. An explicit `tags: []` in a patch clears all tags. Setup errors direct operators to check SDK configuration and credentials. If a write fails, check the snapshot state before retrying because the request may have taken effect. The [contract tests](../../../tests/contract/file-storage/snapshots.contract.test.ts) exercise both interfaces.
