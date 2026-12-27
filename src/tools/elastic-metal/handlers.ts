import type { Client } from "@scaleway/sdk-client";
import { loadAuthConfig } from "../../shared/auth.js";
import { createScalewayClient } from "../../shared/client.js";
import { formatErrorResponse, mapScalewayError } from "../../shared/errors.js";
import { buildPaginatedResponse } from "../../shared/pagination.js";
import { upstreamFailureMessage } from "../../shared/response-validation.js";
import {
	AddServerPrivateNetworkInput,
	CreateIpInput,
	CreateServerInput,
	DeleteIpInput,
	DeleteServerInput,
	DeleteServerPrivateNetworkInput,
	GetBmcAccessInput,
	GetServerInput,
	InstallServerInput,
	ListIpsInput,
	ListOffersInput,
	ListOssInput,
	ListServerPrivateNetworksInput,
	ListServersInput,
	RebootServerInput,
	SetServerPrivateNetworksInput,
	StartServerInput,
	StopServerInput,
	UpdateServerCommitmentInput,
	UpgradeServerCommitmentInput,
} from "./types.js";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

/**
 * Mirrors `ScwRequest` from `@scaleway/sdk-client` (not re-exported by the
 * package). `path` is appended verbatim to `https://api.scaleway.com`, so it
 * MUST start with `/`; `urlParams` is serialised as the query string.
 */
interface ElasticMetalRequest {
	method: HttpMethod;
	path: string;
	headers?: Record<string, string>;
	body?: string;
	urlParams?: URLSearchParams;
}

interface ApiRequestOptions {
	body?: unknown;
	urlParams?: URLSearchParams;
}

function basePath(zone: string): string {
	return `/baremetal/v1/zones/${zone}`;
}

function flexibleIpPath(zone: string): string {
	return `/flexible-ip/v1alpha1/zones/${zone}/fips`;
}

function paginationSearchParams(page: number, pageSize: number): URLSearchParams {
	return new URLSearchParams({
		page: String(page),
		page_size: String(pageSize),
	});
}

function jsonResponse(data: unknown) {
	return {
		content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
	};
}

/**
 * Issue a request through the Scaleway SDK client.
 *
 * The SDK resolves with the already-parsed JSON body (or `undefined` on
 * `204 No Content`) and throws `ScalewayError` (carrying `.status`) on
 * non-2xx responses, which the callers map via `mapScalewayError`. Empty
 * responses resolve to `{}` so delete handlers keep returning a JSON object.
 */
async function apiRequest(
	client: Client,
	method: HttpMethod,
	path: string,
	options: ApiRequestOptions = {},
): Promise<unknown> {
	const request: ElasticMetalRequest = { method, path };
	if (options.body !== undefined) {
		request.body = JSON.stringify(options.body);
		request.headers = { "Content-Type": "application/json" };
	}
	if (options.urlParams) {
		request.urlParams = options.urlParams;
	}
	const data = await client.fetch<unknown>(request);
	return data ?? {};
}

function getClient(): Client {
	return createScalewayClient(loadAuthConfig());
}

// --- US1: Server CRUD ---

