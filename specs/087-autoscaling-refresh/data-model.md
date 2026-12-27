# Data model

A refresh targets one group by UUID and resolved zone. The group supplies its current template ID. The response is the provider's [Group](../scaleway-api/autoscaling/api-reference.md#group), including status, sizes and alerts. The server stores no refresh state. A status of `refreshing` describes the returned state at dispatch.
