import type { Client } from "@scaleway/sdk-client";
import { KeyManagerv1alpha1 } from "@scaleway/sdk-key-manager";
import { z } from "zod";
import { type ScalewayConfig, loadAuthConfig } from "../../shared/auth.js";
import { formatErrorResponse, mapScalewayError } from "../../shared/errors.js";
import { buildPaginatedResponse } from "../../shared/pagination.js";
import { UpstreamResponseError, upstreamFailureMessage } from "../../shared/response-validation.js";
import { guardedFetch } from "../../shared/route-guard.js";
import { GenerateKeyMaterialImportParametersInput } from "./types.js";
import type {
	CreateKeyInput,
	DecryptInput,
	DeleteKeyInput,
	DeleteKeyMaterialInput,
	DisableKeyInput,
	EnableKeyInput,
	EncryptInput,
	GenerateDataKeyInput,
	GetKeyInput,
	ListKeyRotationsInput,
	ListKeysInput,
	ProtectKeyInput,
	RotateKeyInput,
	UnprotectKeyInput,
	UpdateKeyInput,
} from "./types.js";

function createApi(client: Client): KeyManagerv1alpha1.API {
	return new KeyManagerv1alpha1.API(client);
}

function formatSuccess(data: unknown) {
	return {
		content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
	};
}

