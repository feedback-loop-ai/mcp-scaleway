# #90 Create a domain registration contact

## P1 · Prepare a registration

A registrar user needs a project contact ID before buying or transferring a domain.
Given permission to create contacts, the user supplies identity, address and contact
details and receives a Contact whose ID works with Get Contact and as owner_contact_id.
The configured project applies by default. An explicit project takes precedence.

## Acceptance

- The client can select each legal form, provide registry extensions and control resale and WHOIS independently.
- An omitted optional string stays absent. An empty optional string and explicit false survive serialization.
- Invalid input fails before HTTP. Permission and provider failures retain actionable status without revealing personal data.
- Gateway and flat clients can discover the write only within their configured scopes. Read-only clients cannot execute it.
- The catalog has 728 entries, including 722 supported operations and six unavailable legacy IDs. Domain Registrar has 15 supported operations. Existing registration workflows use their current IDs.

## Verification

Use synthetic contacts and offline HTTP fixtures. Verify the returned ID with a second
request. The pinned evidence establishes the contract. Live availability remains unverified.
