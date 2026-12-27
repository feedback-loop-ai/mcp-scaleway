# MCP contract

Gateway IDs use the names below. Flat mode prefixes each with `scaleway_`. Each input requires a regional `region` (fr-par or nl-ams). IDs are UUID strings. The first three use `scaleway_read`, the fourth uses `scaleway_call`.

| ID | Additional required input | Success |
| --- | --- | --- |
| audit_trail_list_custom_alert_rule_fields | organizationId | fields and total_count |
| audit_trail_get_custom_alert_rule | customAlertRuleId | CustomAlertRule |
| audit_trail_get_trail | organizationId | Trail |
| audit_trail_update_trail | organizationId, forwarding | Trail |

The required `forwarding` value is exactly one of `{"action":"set","targetProjectId":"<uuid>"}` or `{"action":"clear"}`. Reject extra keys at the top level and within this choice. A top-level `cockpit` or `targetProjectId` alongside `forwarding` fails validation before dispatch. Invalid inputs fail locally. Responses retain the [wire shapes and shared error mapping](../../scaleway-api/audit-trail/api-reference.md#custom-alert-inspection-and-trail-forwarding).
