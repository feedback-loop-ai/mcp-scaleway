import type { Region, Zone } from "@scaleway/sdk-client";
import { z } from "zod";

export const Locality = z.enum(["zoned", "regional", "global"]);
export type Locality = z.infer<typeof Locality>;

// Zod checks calendar dates and clock ranges. RFC 3339 also requires seconds
// and a colon in numeric offsets, and permits lowercase t and z.
const dateTime = z.string().datetime({ offset: true });
export const Rfc3339Timestamp = z
	.string()
	.regex(
		/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])[Tt](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/,
	)
	.refine((value) => dateTime.safeParse(value.toUpperCase()).success);

export const PaginationParams = z.object({
	page: z.number().int().positive().optional().default(1).describe("Page number (1-indexed)"),
	pageSize: z.number().int().min(1).max(100).optional().default(50).describe("Items per page"),
});
export type PaginationParams = z.infer<typeof PaginationParams>;

export interface PaginatedResponse<T> {
	items: T[];
	totalCount: number;
	page: number;
	pageSize: number;
}

export const ApiErrorType = z.enum([
	"not_found",
	"permission_denied",
	"invalid_input",
	"rate_limited",
	"unsupported_operation",
	"server_error",
]);
export type ApiErrorType = z.infer<typeof ApiErrorType>;

export interface ApiError {
	type: ApiErrorType;
	message: string;
	statusCode: number;
}

export const ScalewayRegion = z
	.string()
	.regex(/^[a-z]{2}-[a-z]{3}$/, "Invalid region format (e.g., fr-par)");

export const ScalewayZone = z
	.string()
	.regex(/^[a-z]{2}-[a-z]{3}-[0-9]+$/, "Invalid zone format (e.g., fr-par-1)");

// The JS SDK uses literal unions. Keep raw HTTP tools on the format checks above.
export const SdkRegion = z.enum([
	"fr-par",
	"nl-ams",
	"pl-waw",
	"it-mil",
]) satisfies z.ZodType<Region>;
export const SdkZone = z.enum([
	"fr-par-1",
	"fr-par-2",
	"fr-par-3",
	"nl-ams-1",
	"nl-ams-2",
	"nl-ams-3",
	"pl-waw-1",
	"pl-waw-2",
	"pl-waw-3",
	"it-mil-1",
	"it-mil-2",
	"it-mil-3",
]) satisfies z.ZodType<Zone>;
