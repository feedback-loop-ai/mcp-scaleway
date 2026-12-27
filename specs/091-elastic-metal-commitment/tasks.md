# Story #91 tasks

- [x] T01 Verify the pinned SDK and supporting mirror. Record provenance, tool contracts and API reference.
- [x] T02 [US1] Test renewal in both directions and implement the boolean POST.
- [x] T03 [US2] Test all five periods and implement the term POST.
- [x] T04 Register writes, update parity and regenerate wire contracts, metadata and examples.
- [x] T05 Verify discovery, permissions, malformed responses, sanitized errors and single dispatch for ineligible requests.
- [x] T06 Run offline build, typecheck, lint, parity, full coverage, health and packed smoke checks. Reconcile counts and commit.

## Verification

The full offline suite passed with 100% line and branch coverage. Parity, typecheck, lint, build and health passed. The packed smoke check used Bun to pack the tarball and staged the supplied dependencies locally for the repository's library import and stdio assertions. It discovered 4 gateway tools, 729 flat tools and 733 combined tools.

The two new operations bring Elastic Metal to 20 tools and the catalog to 729 IDs, including 723 supported operations and six unavailable legacy IDs. The generated evidence covers 728 HTTP legs.
