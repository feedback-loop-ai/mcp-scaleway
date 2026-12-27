# Changelog

## 0.5.0 — Unreleased

- Added [32 operations across 12 services](specs/scaleway-api-refresh.md).
  The catalog now has 759 operations, including 753 callable operations
  and six unavailable legacy IDs.
- Audit Trail supports forwarding and custom alert discovery. IAM reads SCIM
  token metadata. Key Manager generates import parameters for external keys.
  Containers retrieves the regional private endpoint CA.
- Added Autoscaling group refresh, Elastic Metal commitments, File Storage
  snapshots, dedicated Instance pools and Load Balancer failover group
  discovery and IPAM address management.
- Added Billing invoice and discount lines, Domain Registrar contact creation,
  and Mailbox forwarding destinations and settings.
- SDK initialization failures return a fixed configuration message to avoid
  exposing private configuration values.
- Both gateway execution tools reject unexpected arguments alongside `op`
  and `params`. Put operation arguments inside `params`. All 16 new writes
  reject undeclared parameters in both gateway and flat modes.
- The new operations reject redirects and keep request and response bodies
  out of Scaleway SDK debug logs. Contact lookup and listing also use this
  transport.
- Updated all six direct Scaleway SDK packages to a compatible set and pinned
  their versions. The [service review](specs/scaleway-service-review.md) records
  the peer dependency constraint and results for all 50 services.
- IAM policy changes preserve rule conditions and explicit allow or deny settings.
  IAM identity and scope choices and Block Storage volume sources now reject
  missing or conflicting alternatives before dispatch. The SDK validates default
  regions and zones, with narrower region lists for Key Manager, Secret Manager and SNS.
- Kubernetes cluster creation and Serverless SQL database listing send the default
  project when omitted. Added SQL version selection, Edge Services health check
  modes, Milan Object Storage and updated service filters and response enums.
  SNS only returns the secret key at creation. SQS permission updates now send
  only the flags the caller supplies.
- Extended schema freshness checks to supplemental APIs and local snapshots.
  Documented upstream deprecations in Autoscaling, Functions, IoT and Load Balancer.
- Breaking input corrections: Webhosting DNS now requires `domain`, backup restore
  requires `backup_id`, and cloud creation/update inputs now enforce required fields
  from the published API. Regenerate calls with `scaleway_describe` before upgrading.
- Added upstream response validation from recorded official contracts, plus strict
  S3 XML/header validation. Unsupported legacy Cockpit/Inference IDs remain visible
  with migration guidance and fail locally with 501 before any cloud request.
- Corrected Generative project URL scoping, Cockpit contact deletion, Instance
  pagination, required query switches/default scope, and required request bodies.
  Object Storage reports unknown bucket totals/size/creation date as `null`.
- Corrected Kubernetes pool and VPN gateway list response fields. Normalized lists
  reject missing arrays or counts with a sanitized upstream error.
- IAM rule updates refuse incomplete or truncated policy reads and existing rule
  scopes that cannot be preserved, before sending a policy replacement.

- Added schema-validated synthetic examples for every operation, exposed through
  `scaleway_describe` and flat/both tool descriptions. Added MCP output schemas and
  `{format,data}` structured content while retaining legacy text and error flags;
  this shared envelope is separate from upstream resource response validation.
- Added credential-independent `--health` local readiness checks and one sanitized
  JSON stderr trace per dispatched gateway, flat or routing callback. Traces contain
  only registered identifiers, outcome and duration, never inputs or response bodies.
- Corrected discovery measurement to count the complete tool result, including both
  text and structured output. The measured search/describe flow is 4,074 bytes with
  an explicit 6,144-byte budget; JSON-RPC framing and model token counts are excluded.

- Added `bun run dev` with automatic source restart and documented MCP reconnect
  semantics. Corrected unit/contract-only test commands to select actual test files.
- Fixed false upstream route alarms caused by comparing query strings with OpenAPI
  path keys; retain query metadata for separate parameter review. Registrar and NATS
  findings are backed by current official schema evidence.
- Corrected the Webhosting diagnostic to report inconclusive errors, bound requests,
  disable redirects and skip restore POST. A placeholder-resource 404 is not proof
  that an endpoint is absent.
- Added isolated tarball-install checks for gateway, flat and combined stdio modes
  to CI, completing the MCP SDK upgrade's packaging validation.
- Added optional `scaleway_route` using an external TypeSafe Jev decision provider.
  Set `SCW_ROUTER=jev` to enable it and `TYPESAFE_API_KEY` for inference; default discovery stays
  local and exposes four tools. Routing suggests filtered operation IDs without
  executing them. Missing credentials, provider failures and choice-capacity limits
  fall back to local suggestions requiring review, without model probabilities or
  confidence; caller cancellation stops without fallback. Includes bounded requests,
  explicit uncertainty and source diagnostics, and an offline/live evaluation runner
  that fails live runs on local fallback. Initial confidence thresholds are uncalibrated.
- Corrected RDB snapshot creation/restoration paths and request bodies against the
  published API. Added Containers default-public-endpoint control and Kubernetes
  kubeconfig public/VPC selection.
- Added Key Manager rotation listing and imported-material deletion, plus Audit Trail
  custom-alert testing.
- Added Generative APIs function definitions, tool choice/results, parallel tool
  calling, structured output and reasoning-effort settings to chat completions.
