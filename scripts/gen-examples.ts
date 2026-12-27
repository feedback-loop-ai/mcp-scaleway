/** Generate synthetic input examples; the registered strict Zod schema remains the gate. */
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createOperationRegistry } from "../src/gateway/registry.js";
import catalogJson from "../src/shared/response-contracts.json";
import { responseSchema } from "../src/shared/response-validation.js";
import { sampleInput } from "./sample-input.js";

const id = "00000000-0000-4000-8000-000000000001";
const ipamId = "00000000-0000-4000-8000-000000000002";
const overrides: Record<string, Record<string, unknown>> = {
	scaleway_block_storage_create_volume: { fromEmpty: { size: 10_000_000_000 } },
	scaleway_domain_registrar_create_contact: {
		legal_form: "individual",
		firstname: "Example",
		lastname: "Contact",
		email: "contact@example.invalid",
		phone_number: "+1.2025550142",
		address_line_1: "1 Example Street",
		city: "Exampleville",
		zip: "00000",
		country: "US",
		lang: "en_US",
		resale: false,
		whois_opt_in: false,
	},
	scaleway_file_storage_update_snapshot: { name: "example" },
	scaleway_instances_update_dedicated_pool: { name: "example-pool", tags: ["example"] },
	scaleway_iam_add_group_member: { user_id: id },
	scaleway_iam_remove_group_member: { user_id: id },
	scaleway_iam_create_api_key: { application_id: id },
	scaleway_iam_create_policy: { application_id: id },
	scaleway_iam_create_rule: { project_ids: [id] },
	scaleway_k8s_create_cluster: { cni: "cilium", version: "1.35.0" },
	scaleway_kafka_create_cluster: { version: "3.9.0" },
	scaleway_lb_attach_ipam_ip: { ipam_ip_ids: [ipamId] },
	scaleway_lb_list_failover_groups: { lb_id: id, ipam_id: ipamId, order_by: "created_at_desc" },
	scaleway_lb_move_regional_ipam_ip: { ipam_id: ipamId },
	scaleway_mailbox_update_forwarding: { email: "archive@example.org" },
	scaleway_mailbox_update_mailbox_forwarding: { enabled: false, keepCopy: true },
	scaleway_mongodb_create_instance: { version: "7.0" },
	scaleway_opensearch_create_deployment: { version: "2.0" },
	scaleway_rabbitmq_create_deployment: { version: "4.1" },
	scaleway_rabbitmq_upgrade_deployment: { node_count: 3 },
};

const examples: Record<string, Record<string, unknown>> = {};
const errors: string[] = [];
const catalog = catalogJson as unknown as {
	routes: Record<string, Array<{ area: string; sourcePath: string; method: string }>>;
	documents: Record<
		string,
		{
			paths: Record<
				string,
				Record<
					string,
					{ parameters?: Array<{ in: string; name: string; schema: Record<string, unknown> }> }
				>
			>;
		}
	>;
};
for (const op of createOperationRegistry().operations) {
	try {
		const input: Record<string, unknown> = {
			...(sampleInput(op.schema, op.op) as object),
			...overrides[op.tool],
		};
		// Explicit source-valid locations keep examples useful even when the generic account
		// default zone is outside an operation's recorded availability. Do not alter runtime config.
		for (const locality of ["zone", "region"]) {
			if (!op.shape[locality]) continue;
			const constraints = (catalog.routes[op.tool] ?? []).flatMap((route) => {
				const parameters =
					catalog.documents[route.area].paths[route.sourcePath]?.[route.method.toLowerCase()]
						?.parameters ?? [];
				return parameters
					.filter((parameter) => parameter.in === "path" && parameter.name === locality)
					.map((parameter) => ({ area: route.area, schema: parameter.schema }));
			});
			if (!constraints.length) continue;
			const candidates = [
				input[locality] ?? (locality === "zone" ? "fr-par-1" : "fr-par"),
				...constraints.flatMap(({ schema }) => (Array.isArray(schema.enum) ? schema.enum : [])),
			];
			const selected = candidates.find(
				(value) =>
					op.shape[locality].safeParse(value).success &&
					constraints.every(
						({ area, schema }) => responseSchema(area, schema).safeParse(value).success,
					),
			);
			if (selected === undefined)
				throw new Error(`No source-valid example location for ${locality}`);
			input[locality] = selected;
		}
		const parsed = await op.schema.strict().safeParseAsync(input);
		if (!parsed.success) throw new Error(JSON.stringify(parsed.error.issues));
		examples[op.tool] = input;
	} catch (error) {
		errors.push(`${op.tool}: ${String(error)}`);
	}
}
if (errors.length) throw new Error(errors.join("\n"));
await writeFile(
	new URL("../src/gateway/examples.json", import.meta.url),
	`${JSON.stringify(examples, null, "\t")}\n`,
);
execFileSync(
	"bun",
	[
		"x",
		"biome",
		"format",
		"--write",
		fileURLToPath(new URL("../src/gateway/examples.json", import.meta.url)),
	],
	{ stdio: "pipe" },
);
console.log(`Generated ${Object.keys(examples).length} schema-valid synthetic operation examples.`);
