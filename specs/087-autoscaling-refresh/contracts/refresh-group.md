# Refresh group

Gateway `autoscaling_refresh_instance_group` via `scaleway_call` or flat `scaleway_autoscaling_refresh_instance_group`. This disruptive write replaces all group instances using the current template.

Input uses a strict Zod object with required `instanceGroupId` (UUID) and optional `zone` (ScalewayZone, defaults to the configured zone). Example input

```json
{"zone":"fr-par-1","instanceGroupId":"11111111-1111-4111-8111-111111111111"}
```

Send one authenticated `POST /autoscaling/v1alpha2/zones/{zone}/groups/{group_id}/refresh` with JSON `{}` and no query. Fail on redirects. Return the validated Group as JSON text with its original field names. Validate Group and alert UUIDs and exactly one populated target per non-null scaling policy. The operation has no pagination. Use the shared error envelope for provider errors, including 409, and invalid upstream responses (502). See the [service contract](../../scaleway-api/autoscaling/api-reference.md#refresh-group).
