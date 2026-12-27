# Refresh an Autoscaling group after a template change

Issue #87, epic #85

## P1 operator story

As an operator, I want to explicitly replace every instance in a group using its current template so I can apply a template change and inspect the resulting group state.

## Acceptance

1. Given a group UUID and an explicit zone or configured default, an authorized call sends one authenticated refresh POST with an empty JSON object and returns the validated Group.
2. Missing or invalid IDs, unknown arguments and invalid SDK configuration fail before HTTP. Configuration errors omit credentials. Redirects fail without replay. A malformed response fails with a sanitized upstream error. A provider conflict reaches the caller with HTTP 409 after one attempt.
3. Gateway discovery and flat listing warn about full replacement. Read-only mode, excluded scopes and the read gateway prevent execution.
4. Template edits issue only their own request. The deprecated group events operation retains its Cockpit guidance.

## Success measures

One new supported operation brings Autoscaling to 16 tools and the catalog to 728 IDs (722 callable operations and six unavailable legacy IDs). Offline tests verify both MCP surfaces, the wire contract and the existing behavior.
