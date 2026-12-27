# Reviewed semantic schema baselines

Each JSON file contains the recorded upstream SHA-256 and an OpenAPI projection
derived from the exact bytes accepted in `tests/parity-matrix.json`. The initial
snapshot checked every local `.brokkr/state/schema-inputs/scw-<area>.yml` against that digest.
Files retain endpoints, request and response schemas, component references,
required fields, defaults, enums, constants and constraints, together with server
origins and base paths. Documentation prose, examples and vendor extensions are
omitted. Field names such as `description` and arbitrary literal contents of
defaults, enums and constants remain part of schemas.

`bun run fetch:schemas --output .brokkr/state/reports/schema-freshness` compares the
public current documents with these baselines and produces JSON and Markdown
review artifacts. It never refreshes these files, the matrix, or local evidence.
Changed upstream bytes succeed with an alarm; HTTP, parsing and checker failures
exit nonzero. The weekly workflow uploads the artifacts for review.

The checker also reads the runtime catalog for supplemental official OpenAPI
URLs. It checks each URL once, preferring the matrix baseline when both sources
use the same URL. Supplemental baselines exclude the SDK additions stored in
`sdkSchemas`.

Use `bun run fetch:schemas --snapshot-dir path/to/specs --output .brokkr/state/reports/snapshot`
for a local structural comparison. The directory must contain `_manifest.json`,
an array of objects with the upstream `url` and the local JSON filename in
`output`. Rows with a `source` field describe derived files and are skipped.
Missing or duplicate mappings fail the check. The report labels local comparisons
separately and omits current digests. Only an official download can establish
byte freshness. See the [service review](../../specs/scaleway-service-review.md)
for a pinned example.

After reviewing an upstream change, refresh that area's provenance and local
schema through the normal review process. Then recreate its JSON with
`semanticSchema` from `scripts/schema-diff.ts`, retaining the SHA-256 of the
accepted raw bytes. Verify the local bytes match the newly recorded digest before
generating; review the JSON diff alongside the associated contract changes.
The offline freshness tests require every baseline digest to match the matrix.

This projection describes structural changes, not compatibility judgments. A byte
change with an empty semantic diff commonly reflects documentation edits. JSON
pointers in the report identify changes in named schemas and inline endpoint
schemas; clients must still assess the impact of referenced component changes.
