# Elastic Metal server commitments

**Branch** `brokkr/91-elastic-metal` · **Created** 2026-12-27 · [Story #91](https://github.com/feedback-loop-ai/mcp-scaleway/issues/91) · [Epic #85](https://github.com/feedback-loop-ai/mcp-scaleway/issues/85)

## User scenarios

### US1 · Control automatic renewal (P1)

A server owner wants to decide whether an existing commitment renews. Given a zone and server ID, enabling or disabling renewal sends exactly the chosen boolean. A false choice reaches the API even when the current setting is unknown. The owner receives the resulting server.

### US2 · Start or upgrade a commitment (P1)

A server owner selects a term for a new or existing commitment. Given a supported period, the client can request that term with one call and inspect the resulting server. Scaleway decides eligibility. An ineligible change produces a single error without retry.

## Requirements

- FR-001 Require a supported Elastic Metal zone, server UUID and explicit action-specific choice. Reject missing, mixed, mistyped and unsupported choices before HTTP.
- FR-002 Explain the billing impact in discovery and restrict both actions to authorized writes.
- FR-003 Validate the returned Server, preserve upstream field names and sanitize failures.
- FR-004 Keep existing IDs stable and publish reproducible offline contracts and examples.

## Success criteria

Each action independently passes mocked HTTP tests for its route, authentication, body, response and errors. Neither action appears in read-only discovery or executes through read-only access. The catalog gains two IDs across the existing 50 services. Live availability and pricing are outside the scope of the offline checks.
