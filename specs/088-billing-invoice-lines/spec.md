# Invoice reconciliation

**Story** #88 under #85 · **Branch** `brokkr/88-billing` · **Date** 2026-12-27

## P1 · Reconcile an invoice in an MCP client

A billing analyst needs the original line amounts and the discounts applied to
each line. The analyst can page through either list independently and match
`discount_lines[].invoice_line_id` to `invoice_lines[].id`.

## Acceptance scenarios

1. Given an accessible invoice, the analyst can discover both reads in the
   billing scope and request either list by invoice ID. Each request uses
   global billing pagination and returns the provider's total for that list.
2. Given a later page with fractional quantities, the client receives the
   original decimal strings, units, currency, whole amounts and nanos.
3. Given an empty invoice, the client receives an empty array and zero count.
   A missing collection or count produces an error.
4. Invalid identifiers and page bounds fail before HTTP. An inaccessible
   invoice yields a sanitized permission or lookup error.
5. Read-only mode permits both operations. Exclusions apply to discovery and
   execution in gateway and flat modes.

## Success criteria

Both routes pass independent offline HTTP contracts and MCP discovery checks.
The catalog grows from 727 to 729 entries, including six restricted legacy
entries. All previous identifiers remain stable. The [billing reference](../scaleway-api/billing/api-reference.md)
records the source and wire details.
