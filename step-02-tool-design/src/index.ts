import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

const NOTES_KEY_PREFIX = "note:";

// KV binding — cached from fetch handler. Cloudflare gives every request in
// an isolate the same env, so this holds no request data.
let notesKV: KVNamespace | undefined;

// createMcpHandler is created ONCE at module level. Its factory builds a fresh
// McpServer (with tools registered) for every request, so no request state
// lives in module scope. The cast is needed because @modelcontextprotocol/server
// v2's McpServerFactory expects its own McpServer class (a different type from
// the SDK's) — runtime behavior is identical, only the nominal types differ.
const handler = createMcpHandler((() => {
  const server = new McpServer(
    { name: "learn-mcp-step-02", version: "0.1.0" },
    {
      instructions:
        "Use the notes tools to look up, create and remove account notes for Stockroom sales reps. Each note has a title, body, optional account and category.",
    },
  );

  // list_notes — read-only
  server.registerTool(
    "list_notes",
    {
      description:
        "List account notes, optionally filtered by category ('call', 'follow-up', 'pricing', 'general') and/or account name. Returns up to `limit` most recent notes.",
      inputSchema: z.object({
        limit: z
          .number()
          .int()
          .positive()
          .max(100)
          .optional()
          .default(50)
          .describe("Maximum number of notes to return"),
        category: z
          .enum(["call", "follow-up", "pricing", "general"])
          .optional()
          .describe("Filter notes by this category"),
        account: z.string().optional().describe("Filter notes by account name"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ limit, category, account }) => {
      if (!notesKV) {
        return {
          content: [{ type: "text", text: "Notes store is not available." }],
          isError: true,
        };
      }
      const notes: Array<{ key: string; title: string; account?: string; category?: string }> = [];
      // Workers KV list returns { keys, list_complete, cursor }. Each entry
      // has a `name` property (the full key). Handle it safely — keys is an
      // AsyncIterable, so use for await...of.
      const result = await notesKV.list({ prefix: NOTES_KEY_PREFIX });
      for await (const entry of result.keys ?? []) {
        const raw = await notesKV.get(entry.name);
        if (!raw) continue;
        try {
          const note = JSON.parse(raw) as {
            title?: string;
            account?: string;
            category?: string;
          };
          if ((!category || note.category === category) && (!account || note.account === account)) {
            notes.push({
              key: entry.name,
              title: note.title ?? "(untitled)",
              account: note.account,
              category: note.category,
            });
          }
        } catch {
          // skip unreadable entries
        }
        if (notes.length >= limit) break;
      }
      const text = `Found ${notes.length} note(s).`;
      return {
        content: [{ type: "text", text }],
        structuredContent: { notes, count: notes.length },
      };
    },
  );

  // get_note — read-only
  server.registerTool(
    "get_note",
    {
      description:
        "Get a note by its full key (the `note:{id}` key returned by create_note or list_notes). Returns the note's title, body, account and category.",
      inputSchema: z.object({
        noteId: z.string().min(1).describe("The full key of the note to read, e.g. 'note:1234567890-abcdef'"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ noteId }) => {
      if (!notesKV) {
        return {
          content: [{ type: "text", text: "Notes store is not available." }],
          isError: true,
        };
      }
      // Accept either a full key (note:xxx) or a bare id (xxx).
      const key = noteId.startsWith(NOTES_KEY_PREFIX) ? noteId : `${NOTES_KEY_PREFIX}${noteId}`;
      const raw = await notesKV.get(key);
      if (!raw) {
        return {
          content: [{ type: "text", text: `Note "${key}" not found.` }],
          isError: true,
        };
      }
      try {
        const note = JSON.parse(raw) as {
          id?: string;
          title?: string;
          body?: string;
          account?: string;
          category?: string;
          created_at?: number;
        };
        const text = `Note "${note.title ?? "(untitled)"}": ${note.body ?? ""}`;
        return {
          content: [{ type: "text", text }],
          structuredContent: { key, note },
        };
      } catch {
        return {
          content: [{ type: "text", text: `Note "${key}" could not be read.` }],
          isError: true,
        };
      }
    },
  );

  // create_note — write
  server.registerTool(
    "create_note",
    {
      description:
        "Create a new account note for a Stockroom sales rep. Include a title, body and optional account/category metadata. Returns the created note's key — pass it to get_note or delete_note.",
      inputSchema: z.object({
        title: z.string().min(1).max(200).describe("Note title"),
        body: z.string().min(1).max(5000).describe("Note body text"),
        account: z.string().optional().describe("Customer account name, e.g. 'Karachi Foods'"),
        category: z
          .enum(["call", "follow-up", "pricing", "general"])
          .optional()
          .describe("Note category"),
      }),
    },
    async ({ title, body, account, category }) => {
      if (!notesKV) {
        return {
          content: [{ type: "text", text: "Notes store is not available." }],
          isError: true,
        };
      }
      const noteId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const key = `${NOTES_KEY_PREFIX}${noteId}`;
      const note = { id: noteId, title, body, account, category, created_at: Date.now() };
      await notesKV.put(key, JSON.stringify(note));
      const text = `Note "${title}" created with key "${key}".`;
      return {
        content: [{ type: "text", text }],
        structuredContent: { key, note },
      };
    },
  );

  // delete_note — write, destructive
  server.registerTool(
    "delete_note",
    {
      description:
        "Delete a note by its full key (the `note:{id}` key returned by create_note or list_notes). This action cannot be undone.",
      inputSchema: z.object({
        noteId: z.string().min(1).describe("The full key of the note to delete, e.g. 'note:1234567890-abcdef'"),
      }),
      annotations: { destructiveHint: true },
    },
    async ({ noteId }) => {
      if (!notesKV) {
        return {
          content: [{ type: "text", text: "Notes store is not available." }],
          isError: true,
        };
      }
      const key = noteId.startsWith(NOTES_KEY_PREFIX) ? noteId : `${NOTES_KEY_PREFIX}${noteId}`;
      const existing = await notesKV.get(key);
      if (!existing) {
        return {
          content: [{ type: "text", text: `Note "${key}" not found.` }],
          isError: true,
        };
      }
      await notesKV.delete(key);
      const text = `Note "${key}" deleted.`;
      return {
        content: [{ type: "text", text }],
        structuredContent: { key, success: true },
      };
    },
  );

  return server;
}) as unknown as Parameters<typeof createMcpHandler>[0]);

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    notesKV = env.NOTES;
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      return handler(request, env, ctx);
    }
    return new Response("Not found", { status: 404 });
  },
};