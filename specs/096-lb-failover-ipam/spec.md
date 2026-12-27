# #96 Load Balancer failover and IPAM

## P1 Inspect failover groups

A network operator needs to find the active peer for a regional IP. Given a zone and project, the operator can filter by LB or IPAM ID, choose creation order and page through groups. Each peer exposes its zone and active flag. An empty page retains the provider count. Malformed results fail safely.

## P2 Attach public addresses

An operator can attach one or more public IPAM addresses to a chosen zonal LB and inspect the resulting LB. The addresses carry public traffic. An empty list or ambiguous target must fail before dispatch.

## P3 Move a regional address

An operator can transfer a single regional IP to a target LB. This redirects traffic from the current active peer. An empty 204 confirms success. A conflict must surface as an error without exposing provider details.

## Success criteria

All three operations are discoverable in gateway and flat modes. Read-only clients can inspect groups only. Existing IDs stay stable. Offline contracts cover every route and the catalog grows by three supported operations.
