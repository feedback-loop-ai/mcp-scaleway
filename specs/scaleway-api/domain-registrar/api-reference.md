# Scaleway Domain Registrar API Reference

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
> - schema-url: https://www.scaleway.com/en/developers/api/domains-and-dns/registrar/v2beta1/schema.yml
> - version: v2beta1
> - fetched: 2026-09-11
> - sha256: 4a4f0bb2ce6e15a46af84bd8c57a51ec2a37450ffe4c197538b3265d6a3fd6e9

Official reference: https://www.scaleway.com/en/developers/api/domains-and-dns/registrar-api/

Base URL: `https://api.scaleway.com/domain/v2beta1`

This document describes the endpoints **as invoked by the MCP tools** in
`src/tools/domain-registrar/`. Where the implemented path differs from the
current official reference, the deviation is called out in the
[Deviations](#deviations-from-official-reference) section below.

## Authentication

- Header: `X-Auth-Token: <secret_key>` (added by the shared Scaleway client).

## Pagination

List endpoints accept `page` (int, 1-indexed) and `page_size` (int, max 100)
query parameters and return `{ <collection>: T[], total_count: number }`. The
MCP layer normalizes this to `{ items, totalCount, page, pageSize }` via
`buildPaginatedResponse`.

## Domains

### List Domains — `scaleway_domain_registrar_list_domains`
`GET /domains`
- Query: `page`, `page_size`, `project_id?`, `organization_id?`, `order_by?`
  (`domain_asc|domain_desc|expired_at_asc|expired_at_desc`)
- Response: `{ domains: Domain[], total_count: number }`

### Get Domain — `scaleway_domain_registrar_get_domain`
`GET /domains/{domain}`
- Response: `Domain`

### Register Domain — `scaleway_domain_registrar_register_domain`
`POST /buy-domains`
- Tool params: `{ domain, duration_in_years, project_id, owner_contact_id, admin_contact_id?, tech_contact_id? }`
- Wire body: `{ domains: [domain], duration_in_years, project_id, owner_contact_id, administrative_contact_id?, technical_contact_id? }`
- Response: `OrderResponse` (`{ domains, organization_id, project_id, task_id, created_at }`)

### Renew Domain — `scaleway_domain_registrar_renew_domain`
`POST /renew-domains`
- Tool params: `{ domain, duration_in_years }`
- Wire body: `{ domains: [domain], duration_in_years }`
- Response: `OrderResponse`

### Transfer Domain — `scaleway_domain_registrar_transfer_domain`
`POST /domains/transfer-domains`
- Tool params: `{ domain, auth_code, project_id, owner_contact_id }`
- Wire body: `{ domains: [{ domain, auth_code }], project_id, owner_contact_id }`
- Response: `OrderResponse`

### Update Domain — `scaleway_domain_registrar_update_domain`
`PATCH /domains/{domain}`
- Tool params: `{ owner_contact_id?, admin_contact_id?, tech_contact_id? }`
- Wire body: `{ owner_contact_id?, administrative_contact_id?, technical_contact_id? }`
- Response: `Domain`

### Enable Auto-Renew — `scaleway_domain_registrar_enable_auto_renew`
`POST /domains/{domain}/enable-auto-renew`
- Response: `Domain`

### Disable Auto-Renew — `scaleway_domain_registrar_disable_auto_renew`
`POST /domains/{domain}/disable-auto-renew`
- Response: `Domain`

### Check Domain Availability — `scaleway_domain_registrar_check_domain_availability`
`GET /search-domains`
- Query: `domains` (the searched domain; the API accepts a repeatable list)
- Response: `SearchAvailableDomainsResponse` (`{ available_domains: AvailableDomain[], exact_match_domain? }`)

## Contacts

### List Contacts — `scaleway_domain_registrar_list_contacts`
`GET /contacts`
- Query: `page`, `page_size`, `domain?`, `project_id?`, `organization_id?`
- Response: `{ contacts: ContactRoles[], total_count: number }`
- Each item wraps the same [Contact](#contact) under `contact`, alongside `roles`,
  `domains_count` and `compatibility_states`. Use `items[].contact.id` in the MCP response.
- `domains_count` accepts integers from 0 through 9007199254740991. Larger values yield `502 invalid_schema`.
- The pinned SDK defines [ListContacts](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/domain/v2beta1/domain_sdk.go#L5069),
  [ListContactsResponse](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/domain/v2beta1/domain_sdk.go#L2829)
  and [ContactRoles](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/domain/v2beta1/domain_sdk.go#L2345).

### Get Contact — `scaleway_domain_registrar_get_contact`
`GET /contacts/{contact_id}`
- Response: `Contact`

### Create Contact

`scaleway_domain_registrar_create_contact` sends `POST /contacts` with JSON and the
standard authentication header. The request has no query or pagination. HTTP 200
returns a [Contact](#contact). Pass its `id` to Get Contact as `contact_id` or to
registration as `owner_contact_id`.

- `project_id` uses SCW_DEFAULT_PROJECT_ID when omitted or empty. Preserve an explicit ID.
  Both MCP surfaces reject unknown fields, including `projectId`, before sending the request.
- Required strings are `firstname`, `lastname`, `email`, `phone_number` (+CC.NationalNumber),
  `address_line_1`, `zip`, `city` and `country` (ISO 3166-1 alpha-2).
- Required `legal_form` accepts `individual`, `corporate`, `association`, `other` and the
  SDK sentinel `legal_form_unknown`. Corporate contacts require `company_name`.
- Optional strings are `company_name`, `email_alt`, `fax_number`, `address_line_2`,
  `state`, `vat_identification_code` and `company_identification_code` (SIRET/SIREN
  for French contacts). Omit absent values and retain explicit empty strings.
- `lang` accepts `en_US`, `fr_FR`, `de_DE` and defaults to `unknown_language_code`.
  `resale` permits resale of contact information. `whois_opt_in` permits publication
  in WHOIS. Both booleans default to false.

Optional registry extensions use these JSON shapes.

- `extension_eu` takes `european_citizenship` (string) when required for .eu.
- `extension_it` takes `pin` (string, tax code or document number, empty for a trustee).
  The SDK also accepts deprecated strings `tax_code` and `european_citizenship`.
- `extension_nl` takes `legal_form_registration_number` (string) and `legal_form`.
  Individuals can rely on registry auto-population. Forms are `legal_form_unknown`,
  `other`, `non_dutch_eu_company`, `non_dutch_legal_form_enterprise_subsidiary`,
  `limited_company`, `limited_company_in_formation`, `cooperative`, `limited_partnership`,
  `sole_company`, `european_economic_interest_group`, `religious_entity`, `partnership`,
  `public_company`, `mutual_benefit_company`, `residential`, `shipping_company`,
  `foundation`, `association`, `trading_partnership` and `natural_person`.
- `extension_fr` applies to .fr, .re, .pm, .yt, .wf and .tf. Set `mode` to
  `mode_unknown`, `individual`, `company_identification_code`, `duns`, `local`,
  `association`, `trademark` or `code_auth_afnic`. Supply exactly one information object.

| Object | Fields |
| --- | --- |
| individual_info | whois_opt_in (boolean, defaults to false) |
| duns_info | duns_id and local_id (strings) |
| association_info | publication_jo (RFC 3339 timestamp with seconds and Z or ±HH:MM offset, or null), publication_jo_page (uint32) |
| trademark_info | trademark_inpi (string) |
| code_auth_afnic_info | code_auth_afnic (string) |

Use the [error codes](#error-codes) below. Invalid upstream responses return 502.
Provider messages and submitted personal data are excluded from errors and traces.
Creation is non-idempotent. If the result is uncertain, check List Contacts for the
project before retrying. The service may already have created the contact.
For local setup errors, check the server credentials, default project, region and zone.

The [official Go SDK CreateContact](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/domain/v2beta1/domain_sdk.go#L5203)
defines the route, project fallback and Contact response. The [request](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/domain/v2beta1/domain_sdk.go#L3408)
and [Contact](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/domain/v2beta1/domain_sdk.go#L1960)
were checked against the supplied source (SHA-256 `a6d9aa5fbf269cadbca5b653d98012542a1ccab765072c2a00dc380cdff01165`).
The [December 25 converted mirror](https://github.com/distilled-mirror/spec-mirror-scaleway/tree/648a2877ecbb9b800a749603b1aba2f90f12ce4f/specs)
corroborates the JSON shapes and HTTP 200 (SHA-256 `37bf725a11ea63f15160617298b02d658594acbda20e9311b48746bb19dfad18`).
This supporting snapshot is a mirror. The SDK projection supplements the September
schema for creation and [GetContact](https://github.com/scaleway/scaleway-sdk-go/blob/38737a87b19ff8b28890d249267979fbbcd2b663/api/domain/v2beta1/domain_sdk.go#L5109).
List Contacts uses the same SDK projection for its nested Contact. Live availability remains unverified.

### Update Contact — `scaleway_domain_registrar_update_contact`
`PATCH /contacts/{contact_id}`
- Body: partial contact (`email?, phone_number?, address_line_1?, city?, zip?, country?, state?`)
- Response: `Contact`

## TLDs

### List TLDs — `scaleway_domain_registrar_list_tlds`
`GET /tlds`
- Query: `page`, `page_size`, `tlds?` (filter), `order_by?`
- Response: `{ tlds: Tld[], total_count: number }`
- Verified correct: `GET /tlds` is the official ListTlds endpoint (there is no
  `/tld-offers` path).

### Get TLD — `scaleway_domain_registrar_get_tld`
`GET /tlds?tlds={tld_name}`
- The Registrar API has no standalone `GET /tlds/{tld}` endpoint. `get_tld`
  retrieves the specific TLD by filtering the documented ListTlds endpoint and
  returns the single matching `Tld` (or the raw list response if none matched).

## Entities

### Domain
`{ domain, registrar, status, auto_renew_status, dnssec_status, epp_code?, expired_at?, updated_at, registrar_lock_status, organization_id, project_id }`
- `status`: `active | expired | pending_transfer | pending_registration | redemption | deleting`
- `auto_renew_status`: `enabled | disabled | not_supported`
- `dnssec_status`: `enabled | disabled`
- `registrar_lock_status`: `locked | unlocked`

### Contact
Contact includes the identity, address, communication, language and consent fields
above, plus `id`, `organization_id`, `project_id`, `srn`, `status` (status_unknown,
active, pending), `email_status` (email_status_unknown, validated, not_validated,
invalid_email) and optional deprecated `questions`. Registry extensions can be null.
Create and Get require a usable, nonblank `id` and exactly one populated information
object when `extension_fr` is present and non-null. Other French information pointers
may be null or omitted. The server passes the upstream object through unchanged.

### Tld
`{ name, dnssec_support: boolean, duration_in_years_min, duration_in_years_max, idn_support: boolean, offers: Record<action, TldOffer>, specifications: Record<string,string> }`
- `TldOffer`: `{ action, operation_path, price: { currency_code?, units?, nanos? } }`

### AvailableDomain
`{ domain, available: boolean, tld?: Tld }`

### OrderResponse (buy / renew / transfer)
`{ domains: string[], organization_id, project_id, task_id, created_at? }`

## Error Codes
- 400: Invalid input
- 401 / 403: Permission denied
- 404: Not found
- 429: Rate limited
- 500: Server error

## Deviations from official reference

In July 2026 the handlers were realigned to the official Domain Registrar v2beta1 API,
verified against the official OpenAPI schema
(`https://www.scaleway.com/en/developers/api/domains-and-dns/registrar/v2beta1/schema.yml`)
and the Scaleway Go SDK `api/domain/v2beta1/domain_sdk.go`.

| Tool | Was | Now (official) | Status |
|------|-----|----------------|--------|
| register_domain | `POST /domains` | `POST /buy-domains` (body `domains[]`, `administrative_contact_id`, `technical_contact_id`) | fixed |
| renew_domain | `POST /domains/{domain}/renew` | `POST /renew-domains` (body `domains[]`) | fixed |
| transfer_domain | `POST /domains/transfer` | `POST /domains/transfer-domains` (body `domains[{domain,auth_code}]`) | fixed |
| update_domain | `PATCH /domains/{domain}` (`admin_/tech_contact_id`) | same path, body `administrative_/technical_contact_id` | fixed |
| check_domain_availability | `GET /domains/availability?domain=` | `GET /search-domains?domains=` | fixed |
| get_tld | `GET /tlds/{tld_name}` | `GET /tlds?tlds={tld_name}` (filter ListTlds; no standalone path) | fixed |
| create_contact | `POST /contacts` | `POST /contacts` | restored using the pinned SDK, tested in [create-contact.contract.test.ts](../../../tests/contract/domain-registrar/create-contact.contract.test.ts) |
| list_tlds | `GET /tlds` | `GET /tlds` | already correct (no `/tld-offers` path exists) |

The [create contact contract](../../../tests/contract/domain-registrar/create-contact.contract.test.ts)
covers POST and the subsequent GET. The [registrar contracts](../../../tests/contract/domain-registrar/domain-registrar.contract.test.ts)
cover the other paths and request shapes.
