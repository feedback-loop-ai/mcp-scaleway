# Scaleway Mailbox API Reference

> **Envelope boundary (Decision 1).** Upstream Scaleway JSON is snake_case and is
> passed through by this server without renaming — `total_count` and any other
> `*count*` field in a response body is the upstream field, verbatim. The MCP
> list envelope is this server's own camelCase boundary and is defined once in
> `src/shared/pagination.ts` (`buildPaginatedResponse`): `{ items, totalCount,
> page, pageSize }`. Wherever this document says `total_count`, that is the
> upstream field on the wire; wherever it says `totalCount`, that is the MCP
> envelope field. `total_pages` is neither: it belongs to the MCP envelope only
> when this server computes it — it is not an upstream Scaleway field.

> **Provenance (D3).**
> - schema-url: https://www.scaleway.com/en/developers/api/mailbox/v1alpha1/schema.yml
> - version: v1alpha1
> - fetched: 2026-09-11
> - sha256: d97d6f02603dbf42023fab444d5d3905e36755cbf469b75384bc2df8442adeb9

Official reference: https://www.scaleway.com/en/developers/api/mailbox/
Verified against the auto-generated SDK definition
`scaleway-sdk-go/api/mailbox/v1alpha1/mailbox_sdk.go` (authoritative source of exact paths).

Base URL: `https://api.scaleway.com/mailbox/v1alpha1`

- **API version**: `v1alpha1` (Beta)
- **Scope**: Global (no `region`/`zone` path segment)
- **Product catalog**: Domains & Web Hosting → Mailbox (Beta)

Tools live in `src/tools/mailbox/`. Each endpoint below is annotated with the MCP
tool that invokes it. Verified against `src/tools/mailbox/handlers.ts`.

## Authentication
- Header: `X-Auth-Token: <secret_key>`

## Pagination pattern
List endpoints accept `page` (int, ≥1) and `page_size` (int) query parameters and
return `{ <collection>: T[], total_count: number }`. MCP tools re-wrap this as
`{ items, totalCount, page, pageSize }` via `buildPaginatedResponse`.

## Domains

### List Domains — `scaleway_mailbox_list_domains`
`GET /domains`
- Query: page (int), page_size (int), project_id (string), statuses (DomainStatus[], repeated), search (string), order_by (string)
- Response: `{ domains: Domain[], total_count: number }`

### Get Domain — `scaleway_mailbox_get_domain`
`GET /domains/{domain_id}`
- Response: Domain object

### Create Domain — `scaleway_mailbox_create_domain`
`POST /domains`
- Body: `{ name, project_id? }` (`project_id` defaults to the account default project)
- Response: Domain object (status: creating)

### Delete Domain — `scaleway_mailbox_delete_domain`
`DELETE /domains/{domain_id}`
- Response: Domain object (status: deleting)

### Get Domain Records — `scaleway_mailbox_get_domain_records`
`GET /domains/{domain_id}/records`
- Response: `GetDomainRecordsResponse` — a fixed set of nullable `DomainRecord` slots:
  `autoconfig, autodiscover, caldav, carddav, dkim, dmarc, domain_validation, imap, mx, pop3, spf, submission`

### Validate Domain Records — `scaleway_mailbox_validate_domain_records`
`POST /domains/{domain_id}/validate-records`
- Body: none
- Response: empty (validation triggered asynchronously)

## Mailboxes

### Create Mailboxes (batch) — `scaleway_mailbox_create_mailboxes`
`POST /batch-create-mailboxes`
- Body: `{ domain_id, subscription_period, mailboxes: [{ local_part, password }, ...] }`
- `subscription_period`: monthly | yearly
- Response: `{ mailboxes: Mailbox[] }`

### List Mailboxes — `scaleway_mailbox_list_mailboxes`
`GET /mailboxes`
- Query: page (int), page_size (int), domain_id (string), project_id (string), statuses (MailboxStatus[], repeated), search (string), order_by (string)
- Response: `{ mailboxes: Mailbox[], total_count: number }`

### Get Mailbox — `scaleway_mailbox_get_mailbox`
`GET /mailboxes/{mailbox_id}`
- Response: Mailbox object

### Update Mailbox — `scaleway_mailbox_update_mailbox`
`PATCH /mailboxes/{mailbox_id}`
- Body: `{ subscription_period?, new_password? }`
- Response: Mailbox object

### Delete Mailbox — `scaleway_mailbox_delete_mailbox`
`DELETE /mailboxes/{mailbox_id}`
- Response: Mailbox object (status: deletion_scheduled)

### Restore Mailbox — `scaleway_mailbox_restore_mailbox`
`POST /mailboxes/{mailbox_id}/restore`
- Body: none
- Response: Mailbox object (status: restoring)

## Aliases

### Create Alias — `scaleway_mailbox_create_alias`
`POST /aliases`
- Body: `{ mailbox_id, local_part, description? }`
- Response: Alias object

### List Aliases — `scaleway_mailbox_list_aliases`
`GET /aliases`
- Query: page (int), page_size (int), mailbox_id (string), project_id (string), status (AliasStatus), order_by (string)
- Response: `{ aliases: Alias[], total_count: number }`

### Get Alias — `scaleway_mailbox_get_alias`
`GET /aliases/{alias_id}`
- Response: Alias object

### Delete Alias — `scaleway_mailbox_delete_alias`
`DELETE /aliases/{alias_id}`
- Response: Alias object (status: deleting)

## Forwarding

Mailbox has 23 callable operations, including the seven below. Each request uses the configured Scaleway secret key in the `X-Auth-Token` header.

