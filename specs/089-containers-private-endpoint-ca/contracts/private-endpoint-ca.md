# Get the private endpoint CA

`scaleway_read` accepts `{"op":"containers_get_private_endpoint_ca","params":{"region":"fr-par"}}`. The flat tool is `scaleway_containers_get_private_endpoint_ca`. The only declared input is optional `region` from `fr-par`, `nl-ams`, `pl-waw`, `it-mil`.

The authenticated GET uses `/containers/v1/regions/{region}/private-endpoint-ca` with no body, query or pagination. The success text is JSON with three required strings `name`, `content_type` and `content`. Structured output carries the same object in `data` with `format` set to `json`. Decode `content` once as standard base64. Preserve the file bytes exactly.

Invalid regions and undeclared arguments fail before HTTP. For example, adding `containerId` to a valid request returns `invalid_input` from `scaleway_read` and JSON-RPC error `-32602` from the flat tool. Invalid metadata, malformed base64, trailing data, multiple certificates and leaf certificates produce a sanitized 502 server error. HTTP failures retain their status and shared error type. Rate limits advise backoff and permission failures advise checking credentials and IAM. See the [API reference](../../scaleway-api/containers/api-reference.md#regional-private-endpoint-ca).
