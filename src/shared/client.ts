import { type Client, createClient } from "@scaleway/sdk-client";
import type { ScalewayConfig } from "./auth.js";
import {
	assertOperationAvailable,
	usesGuardedJson,
	validateSdkResponse,
	withResponseRequest,
} from "./response-validation.js";
import { assertScwPathAllowed, currentOperation, guardedFetch } from "./route-guard.js";
import { SdkRegion, SdkZone } from "./types.js";

let clientInstance: Client | null = null;

// SDK debug loggers run after custom interceptors and can print both bodies.
// Keep the global logger untouched. The guarded transport checks the route and
// validates the response before the handler receives any data.
async function fetchGuardedJson(
	config: ScalewayConfig,
	url: string,
	[request, unwrap]: Parameters<Client["fetch"]>,
) {
	const response = await guardedFetch(
		new Request(url, {
			method: request.method,
			headers: { Accept: "application/json", ...request.headers, "X-Auth-Token": config.secretKey },
			body: request.body,
			signal: request.signal,
			// A redirect could replay a mutation or send credentials to a different host.
			redirect: "error",
		}),
	);
	const value: unknown = response.status === 204 ? undefined : await response.json();
	return unwrap ? unwrap(value) : value;
}

export function createScalewayClient(config: ScalewayConfig): Client {
	if (clientInstance) {
		return clientInstance;
	}

	// The SDK can include configuration values in validation errors. Only
	// return guidance that is safe to show in both MCP response formats.
	let client: Client;
	try {
		client = createClient({
			accessKey: config.accessKey,
			secretKey: config.secretKey,
			defaultProjectId: config.defaultProjectId,
			defaultOrganizationId: config.defaultOrganizationId,
			defaultRegion: SdkRegion.parse(config.defaultRegion),
			defaultZone: SdkZone.parse(config.defaultZone),
			interceptors: [{ response: ({ response }) => validateSdkResponse(response) }],
		});
	} catch {
		throw new Error("Cannot initialize the Scaleway client. Check the server's SDK configuration.");
	}

	// Confine every request to the running operation's declared endpoint. The check is a
	// no-op outside gateway/flat dispatch (no AsyncLocalStorage context), so direct handler
	// tests and startup probes are unaffected.
	const innerFetch = client.fetch;
	clientInstance = Object.assign(client, {
		fetch: ((...args: Parameters<typeof innerFetch>) => {
			const operation = currentOperation();
			assertOperationAvailable(operation);
			const path =
				args[0].path +
				(args[0].urlParams instanceof URLSearchParams ? `?${args[0].urlParams}` : "");
			assertScwPathAllowed(path, args[0].method);
			const url = `https://api.scaleway.com${path}`;
			if (operation && usesGuardedJson(operation)) {
				return fetchGuardedJson(config, url, args);
			}
			return withResponseRequest({ operation, url, method: args[0].method }, () =>
				innerFetch(...args),
			);
		}) as typeof innerFetch,
	});

	return clientInstance;
}

export function resetClient(): void {
	clientInstance = null;
}
