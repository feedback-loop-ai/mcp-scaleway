# MCP contract for #97

Use the listed operation ID in scaleway_read for GET or scaleway_call for any method. Flat tools prefix each ID with scaleway_. Inputs use camelCase. IDs are UUIDs. Optional fields have a question mark.

| Operation | Input | Result |
| --- | --- | --- |
| mailbox_create_forwarding | mailboxId, email | Forwarding |
| mailbox_list_forwardings | projectId?, organizationId?, mailboxId?, status?, orderBy?, page?, pageSize? | Paginated Forwarding |
| mailbox_get_forwarding | forwardingId | Forwarding |
| mailbox_update_forwarding | forwardingId, email | Forwarding |
| mailbox_delete_forwarding | forwardingId | Forwarding |
| mailbox_get_mailbox_forwarding | mailboxId | MailboxForwarding |
| mailbox_update_mailbox_forwarding | mailboxId, enabled?, keepCopy? | MailboxForwarding |

All four writes reject undeclared arguments before making an HTTP request. Use `keepCopy` for MCP input. The API request body and the returned MailboxForwarding object use `keep_copy`.

Email is a destination address. Flags are booleans. Supply at least one flag for a settings update. An omitted patch property leaves that value unchanged. Page defaults to 1 and pageSize to 50. Select at most one scope. See the [Mailbox API reference](../../scaleway-api/mailbox/api-reference.md#forwarding) for exact wire fields, enums, ranges and errors.
