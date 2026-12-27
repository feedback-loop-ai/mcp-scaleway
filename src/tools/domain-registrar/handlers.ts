import { loadAuthConfig } from "../../shared/auth.js";
import { createScalewayClient } from "../../shared/client.js";
import { formatErrorResponse, mapScalewayError } from "../../shared/errors.js";
import { buildPaginatedResponse, paginationToQuery } from "../../shared/pagination.js";
import { UpstreamResponseError } from "../../shared/response-validation.js";
import type {
	CheckDomainAvailabilityInput,
	CreateContactInput,
	DisableAutoRenewInput,
	EnableAutoRenewInput,
	GetContactInput,
	GetDomainInput,
	GetTldInput,
	ListContactsInput,
	ListDomainsInput,
	ListTldsInput,
	RegisterDomainInput,
	RenewDomainInput,
	TransferDomainInput,
	UpdateContactInput,
	UpdateDomainInput,
} from "./types.js";

const API_PREFIX = "/domain/v2beta1";

function successResponse(data: unknown) {
	return {
		content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
	};
}

function buildUrlParams(
	query?: Record<string, string | number | boolean | undefined>,
): URLSearchParams | undefined {
	if (!query) return undefined;
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value !== undefined) {
			params.set(key, String(value));
		}
	}
	return params;
}

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

async function apiRequest(
	method: HttpMethod,
	path: string,
	body?: unknown,
	query?: Record<string, string | number | boolean | undefined>,
): Promise<unknown> {
	return sendRequest(createScalewayClient(loadAuthConfig()), method, path, body, query);
}

function sendRequest(
	client: ReturnType<typeof createScalewayClient>,
	method: HttpMethod,
	path: string,
	body?: unknown,
	query?: Record<string, string | number | boolean | undefined>,
) {
	return client.fetch({
		method,
		path: `${API_PREFIX}${path}`,
		body: body ? JSON.stringify(body) : undefined,
		headers: body ? { "Content-Type": "application/json" } : undefined,
		urlParams: buildUrlParams(query),
	});
}

// ── Domain Handlers ────────────────────────────────────────────────────────

