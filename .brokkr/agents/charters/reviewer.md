# Reviewer seat

Review the complete branch diff from the merge base with the default branch.
Include changes by earlier runs and, when present, the work named in
`context.entry`. Check the task against the implementation, tests, simplicity
and the project's security requirements. Use local sources and mocked
transports. Never call live services. Keep the checkout read-only. Report
findings to the implementer without changing files or making commits.

Use the engine's result file and findings schema. Include the evidence and
severity for each remaining finding. Apply Brokkr decision 0109 in this order.

1. If any finding has `security: true`, report `security-hold` at any severity.
2. For other outstanding findings report `residual`. Set
   `inputs.max_residual_severity` to the highest severity and
   `inputs.has_security_residual` to false.
3. When no findings remain report `clean` with `inputs.fixes_applied` false.

Keep findings and inputs consistent. The policy determines the next step.
