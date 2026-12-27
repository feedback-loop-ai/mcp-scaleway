# Scaleway Key Manager API Reference (v1alpha1)

> **Provenance (D3).**
> - schema-url: https://www.scaleway.com/en/developers/api/key-manager/v1alpha1/schema.yml
> - version: v1alpha1
> - fetched: 2026-09-19
> - sha256: 9d7759d25ad3a46a9b2792faf3fb9d728cfcdb6768b977db54352c64739337e0

Base URL: `https://api.scaleway.com/key-manager/v1alpha1/regions/{region}`

Key Manager (KMS) manages cryptographic keys and performs encrypt/decrypt/data-key operations. Paths below are
based on the official SDKs. The import-parameters contract below uses the Go SDK.
Explicit regions are limited to `fr-par`, `nl-ams` and `pl-waw`. Omitting the region selects the configured default.

## Authentication
- Header: `X-Auth-Token: <secret_key>`
- Project ID is supplied in request bodies where applicable (create/list).

## Key Lifecycle

### List Keys
`GET /keys`
- Query: `organization_id`, `project_id`, `order_by`, `tags` (repeatable), `name`, `usage`, `scheduled_for_deletion`
  (bool), `page` (int), `page_size` (int)
- `order_by` enum: `name_asc`, `name_desc`, `created_at_asc`, `created_at_desc`, `updated_at_asc`, `updated_at_desc`
- The `usage` filter accepts `unknown_usage`, `symmetric_encryption`, `asymmetric_encryption`,
  `asymmetric_signing` and `key_encapsulation`. The latter is supported by
  `ListKeysRequestUsage` in `@scaleway/sdk-key-manager@2.25.0`.
- Response 200: `{ keys: Key[], total_count: number }`
- Tool: `scaleway_key_manager_list_keys` → `handleListKeys`

### Get Key
`GET /keys/{key_id}`
- Response 200: `Key`
- Tool: `scaleway_key_manager_get_key`

### Create Key
`POST /keys`
- Body: `{ project_id?, name?, usage?, description?, tags?, rotation_policy?, unprotected?, origin? }`
- `rotation_policy`: `{ rotation_period?: string (e.g. "720h", min 24h max 876000h), next_rotation_at?: RFC3339 }`
- `origin` enum: `unknown_origin`, `scaleway_kms`, `external`
- Response 200: `Key`
- Tool: `scaleway_key_manager_create_key`

### Update Key
`PATCH /keys/{key_id}`
- Body: `{ name?, description?, tags?, rotation_policy? }`
- Response 200: `Key`
- Tool: `scaleway_key_manager_update_key`

### Delete Key
`DELETE /keys/{key_id}`
- Response 204: empty. Irreversible; encrypted data becomes undecipherable.
- Tool: `scaleway_key_manager_delete_key`

### Rotate Key
`POST /keys/{key_id}/rotate`
- Response 200: `Key` (new material generated; prior versions kept for decryption; `rotation_count` increments)
- Tool: `scaleway_key_manager_rotate_key`

### Protect Key
`POST /keys/{key_id}/protect`
- Response 200: `Key` (`protected: true`; cannot be deleted while protected)
- Tool: `scaleway_key_manager_protect_key`

### Unprotect Key
`POST /keys/{key_id}/unprotect`
- Response 200: `Key` (`protected: false`)
- Tool: `scaleway_key_manager_unprotect_key`

### Enable Key
`POST /keys/{key_id}/enable`
- Response 200: `Key` (`state: enabled`)
- Tool: `scaleway_key_manager_enable_key`

### Disable Key
`POST /keys/{key_id}/disable`
- Response 200: `Key` (`state: disabled`)
- Tool: `scaleway_key_manager_disable_key`

## Cryptographic Operations

### Encrypt
`POST /keys/{key_id}/encrypt`
- Body: `{ plaintext: string (base64, max 65535 bytes), associated_data?: string }`
- Response 200: `{ key_id, ciphertext, plaintext? }`
- Tool: `scaleway_key_manager_encrypt`

### Decrypt
`POST /keys/{key_id}/decrypt`
- Body: `{ ciphertext: string (base64), associated_data?: string }`
- Response 200: `{ key_id, plaintext, ciphertext? }`
- Tool: `scaleway_key_manager_decrypt`

### Generate Data Key
`POST /keys/{key_id}/generate-data-key`
- Body: `{ algorithm?: DataKeyAlgorithmSymmetricEncryption, without_plaintext?: bool }`
- Response 200: `DataKey` — `{ key_id, algorithm, ciphertext, plaintext?, created_at }`
- Tool: `scaleway_key_manager_generate_data_key`

> Note: the SDK/API also exposes `sign`, `verify`, `import-key-material`, `restore`,
> `public-key`, and `/algorithms`. These are NOT surfaced as MCP tools and are out of scope for this server.

## Models

### Key
```json
{
  "id": "uuid",
  "project_id": "uuid",
  "name": "string",
  "usage": { "symmetric_encryption": "aes_256_gcm" },
  "state": "unknown_state | enabled | disabled | pending_key_material | scheduled_for_deletion",
  "rotation_count": 0,
  "created_at": "RFC3339",
  "updated_at": "RFC3339",
  "protected": true,
  "locked": false,
  "description": "string",
  "tags": ["string"],
  "rotation_policy": { "rotation_period": "720h", "next_rotation_at": "RFC3339" },
  "rotated_at": "RFC3339",
  "origin": "unknown_origin | scaleway_kms | external",
  "region": "fr-par"
}
```
(SDK/tool layer uses camelCase: `projectId`, `rotationCount`, `createdAt`, `updatedAt`, `rotationPolicy`,
`rotatedAt`, etc.)

