import { urlParams } from "@scaleway/sdk-client";
import { loadAuthConfig } from "../../shared/auth.js";
import { createScalewayClient } from "../../shared/client.js";
import { formatErrorResponse, mapScalewayError } from "../../shared/errors.js";
import { buildPaginatedResponse } from "../../shared/pagination.js";
import { upstreamFailureMessage } from "../../shared/response-validation.js";
import type {
	CreateFileSystemParams,
	CreateSnapshotParams,
	DeleteFileSystemParams,
	DeleteSnapshotParams,
	GetFileSystemParams,
	GetSnapshotParams,
	ListAttachmentsParams,
	ListFileSystemsParams,
	ListSnapshotsParams,
	ListSnapshotsResponse,
	Snapshot,
	UpdateFileSystemParams,
	UpdateSnapshotParams,
} from "./types.js";

const FILE_API_PREFIX = "/file/v1alpha1/regions";

function getClient() {
	const config = loadAuthConfig();
	return createScalewayClient(config);
}

function jsonResponse(data: unknown) {
	return {
		content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
	};
}

// --- FileSystem Handlers ---

export async function handleListFileSystems(params: ListFileSystemsParams) {
	try {
		const client = getClient();
		const response = await client.fetch<{
			filesystems: unknown[];
			total_count: number;
		}>({
			method: "GET",
			path: `${FILE_API_PREFIX}/${params.region}/filesystems`,
			urlParams: urlParams(
				["page", params.page],
				["page_size", params.pageSize],
				["project_id", params.projectId],
				["organization_id", params.organizationId],
				["name", params.name],
				["tags", params.tags],
				["order_by", params.orderBy],
			),
		});
		return jsonResponse(
			buildPaginatedResponse(
				response.filesystems,
				response.total_count,
				params.page,
				params.pageSize,
			),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleGetFileSystem(params: GetFileSystemParams) {
	try {
		const client = getClient();
		const response = await client.fetch<unknown>({
			method: "GET",
			path: `${FILE_API_PREFIX}/${params.region}/filesystems/${params.filesystemId}`,
		});
		return jsonResponse(response);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleCreateFileSystem(params: CreateFileSystemParams) {
	try {
		const client = getClient();
		const body: Record<string, unknown> = {
			name: params.name,
			size: params.size,
		};
		body.project_id = params.projectId ?? loadAuthConfig().defaultProjectId;
		if (params.tags) {
			body.tags = params.tags;
		}
		const response = await client.fetch<unknown>({
			method: "POST",
			path: `${FILE_API_PREFIX}/${params.region}/filesystems`,
			body: JSON.stringify(body),
			headers: { "Content-Type": "application/json" },
		});
		return jsonResponse(response);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleUpdateFileSystem(params: UpdateFileSystemParams) {
	try {
		const client = getClient();
		const body: Record<string, unknown> = {};
		if (params.name !== undefined) {
			body.name = params.name;
		}
		if (params.size !== undefined) {
			body.size = params.size;
		}
		if (params.tags !== undefined) {
			body.tags = params.tags;
		}
		const response = await client.fetch<unknown>({
			method: "PATCH",
			path: `${FILE_API_PREFIX}/${params.region}/filesystems/${params.filesystemId}`,
			body: JSON.stringify(body),
			headers: { "Content-Type": "application/json" },
		});
		return jsonResponse(response);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDeleteFileSystem(params: DeleteFileSystemParams) {
	try {
		const client = getClient();
		await client.fetch<void>({
			method: "DELETE",
			path: `${FILE_API_PREFIX}/${params.region}/filesystems/${params.filesystemId}`,
		});
		return jsonResponse({ deleted: true, id: params.filesystemId });
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// --- Attachment Handlers ---

export async function handleListAttachments(params: ListAttachmentsParams) {
	try {
		const client = getClient();
		const response = await client.fetch<{
			attachments: unknown[];
			total_count: number;
		}>({
			method: "GET",
			path: `${FILE_API_PREFIX}/${params.region}/attachments`,
			urlParams: urlParams(
				["page", params.page],
				["page_size", params.pageSize],
				["filesystem_id", params.filesystemId],
				["resource_id", params.resourceId],
				["resource_type", params.resourceType],
				["zone", params.zone],
			),
		});
		return jsonResponse(
			buildPaginatedResponse(
				response.attachments,
				response.total_count,
				params.page,
				params.pageSize,
			),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

// --- Snapshot Handlers ---

async function snapshotRequest(
	operation: "read" | "write",
	send: (
		client: ReturnType<typeof createScalewayClient>,
		defaultProjectId: string,
	) => Promise<unknown>,
) {
	let client: ReturnType<typeof createScalewayClient>;
	let defaultProjectId: string;
	try {
		const config = loadAuthConfig();
		client = createScalewayClient(config);
		defaultProjectId = config.defaultProjectId;
	} catch {
		return formatErrorResponse({
			type: "server_error",
			statusCode: 500,
			message:
				"Cannot initialize the Scaleway client. Check the server's SDK configuration and credentials.",
		});
	}

	try {
		return jsonResponse(await send(client, defaultProjectId));
	} catch (error) {
		// Keep the mapped status and type without exposing SDK or transport exception text.
		const { type, statusCode } = mapScalewayError(error);
		return formatErrorResponse({
			type,
			statusCode,
			message: upstreamFailureMessage(
				error,
				operation === "read"
					? "Cannot read File Storage snapshots. Check the region, scope, permissions and connection."
					: "File Storage snapshot write failed. Check the snapshot state before retrying. The write may have taken effect.",
			),
		});
	}
}

export async function handleListSnapshots(params: ListSnapshotsParams) {
	if (params.projectId && params.organizationId) {
		return formatErrorResponse({
			type: "invalid_input",
			statusCode: 400,
			message: "Choose either projectId or organizationId.",
		});
	}
	return snapshotRequest("read", async (client, defaultProjectId) => {
		const projectId = params.organizationId ? undefined : (params.projectId ?? defaultProjectId);
		const response = await client.fetch<ListSnapshotsResponse>({
			method: "GET",
			path: `${FILE_API_PREFIX}/${params.region}/snapshots`,
			urlParams: urlParams(
				["page", params.page],
				["page_size", params.pageSize],
				["project_id", projectId],
				["organization_id", params.organizationId],
				["filesystem_id", params.filesystemId],
				["snapshot_ids", params.snapshotIds],
				["name", params.name],
				["tags", params.tags],
				["order_by", params.orderBy],
			),
		});
		return buildPaginatedResponse(
			response.snapshots,
			response.total_count,
			params.page,
			params.pageSize,
		);
	});
}

export async function handleGetSnapshot(params: GetSnapshotParams) {
	return snapshotRequest("read", (client) =>
		client.fetch<Snapshot>({
			method: "GET",
			path: `${FILE_API_PREFIX}/${params.region}/snapshots/${params.snapshotId}`,
		}),
	);
}

export async function handleCreateSnapshot(params: CreateSnapshotParams) {
	return snapshotRequest("write", (client, defaultProjectId) =>
		client.fetch<Snapshot>({
			method: "POST",
			path: `${FILE_API_PREFIX}/${params.region}/snapshots`,
			body: JSON.stringify({
				filesystem_id: params.filesystemId,
				name: params.name,
				project_id: params.projectId ?? defaultProjectId,
				tags: params.tags,
			}),
			headers: { "Content-Type": "application/json" },
		}),
	);
}

export async function handleUpdateSnapshot(params: UpdateSnapshotParams) {
	if (params.name === undefined && params.tags === undefined) {
		return formatErrorResponse({
			type: "invalid_input",
			statusCode: 400,
			message: "Supply a new name, replacement tags, or both.",
		});
	}
	return snapshotRequest("write", (client) =>
		client.fetch<Snapshot>({
			method: "PATCH",
			path: `${FILE_API_PREFIX}/${params.region}/snapshots/${params.snapshotId}`,
			body: JSON.stringify({ name: params.name, tags: params.tags }),
			headers: { "Content-Type": "application/json" },
		}),
	);
}

export async function handleDeleteSnapshot(params: DeleteSnapshotParams) {
	return snapshotRequest("write", (client) =>
		client.fetch<Snapshot>({
			method: "DELETE",
			path: `${FILE_API_PREFIX}/${params.region}/snapshots/${params.snapshotId}`,
		}),
	);
}
