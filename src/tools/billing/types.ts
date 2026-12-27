import { z } from "zod";
import { PaginationParams } from "../../shared/types.js";

// --- Money ---
export const Money = z.object({
	currency_code: z.string().describe("ISO 4217 currency code"),
	units: z.number().describe("Whole units of the amount"),
	nanos: z.number().describe("Nano units (10^-9) of the amount"),
});
export type Money = z.infer<typeof Money>;

// --- Consumption ---
export const Consumption = z.object({
	value: Money.describe("Monetary value of the consumption"),
	product_name: z.string().describe("Product name"),
	resource_name: z.string().describe("Resource name"),
	sku: z.string().describe("SKU identifier"),
	project_id: z.string().describe("Project ID"),
	category_name: z.string().describe("Category name"),
	unit: z.string().describe("Unit of measure"),
	billed_quantity: z.string().describe("Quantity billed"),
});
export type Consumption = z.infer<typeof Consumption>;

// --- Invoice ---
export const InvoiceType = z.enum(["periodic", "purchase"]);
export type InvoiceType = z.infer<typeof InvoiceType>;

export const InvoiceState = z.enum([
	"unknown_invoice_state",
	"stopped",
	"outstanding",
	"paid",
	"errored",
]);
export type InvoiceState = z.infer<typeof InvoiceState>;

export const Invoice = z.object({
	id: z.string().describe("Invoice ID"),
	organization_id: z.string().describe("Organization ID"),
	billing_period: z.string().describe("Billing period start date"),
	issued_date: z.string().describe("Date issued"),
	due_date: z.string().describe("Due date"),
	total_untaxed: Money.describe("Total before tax"),
	total_taxed: Money.describe("Total after tax"),
	invoice_type: InvoiceType.describe("Invoice type"),
	state: InvoiceState.describe("Invoice state"),
	number: z.number().describe("Invoice number"),
	seller_name: z.string().describe("Seller name"),
	start_date: z.string().describe("Start date"),
});
export type Invoice = z.infer<typeof Invoice>;

// --- Discount ---
export const DiscountMode = z.enum([
	"unknown_discount_mode",
	"discount_mode_rate",
	"discount_mode_value",
	"discount_mode_splittable",
]);
export type DiscountMode = z.infer<typeof DiscountMode>;

export const DiscountFilterType = z.enum(["unknown_filter_type", "category_name", "product_name"]);
export type DiscountFilterType = z.infer<typeof DiscountFilterType>;

export const DiscountCoupon = z.object({
	description: z.string().describe("Coupon description"),
});
export type DiscountCoupon = z.infer<typeof DiscountCoupon>;

export const DiscountFilter = z.object({
	type: DiscountFilterType.describe("Filter type"),
	value: z.string().describe("Filter value"),
});
export type DiscountFilter = z.infer<typeof DiscountFilter>;

export const Discount = z.object({
	id: z.string().describe("Discount ID"),
	creation_date: z.string().describe("Creation date"),
	organization_id: z.string().describe("Organization ID"),
	description: z.string().describe("Description"),
	value: z.number().describe("Discount value"),
	value_used: z.number().describe("Amount used"),
	value_remaining: z.number().describe("Amount remaining"),
	mode: DiscountMode.describe("Discount mode"),
	start_date: z.string().describe("Start date"),
	stop_date: z.string().describe("Stop date"),
	coupon: DiscountCoupon.nullable().optional().describe("Coupon details"),
	filters: z.array(DiscountFilter).describe("Discount filters"),
});
export type Discount = z.infer<typeof Discount>;

// --- Request Schemas ---
export const ConsumptionOrderBy = z.enum([
	"updated_at_desc",
	"updated_at_asc",
	"category_name_desc",
	"category_name_asc",
]);

export const ListConsumptionsParams = PaginationParams.extend({
	order_by: ConsumptionOrderBy.optional().describe("Sort order"),
	organization_id: z.string().optional().describe("Organization ID filter"),
	project_id: z.string().optional().describe("Project ID filter"),
	category_name: z.string().optional().describe("Filter by category name"),
	billing_period: z.string().optional().describe("Billing period in YYYY-MM format"),
});
export type ListConsumptionsParams = z.infer<typeof ListConsumptionsParams>;

export const InvoiceOrderBy = z.enum([
	"invoice_number_desc",
	"invoice_number_asc",
	"start_date_desc",
	"start_date_asc",
	"issued_date_desc",
	"issued_date_asc",
	"due_date_desc",
	"due_date_asc",
	"total_untaxed_desc",
	"total_untaxed_asc",
	"total_taxed_desc",
	"total_taxed_asc",
	"invoice_type_desc",
	"invoice_type_asc",
]);

