# Scaleway SQS (Queues) Management API Reference

> **Provenance (D3).**
> - schema-url: https://www.scaleway.com/en/developers/api/messaging-and-queuing/sqs/v1beta1/schema.yml
> - version: v1beta1
> - fetched: 2026-09-11
> - sha256: ddb8728937c60eeb5637667135f8b41ac26e8a73f3e939f689f2ffb59261164b

**Base URL**: `https://api.scaleway.com/mnq/v1beta1/regions/{region}`

Queues (branded "SQS" in the API) is part of Scaleway Messaging and Queuing (MnQ) and exposes an Amazon
SQS-compatible protocol endpoint. Regions: `fr-par`, `nl-ams`.

## Authentication
- Header: `X-Auth-Token: <secret_key>` (Scaleway management API)
- The protocol endpoint (`sqs_endpoint_url`) is accessed with the access/secret key pair from the credentials
  endpoints.

## Endpoints

### Activate SQS
- **POST** `/activate-sqs`
- Body: `{ "project_id": "uuid" }`
- Response 200: `SqsInfo`

### Deactivate SQS
- **POST** `/deactivate-sqs`
- Body: `{ "project_id": "uuid" }`
- Response 200: `SqsInfo`

### Get SQS Info
- **GET** `/sqs-info?project_id={uuid}`
- Response 200: `SqsInfo`

### Create SQS Credentials
- **POST** `/sqs-credentials`
- Body: `{ "project_id": "uuid", "name": "string", "permissions": { "can_publish": bool, "can_receive": bool, "can_manage": bool } }`
- Response 200: `SqsCredentials`

### Delete SQS Credentials
- **DELETE** `/sqs-credentials/{credential_id}`
- Response 204: (empty)

### Get SQS Credentials
- **GET** `/sqs-credentials/{credential_id}`
- Response 200: `SqsCredentials`

### List SQS Credentials
- **GET** `/sqs-credentials?project_id={uuid}&page={int}&page_size={int}&order_by={string}`
- Response 200: `{ "sqs_credentials": [SqsCredentials], "total_count": int }`

### Update SQS Credentials

The MCP tool forwards only supplied permission flags on PATCH. Pass `false` explicitly
to revoke a permission. Creation still defaults omitted flags in a supplied set to `false`.

- **PATCH** `/sqs-credentials/{credential_id}`
- Body: `{ "name": "string", "permissions": { "can_publish": bool, "can_receive": bool, "can_manage": bool } }`
- Response 200: `SqsCredentials`

## Models

### SqsInfo
```json
{
  "project_id": "uuid",
  "region": "string",
  "status": "unknown_status | enabled | disabled",
  "sqs_endpoint_url": "string",
  "created_at": "2026-01-01T00:00:00.000Z",
  "updated_at": "2026-01-01T00:00:00.000Z"
}
```

### SqsCredentials
```json
{
  "id": "uuid",
  "name": "string",
  "project_id": "uuid",
  "region": "string",
  "access_key": "string",
  "secret_key": "string",
  "created_at": "2026-01-01T00:00:00.000Z",
  "updated_at": "2026-01-01T00:00:00.000Z",
  "permissions": {
    "can_publish": true,
    "can_receive": true,
    "can_manage": false
  }
}
```

### SqsPermissions
```json
{
  "can_publish": true,
  "can_receive": true,
  "can_manage": false
}
```

## Error Codes
- 400: Bad Request (invalid input)
- 401: Unauthorized
- 403: Forbidden
- 404: Not Found
- 429: Too Many Requests

## Pagination
Only the List SQS Credentials endpoint supports pagination via `page` and `page_size` query parameters.
Order by: `created_at_asc`, `created_at_desc`, `name_asc`, `name_desc`, `updated_at_asc`, `updated_at_desc`.
