# Mailbox forwarding (#97)

**Priority** P1 · **Epic** #85 · **Date** 2026-12-27

## Administrator story

An administrator maintains destination addresses independently of mailbox forwarding and local delivery.

1. Given a mailbox, when the administrator adds a destination, lists the mailbox's rules and retrieves a rule by ID, then the same destination is visible. Updating the address changes that rule alone. Removing it returns the removed rule.
2. Given forwarding settings, when the administrator disables forwarding or changes local copy retention, then the other setting and all destinations stay intact. A subsequent read shows both flags.
3. Given read-only access, when the administrator searches or lists tools, then only the three forwarding reads are available. An attempted write cannot reach HTTP.

## Requirements

- FR-001 Support project or organization scope, mailbox, status, ordering and pagination. Reject conflicting scopes. Use the configured project when both are omitted.
- FR-002 Validate UUIDs, addresses, flags and page bounds. Report invalid input, missing resources and denied access without exposing provider details.
- FR-003 Keep the seven mappings discoverable in gateway and flat modes with synthetic examples. Validate the two response types independently.
- FR-004 Require a new email for a destination update and at least one explicitly supplied flag for a settings update.

## Success criteria

Seven new mappings pass offline HTTP contracts and the full catalog reaches 734 entries, including 728 callable operations, with 100% line and branch coverage. No live mailbox is required.
