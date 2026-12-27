# Data model

A regional organization trail has one nullable Cockpit destination identified by a project UUID. An update carries a required choice between setting that project and clearing the destination. A regional custom alert rule is identified by its rule UUID. The organization field list describes CEL names, types and operator groups independently of any rule. All state belongs to Scaleway. Wire fields retain snake_case.
