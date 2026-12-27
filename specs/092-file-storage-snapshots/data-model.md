# Snapshot data model

A snapshot belongs to a region, project and organization. The parent filesystem carries its own ID and name and can become null after deletion. The API reports size in bytes and timestamps as nullable fields. Status describes the current operation, including creation, deletion and cloning. The server forwards the snapshot and its SRN with the original field names.

The [service reference](../scaleway-api/file-storage/api-reference.md#snapshots) defines the fields and lifecycle values. The [wire projection](../../scripts/contract-overrides/file-storage.json) validates the response, and [Zod schemas](../../src/tools/file-storage/types.ts) define tool inputs and entity types.
