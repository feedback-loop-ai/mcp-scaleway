# Story 97 checkpoints

- [x] T001 Compare SDK operations, models and filters against the converted snapshot. Record contracts and provenance.
- [x] T002 Add Mailbox inputs, handlers and registrations for destinations and settings.
- [x] T003 Add the SDK projection and parity entries. Regenerate evidence, operations and examples. Reconcile counts.
- [x] T004 Exercise all seven requests, responses, errors, scope choices and partial updates through mocked HTTP.
- [x] T005 Verify gateway and flat discovery and read-only restrictions.
- [x] T006 Run offline build, types, coverage, lint, parity and packed smoke checks.
- [x] T007 Check catalog and callable counts against the matrix and availability manifest. Verify the Mailbox count in the service reference, README and unreleased changelog.
- [x] T008 Test all seven calls in both MCP surfaces, including empty write rejection, explicit false, malformed responses and sanitized transport failures.

- [x] T009 Verify both MCP surfaces report invalid_json and invalid_schema for malformed forwarding lists and sanitize provider HTTP 502 errors. Run the schema test alone and the list tests with unsupported shell region and zone defaults.

## Verification

The 23 Mailbox operations bring the catalog to 734 entries, including 728 callable operations and six unavailable legacy IDs. All 12,627 tests passed with 100% line and branch coverage. The parity suite passed all 5,300 checks. Build, types, lint and local health passed.

The pinned SDK hash matched the recorded provenance. The SDK permits optional PATCH fields. The MCP tools require an explicit change and omit each unselected setting. The offline generators reproduced all tracked artifacts.

The checkout lacks npm, so the offline smoke run used Bun to pack the tarball and extracted it into an isolated copy of the supplied dependencies. The repository's library import and stdio assertions passed for gateway (4), flat (734) and both (738).
