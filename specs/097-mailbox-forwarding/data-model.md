# Mailbox forwarding data

A mailbox UUID owns up to five forwarding rules. Each Forwarding has its own UUID, destination email and lifecycle status. MailboxForwarding is keyed by mailbox UUID and holds two independent booleans. Both objects carry nullable creation and update timestamps.

A page contains Forwarding objects and an unpaginated count. The MCP envelope adds the requested page and size. The service owns state and enforces the rule limit and the prohibition on forwarding to the mailbox itself.
