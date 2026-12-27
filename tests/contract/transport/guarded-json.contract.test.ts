import { createClient, enableConsoleLogger, setLogger } from "@scaleway/sdk-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import examples from "../../../src/gateway/examples.json";
import { createServer } from "../../../src/server.js";
import { loadAuthConfig } from "../../../src/shared/auth.js";
import { createScalewayClient, resetClient } from "../../../src/shared/client.js";
import { usesGuardedJson } from "../../../src/shared/response-validation.js";
import { withRouteContext } from "../../../src/shared/route-guard.js";
import { connect, textJson } from "../../unit/gateway/fixtures.js";

// The SDK binds its HTTP implementation when imported, before beforeEach runs.
const http = vi.hoisted(() => {
	const fetch = vi.fn<typeof globalThis.fetch>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const project = "00000000-0000-4000-8000-000000000003";
const auth = "00000000-0000-4000-8000-000000000004";
const contact = "sensitive-contact@example.invalid";
const diagnostic = "synthetic-provider-only";
const password = "synthetic-rescue-password";
const scim = "synthetic-private-field";
const lookup = examples.scaleway_iam_get_scim_token;
const metadata = {
	id: lookup.scim_token_id,
	srn: `srn://iam.example/scim-tokens/${lookup.scim_token_id}`,
	scim_id: "integration-1",
	created_at: null,
	expires_at: null,
};
const commitment = examples.scaleway_elastic_metal_update_server_commitment;
const server = { id: commitment.server_id, rescue_server: { user: "root", password } };

beforeEach(() => {
	http.mockReset();
	vi.stubGlobal("fetch", http);
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", auth);
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", project);
});
afterEach(() => {
	enableConsoleLogger("silent");
	resetClient();
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

describe("guarded JSON transport", () => {
	it.each([false, true])(
		"keeps request and response data out of SDK debug logs with flat=%s",
		async (flat) => {
			const log = vi.fn();
			setLogger({ logLevel: "debug", debug: log, info: log, warn: log, error: log });
			const client = await connect(createServer({ mode: "both" }));
			function invoke(op: string, params: Record<string, unknown>) {
				return client.callTool(
					flat
						? { name: `scaleway_${op}`, arguments: params }
						: { name: "scaleway_call", arguments: { op, params } },
				);
			}
			try {
				createClient();
				expect(log).toHaveBeenCalled();
				log.mockClear();
				http
					.mockResolvedValueOnce(Response.json(server))
					.mockResolvedValueOnce(Response.json({ ...metadata, token: scim }))
					.mockResolvedValueOnce(Response.json({ message: diagnostic }, { status: 403 }));
				expect(
					textJson(await invoke("elastic_metal_update_server_commitment", commitment)),
				).toEqual(server);
				expect(textJson(await invoke("iam_get_scim_token", lookup))).toEqual(metadata);
				const failed = await invoke("domain_registrar_create_contact", {
					...examples.scaleway_domain_registrar_create_contact,
					email: contact,
				});
				expect(textJson(failed).error.statusCode).toBe(403);
				expect(http).toHaveBeenCalledTimes(3);
				for (const [input, init] of http.mock.calls) {
					const request = new Request(input, init);
					expect(request.redirect).toBe("error");
					expect(request.headers.get("x-auth-token")).toBe(auth);
				}
				const logs = JSON.stringify(log.mock.calls);
				for (const value of [password, scim, contact, diagnostic, auth])
					expect(logs).not.toContain(value);
				// A request must never mute or replace the caller's SDK logger.
				log.mockClear();
				createClient();
				expect(log).toHaveBeenCalled();
			} finally {
				await client.close();
			}
		},
	);

	it("runs an SDK unwrapper after checking the response", async () => {
		const client = createScalewayClient(loadAuthConfig());
		http.mockResolvedValueOnce(Response.json(metadata));
		const unwrap = vi.fn(() => metadata.id);
		const result = await withRouteContext(
			"scaleway_iam_get_scim_token",
			"GET /iam/v1alpha1/scim-tokens/{scim_token_id}",
			() =>
				client.fetch({ method: "GET", path: `/iam/v1alpha1/scim-tokens/${metadata.id}` }, unwrap),
		);
		expect(result).toBe(metadata.id);
		expect(unwrap).toHaveBeenCalledWith(metadata);
	});

	it("keeps unregistered names out of the guarded JSON route selection", () => {
		expect(usesGuardedJson("unknown")).toBe(false);
	});
});
