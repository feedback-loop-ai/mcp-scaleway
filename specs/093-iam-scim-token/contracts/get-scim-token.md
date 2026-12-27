# GetScimToken

`scaleway_iam_get_scim_token` (gateway ID `iam_get_scim_token`) is an IAM read. Supply `{"scim_token_id":"token-1"}` to the flat tool or as `params` to `scaleway_read` or `scaleway_call`. The ID uses the [IAM segment rule](../../scaleway-api/iam/api-reference.md#mcp-identifier-confinement). The server sends one authenticated GET to `/iam/v1alpha1/scim-tokens/{scim_token_id}` with no body, query or pagination.

## MCP output

The JSON text contains exactly these fields. The returned ID and the final SRN segment must both match the requested token ID. The integration ID must be nonempty. Both timestamps accept RFC 3339 strings or null. Lowercase `t` and `z` are valid. Numeric offsets require a colon.

```json
{
  "id": "token-1",
  "scim_id": "integration-1",
  "srn": "srn://iam.example/scim-tokens/token-1",
  "created_at": "2026-12-25T10:00:00Z",
  "expires_at": null
}
```

The server discards additional wire fields. A malformed response or a mismatched token ID or SRN produces a sanitized `server_error` (502).

## Errors

The only allowed argument is `scim_token_id`. Missing, empty or unsafe IDs and extra keys fail before HTTP. Gateway calls return `isError: true` with a JSON `invalid_input` error for invalid operation parameters. The flat tool returns `isError: true` with the MCP SDK's plain-text validation error (`-32602`).

The shared error envelope maps 401 and 403 to `permission_denied`, 404 to `not_found`, and 429 to `rate_limited`. Provider payloads stay private.

## Evidence

The official Go SDK at commit `38737a87b19ff8b28890d249267979fbbcd2b663` defines the [request](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/iam/v1alpha1/iam_sdk.go#L2100), [GET and nonempty ID check](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/iam/v1alpha1/iam_sdk.go#L5367) and [ScimToken](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/iam/v1alpha1/iam_sdk.go#L1171) with two nullable time pointers. SHA-256 of `iam_sdk.go` is `92fb8cd78e3517756d632225f0ac2248b71171ad432f6f33a01dfb9881c5a1f5`.

The [December 25 converted mirror](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs) supports the 200 JSON response, date-time formats and SRN pattern. SHA-256 of `converted.json` is `551e47a8aa2af965e7a7f6e294e6b317c07bf594cbbb794a5f30ac251a17c747`. This is secondary evidence. The SDK projection supplements the September baseline, which lacks this GET and the SRN field. Offline evidence establishes the contract only. Live availability remains unverified.
