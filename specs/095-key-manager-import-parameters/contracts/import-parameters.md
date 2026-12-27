# MCP contract — #95

Use `scaleway_call` with `op: "key_manager_generate_key_material_import_parameters"` and the
parameters below, or pass them directly to `scaleway_key_manager_generate_key_material_import_parameters`.

```json
{"region":"fr-par","keyId":"00000000-0000-4000-8000-000000000001","wrappingAlgorithm":"rsa_oaep_2048_sha256"}
```

Both MCP surfaces reject undeclared arguments such as `dryRun` or `wrapping_algorithm`
before making an HTTP request.

The [service reference](../../scaleway-api/key-manager/api-reference.md) defines
the allowed values and wire mapping. Success returns JSON text and the same object
in `structuredContent.data` with `format: "json"`. Treat both as sensitive.
The security toolset includes this write operation. Read-only mode excludes it.