export async function handleListKeyRotations(
	client: Client,
	input: z.infer<typeof ListKeyRotationsInput>,
) {
	try {
		const response = await createApi(client).listKeyRotations(input);
		return formatSuccess(
			buildPaginatedResponse(response.rotations, response.totalCount, input.page, input.pageSize),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

const ImportParametersResponse = z.object({
	key_id: z.string().uuid(),
	public_key: z.string().min(1).base64(),
	import_token: z.string().min(1).base64(),
});

const importParameterErrors: Record<number, string> = {
	400: "Check that the key has external origin and the wrapping algorithm is supported.",
	401: "Check the Scaleway API credentials.",
	403: "Check IAM permissions to generate import parameters for this key.",
	404: "Check the key ID and region.",
	429: "Wait before requesting import parameters again.",
	502: "Scaleway returned an invalid response for the requested key.",
	503: "Check Key Manager service availability before retrying.",
};

export async function handleGenerateKeyMaterialImportParameters(
	input: z.infer<typeof GenerateKeyMaterialImportParametersInput>,
) {
	let config: ScalewayConfig;
	try {
		config = loadAuthConfig();
	} catch {
		return formatErrorResponse({
			type: "server_error",
			statusCode: 500,
			message:
				"Check the server configuration for SCW_ACCESS_KEY, SCW_SECRET_KEY and SCW_DEFAULT_PROJECT_ID.",
		});
	}

	try {
		const resolved = GenerateKeyMaterialImportParametersInput.required({
			region: true,
		}).safeParse({
			...input,
			region: input.region ?? config.defaultRegion,
		});
		if (!resolved.success) {
			return formatErrorResponse({
				type: "server_error",
				statusCode: 500,
				message: "Check SCW_DEFAULT_REGION or specify a supported Key Manager region.",
			});
		}
		const { keyId, region, wrappingAlgorithm } = resolved.data;
		// SDK debug logging dumps response bodies before the key ID can be checked.
		const url = `https://api.scaleway.com/key-manager/v1alpha1/regions/${region}/keys/${keyId}/import-parameters`;
		const response = await guardedFetch(
			new Request(url, {
				method: "POST",
				headers: { "Content-Type": "application/json", "X-Auth-Token": config.secretKey },
				body: JSON.stringify({ wrapping_algorithm: wrappingAlgorithm }),
				redirect: "error",
			}),
		);
		if (!response.ok) {
			throw Object.assign(new Error("Key Manager request failed"), { status: response.status });
		}
		const parameters = ImportParametersResponse.safeParse(await response.json());
		if (!parameters.success || parameters.data.key_id.toLowerCase() !== keyId.toLowerCase()) {
			throw new UpstreamResponseError("invalid_schema");
		}
		return formatSuccess(parameters.data);
	} catch (error) {
		// Transport exceptions can contain sensitive data. Use only the status and category.
		const { statusCode, type } = mapScalewayError(error);
		return formatErrorResponse({
			statusCode,
			type,
			message: upstreamFailureMessage(
				error,
				importParameterErrors[statusCode] ??
					"Check network connectivity to Scaleway and Key Manager service availability before retrying.",
			),
		});
	}
}

export async function handleDeleteKeyMaterial(
	client: Client,
	input: z.infer<typeof DeleteKeyMaterialInput>,
) {
	try {
		await createApi(client).deleteKeyMaterial(input);
		return formatSuccess({ message: "Imported key material deleted", keyId: input.keyId });
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleListKeys(client: Client, input: z.infer<typeof ListKeysInput>) {
	try {
		const api = createApi(client);
		const response = await api.listKeys({
			region: input.region,
			organizationId: input.organizationId,
			projectId: input.projectId,
			orderBy: input.orderBy,
			tags: input.tags,
			name: input.name,
			usage: input.usage,
			scheduledForDeletion: input.scheduledForDeletion,
			page: input.page,
			pageSize: input.pageSize,
		});
		return formatSuccess(
			buildPaginatedResponse(response.keys, response.totalCount, input.page, input.pageSize),
		);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleGetKey(client: Client, input: z.infer<typeof GetKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.getKey({ region: input.region, keyId: input.keyId });
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleCreateKey(client: Client, input: z.infer<typeof CreateKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.createKey({
			region: input.region,
			projectId: input.projectId,
			name: input.name,
			usage: input.usage,
			description: input.description,
			tags: input.tags,
			rotationPolicy: input.rotationPolicy
				? {
						rotationPeriod: input.rotationPolicy.rotationPeriod,
						nextRotationAt: input.rotationPolicy.nextRotationAt
							? new Date(input.rotationPolicy.nextRotationAt)
							: undefined,
					}
				: undefined,
			unprotected: input.unprotected,
			origin: input.origin,
		});
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleUpdateKey(client: Client, input: z.infer<typeof UpdateKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.updateKey({
			region: input.region,
			keyId: input.keyId,
			name: input.name,
			description: input.description,
			tags: input.tags,
			rotationPolicy: input.rotationPolicy
				? {
						rotationPeriod: input.rotationPolicy.rotationPeriod,
						nextRotationAt: input.rotationPolicy.nextRotationAt
							? new Date(input.rotationPolicy.nextRotationAt)
							: undefined,
					}
				: undefined,
		});
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDeleteKey(client: Client, input: z.infer<typeof DeleteKeyInput>) {
	try {
		const api = createApi(client);
		await api.deleteKey({ region: input.region, keyId: input.keyId });
		return formatSuccess({ message: "Key successfully deleted", keyId: input.keyId });
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleRotateKey(client: Client, input: z.infer<typeof RotateKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.rotateKey({ region: input.region, keyId: input.keyId });
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleProtectKey(client: Client, input: z.infer<typeof ProtectKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.protectKey({ region: input.region, keyId: input.keyId });
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleUnprotectKey(client: Client, input: z.infer<typeof UnprotectKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.unprotectKey({ region: input.region, keyId: input.keyId });
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleEnableKey(client: Client, input: z.infer<typeof EnableKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.enableKey({ region: input.region, keyId: input.keyId });
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDisableKey(client: Client, input: z.infer<typeof DisableKeyInput>) {
	try {
		const api = createApi(client);
		const key = await api.disableKey({ region: input.region, keyId: input.keyId });
		return formatSuccess(key);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleEncrypt(client: Client, input: z.infer<typeof EncryptInput>) {
	try {
		const api = createApi(client);
		const response = await api.encrypt({
			region: input.region,
			keyId: input.keyId,
			plaintext: input.plaintext,
			associatedData: input.associatedData,
		});
		return formatSuccess(response);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleDecrypt(client: Client, input: z.infer<typeof DecryptInput>) {
	try {
		const api = createApi(client);
		const response = await api.decrypt({
			region: input.region,
			keyId: input.keyId,
			ciphertext: input.ciphertext,
			associatedData: input.associatedData,
		});
		return formatSuccess(response);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}

export async function handleGenerateDataKey(
	client: Client,
	input: z.infer<typeof GenerateDataKeyInput>,
) {
	try {
		const api = createApi(client);
		const dataKey = await api.generateDataKey({
			region: input.region,
			keyId: input.keyId,
			algorithm: input.algorithm,
			withoutPlaintext: input.withoutPlaintext,
		});
		return formatSuccess(dataKey);
	} catch (error) {
		return formatErrorResponse(mapScalewayError(error));
	}
}
