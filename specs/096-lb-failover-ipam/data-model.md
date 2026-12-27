# Data model

A failover group associates one regional IPAM ID with LB peers. Each peer has an LB ID, zone and active flag. The list count spans all pages. The target of either write is a zone and LB UUID. Attachment takes a nonempty array of IPAM UUIDs and returns the LB. Movement takes one IPAM UUID and returns a success acknowledgement. All state belongs to Scaleway.