export const ListInvoicesParams = PaginationParams.extend({
	organization_id: z.string().describe("Organization ID (required)"),
	billing_period_start_after: z
		.string()
		.optional()
		.describe("Filter invoices after this date (ISO 8601)"),
	billing_period_start_before: z
		.string()
		.optional()
		.describe("Filter invoices before this date (ISO 8601)"),
	invoice_type: InvoiceType.optional().describe("Filter by invoice type"),
	order_by: InvoiceOrderBy.optional().describe("Sort order"),
});
export type ListInvoicesParams = z.infer<typeof ListInvoicesParams>;

export const GetInvoiceParams = z.object({
	invoice_id: z.string().describe("Invoice ID"),
});
export type GetInvoiceParams = z.infer<typeof GetInvoiceParams>;

export const ListInvoiceLinesParams = PaginationParams.extend({
	invoice_id: z.string().uuid().describe("Invoice ID"),
	page: z.number().int().positive().max(2147483647).default(1).describe("Page number (1-indexed)"),
	pageSize: z.number().int().min(1).max(1000).default(50).describe("Items per page (1-1000)"),
}).strict();
export type ListInvoiceLinesParams = z.infer<typeof ListInvoiceLinesParams>;

export const DownloadInvoiceParams = z.object({
	invoice_id: z.string().describe("Invoice ID"),
	file_type: z.enum(["pdf"]).optional().default("pdf").describe("File type (default: pdf)"),
});
export type DownloadInvoiceParams = z.infer<typeof DownloadInvoiceParams>;

export const DiscountOrderBy = z.enum(["creation_date_desc", "creation_date_asc"]);

export const ListDiscountsParams = PaginationParams.extend({
	organization_id: z.string().describe("Organization ID (required)"),
	order_by: DiscountOrderBy.optional().describe("Sort order"),
});
export type ListDiscountsParams = z.infer<typeof ListDiscountsParams>;

// --- FinOps: Charge (per-resource, fine-grained consumption) ---
// API: GET /billing/v2beta1/charges (Billing - FinOps, https://www.scaleway.com/en/developers/api/billing_finops/)
export const Charge = z.object({
	category_name: z.string().describe("Category name (e.g. Compute, Storage)"),
	resource_name: z.string().describe("Human-readable resource name"),
	resource_id: z.string().describe("Resource ID the charge relates to"),
	project_id: z.string().describe("Project ID"),
	value: Money.describe("Monetary value of the charge (untaxed)"),
	discount_value: Money.describe("Discount applied to the charge"),
	begin_date: z.string().describe("Start of the charge time window (RFC 3339)"),
	end_date: z.string().describe("End of the charge time window (RFC 3339)"),
	unit: z.string().describe("Unit of measure"),
	billed_quantity: z.number().describe("Quantity billed over the window"),
});
export type Charge = z.infer<typeof Charge>;

export const ChargeOrderBy = z.enum(["start_date_asc", "start_date_desc"]);
export type ChargeOrderBy = z.infer<typeof ChargeOrderBy>;

export const ListChargesParams = z.object({
	organization_id: z.string().describe("Organization ID (required)"),
	order_by: ChargeOrderBy.optional().describe("Sort order"),
	page_size: z
		.number()
		.int()
		.min(1)
		.max(100)
		.optional()
		.describe("Number of charges to return (1-100)"),
	page_token: z.string().optional().describe("Pagination cursor returned by a previous call"),
	start_date_after: z
		.string()
		.optional()
		.describe("Only return charges beginning after this RFC 3339 timestamp"),
	end_date_before: z
		.string()
		.optional()
		.describe("Only return charges ending before this RFC 3339 timestamp"),
	clamp_to_time_range: z
		.boolean()
		.optional()
		.describe("Clamp partial charges to the requested [start_date_after, end_date_before] window"),
	invoice_ids: z.array(z.string()).optional().describe("Filter by invoice IDs"),
	project_ids: z.array(z.string()).optional().describe("Filter by project IDs"),
	resource_ids: z.array(z.string()).optional().describe("Filter by resource IDs"),
	resource_names: z.array(z.string()).optional().describe("Filter by resource names"),
	skus: z.array(z.string()).optional().describe("Filter by SKUs"),
});
export type ListChargesParams = z.infer<typeof ListChargesParams>;

export const ListChargesResponse = z.object({
	charges: z.array(Charge),
	total_count: z.number(),
	next_page_token: z.string().nullable().optional(),
});
export type ListChargesResponse = z.infer<typeof ListChargesResponse>;

// --- Response Schemas ---
export const ListConsumptionsResponse = z.object({
	consumptions: z.array(Consumption),
	total_count: z.number(),
	total_discount_untaxed_value: z.number(),
	updated_at: z.string(),
});
export type ListConsumptionsResponse = z.infer<typeof ListConsumptionsResponse>;

export const ListInvoicesResponse = z.object({
	invoices: z.array(Invoice),
	total_count: z.number(),
});
export type ListInvoicesResponse = z.infer<typeof ListInvoicesResponse>;

export const ListDiscountsResponse = z.object({
	discounts: z.array(Discount),
	total_count: z.number(),
});
export type ListDiscountsResponse = z.infer<typeof ListDiscountsResponse>;
