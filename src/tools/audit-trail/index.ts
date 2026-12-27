import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
	handleCreateAuditTrailExportJob,
	handleDeleteAuditTrailExportJob,
	handleGetAuditTrail,
	handleGetAuditTrailCustomAlertRule,
	handleListAuditTrailCustomAlertRuleFields,
	handleListAuditTrailEvents,
	handleListAuditTrailExportJobs,
	handleListAuditTrailProducts,
	handleTestAuditTrailCustomAlertRule,
	handleUpdateAuditTrail,
} from "./handlers.js";
import {
	CreateAuditTrailExportJobParams,
	DeleteAuditTrailExportJobParams,
	GetAuditTrailCustomAlertRuleParams,
	GetAuditTrailParams,
	ListAuditTrailCustomAlertRuleFieldsParams,
	ListAuditTrailEventsParams,
	ListAuditTrailExportJobsParams,
	ListAuditTrailProductsParams,
	TestAuditTrailCustomAlertRuleParams,
	UpdateAuditTrailParams,
} from "./types.js";

export function registerAuditTrailTools(server: McpServer): void {
	server.registerTool(
		"scaleway_audit_trail_update_trail",
		{
			description:
				"Set the Cockpit project for regional Audit Trail events or clear it to disable forwarding",
			inputSchema: UpdateAuditTrailParams,
		},
		handleUpdateAuditTrail,
	);
	server.registerTool(
		"scaleway_audit_trail_get_trail",
		{
			description: "Read an organization’s regional Audit Trail and its Cockpit destination",
			inputSchema: GetAuditTrailParams,
		},
		handleGetAuditTrail,
	);
	server.registerTool(
		"scaleway_audit_trail_get_custom_alert_rule",
		{
			description: "Inspect a custom Audit Trail alert rule by ID",
			inputSchema: GetAuditTrailCustomAlertRuleParams,
		},
		handleGetAuditTrailCustomAlertRule,
	);
	server.registerTool(
		"scaleway_audit_trail_list_custom_alert_rule_fields",
		{
			description:
				"List CEL fields and supported operators for an organization’s custom Audit Trail alerts",
			inputSchema: ListAuditTrailCustomAlertRuleFieldsParams,
		},
		handleListAuditTrailCustomAlertRuleFields,
	);
	server.tool(
		"scaleway_audit_trail_test_custom_alert_rule",
		"Evaluate whether a custom Audit Trail alert condition is currently satisfied without creating or enabling a rule",
		TestAuditTrailCustomAlertRuleParams.shape,
		async (params) =>
			handleTestAuditTrailCustomAlertRule(TestAuditTrailCustomAlertRuleParams.parse(params)),
	);
	server.tool(
		"scaleway_audit_trail_list_events",
		"List Scaleway Audit Trail events for an organization, with rich filters (resource type, method, HTTP status, date ranges, principal, product/service, source IP). Cursor-paginated.",
		ListAuditTrailEventsParams.shape,
		async (params) => handleListAuditTrailEvents(ListAuditTrailEventsParams.parse(params)),
	);

	server.tool(
		"scaleway_audit_trail_list_products",
		"List the Scaleway products integrated with Audit Trail for an organization, including their services and tracked methods",
		ListAuditTrailProductsParams.shape,
		async (params) => handleListAuditTrailProducts(ListAuditTrailProductsParams.parse(params)),
	);

	server.tool(
		"scaleway_audit_trail_list_export_jobs",
		"List Audit Trail export jobs (scheduled exports of events to Object Storage) for an organization",
		ListAuditTrailExportJobsParams.shape,
		async (params) => handleListAuditTrailExportJobs(ListAuditTrailExportJobsParams.parse(params)),
	);

	server.tool(
		"scaleway_audit_trail_create_export_job",
		"Create an Audit Trail export job that exports events to a Scaleway Object Storage (S3) bucket",
		CreateAuditTrailExportJobParams.shape,
		async (params) =>
			handleCreateAuditTrailExportJob(CreateAuditTrailExportJobParams.parse(params)),
	);

	server.tool(
		"scaleway_audit_trail_delete_export_job",
		"Delete an Audit Trail export job by ID",
		DeleteAuditTrailExportJobParams.shape,
		async (params) =>
			handleDeleteAuditTrailExportJob(DeleteAuditTrailExportJobParams.parse(params)),
	);
}
