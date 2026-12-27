/**
 * Public SDK updates to the component schemas used by the operations in
 * specs/scaleway-api/{audit-trail,data-warehouse,edge-services,file-storage,iam,ipam,key-manager,mongodb,product-catalog}/api-reference.md.
 * Pinned source files and base digests are recorded in scripts/contract-additions.json.
 */
import { describe, expect, it } from "vitest";
import additions from "../../../scripts/contract-additions.json";
import { responseSchema } from "../../../src/shared/response-validation.js";
import { AuditTrailResourceType } from "../../../src/tools/audit-trail/types.js";
import { ResourceType } from "../../../src/tools/ipam/types.js";
import { ListKeysUsage } from "../../../src/tools/key-manager/types.js";
import { ProductCatalogProductType } from "../../../src/tools/product-catalog/types.js";
import { wireCatalog } from "../../helpers/wire-fixtures.js";

const component = (area: string, name: string) =>
	responseSchema(area, { $ref: `#/components/schemas/scaleway.${name}` });

describe("reviewed SDK additions", () => {
	for (const [area, addition] of Object.entries(additions)) {
		it(`${area} has a pinned source and extends the recorded enums without opening them`, () => {
			expect(addition.url).toMatch(
				/^https:\/\/raw\.githubusercontent\.com\/scaleway\/scaleway-sdk-go\/[a-f0-9]{40}\/api\//,
			);
			expect(addition.sha256).toMatch(/^[a-f0-9]{64}$/);
			expect(addition.baseSha256).toBe(wireCatalog.sources[area].sha256);
			for (const id of addition.documents) {
				for (const [name, values] of Object.entries(addition.enums)) {
					const schema = responseSchema(id, { $ref: `#/components/schemas/${name}` });
					for (const value of values) expect(schema.safeParse(value).success, value).toBe(true);
					expect(schema.safeParse("not_an_upstream_value").success).toBe(false);
				}
			}
		});
	}

	it("validates the new fields through nested component references", () => {
		const rule = component("iam", "iam.v1alpha1.Rule");
		expect(rule.safeParse({ deny: true, permission_sets_scope_type: "folder" }).success).toBe(true);
		expect(rule.safeParse({ deny: "true" }).success).toBe(false);
		const lb = component("edge-services", "edge_services.v1beta1.ScalewayLbBackendConfig");
		expect(lb.safeParse({ health_check_mode: "http" }).success).toBe(true);
		expect(lb.safeParse({ health_check_mode: "invalid" }).success).toBe(false);
		expect(
			component("file-storage", "file.v1alpha1.FileSystem").safeParse({ status: "snapshotting" })
				.success,
		).toBe(true);
		expect(
			component("data-warehouse", "datawarehouse.v1beta1.Deployment").safeParse({
				status: "encryption_key_error",
			}).success,
		).toBe(true);
		expect(
			component("mongodb", "mongodb.v1.Maintenance").safeParse({ status: "error" }).success,
		).toBe(true);
	});

	it("offers the reviewed filter values to callers", () => {
		expect(AuditTrailResourceType.parse("serverless_jobs_trigger")).toBe("serverless_jobs_trigger");
		expect(ResourceType.parse("lb_ip")).toBe("lb_ip");
		expect(ListKeysUsage.parse("key_encapsulation")).toBe("key_encapsulation");
		expect(ProductCatalogProductType.parse("support_plan")).toBe("support_plan");
	});
});