export async function handleListServers(params: Record<string, unknown>) {
	const input = ListServersInput.parse(params);
	try {
		const client = getClient();
		const searchParams = paginationSearchParams(input.page, input.pageSize);
		if (input.project_id) searchParams.set("project_id", input.project_id);
		if (input.name) searchParams.set("name", input.name);
		if (input.tags) {
			for (const tag of input.tags) searchParams.append("tags", tag);
		}
		if (input.status) searchParams.set("status", input.status);
		if (input.order_by) searchParams.set("order_by", input.order_by);

		const data = (await apiRequest(client, "GET", `${basePath(input.zone)}/servers`, {
			urlParams: searchParams,
		})) as { servers: unknown[]; total_count: number };

		return jsonResponse(
			buildPaginatedResponse(data.servers, data.total_count, input.page, input.pageSize),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleGetServer(params: Record<string, unknown>) {
	const input = GetServerInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(
			client,
			"GET",
			`${basePath(input.zone)}/servers/${input.server_id}`,
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

async function changeCommitment(
	zone: string,
	serverId: string,
	action: "update-commitment" | "upgrade-commitment",
	body: { auto_renewal: boolean } | { period: UpgradeServerCommitmentInput["period"] },
) {
	let client: Client;
	try {
		client = getClient();
	} catch {
		return formatErrorResponse({
			type: "server_error",
			statusCode: 500,
			message: "Could not initialize the Scaleway client. Check the server's SDK configuration.",
		});
	}

	try {
		const path = `${basePath(zone)}/servers/${serverId}/${action}`;
		return jsonResponse(await apiRequest(client, "POST", path, { body }));
	} catch (error) {
		const { type, statusCode } = mapScalewayError(error);
		return formatErrorResponse({
			type,
			statusCode,
			message: upstreamFailureMessage(
				error,
				statusCode >= 400 && statusCode < 500
					? "Scaleway rejected the commitment change. Check eligibility and permissions."
					: "The commitment change may have succeeded. Check the server's current commitment before retrying.",
			),
		});
	}
}

export async function handleUpdateServerCommitment(params: Record<string, unknown>) {
	const { zone, server_id, auto_renewal } = UpdateServerCommitmentInput.parse(params);
	return changeCommitment(zone, server_id, "update-commitment", { auto_renewal });
}

export async function handleUpgradeServerCommitment(params: Record<string, unknown>) {
	const { zone, server_id, period } = UpgradeServerCommitmentInput.parse(params);
	return changeCommitment(zone, server_id, "upgrade-commitment", { period });
}

export async function handleCreateServer(params: Record<string, unknown>) {
	const input = CreateServerInput.parse(params);
	try {
		const client = getClient();
		const body: Record<string, unknown> = {
			offer_id: input.offer_id,
			name: input.name,
			description: input.description,
			tags: input.tags,
		};
		if (input.project_id) body.project_id = input.project_id;

		const data = await apiRequest(client, "POST", `${basePath(input.zone)}/servers`, { body });
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDeleteServer(params: Record<string, unknown>) {
	const input = DeleteServerInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(
			client,
			"DELETE",
			`${basePath(input.zone)}/servers/${input.server_id}`,
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// --- US2: Server Actions ---

export async function handleInstallServer(params: Record<string, unknown>) {
	const input = InstallServerInput.parse(params);
	try {
		const client = getClient();
		const body: Record<string, unknown> = {
			os_id: input.os_id,
			hostname: input.hostname,
			ssh_key_ids: input.ssh_key_ids,
		};
		if (input.password) body.password = input.password;
		if (input.service_user) body.service_user = input.service_user;
		if (input.service_password) body.service_password = input.service_password;

		const data = await apiRequest(
			client,
			"POST",
			`${basePath(input.zone)}/servers/${input.server_id}/install`,
			{ body },
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleRebootServer(params: Record<string, unknown>) {
	const input = RebootServerInput.parse(params);
	try {
		const client = getClient();
		const body: Record<string, unknown> = {};
		if (input.boot_type) body.boot_type = input.boot_type;

		const data = await apiRequest(
			client,
			"POST",
			`${basePath(input.zone)}/servers/${input.server_id}/reboot`,
			{ body },
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleStartServer(params: Record<string, unknown>) {
	const input = StartServerInput.parse(params);
	try {
		const client = getClient();
		const body: Record<string, unknown> = {};
		if (input.boot_type) body.boot_type = input.boot_type;

		const data = await apiRequest(
			client,
			"POST",
			`${basePath(input.zone)}/servers/${input.server_id}/start`,
			{ body },
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleStopServer(params: Record<string, unknown>) {
	const input = StopServerInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(
			client,
			"POST",
			`${basePath(input.zone)}/servers/${input.server_id}/stop`,
			{ body: {} },
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// --- US3: Offers, OS, BMC ---

export async function handleListOffers(params: Record<string, unknown>) {
	const input = ListOffersInput.parse(params);
	try {
		const client = getClient();
		const searchParams = paginationSearchParams(input.page, input.pageSize);
		if (input.subscription_period)
			searchParams.set("subscription_period", input.subscription_period);

		const data = (await apiRequest(client, "GET", `${basePath(input.zone)}/offers`, {
			urlParams: searchParams,
		})) as { offers: unknown[]; total_count: number };

		return jsonResponse(
			buildPaginatedResponse(data.offers, data.total_count, input.page, input.pageSize),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleListOss(params: Record<string, unknown>) {
	const input = ListOssInput.parse(params);
	try {
		const client = getClient();
		const searchParams = paginationSearchParams(input.page, input.pageSize);
		if (input.offer_id) searchParams.set("offer_id", input.offer_id);

		// The Bare Metal API lists operating systems at `/os` and wraps them under `os`
		// (see specs/scaleway-api/elastic-metal/api-reference.md, ListOSResponse).
		const data = (await apiRequest(client, "GET", `${basePath(input.zone)}/os`, {
			urlParams: searchParams,
		})) as { os: unknown[]; total_count: number };

		return jsonResponse(
			buildPaginatedResponse(data.os, data.total_count, input.page, input.pageSize),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleGetBmcAccess(params: Record<string, unknown>) {
	const input = GetBmcAccessInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(
			client,
			"GET",
			`${basePath(input.zone)}/servers/${input.server_id}/bmc-access`,
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// --- US4: Flexible IPs ---

export async function handleListIps(params: Record<string, unknown>) {
	const input = ListIpsInput.parse(params);
	try {
		const client = getClient();
		const searchParams = paginationSearchParams(input.page, input.pageSize);
		if (input.project_id) searchParams.set("project_id", input.project_id);
		// Keep the singular tool input; the Flexible IP API expects a server_ids array.
		if (input.server_id) searchParams.append("server_ids", input.server_id);
		if (input.order_by) searchParams.set("order_by", input.order_by);

		const data = (await apiRequest(client, "GET", flexibleIpPath(input.zone), {
			urlParams: searchParams,
		})) as { flexible_ips: unknown[]; total_count: number };

		return jsonResponse(
			buildPaginatedResponse(data.flexible_ips, data.total_count, input.page, input.pageSize),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleCreateIp(params: Record<string, unknown>) {
	const input = CreateIpInput.parse(params);
	try {
		const client = getClient();
		const body: Record<string, unknown> = {
			project_id: input.project_id,
			description: input.description,
			tags: input.tags,
		};
		if (input.server_id) body.server_id = input.server_id;

		const data = await apiRequest(client, "POST", flexibleIpPath(input.zone), { body });
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDeleteIp(params: Record<string, unknown>) {
	const input = DeleteIpInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(client, "DELETE", `${flexibleIpPath(input.zone)}/${input.ip_id}`);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// --- US5: Private Networks ---

export async function handleListServerPrivateNetworks(params: Record<string, unknown>) {
	const input = ListServerPrivateNetworksInput.parse(params);
	try {
		const client = getClient();
		const searchParams = paginationSearchParams(input.page, input.pageSize);
		if (input.server_id) searchParams.set("server_id", input.server_id);
		if (input.private_network_id) searchParams.set("private_network_id", input.private_network_id);
		if (input.organization_id) searchParams.set("organization_id", input.organization_id);
		if (input.project_id) searchParams.set("project_id", input.project_id);
		if (input.order_by) searchParams.set("order_by", input.order_by);

		const data = (await apiRequest(
			client,
			"GET",
			`${basePath(input.zone)}/server-private-networks`,
			{ urlParams: searchParams },
		)) as { server_private_networks: unknown[]; total_count: number };

		return jsonResponse(
			buildPaginatedResponse(
				data.server_private_networks,
				data.total_count,
				input.page,
				input.pageSize,
			),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleAddServerPrivateNetwork(params: Record<string, unknown>) {
	const input = AddServerPrivateNetworkInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(
			client,
			"POST",
			`${basePath(input.zone)}/servers/${input.server_id}/private-networks`,
			{ body: { private_network_id: input.private_network_id } },
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleSetServerPrivateNetworks(params: Record<string, unknown>) {
	const input = SetServerPrivateNetworksInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(
			client,
			"PUT",
			`${basePath(input.zone)}/servers/${input.server_id}/private-networks`,
			{ body: { private_network_ids: input.private_network_ids } },
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDeleteServerPrivateNetwork(params: Record<string, unknown>) {
	const input = DeleteServerPrivateNetworkInput.parse(params);
	try {
		const client = getClient();
		const data = await apiRequest(
			client,
			"DELETE",
			`${basePath(input.zone)}/servers/${input.server_id}/private-networks/${input.private_network_id}`,
		);
		return jsonResponse(data);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}
