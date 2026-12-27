# Audit Trail inspection and forwarding (#86, epic #85)

## User stories

1. **P1** As an organization administrator I can discover CEL field names, types and supported operators for my organization and inspect the query, evaluation window, threshold, status and severity of an individual regional rule. Given two organizations, the field request carries the selected organization ID. Rule lookup uses its own ID. Existing rule evaluation retains its original contract.
2. **P1** I can read a regional trail and distinguish a configured Cockpit project from disabled forwarding. Given a valid project I can set the destination. Given an explicit clear I can disable forwarding. Missing, invalid or conflicting choices produce a local input error before HTTP.
3. **P1** As an operator I can restrict discovery and execution to the three reads in read-only mode. Observability scope includes all four, and other unrelated scopes exclude them. Provider failures expose only the shared sanitized errors.

## Success criteria

Four independently tested mappings increase the catalog from 727 to 731 IDs, including 725 callable operations and six unavailable legacy IDs. Offline checks cover the wire contract, both discovery modes and exact update payloads. Alert lifecycle management and live requests are outside scope.
