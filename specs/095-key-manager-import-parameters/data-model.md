# Key Manager import parameters

The [tool contract](contracts/import-parameters.md) requests one set of
parameters for an existing external key. The server resolves `region` from
the request or its configuration and puts the validated region and `keyId`
in the URL. The UUID identifies the existing key. The only body field is
`wrapping_algorithm`, selected by `wrappingAlgorithm` from the
[documented choices](../scaleway-api/key-manager/api-reference.md).

| Output field | Data and validation |
| --- | --- |
| `key_id` | UUID equal to the requested key ID after case normalization. |
| `public_key` | Nonempty standard base64 string from the service. |
| `import_token` | Nonempty standard base64 string for the separate import request. |

A successful response has the same three fields in its JSON text and structured
data. Treat the response as sensitive. The server checks its shape and key ID
before returning it. Invalid results produce a sanitized 502. The server does
not store the response or perform the subsequent import.