### KeyUsage (one-of)
Exactly one of:
- `symmetric_encryption`: `unknown_symmetric_encryption` | `aes_256_gcm`
- `asymmetric_encryption`: `unknown_asymmetric_encryption` | `rsa_oaep_2048_sha256` | `rsa_oaep_3072_sha256` |
  `rsa_oaep_4096_sha256`
- `asymmetric_signing`: `unknown_asymmetric_signing` | `ec_p256_sha256` | `ec_p384_sha384` | `rsa_pss_2048_sha256` |
  `rsa_pss_3072_sha256` | `rsa_pss_4096_sha256` | `rsa_pkcs1_2048_sha256` | `rsa_pkcs1_3072_sha256` |
  `rsa_pkcs1_4096_sha256`

## Pagination
`List Keys` and `List Key Rotations` use `page`/`page_size` and return `total_count`. Normalized via `buildPaginatedResponse()`.

## Error Codes
- 400 Bad Request (invalid input / plaintext too large)
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found (unknown key id)
- 409 Conflict (e.g. delete a protected key)
- 429 Too Many Requests

## References
- Key Manager API: https://www.scaleway.com/en/developers/api/key-manager/
- SDK: `@scaleway/sdk-key-manager` v1alpha1 (`KeyManagerv1alpha1.API`)

## Key rotation history and imported material (2026-09-19)

### List key rotations — `scaleway_key_manager_list_key_rotations`
`GET /keys/{key_id}/rotations`
- Input: required UUID `keyId`; optional `region`, `orderBy` (`created_at_asc` or `created_at_desc`), `status` array (`unknown_status`, `enabled`, `deleted`), page and pageSize.
- Wire query: `order_by`, repeated `status`, `page`, `page_size`.
- Upstream response: `{ rotations: KeyRotation[], total_count: number }`; SDK maps fields to camelCase and the tool returns `{ items, totalCount, page, pageSize }`.

### Delete imported key material — `scaleway_key_manager_delete_key_material`
`POST /keys/{key_id}/delete-key-material`
- Input: required UUID `keyId`, optional `region` and unsigned 32-bit `keyRotationIndex`.
- Body: `{ key_rotation_index?: number }`. Omission targets the latest rotation; zero is explicitly preserved. The key must have external origin.
- This destroys imported material for the selected rotation, making it unusable for cryptographic operations.
- Upstream 204 is normalized to `{ message: "Imported key material deleted", keyId }`.

Contract proof: `tests/contract/transport/current-capabilities.transport.test.ts` verifies SDK serialization, pagination, errors and 204 behavior.

## Generate import parameters — `scaleway_key_manager_generate_key_material_import_parameters` (#95)

`POST /keys/{key_id}/import-parameters` under the regional base URL above.
Scaleway checks that the existing key has origin `external` and that the caller
has permission. This operation only generates parameters for a separate import.

| MCP input | HTTP mapping | Constraints |
| --- | --- | --- |
| `region` | Path `region` | Optional, defaults to configured region. Use `fr-par`, `nl-ams` or `pl-waw`. |
| `keyId` | Path `key_id` | Required UUID |
| `wrappingAlgorithm` | JSON `wrapping_algorithm` | Required. Choose `rsa_oaep_2048_sha256`, `rsa_oaep_3072_sha256` or `rsa_oaep_4096_sha256`. |

Send `X-Auth-Token` and a JSON body containing only `wrapping_algorithm`.
The SDK's `unknown_wrapping_algorithm` sentinel is rejected locally. There are
no query parameters or pagination. Use `scaleway_call` or the flat tool.

HTTP 200 returns JSON with `key_id` matching the requested UUID and nonempty
standard base64 strings `public_key` and `import_token` (Go byte slices).
The MCP result preserves these three wire names. Keep the entire result confidential.
Invalid targets or algorithms fail locally. The server maps HTTP errors by status,
including invalid input (400), denied access (401/403), missing keys (404) and
rate limits (429). Malformed or mismatched responses fail with 502. Error messages
and operation traces omit payloads. The guarded HTTP transport keeps these responses
out of SDK debug logs. A 400 prompts a check of the key origin and algorithm.
A 403 prompts an IAM permissions check. The offline tests simulate ineligibility with 400.

Missing `SCW_ACCESS_KEY`, `SCW_SECRET_KEY` or `SCW_DEFAULT_PROJECT_ID` produces a
configuration error (500) before any request. A failed connection (500) prompts
a connectivity check. HTTP 503 prompts a check of Key Manager service availability
before retrying. Both MCP surfaces omit exception text and error bodies.

### Evidence reviewed 2026-12-27

- Official Scaleway Go SDK commit `38737a87b19ff8b28890d249267979fbbcd2b663`,
  SHA-256 `c23a61370101fcba9bae1645e468a91293d7e249d3feabbadc4839c5128057ef`.
  [Algorithms](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/key_manager/v1alpha1/key_manager_sdk.go#L80),
  [request and response](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/key_manager/v1alpha1/key_manager_sdk.go#L952),
  [method and origin requirement](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/key_manager/v1alpha1/key_manager_sdk.go#L2004).
- The [December 25 converted mirror](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs)
  corroborates the path, regions, authentication and HTTP 200 envelope. This
  supporting snapshot is a third-party conversion. Offline evidence leaves live
  availability unverified.
- The [Go SDK projection](../../../scripts/contract-overrides/key-manager-import-parameters.json)
  adds local required-field and encoding checks. [HTTP and MCP tests](../../../tests/contract/transport/key-manager-import-parameters.test.ts)
  and the catalog evidence suite exercise this mapping.
