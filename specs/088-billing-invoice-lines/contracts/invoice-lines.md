# Billing read contracts

| Gateway operation | Flat tool | GET path | Required response fields |
|---|---|---|---|
| `billing_list_invoice_lines` | `scaleway_billing_list_invoice_lines` | `/billing/v2beta1/invoices/{invoice_id}/lines` | `invoice_lines`, `total_count` |
| `billing_list_discount_lines` | `scaleway_billing_list_discount_lines` | `/billing/v2beta1/invoices/{invoice_id}/discount-lines` | `discount_lines`, `total_count` |

Both inputs require `invoice_id` as a UUID and accept positive integers
`page` (default 1, maximum 2147483647) and `pageSize` (default 50, maximum
1000). The client forwards `page` and `page_size` with `X-Auth-Token`.
Both outputs use the standard JSON text and structured data envelopes.
The [service reference](../../scaleway-api/billing/api-reference.md#list-discount-lines)
defines the provider fields and errors.

Example arguments for `scaleway_read`

```json
{"op":"billing_list_invoice_lines","params":{"invoice_id":"00000000-0000-4000-8000-000000000001","page":2,"pageSize":50}}
```

Use `scaleway_search` with area `billing` and `scaleway_describe` with
either operation ID. Both reads follow the existing `scaleway_call` and
`scaleway_read` contracts and the same scope filters as flat tools.