The [pinned Scaleway Go SDK](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go) defines the seven routes below. The supplied source has SHA-256 `8fb7efdc93c68be52aabc83f73777f0839ec8a4231188f6dd4aa09d1010635e1`. The `mailbox-sdk` projection in `scripts/contract-overrides/mailbox.json` records these contracts separately from the September YAML. The [December 25 converted mirror](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs) corroborates the paths and fields. Verification was offline. Live availability remains unverified.

All paths are relative to the base URL above. Use UUIDs for IDs and JSON for POST and PATCH. Each mailbox supports up to five rules. Its own address is prohibited as a destination.

These routes require HTTP 200 for success. Other 2xx responses yield `502 unexpected_status`.

### Create Forwarding — `scaleway_mailbox_create_forwarding`

[`POST /forwardings`](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go#L1845)

Send `{"mailbox_id":"<uuid>","email":"archive@example.org"}`. Returns Forwarding.

### List Forwardings — `scaleway_mailbox_list_forwardings`

[`GET /forwardings`](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go#L1868)

Returns `{forwardings: Forwarding[], total_count: uint64}`. Send exactly one of `project_id` and `organization_id`. The tool uses the default project if both inputs are omitted and rejects both together. Optional filters are `mailbox_id` and `status` (one Forwarding status). Use `page` (1–2147483647), `page_size` (1–100) and `order_by` (created_at_desc, created_at_asc, updated_at_desc, updated_at_asc, email_desc, email_asc). Defaults are page 1, size 50 and created_at_desc ordering. The MCP envelope contains the matching count across pages.

### Get Forwarding — `scaleway_mailbox_get_forwarding`

[`GET /forwardings/{forwarding_id}`](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go#L1911)

Returns Forwarding for the rule ID.

### Update Forwarding — `scaleway_mailbox_update_forwarding`

[`PATCH /forwardings/{forwarding_id}`](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go#L1980)

Send an optional `email` string. Returns Forwarding.

### Delete Forwarding — `scaleway_mailbox_delete_forwarding`

[`DELETE /forwardings/{forwarding_id}`](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go#L2007)

Returns the removed Forwarding object, including its status.

### Get Mailbox Forwarding — `scaleway_mailbox_get_mailbox_forwarding`

[`GET /mailboxes/{mailbox_id}/forwarding`](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go#L2029)

Returns MailboxForwarding for the mailbox ID.

### Update Mailbox Forwarding — `scaleway_mailbox_update_mailbox_forwarding`

[`PATCH /mailboxes/{mailbox_id}/forwarding`](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/mailbox/v1alpha1/mailbox_sdk.go#L2051)

Send optional booleans `enabled` and `keep_copy` (MCP `keepCopy`). Explicit false disables the selected behavior. Omitted fields retain their values. Returns MailboxForwarding.

The SDK permits optional PATCH fields. The MCP tools require an explicit change before dispatch. Supply an email for a destination update and at least one flag for a settings update. The server maps invalid input to 400, denied access to 401 or 403, missing resources to 404 and throttling to 429. Invalid upstream shapes produce a 502 error. Provider error details are sanitized.

## Entities

### Domain
`{ id, project_id, name, status, mailbox_total_count, created_at, updated_at, webmail_url, imap_url, pop3_url, smtp_url }`

### Mailbox
`{ id, domain_id, email, status, subscription_period, subscription_period_started_at, next_subscription_period, next_subscription_period_starts_at, created_at, updated_at, deletion_scheduled_at }`

### Alias
`{ id, email, mailbox_id, description, status, created_at, updated_at }`

### Forwarding

`id` (rule UUID), `mailbox_id` (UUID), `email` (destination), `status` (unknown_status, provisioning, ready, updating, deleting), `created_at` and `updated_at` (nullable RFC 3339 timestamps).

### MailboxForwarding

`mailbox_id` (UUID), `enabled` (boolean controlling delivery to all destinations), `keep_copy` (boolean controlling local retention), `created_at` and `updated_at` (nullable RFC 3339 timestamps).

### DomainRecord
`{ id, domain_id, status, level, dns_type, dns_name, dns_value, error, created_at, updated_at }`

## Enums

- **DomainStatus**: unknown_status, creating, waiting_validation, validating, validation_failed, provisioning, ready, deleting
- **MailboxStatus**: unknown_status, creating, waiting_payment, waiting_domain, ready, deletion_scheduled, locked, renewing, deleting, restoring, payment_failed
- **AliasStatus**: unknown_status, provisioning, deleting, ready
- **MailboxSubscriptionPeriod**: unknown_subscription_period, canceled, monthly, yearly
- **DomainRecordStatus**: unknown_status, validating, valid, invalid, not_found
- **DomainRecordLevel**: unknown_level, required, recommended, optional
- **DomainRecordDNSType**: unknown_dns_type, cname_dns_type, mx_dns_type, srv_dns_type, txt_dns_type

## Error Codes
- 400: Invalid input
- 401/403: Permission denied
- 404: Not found
- 429: Rate limited
- 500: Server error

## Notes / discrepancies
- The public developer-portal navigation groups aliases under a mailbox
  (`/mailboxes/{id}/aliases`), but the authoritative auto-generated SDK exposes
  aliases as a **top-level** collection (`/aliases`) with `mailbox_id` as a body
  field (create) or query filter (list). The implementation follows the SDK.
- Mailbox creation is a **batch** operation: `POST /batch-create-mailboxes` (there
  is no single-mailbox create endpoint).
- **Offers/plans**: the product literature references "offers", but no `offers`
  endpoint exists in the v1alpha1 API surface (no List/Get Offer). Not exposed.
