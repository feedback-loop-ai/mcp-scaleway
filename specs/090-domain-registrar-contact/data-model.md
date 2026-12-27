# Contact data model

A project owns a Contact. The service assigns its ID and status. Registration and
transfer accept that ID as owner_contact_id. The create request carries the identity,
postal address, communication channels and consent flags. Registry extensions are
independent optional objects. Within the French extension the information variants
are mutually exclusive. The server stores no contact data between calls.

The [wire contract](contracts/create-contact.md) defines field types and presence.
