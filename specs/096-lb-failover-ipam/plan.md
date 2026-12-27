# Implementation plan

Use the zoned LB SDK evidence and the existing authenticated client. Define inputs in the LB Zod schemas, register the handlers and derive gateway IDs and permissions from the parity matrix. Use the shared pagination builder for groups and the shared response validator for the pinned SDK projection. Document the status evidence in the LB reference.

## Constitution check

The [tool contract](contracts/tools.md) and [API reference](../scaleway-api/lb/api-reference.md) precede implementation. Stateless handlers use shared error mapping. Validate request and response contracts through mocked HTTP, exercise discovery and filtering, and run offline parity, coverage, lint, type checking, build and package smoke checks.