- Repaired public schema refresh and added scheduled schema change reports. Updated
  Scaleway/MCP SDKs, pinned TypeScript, and included maintenance scripts in type checking.
  CI now builds and smoke-tests the packaged Node entrypoints before release.

Non-Jev implementation and verification are recorded in
[`specs/062-scaleway-refresh`](specs/062-scaleway-refresh/spec.md).

Specification retrofit (features 059 and 060) records the shipped 0.4.x behavior and adds
targeted conformance fixes. Full constitutional compliance remains blocked by the explicit
findings in specs/retrofit-compliance.md. Runtime changes in this pass:

- Gateway surface now returns a single consistent error envelope `{error:{type,message,statusCode},...}`
  (shared with the legacy `ApiError` types) instead of an ad-hoc string, for validation failures,
  unknown/disabled operations, read refusals and unexpected errors. Flat/combined modes keep the
  MCP SDK's native validation-error format for legacy compatibility.
- `unsupported_operation` (HTTP 501) added to the shared error-type enum, formalizing the containers
  "no faithful v1 equivalent" responses.
- IAM create/update/delete rule endpoints are declared as their real `GET + PUT` composite in the
  parity matrix; the route guard derives all legs from that declaration with no per-operation override.
- Lookup suggestions for unknown identifiers now rank by identifier-token overlap first, so a mistyped
  operation surfaces the intended one (e.g. `iam_create_rules` → `iam_create_rule`).
- 38 operation descriptions authored in 0.4.0 (autoscaling, containers, deprecated cockpit) now include
  a usage example, satisfying the Constitution I requirement for new/changed tools.
- `src/main.ts` coverage exclusion removed and the entry point covered; coverage is 100% line and branch
  with no exclusions.
- New CI gates: whole-catalog real-transport smoke, migrated-area transport proofs, supported-version
  inventory check, and README/matrix/metadata documentation parity.

## 0.4.1

No runtime changes. Releases are now published to npm through Trusted Publishing (GitHub OIDC) with provenance instead of a long-lived token.

## 0.4.0

Breaking release: the default tool surface, several Scaleway API contracts and the Node minimum change. Set `SCW_MCP_MODE=flat` to keep the legacy tool names.

### Compact discovery

- Four default tools: search, describe, read and call, covering every supported operation.
- Stable operation IDs, bounded search pagination, faithful schemas and original asynchronous validation.
- SCW_MCP_MODE=flat preserves supported legacy names; both mode combines surfaces.
- Immutable toolset/additive-name/exclusion/read-only filters govern discovery and execution.
- Endpoint confinement: every dispatched request is checked on its raw path against the operation's declared endpoint before HTTP, so identifier fields cannot traverse to excluded, cross-area or mutating endpoints (found in review; also constrains IAM identifiers and secret revisions at the schema level).
- Generated runtime metadata and gateway contract-test parity gates prevent drift.
- Enabled CI for slash-named branches and stacked pull requests, which the previous branch filters skipped.
- Fixed package imports to resolve to a bundled server module, without starting stdio on import.
- No SDK private-field dependency and no requirement for client-side deferred loading.
- Measured listing: 2,162 bytes plus 1,233 instruction bytes, versus 554,857 listing bytes in current flat mode. Exact post-change token recount was unavailable because the configured provider pool returned 503; these bytes are not claimed as token counts.
- Conservative schema projection retains validation semantics. The earlier aggressive flat-mode estimate is not an implemented guarantee.



### API correctness and migrations

This change was released as part of 0.4.0 (breaking minor).

- Fixed malformed SDK URLs caused by missing leading slashes across product areas.
- Fixed RDB and Elastic Metal request construction, Containers authentication, SQS response parsing, SDK error status mapping and SDK-backed pagination.
- Added JSON Content-Type headers and corrected InterLink routing-policy HTTP 204 responses.
- Moved Elastic Metal flexible IP operations to `/flexible-ip/v1alpha1/.../fips` while retaining their existing tool names and singular server filter input.
- Migrated Autoscaling groups to v1alpha2 and templates to Instance v2alpha1. Standalone policy operations are removed: configure the embedded group policy. Group listing uses token pagination. New operations expose group servers, alerts and template cloud-init.
- Migrated Containers to v1. Existing memory input remains MiB and converts to bytes; CPU uses the documented v1 millicore field. Cron operations use triggers. Responses use the upstream v1 field names. Unsupported HTTP mode and trigger-retargeting combinations return explicit errors rather than silently changing semantics.
- Removed Public Gateway v1 DHCP tools. Configure networking through supported v2/IPAM surfaces.
- Removed legacy Containers deploy/create-token/delete-token tools. v1 applies create/update configuration automatically and does not expose the old token endpoints. A force-redeploy action is not a semantic replacement for staged deployment.
- Marked deprecated Cockpit operations and made Apple Silicon credentials lazy, so tool discovery does not require cloud credentials.
- Aligned sdk-client with the installed product SDK peer requirements and raised the Node minimum to 20.20.2.
- Fixed the MCP server version announcement to match package metadata.

### Verification scope

Real SDK HTTP-boundary tests use dummy credentials and injected transports. They verify URLs, headers, query/body serialization, parsed responses and error handling without provisioning cloud resources. Unit/contract coverage is not a claim of live end-to-end Scaleway validation.
