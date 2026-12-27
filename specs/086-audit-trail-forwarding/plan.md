# Implementation plan

Use the existing TypeScript registration, Zod, SDK client and response validation pipeline. Register the four full strict Zod objects and preserve them through gateway parsing, flat parsing and discovery. Represent the forwarding decision as a strict union. The SDK's omission semantics require an explicit clear. Use the existing observability preset and method-derived read classification.

## Constitution check

The [contract](contracts/audit-trail.md) and service reference precede implementation. Keep the proxy stateless and reuse shared authentication, route checks, logging and error handling. Bind the SDK projection to the reviewed Go source digest and regenerate the catalog offline. Test the transport with synthetic HTTP, exercise both modes and enforce full coverage, parity and packed startup. Record validation in [tasks](tasks.md).
