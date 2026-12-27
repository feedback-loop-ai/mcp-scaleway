/**
 * specs/scaleway-api/mailbox/api-reference.md#forwarding
 * POST and GET /mailbox/v1alpha1/forwardings
 * GET, PATCH and DELETE /mailbox/v1alpha1/forwardings/{forwarding_id}
 * GET and PATCH /mailbox/v1alpha1/mailboxes/{mailbox_id}/forwarding
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { createServer } from "../../../src/server.js";
import { resetClient } from "../../../src/shared/client.js";
import {
	Forwarding,
	ListForwardingsResponse,
	MailboxForwarding,
} from "../../../src/tools/mailbox/types.js";

const http = vi.hoisted(() => {
	const fetch = vi.fn<(request: Request) => Promise<Response>>();
	vi.stubGlobal("fetch", fetch);
	return fetch;
});

const mailboxId = "00000000-0000-4000-8000-000000000001";
const forwardingId = "00000000-0000-4000-8000-000000000002";
const projectId = "00000000-0000-4000-8000-000000000003";
const organizationId = "00000000-0000-4000-8000-000000000004";
const defaultProject = "00000000-0000-4000-8000-000000000005";
const secret = "00000000-0000-4000-8000-000000000006";
const destinations = "/mailbox/v1alpha1/forwardings";
const rule = `${destinations}/${forwardingId}`;
const settings = `/mailbox/v1alpha1/mailboxes/${mailboxId}/forwarding`;
const forwarding = {
	id: forwardingId,
	mailbox_id: mailboxId,
	email: "archive@example.org",
	status: "ready",
	created_at: "2026-01-01T00:00:00Z",
	updated_at: null,
};
const mailboxForwarding = {
	mailbox_id: mailboxId,
	enabled: false,
	keep_copy: true,
	created_at: null,
	updated_at: "2026-01-02T00:00:00Z",
};
const page = { forwardings: [forwarding], total_count: 21 };
const reads = [
	"mailbox_get_forwarding",
	"mailbox_list_forwardings",
	"mailbox_get_mailbox_forwarding",
];
const writes = [
	"mailbox_create_forwarding",
	"mailbox_update_forwarding",
	"mailbox_delete_forwarding",
	"mailbox_update_mailbox_forwarding",
];

let client: Client;

async function connect(readOnly = false) {
	const server = createServer({ mode: "both", filters: { toolsets: ["mailbox"], readOnly } });
	const connection = new Client({ name: "forwarding-test", version: "1" });
	const [ct, st] = InMemoryTransport.createLinkedPair();
	onTestFinished(async () => {
		await connection.close();
		await server.close();
	});
	await server.connect(st);
	await connection.connect(ct);
	client = connection;
}

beforeEach(() => {
	vi.stubEnv("SCW_ACCESS_KEY", "SCWXXXXXXXXXXXXXXXXX");
	vi.stubEnv("SCW_SECRET_KEY", secret);
	vi.stubEnv("SCW_DEFAULT_REGION", "fr-par");
	vi.stubEnv("SCW_DEFAULT_ZONE", "fr-par-1");
	vi.stubEnv("SCW_DEFAULT_PROJECT_ID", defaultProject);
	vi.stubEnv("SCW_DEFAULT_ORGANIZATION_ID", organizationId);
	http.mockReset();
});

afterEach(() => {
	resetClient();
	vi.unstubAllEnvs();
});

async function call(name: string, args: Record<string, unknown>) {
	const result = await client.callTool({ name, arguments: args });
	const content = result.content as { text: string }[];
	return { error: result.isError, body: JSON.parse(content[0].text) };
}

async function checkRequest(
	method: string,
	path: string,
	query: Record<string, string | undefined> = {},
	body?: object,
) {
	expect(http).toHaveBeenCalledTimes(1);
	const request = http.mock.calls[0][0];
	const url = new URL(request.url);
	expect(url.origin).toBe("https://api.scaleway.com");
	expect(url.pathname).toBe(path);
	expect([...url.searchParams.entries()].sort()).toEqual(Object.entries(query).sort());
	expect(request.method).toBe(method);
	expect(request.headers.get("x-auth-token")).toBe(secret);
	if (body) {
		expect(request.headers.get("content-type")).toBe("application/json");
		expect(await request.json()).toEqual(body);
	} else {
		expect(await request.text()).toBe("");
	}
}

describe("Mailbox forwarding HTTP contracts", () => {
	describe.each(["gateway", "flat"])("%s calls", (surface) => {
		it.each([
			{
				op: "mailbox_create_forwarding",
				params: { mailboxId, email: forwarding.email },
				method: "POST",
				path: destinations,
				body: { mailbox_id: mailboxId, email: forwarding.email },
				response: forwarding,
			},
			{
				op: "mailbox_get_forwarding",
				params: { forwardingId },
				method: "GET",
				path: rule,
				response: forwarding,
			},
			{
				op: "mailbox_update_forwarding",
				params: { forwardingId, email: "new@example.org" },
				method: "PATCH",
				path: rule,
				body: { email: "new@example.org" },
				response: { ...forwarding, email: "new@example.org" },
			},
			{
				op: "mailbox_delete_forwarding",
				params: { forwardingId },
				method: "DELETE",
				path: rule,
				response: {
					...forwarding,
					status: "deleting",
					created_at: "2027-01-02t03:04:05z",
					updated_at: "2027-01-03T03:04:05.123456789+05:30",
				},
			},
			{
				op: "mailbox_get_mailbox_forwarding",
				params: { mailboxId },
				method: "GET",
				path: settings,
				response: mailboxForwarding,
			},
			{
				op: "mailbox_update_mailbox_forwarding",
				params: { mailboxId, enabled: false },
				method: "PATCH",
				path: settings,
				body: { enabled: false },
				response: {
					...mailboxForwarding,
					created_at: "2027-01-01T03:04:05.123-05:30",
					updated_at: "2027-01-02t03:04:05z",
				},
			},
			{
				op: "mailbox_update_mailbox_forwarding",
				params: { mailboxId, keepCopy: false },
				method: "PATCH",
				path: settings,
				body: { keep_copy: false },
				response: { ...mailboxForwarding, enabled: true, keep_copy: false },
			},
			{
				op: "mailbox_update_mailbox_forwarding",
				params: { mailboxId, enabled: false, keepCopy: false },
				method: "PATCH",
				path: settings,
				body: { enabled: false, keep_copy: false },
				response: { ...mailboxForwarding, keep_copy: false },
			},
			{
				op: "mailbox_update_mailbox_forwarding",
				params: { mailboxId, enabled: true, keepCopy: false },
				method: "PATCH",
				path: settings,
				body: { enabled: true, keep_copy: false },
				response: { ...mailboxForwarding, enabled: true, keep_copy: false },
			},
		])(
			"$method $op sends $body and returns the upstream object",
			async ({ op, params, method, path, body, response }) => {
				await connect();
				http.mockResolvedValueOnce(Response.json(response));
				const result =
					surface === "flat"
						? await call(`scaleway_${op}`, params)
						: await call("scaleway_call", { op, params });
				expect(result.error).toBeFalsy();
				expect(result.body).toEqual(response);
				await checkRequest(method, path, {}, body);
			},
		);

		it.each([
			{ params: {}, query: { project_id: defaultProject, page: "1", page_size: "50" } },
			{
				params: { organizationId },
				query: { organization_id: organizationId, page: "1", page_size: "50" },
			},
			{
				params: {
					projectId,
					mailboxId,
					status: "ready",
					orderBy: "email_asc",
					page: 2,
					pageSize: 10,
				},
				query: {
					project_id: projectId,
					mailbox_id: mailboxId,
					status: "ready",
					order_by: "email_asc",
					page: "2",
					page_size: "10",
				},
			},
		])("lists with $params and wraps the unpaginated count", async ({ params, query }) => {
			await connect();
			http.mockResolvedValueOnce(Response.json(page));
			const result =
				surface === "flat"
					? await call("scaleway_mailbox_list_forwardings", params)
					: await call("scaleway_read", { op: "mailbox_list_forwardings", params });
			expect(result.body).toEqual({
				items: [forwarding],
				totalCount: 21,
				page: Number(query.page),
				pageSize: Number(query.page_size),
			});
			await checkRequest("GET", destinations, query);
		});

		it.each([
			["mailbox_list_forwardings", {}, page, 206],
			["mailbox_get_forwarding", { forwardingId }, forwarding, 206],
			["mailbox_get_mailbox_forwarding", { mailboxId }, mailboxForwarding, 206],
			["mailbox_create_forwarding", { mailboxId, email: forwarding.email }, forwarding, 202],
			["mailbox_update_forwarding", { forwardingId, email: forwarding.email }, forwarding, 202],
			["mailbox_delete_forwarding", { forwardingId }, forwarding, 202],
			["mailbox_update_mailbox_forwarding", { mailboxId, enabled: false }, mailboxForwarding, 202],
		] as const)(
			"rejects a valid %s body with an unexpected HTTP status",
			async (op, params, response, status) => {
				await connect();
				http.mockResolvedValueOnce(Response.json(response, { status }));
				const result =
					surface === "flat"
						? await call(`scaleway_${op}`, params)
						: await call(status === 206 ? "scaleway_read" : "scaleway_call", { op, params });
				expect(result.error).toBe(true);
				expect(result.body.error).toEqual({
					type: "server_error",
					statusCode: 502,
					message: "Invalid upstream response (unexpected_status)",
				});
				expect(http).toHaveBeenCalledTimes(1);
			},
		);

		it.each([
			["mailbox_create_forwarding", { mailboxId, email: forwarding.email, dryRun: true }],
			["mailbox_update_forwarding", { forwardingId }],
			["mailbox_update_forwarding", { forwardingId, email: forwarding.email, mailboxId }],
			["mailbox_delete_forwarding", { forwardingId, dryRun: true }],
			["mailbox_update_mailbox_forwarding", { mailboxId }],
			["mailbox_update_mailbox_forwarding", { mailboxId, keep_copy: false }],
			["mailbox_update_mailbox_forwarding", { mailboxId, enabled: true, keep_copy: false }],
			["mailbox_update_mailbox_forwarding", { mailboxId, keepCopy: true, keep_copy: false }],
			["mailbox_list_forwardings", { projectId, organizationId }],
		])("rejects invalid %s arguments %j before HTTP", async (op, params) => {
			await connect();
			const result =
				surface === "flat"
					? await client.callTool({ name: `scaleway_${op}`, arguments: params })
					: await client.callTool({ name: "scaleway_call", arguments: { op, params } });
			expect(result.isError).toBe(true);
			expect(http).not.toHaveBeenCalled();
		});

		it.each([
			["mailbox_delete_forwarding", { forwardingId }, forwarding],
			["mailbox_update_forwarding", { forwardingId, email: forwarding.email }, forwarding],
			["mailbox_update_mailbox_forwarding", { mailboxId, enabled: false }, mailboxForwarding],
		])("rejects unseparated numeric offsets in %s timestamps", async (op, params, response) => {
			await connect();
			for (const field of ["created_at", "updated_at"]) {
				http.mockResolvedValueOnce(
					Response.json({ ...response, [field]: "2027-01-02T03:04:05+0530" }),
				);
				const result =
					surface === "flat"
						? await call(`scaleway_${op}`, params)
						: await call("scaleway_call", { op, params });
				expect(result.error).toBe(true);
				expect(result.body.error).toEqual({
					type: "server_error",
					statusCode: 502,
					message: "Invalid upstream response (invalid_schema)",
				});
			}
			expect(http).toHaveBeenCalledTimes(2);
		});

		it.each([
			{
				response: new Response('{"email":"private@example.org"', {
					headers: { "content-type": "application/json" },
				}),
				message: "Invalid upstream response (invalid_json)",
			},
			{
				response: Response.json({ ...page, total_count: -1, email: "private@example.org" }),
				message: "Invalid upstream response (invalid_schema)",
			},
			{
				response: Response.json(
					{ message: "Invalid upstream response (invalid_json) private@example.org" },
					{ status: 502 },
				),
				message:
					"Mailbox forwarding request failed (HTTP 502). Check the inputs, permissions and service availability.",
			},
		])("distinguishes forwarding list failures: $message", async ({ response, message }) => {
			await connect();
			http.mockResolvedValueOnce(response);
			const result =
				surface === "flat"
					? await call("scaleway_mailbox_list_forwardings", {})
					: await call("scaleway_read", { op: "mailbox_list_forwardings", params: {} });
			expect(result.error).toBe(true);
			expect(result.body.error).toEqual({ type: "server_error", statusCode: 502, message });
			expect(JSON.stringify(result)).not.toContain("private@example.org");
		});

		it("keeps transport error details out of both MCP formats", async () => {
			await connect();
			http.mockRejectedValueOnce(new Error(`private@example.org ${secret}`));
			const result =
				surface === "flat"
					? await client.callTool({
							name: "scaleway_mailbox_get_forwarding",
							arguments: { forwardingId },
						})
					: await client.callTool({
							name: "scaleway_read",
							arguments: { op: "mailbox_get_forwarding", params: { forwardingId } },
						});
			expect(result.isError).toBe(true);
			expect(JSON.stringify(result)).not.toContain("private@example.org");
			expect(JSON.stringify(result)).not.toContain(secret);
		});
	});

	it("validates the distinct response models and list items", () => {
		expect(Forwarding.parse(forwarding)).toEqual(forwarding);
		expect(MailboxForwarding.parse(mailboxForwarding)).toEqual(mailboxForwarding);
		expect(ListForwardingsResponse.parse(page)).toEqual(page);
		expect(Forwarding.safeParse(mailboxForwarding).success).toBe(false);
		expect(MailboxForwarding.safeParse(forwarding).success).toBe(false);
		expect(
			ListForwardingsResponse.safeParse({ ...page, forwardings: [mailboxForwarding] }).success,
		).toBe(false);
	});

	it.each([
		"2027-01-02T03:04Z",
		"2027-01-02T03:04:05+24:00",
		"2027-01-02T03:04:05-05:60",
		"2027-02-29t03:04:05z",
		"2027-01-02t24:00:00z",
	])("rejects invalid dates, times and offsets in both forwarding models (%s)", (value) => {
		expect(Forwarding.safeParse({ ...forwarding, created_at: value }).success).toBe(false);
		expect(MailboxForwarding.safeParse({ ...mailboxForwarding, updated_at: value }).success).toBe(
			false,
		);
	});

	it.each([
		["mailbox_delete_forwarding", { forwardingId }, mailboxForwarding],
		["mailbox_get_mailbox_forwarding", { mailboxId }, forwarding],
		["mailbox_list_forwardings", {}, { ...page, forwardings: [mailboxForwarding] }],
		["mailbox_get_forwarding", { forwardingId }, { ...forwarding, status: "invalid" }],
		["mailbox_get_forwarding", { forwardingId }, { ...forwarding, email: "invalid" }],
		["mailbox_delete_forwarding", { forwardingId }, { ...forwarding, id: "invalid" }],
		["mailbox_get_mailbox_forwarding", { mailboxId }, { ...mailboxForwarding, enabled: "false" }],
		["mailbox_list_forwardings", {}, { ...page, total_count: -1 }],
	])("rejects a mismatched %s response at the HTTP boundary", async (op, params, response) => {
		await connect();
		http.mockResolvedValueOnce(Response.json(response));
		const result = await call("scaleway_call", { op, params });
		expect(result.error).toBe(true);
		expect(result.body.error).toMatchObject({ type: "server_error", statusCode: 502 });
	});

	it.each([
		["mailbox_create_forwarding", { mailboxId, email: "invalid-address" }],
		["mailbox_update_forwarding", { forwardingId, email: "invalid-address" }],
		["mailbox_create_forwarding", { email: forwarding.email }],
		["mailbox_get_forwarding", { mailboxId }],
		["mailbox_update_mailbox_forwarding", { forwardingId, enabled: false }],
		["mailbox_list_forwardings", { page: 0 }],
		["mailbox_list_forwardings", { pageSize: 101 }],
		["mailbox_list_forwardings", { status: "locked" }],
		["mailbox_list_forwardings", { orderBy: "name_asc" }],
	])("rejects invalid %s input before HTTP", async (op, params) => {
		await connect();
		const result = await call("scaleway_call", { op, params });
		expect(result.error).toBe(true);
		expect(result.body.error.type).toBe("invalid_input");
		expect(JSON.stringify(result)).not.toContain("invalid-address");
		expect(http).not.toHaveBeenCalled();
	});

	it.each([
		{ status: 400, type: "invalid_input" },
		{ status: 401, type: "permission_denied" },
		{ status: 403, type: "permission_denied" },
		{ status: 404, type: "not_found" },
		{ status: 429, type: "rate_limited" },
	])("sanitizes mailbox errors for HTTP $status", async ({ status, type }) => {
		await connect();
		http.mockResolvedValueOnce(Response.json({ message: "private@example.org" }, { status }));
		const result = await call("scaleway_mailbox_create_forwarding", {
			mailboxId,
			email: forwarding.email,
		});
		expect(result.error).toBe(true);
		expect(result.body.error).toMatchObject({ statusCode: status, type });
		expect(JSON.stringify(result)).not.toContain("private@example.org");
		await checkRequest(
			"POST",
			destinations,
			{},
			{ mailbox_id: mailboxId, email: forwarding.email },
		);
	});

	it.each([false, true])("aligns gateway and flat discovery with readOnly=%s", async (readOnly) => {
		await connect(readOnly);
		const expected = readOnly ? reads : [...reads, ...writes];
		const search = await call("scaleway_search", { area: "mailbox", query: "forwarding" });
		const found = search.body.operations.map((entry: { op: string }) => entry.op);
		expect(found.sort()).toEqual([...expected].sort());
		const flat = (await client.listTools()).tools.filter((tool) =>
			tool.name.includes("forwarding"),
		);
		expect(flat.map((tool) => tool.name).sort()).toEqual(
			expected.map((op) => `scaleway_${op}`).sort(),
		);
		for (const tool of flat) {
			expect(tool.annotations?.readOnlyHint).toBe(
				reads.includes(tool.name.slice("scaleway_".length)),
			);
		}
		for (const op of writes) {
			const denied = await call(readOnly ? "scaleway_call" : "scaleway_read", { op });
			expect(denied.error).toBe(true);
			if (!readOnly) expect(denied.body.error.type).toBe("permission_denied");
		}
		expect(http).not.toHaveBeenCalled();
	});
});
