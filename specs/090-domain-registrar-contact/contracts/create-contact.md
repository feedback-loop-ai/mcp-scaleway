# domain_registrar_create_contact

Call scaleway_call with this operation ID or use scaleway_domain_registrar_create_contact
in flat mode. This is a non-idempotent write. Use the networking toolset and appropriate
project IAM permissions. Send JSON via POST /domain/v2beta1/contacts with X-Auth-Token.
There are no query parameters or pagination.

## Input

Required strings are firstname, lastname, email, phone_number, address_line_1, city,
zip and country. Use a valid email, +CC.NationalNumber and an ISO alpha-2 country code.
Require legal_form from individual, corporate, association, other or legal_form_unknown.
Corporate contacts require a nonblank company_name.

Optional strings are company_name, email_alt, fax_number, address_line_2, state,
vat_identification_code and company_identification_code. Preserve explicit empty strings.
Use the configured project for an absent or empty project_id. The optional lang defaults
to unknown_language_code and accepts en_US, fr_FR or de_DE. Boolean resale and
whois_opt_in default independently to false.

Optional registry objects follow the [service reference](../../scaleway-api/domain-registrar/api-reference.md#create-contact).
Reject unknown fields at every level before dispatch. The French extension accepts exactly one information object.

## Output

HTTP 200 returns the upstream Contact with a nonblank, usable id. Create, Get and the nested Contact in List
accept null extensions and require exactly one populated French information object
for a non-null extension_fr. Return the original JSON
through the standard MCP text and structured output. Errors use the shared error envelope.
Invalid input maps to 400, denied access to 401 or 403, missing resources to 404,
rate limits to 429 and malformed responses to 502. Keep provider details private.
Check project contacts before retrying an unconfirmed write. Use List Contacts with
project_id and inspect items[].contact. Local configuration failures occur before dispatch.
