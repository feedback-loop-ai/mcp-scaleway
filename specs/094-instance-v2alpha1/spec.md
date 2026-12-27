# Dedicated pools for Instances

**Branch** `brokkr/94-instance-v2alpha1` · **Created** 2026-12-27 · **Story** #94 of #85

## User scenarios and testing

### US1 · Find capacity (P1)

An operator needs to select a pool in an organization and check which server types have free slots.
Given two pages of pools in a zone, the operator can select an order, follow the cursor and get one
pool with its physical hosts. Given two pages of types for that pool, the operator can follow the
second cursor independently and see available slots. Test with distinct mocked collections and a
null final token in each list.

### US2 · Change metadata (P2)

An authorized operator can rename a pool, replace its tags or clear them. Test each change separately
and together by checking the exact PATCH body and the returned pool. A read-only operator can discover
and use all three reads. A patch attempt must stop before HTTP.

## Requirements

- FR-001 Require a zone and an explicit organization for pool discovery. Preserve upstream cursor
  and count fields. Validate pool IDs, sorting, page size and selected changes.
- FR-002 Expose the four [contracts](contracts/dedicated-pools.md) through gateway and flat modes.
  Preserve existing IDs, Instances v1 and Autoscaling mappings.
- FR-003 Validate upstream JSON, preserve extension fields and return sanitized errors. Apply
  existing toolset filters and authentication to every request.
- FR-004 Reconcile the catalog, examples, source receipts and parity evidence offline.

## Success criteria

All four operations pass mocked transport and permission tests. The catalog contains 24 Instances
operations and 731 total IDs, including 725 supported operations and six unavailable legacy IDs. Build, package smoke, typecheck,
lint, parity and 100% coverage pass locally.
