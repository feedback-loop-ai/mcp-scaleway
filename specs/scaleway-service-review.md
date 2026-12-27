# Scaleway service review, 27 December 2026

**Decision.** Upgrade all six direct Scaleway dependencies together and apply
the verified compatibility fixes. Keep the existing public OpenAPI baselines
until the original YAML can be downloaded and checked. No operation IDs were
added or removed. No live cloud resources were accessed.

This review records the baseline at [PR #84](https://github.com/feedback-loop-ai/mcp-scaleway/pull/84).
The [API additions](scaleway-api-refresh.md) cover the 32 new method and path
pairs identified below and reconcile the combined catalog.

## What was checked

- **50 services and 727 IDs.** The [catalog](../tests/parity-matrix.json) has
  721 callable IDs and six pre-existing local 501 responses. A single ID can
  make several requests. The [runtime contracts](../src/shared/response-contracts.json)
  cover 726 HTTP requests across the callable IDs, including 16 S3 requests.
- **Official downloads were inconclusive.** Of 58 distinct [Scaleway schema](https://www.scaleway.com/en/developers/api)
  downloads, 21 returned HTTP 403 and 37 timed out. The [25 December snapshot](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs)
  is a third-party JSON conversion. It provides structural comparisons only.
  No mirror data was promoted to an official digest or used as a runtime dependency.
- **47 of 58 schemas changed structurally** against the freshness checker's
  baselines, including 44 of 48 primary documents and 3 of 10 supplemental ones.
  There were 34 added and three removed method/path pairs. The September runtime
  catalog already includes the two Apple Silicon path moves and the Generative
  APIs change. Relative to that catalog, 46 documents changed, with 32 added
  paths and one removal. Many changes are optional fields or tighter patterns.
- **708 of 710 non-S3 requests** matched the converted documents by method and
  path, including the separately published [Serverless SQL API](https://www.scaleway.com/en/developers/api/serverless-databases/).
  The other two have official SDK implementations. [Autoscaling ListLogs](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/autoscaling/v1alpha2/autoscaling_sdk.go#L1189)
  is deprecated and absent from the December snapshot. [Secret Manager ListTags](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/secret/v1beta1/secret_sdk.go#L1778)
  was absent from both snapshots. Preserve both IDs and prefer Cockpit for logs.
- The [23 December Go SDK](https://github.com/scaleway/scaleway-sdk-go/tree/38737a87b19ff8b28890d249267979fbbcd2b663/api)
  independently matched 705 of 706 requests to `api.scaleway.com`. The remaining
  model EULA read appears in the snapshot. It is separate from the blocked EULA
  acceptance operation. The four Generative APIs requests use `api.scaleway.ai`.
  [Scaleway's S3 support table](https://www.scaleway.com/en/docs/object-storage/api-clients/s3-api-support/)
  covers the 14 distinct S3 operations. A listed route does not establish live availability.

## SDK selection

| Package | Previous lock | Selected | Latest checked |
| --- | --- | --- | --- |
| `@scaleway/sdk-account` | 2.11.1 | 2.18.2 | 2.18.3 |
| `@scaleway/sdk-client` | 2.10.0 | 2.19.0 | 2.20.0 |
| `@scaleway/sdk-edge-services` | 2.23.1 | 2.30.0 | 2.30.0 |
| `@scaleway/sdk-key-manager` | 2.16.1 | 2.25.0 | 2.25.0 |
| `@scaleway/sdk-mnq` | 2.12.1 | 2.18.2 | 2.18.2 |
| `@scaleway/sdk-secret` | 2.12.1 | 2.20.0 | 2.20.0 |

A clean `npm install --strict-peer-deps` rejected the all-latest combination.
Account 2.18.3 pulls [sdk-std 2.9.9](https://registry.npmjs.org/@scaleway/sdk-std/2.9.9),
which requires client 2.20.0. The other product packages still depend on
[sdk-std 2.9.8](https://registry.npmjs.org/@scaleway/sdk-std/2.9.8), which
requires client 2.19.0 exactly. The selected pins resolve to one compatible set.
Revisit the pins when the remaining packages move together. The existing
`@scaleway/random-name@6.0.2` dependency declares Node 24 or newer. npm warns
on older Node versions even though the packed server passed on Node 20.20.2.

## Results by service

IDs include the six blocked operations. The schema column compares the primary
September runtime projection with the converted document. “Same” means no
structural change. S3 and Serverless SQL have separate contract sources.
The last column describes remaining work or limitations, including optional
features outside the current tool set. SRN means Scaleway Resource Name.

| Service | IDs | Schema | Finding or change applied | Remaining work or limitation |
| --- | ---: | --- | --- | --- |
| [account](scaleway-api/account/api-reference.md) | 5 | Changed | Upgraded the project SDK. All five routes match. | Project name character checks remain server-side. |
| [apple-silicon](scaleway-api/apple-silicon/api-reference.md) | 13 | Changed | Server routes and private network operations match. | Runner management is outside the tool set. |
| [audit-trail](scaleway-api/audit-trail/api-reference.md) | 6 | Changed | Accepted 126 resource filters, name sorting and responses without the legacy type. | Four new alert and trail operations remain outside the tool set. |
| [autoscaling](scaleway-api/autoscaling/api-reference.md) | 15 | Changed | Marked group logs deprecated. The Go SDK still implements the route. | Use Cockpit for logs. Group refresh is missing. |
| [billing](scaleway-api/billing/api-reference.md) | 6 | Changed | Existing consumption filters match. The FinOps schema is unchanged. | Invoice and discount line listings are missing. |
| [block-storage](scaleway-api/block-storage/api-reference.md) | 11 | Changed | Volume creation now requires exactly one source. Zone inputs already accept Milan. | Snapshot import from Object Storage is missing. |
| [cockpit](scaleway-api/cockpit/api-reference.md) | 22 | Changed | 19 callable IDs. Three unverified get, activate and deactivate IDs still return 501. | Data source creation lacks per-signal limits. Six Grafana and managed alert operations remain deprecated. |
| [containers](scaleway-api/containers/api-reference.md) | 17 | Changed | All 17 routes match. | Private endpoint configuration and the regional CA lookup are missing. |
| [data-lab](scaleway-api/data-lab/api-reference.md) | 8 | Changed | New response fields pass through. | Cluster names are subject to tighter upstream patterns. |
| [data-warehouse](scaleway-api/data-warehouse/api-reference.md) | 19 | Changed | Added the encryption key error status and version format guidance. | The creation-only KMS key setting is missing. |
| [dedibox](scaleway-api/dedibox/api-reference.md) | 17 | Changed | All 17 routes match. | OS listing lacks the offer filter. |
| [dns](scaleway-api/dns/api-reference.md) | 18 | Changed | New zone and certificate metadata passes through. | Local models lack some zone and SRN fields. |
| [domain-registrar](scaleway-api/domain-registrar/api-reference.md) | 14 | Changed | All 14 routes match. | Contact creation and the new contact compatibility filters are missing. |
| [edge-services](scaleway-api/edge-services/api-reference.md) | 28 | Changed | Added TCP and HTTP health check modes to load balancer backends. | WAF stages and rule exclusions are outside the tool set. |
| [elastic-metal](scaleway-api/elastic-metal/api-reference.md) | 18 | Changed | Server, flexible IP and private network routes match. | Commitment period selection and both commitment operations are missing. |
| [environmental-footprint](scaleway-api/environmental-footprint/api-reference.md) | 3 | Same | All three routes match. | The PDF download test could check document content. |
| [file-storage](scaleway-api/file-storage/api-reference.md) | 6 | Changed | Accepted the snapshotting status. | The five snapshot operations and creation from snapshots are missing. |
| [functions](scaleway-api/functions/api-reference.md) | 20 | Changed | Marked legacy token creation deprecated. Prefer IAM for private functions. | SQS and NATS trigger management is missing. |
| [generative-apis](scaleway-api/generative-apis/api-reference.md) | 4 | Same | The runtime already includes cached token counts. | Chat accepts text but lacks image and audio content arrays. |
| [iam](scaleway-api/iam/api-reference.md) | 32 | Changed | Preserved rule conditions and deny flags. Enforced principal and scope choices. | SCIM token lookup is missing. Full policy writes still require one complete page. |
| [inference](scaleway-api/inference/api-reference.md) | 15 | Changed | 12 callable IDs. EULA acceptance, deployment events and endpoint listing still return 501. | Deployment name and tag validation remains broader than the API. |
| [instances](scaleway-api/instances/api-reference.md) | 20 | Changed | Existing routes match. The supplementary Instance v2alpha1 schema adds four dedicated pool operations. | IP listing lacks detached and server filters. |
| [interlink](scaleway-api/interlink/api-reference.md) | 23 | Changed | The new partner logo and SRNs pass through. | The local response models omit these fields. |
| [iot](scaleway-api/iot/api-reference.md) | 29 | Changed | Marked device metrics deprecated. Use the Scaleway console. | Several local resource models omit SRNs. |
| [ipam](scaleway-api/ipam/api-reference.md) | 5 | Changed | Expanded resource filters to 35 values. | IP listing lacks regional and source VPC filters. |
| [jobs](scaleway-api/jobs/api-reference.md) | 9 | Changed | All nine routes match. | Name checks are more permissive. Image URI patterns need translation for JavaScript. |
| [k8s](scaleway-api/k8s/api-reference.md) | 13 | Changed | Cluster creation now sends the explicit or configured project ID. | Pool creation lacks private network selection. |
| [kafka](scaleway-api/kafka/api-reference.md) | 13 | Changed | Updated version samples. All 13 routes match. | Cluster update lacks resizing and version selection. |
| [key-manager](scaleway-api/key-manager/api-reference.md) | 15 | Changed | Added key encapsulation usage and refreshed the SDK bytes contract. | HSM protection selection and wrapped key import are missing. |
| [lb](scaleway-api/lb/api-reference.md) | 31 | Changed | Marked statistics deprecated. Use Cockpit for metrics. | Failover group listing and IPAM attachment and regional moves are missing. |
| [mailbox](scaleway-api/mailbox/api-reference.md) | 16 | Changed | All 16 existing routes match. | Seven forwarding operations are missing. |
| [marketplace](scaleway-api/marketplace/api-reference.md) | 8 | Changed | The three new local image filters were already forwarded. | No change needed for these filters. |
| [mongodb](scaleway-api/mongodb/api-reference.md) | 15 | Changed | Accepted maintenance errors and clarified major.minor versions. | Node type listing lacks a project filter. |
| [nats](scaleway-api/nats/api-reference.md) | 9 | Same | Corrected discovery text to describe project filtering and name sorting. | Name filtering remains unsupported. |
| [object-storage](scaleway-api/object-storage/api-reference.md) | 14 | S3 | Added Milan and checked all 14 S3 operations against the support table. | Per-version listing and deletion are outside the tool set. |
| [opensearch](scaleway-api/opensearch/api-reference.md) | 15 | Changed | Updated the deployment version example. | The API also checks the major.minor format and other input patterns. |
| [product-catalog](scaleway-api/product-catalog/api-reference.md) | 2 | Changed | Expanded product filters to 27 values and accepted new generative tasks. | No additional route change found. |
| [public-gateway](scaleway-api/public-gateway/api-reference.md) | 21 | Changed | All 21 routes match. | Gateway creation lacks a choice between local and VPC routing. |
| [rabbitmq](scaleway-api/rabbitmq/api-reference.md) | 15 | Changed | Updated deployment version and upgrade examples. | Several creation inputs accept values outside the published patterns. |
| [rdb](scaleway-api/rdb/api-reference.md) | 27 | Changed | The nullable encryption key ID passes through on reads. | Instance creation lacks a KMS key choice. |
| [redis](scaleway-api/redis/api-reference.md) | 16 | Changed | The new cluster SRN passes through. | The local cluster model omits the SRN. |
| [registry](scaleway-api/registry/api-reference.md) | 12 | Changed | All 12 routes support Milan region input. | Image and tag models lack region and SRN metadata. |
| [secret-manager](scaleway-api/secret-manager/api-reference.md) | 16 | Changed | The updated SDK maps organization ID. Refreshed the official tag listing contract. | Tag listing continues to rely on SDK evidence. |
| [serverless-sqldb](scaleway-api/serverless-sqldb/api-reference.md) | 9 | SDK | Refreshed all nine SDK routes. Added version selection and default project scoping. | Version discovery is missing. Backup lists keep the tool's oldest-first default. |
| [sns](scaleway-api/sns/api-reference.md) | 8 | Same | Updated SDK response handling. Only creation returns the secret key. | The SDK targets Paris and Amsterdam. |
| [sqs](scaleway-api/sqs/api-reference.md) | 8 | Same | Permission updates now omit unspecified flags and preserve explicit false values. | Creation still defaults omitted flags in a supplied set to false. |
| [tem](scaleway-api/tem/api-reference.md) | 15 | Changed | The changed filters affect an unexposed route. | Offer subscription listing is missing. |
| [vpc](scaleway-api/vpc/api-reference.md) | 10 | Changed | All 10 exposed operations match. | Private Object Storage access configuration is outside the tool set. |
| [vpn](scaleway-api/vpn/api-reference.md) | 27 | Changed | The four new SRN constraints concern response metadata. | Keep zone and region paths distinct when adopting them. |
| [webhosting](scaleway-api/webhosting/api-reference.md) | 9 | Changed | New hosting SRNs pass through. All four supplemental schemas are unchanged. | The local hosting model omits the SRN. |

## Validation and repeatability

The [SDK additions](../scripts/contract-additions.json) record the source and
base SHA-256 values for nine services. Regeneration keeps these additions
separate from the original documents and stops if their base digests change.
The [contract tests](../tests/contract/transport/sdk-additions.contract.test.ts)
check the added field types, enum values and rejection of unknown enum values.

The frozen install, lint, type check, parity suite, full tests with coverage,
build, offline health check and isolated package smoke test passed. Two rounds
of contract, example and operation generation produced identical files.
The 173 test files contain 12,505 tests with 100% line and branch coverage.
The packed server registered 4 gateway tools, 727 flat tools and 731 in combined mode.

An additional temporary request comparison ran all 5,245 catalog tests. It used
December request schemas for 706 HTTP requests and kept the recorded contracts
for 16 S3 requests, the two SDK-only routes above and two Key Manager requests.
Key Manager's SDK encodes associated data as bytes in a string. The converted
document describes an object. The comparison also translated the Jobs POSIX
hexadecimal character class to `[0-9A-Fa-f]` for JavaScript. All tests passed
with those adjustments. This exercise used the existing response fixtures.
Wholesale replacement of the response contracts still requires review of SRN
patterns, alternative schemas and synthetic fixtures.

To repeat the structural check from the repository root, use a fresh directory
for the pinned conversion. The official check runs independently and reports
download errors as failures.

```sh
snapshot="$(mktemp -d)"
revision=648a2877ecbb9b800a749603b1aba2f90f12ce4f
curl -fsSL "https://codeload.github.com/distilled-mirror/spec-mirror-scaleway/tar.gz/$revision" \
  | tar -xz -C "$snapshot" --strip-components=1
bun run fetch:schemas --snapshot-dir "$snapshot/specs" --output .brokkr/state/reports/snapshot
bun run fetch:schemas --output .brokkr/state/reports/official
```

Review each official change against its [recorded baseline](../scripts/schema-baselines/README.md)
before refreshing the runtime catalog. Keep the existing SDK exceptions under
review, especially Autoscaling logs, and check the published SQL document when
official schema downloads succeed.
