import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// createMcpHandler is created ONCE at module level. It takes a factory that
// builds a fresh McpServer (with tools registered) for every request, so no
// request state is kept in module scope.
const handler = createMcpHandler(() => {
  const server = new McpServer(
    { name: "learn-mcp-step-01", version: "0.1.0" },
    { instructions: "Use greet to welcome a user by name, and get_time for the current time." },
  );

  server.registerTool(
    "greet",
    {
      description:
        "Return a friendly greeting for the supplied name. Use this when the user wants to be greeted or welcomed.",
      inputSchema: {
        name: z.string().min(1).describe("The name to greet"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ name }) => {
      const text = `Hello, ${name}! Welcome to Stockroom.`;
      return {
        content: [{ type: "text", text }],
        structuredContent: { greeting: text, name },
      };
    },
  );

  server.registerTool(
    "get_time",
    {
      description:
        "Return the current date and time. Optionally pass an IANA timezone such as 'America/New_York' or 'UTC'; defaults to UTC.",
      inputSchema: {
        timezone: z
          .string()
          .optional()
          .describe("IANA timezone, e.g. 'Europe/London'. Defaults to UTC."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ timezone }) => {
      const tz = timezone ?? "UTC";
      let formatted: string;
      try {
        formatted = new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          dateStyle: "full",
          timeStyle: "long",
        }).format(new Date());
      } catch {
        return {
          content: [{ type: "text", text: `Unknown timezone: ${tz}` }],
          isError: true,
        };
      }
      const text = `The current time in ${tz} is ${formatted}.`;
      return {
        content: [{ type: "text", text }],
        structuredContent: { timezone: tz, formatted, iso: new Date().toISOString() },
      };
    },
  );

  return server;
});

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      return handler(request, env, ctx);
    }
    return new Response("Not found", { status: 404 });
  },
};
