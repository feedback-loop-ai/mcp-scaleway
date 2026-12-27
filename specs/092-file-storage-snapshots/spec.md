# Regional File Storage snapshots

**Issue** #92 in epic #85 · **Branch** `brokkr/92-file-storage` · **Date** 2026-12-27

## User story (P1)

A storage operator needs to capture an available filesystem, find the resulting snapshot, inspect its progress, change its metadata and delete it when it is no longer needed.

## Acceptance scenarios

1. Given an available filesystem, creating a named snapshot with a project and optional tags returns its current state, including `creating`.
2. Given a regional collection, the operator can select a project or organization, filter by filesystem, IDs, name and tags, then order and page through the results. Omitting both scopes selects the configured project. Supplying both fails locally.
3. Given a snapshot ID, the operator can inspect all lifecycle states, including a snapshot whose parent was deleted. A rename preserves tags. Replacing tags preserves the name. An empty array clears tags.
4. Deletion returns the snapshot, including `deleting`. A failed deletion returns a sanitized error. Read-only clients can discover and execute only list and get among these five operations.

## Success criteria

All five routes have independent offline HTTP contracts and corresponding gateway and flat tools. The catalog grows from 727 to 732 entries, with 726 supported operations and six unavailable legacy IDs. File Storage grows from six to eleven tools. Filesystem restoration and attachment changes are outside this story.
