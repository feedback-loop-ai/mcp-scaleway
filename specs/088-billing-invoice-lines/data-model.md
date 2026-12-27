# Invoice line data

The invoice UUID scopes both requests. Each collection has its own
`total_count` across pages. A discount references an invoice line by
`invoice_line_id`, so a single billed line may have multiple discounts.

Invoice quantities are decimal strings. Money carries `currency_code`,
integer `units` and integer `nanos`. The client receives these fields as
provided. The wire validator rejects counts or whole units outside the
JavaScript safe integer range to prevent silent rounding.

The [billing reference](../scaleway-api/billing/api-reference.md#list-invoice-lines)
defines the fields. The [wire projection](../../scripts/contract-overrides/billing-lines.json)
defines their executable types.
