import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

interface RecordedTool {
	name: string;
	description: string;
	schema: z.AnyZodObject;
	callback: (args: unknown) => Promise<unknown>;
}

/** Retain registration order across the two MCP registration signatures. */
export function recordTools(register: (server: McpServer) => void): RecordedTool[] {
	const tools: RecordedTool[] = [];
	register({
		tool(
			name: string,
			description: string,
			shape: z.ZodRawShape,
			callback: RecordedTool["callback"],
		) {
			tools.push({ name, description, schema: z.object(shape), callback });
		},
		registerTool(
			name: string,
			{ description, inputSchema }: { description: string; inputSchema: z.AnyZodObject },
			callback: RecordedTool["callback"],
		) {
			tools.push({ name, description, schema: inputSchema, callback });
		},
	} as unknown as McpServer);
	return tools;
}
