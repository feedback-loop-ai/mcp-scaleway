# Data model

A target consists of one of the six supported Elastic Metal zones and server UUID. These path values identify one server. The body contains either a renewal flag or a term. The server owns the commitment state and determines eligibility.

The response is a Server with a nonempty ID. Its optional commitment carries the subscribed period, renewal flag, discount and timestamps. The SDK's unknown period is a response sentinel. The tool accepts only concrete terms for writes.
