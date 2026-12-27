# Implementation plan

## Constitution checks

Define the contract and reference before coding. Reuse the registrar Zod schemas,
shared authenticated client, operation registry, route guard and response validator.
Use a pinned SDK projection for the new route because the September snapshot lacks POST.
Use the same SDK Contact projection for POST, GET by ID and nested list results. Regenerate metadata, examples and wire evidence offline.

## Design

Validate required fields and registry variants before sending a single global POST.
Resolve the project through the shared configuration. Pass the original Contact through
after validating the response. Replace provider messages with safe guidance and keep
the status mapping. Trace only operation metadata. This uses the existing stateless
architecture and adds no dependencies or configuration.

## Verification

Run the contract suite with injected HTTP, test both MCP surfaces in memory and
check the catalog, parity, full coverage, lint, types, build and packaged stdio modes.
