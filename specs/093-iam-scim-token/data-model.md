# IAM SCIM token metadata

A lookup reads one token associated with a SCIM integration. The
[tool contract](contracts/get-scim-token.md) uses `scim_token_id` as a single
path segment. It accepts no extra parameters. The request has no body,
region, project or pagination fields.

| Output field | Data and validation |
| --- | --- |
| `id` | Token identifier. Must equal the requested identifier. |
| `scim_id` | Nonempty identifier of the associated SCIM integration. |
| `srn` | Scaleway resource name. Its final path must be `/scim-tokens/{id}` for this token. |
| `created_at` | RFC 3339 timestamp or null. |
| `expires_at` | RFC 3339 timestamp or null. |

The handler projects these five fields from the response. It discards any
additional fields. An invalid shape or identity mismatch returns a sanitized
502. The lookup changes no state and the server retains no token metadata.
