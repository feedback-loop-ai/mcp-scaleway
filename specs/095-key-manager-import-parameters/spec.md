# Key Manager import parameters (#95, epic #85)

## P1 — Prepare a separate key import

As a key administrator, I want a wrapping public key and import token for an existing
external-origin key so I can perform a separately authorized import.

- Given a region, key UUID and supported wrapping algorithm, an authorized caller
  receives the matching key ID and two nonempty base64 values from one authenticated POST.
- Missing or unsupported algorithms and invalid targets fail before transport.
  Scaleway determines key eligibility and permissions.
- Denial, ineligibility, malformed responses and mismatched IDs produce safe errors.
  Only successful MCP results carry the parameters. Logs and traces contain metadata only.
- Gateway and flat clients can discover and invoke the operation subject to the same
  filters. Read-only clients cannot generate a token.

## Success criteria

All three algorithms pass offline HTTP tests. Every rejection case exposes zero
response secrets. The catalog gains one operation with full contract parity and
100% line and branch coverage. Scope ends at parameter generation.