export async function handleListDomains(input: ListDomainsInput) {
	try {
		const { page, page_size, ...filters } = input;
		const query = {
			...paginationToQuery(page, page_size),
			...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined)),
		};
		const result = (await apiRequest("GET", "/domains", undefined, query)) as {
			domains: unknown[];
			total_count: number;
		};
		return successResponse(
			buildPaginatedResponse(result.domains, result.total_count, page, page_size),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleGetDomain(input: GetDomainInput) {
	try {
		const result = await apiRequest("GET", `/domains/${input.domain}`);
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleRegisterDomain(input: RegisterDomainInput) {
	try {
		const result = await apiRequest("POST", "/buy-domains", {
			domains: [input.domain],
			duration_in_years: input.duration_in_years,
			project_id: input.project_id,
			owner_contact_id: input.owner_contact_id,
			administrative_contact_id: input.admin_contact_id,
			technical_contact_id: input.tech_contact_id,
		});
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleRenewDomain(input: RenewDomainInput) {
	try {
		const result = await apiRequest("POST", "/renew-domains", {
			domains: [input.domain],
			duration_in_years: input.duration_in_years,
		});
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleTransferDomain(input: TransferDomainInput) {
	try {
		const result = await apiRequest("POST", "/domains/transfer-domains", {
			domains: [{ domain: input.domain, auth_code: input.auth_code }],
			project_id: input.project_id,
			owner_contact_id: input.owner_contact_id,
		});
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleUpdateDomain(input: UpdateDomainInput) {
	try {
		const body: Record<string, string> = {};
		if (input.owner_contact_id !== undefined) {
			body.owner_contact_id = input.owner_contact_id;
		}
		if (input.admin_contact_id !== undefined) {
			body.administrative_contact_id = input.admin_contact_id;
		}
		if (input.tech_contact_id !== undefined) {
			body.technical_contact_id = input.tech_contact_id;
		}
		const result = await apiRequest("PATCH", `/domains/${input.domain}`, body);
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleEnableAutoRenew(input: EnableAutoRenewInput) {
	try {
		const result = await apiRequest("POST", `/domains/${input.domain}/enable-auto-renew`, {});
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDisableAutoRenew(input: DisableAutoRenewInput) {
	try {
		const result = await apiRequest("POST", `/domains/${input.domain}/disable-auto-renew`, {});
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleCheckDomainAvailability(input: CheckDomainAvailabilityInput) {
	try {
		const result = await apiRequest("GET", "/search-domains", undefined, {
			domains: input.domain,
			strict_search: true,
			include_exact_match: true,
		});
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// ── Contact Handlers ───────────────────────────────────────────────────────

export async function handleListContacts(input: ListContactsInput) {
	try {
		const { page, page_size, ...filters } = input;
		const query = {
			...paginationToQuery(page, page_size),
			...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined)),
		};
		const result = (await apiRequest("GET", "/contacts", undefined, query)) as {
			contacts: unknown[];
			total_count: number;
		};
		return successResponse(
			buildPaginatedResponse(result.contacts, result.total_count, page, page_size),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleCreateContact(input: CreateContactInput) {
	if (input.legal_form === "corporate" && !input.company_name?.trim()) {
		return formatErrorResponse({
			type: "invalid_input",
			statusCode: 400,
			message: "Provide company_name for a corporate contact.",
		});
	}
	let client: ReturnType<typeof createScalewayClient>;
	let projectId: string;
	try {
		const config = loadAuthConfig();
		client = createScalewayClient(config);
		projectId = input.project_id || config.defaultProjectId;
	} catch {
		return formatErrorResponse({
			type: "server_error",
			statusCode: 500,
			message:
				"Check the server's Scaleway configuration, including credentials, SCW_DEFAULT_PROJECT_ID, region and zone.",
		});
	}
	try {
		const result = await sendRequest(client, "POST", "/contacts", {
			...input,
			project_id: projectId,
		});
		return successResponse(result);
	} catch (error) {
		// Provider errors can echo the entire contact, including registry identifiers.
		const failure = mapScalewayError(error);
		if (error instanceof UpstreamResponseError) {
			failure.message = `${error.message}. The contact may have been created. Check project contacts before retrying.`;
		} else if (failure.type === "server_error") {
			failure.message =
				"Contact creation could not be confirmed. Check project contacts before retrying.";
		} else {
			failure.message = `Scaleway rejected the contact request (HTTP ${failure.statusCode}).`;
		}
		return formatErrorResponse(failure);
	}
}

export async function handleGetContact(input: GetContactInput) {
	try {
		const result = await apiRequest("GET", `/contacts/${input.contact_id}`);
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleUpdateContact(input: UpdateContactInput) {
	try {
		const { contact_id, ...body } = input;
		const result = await apiRequest("PATCH", `/contacts/${contact_id}`, body);
		return successResponse(result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// ── TLD Handlers ───────────────────────────────────────────────────────────

export async function handleListTlds(input: ListTldsInput) {
	try {
		const { page, page_size } = input;
		const query = paginationToQuery(page, page_size);
		const result = (await apiRequest("GET", "/tlds", undefined, query)) as {
			tlds: unknown[];
			total_count: number;
		};
		return successResponse(
			buildPaginatedResponse(result.tlds, result.total_count, page, page_size),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleGetTld(input: GetTldInput) {
	try {
		// The Registrar API has no standalone GET /tlds/{tld} endpoint. Retrieve the
		// specific TLD by filtering the documented ListTlds endpoint (GET /tlds?tlds=).
		const result = (await apiRequest("GET", "/tlds", undefined, {
			tlds: input.tld_name,
		})) as { tlds?: unknown[] };
		const tld = result.tlds?.[0];
		return successResponse(tld ?? result);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}
