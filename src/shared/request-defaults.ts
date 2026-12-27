import { loadAuthConfig } from "./auth.js";

/** Cross-field requirements are lost when MCP registers a Zod object's raw shape. */
export function requireExactlyOne<T>(input: T, ...fields: (keyof T & string)[]): void {
	if (fields.filter((field) => input[field] !== undefined).length !== 1)
		throw Object.assign(new Error(`Provide exactly one of ${fields.join(", ")}`), { status: 400 });
}

/** Organization identity has no safe fallback to a project identifier. */
export function requiredOrganizationId(input: string | undefined): string {
	const organization = input ?? loadAuthConfig().defaultOrganizationId;
	if (!organization)
		throw Object.assign(
			new Error("Organization ID is required: supply it or configure SCW_DEFAULT_ORGANIZATION_ID"),
			{ status: 400 },
		);
	return organization;
}
