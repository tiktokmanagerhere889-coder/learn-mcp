import { env } from "cloudflare:test";
import { describe, it, expect } from "vitest";

// Minimal MCP JSON-RPC helpers. Each call is a fresh HTTP request, so the
// server must not keep any per-request state in module scope.
async function mcpCall(method: string, params: unknown, id: number) {
  const res = await fetch("http://localhost/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  return res.json() as Promise<{ result?: { content?: { type: string; text: string }[] } }>;
}

describe("stateless concurrency", () => {
  it("keeps 20 concurrent greet calls independent", async () => {
    const names = Array.from({ length: 20 }, (_, i) => `user-${i}`);
    const results = await Promise.all(
      names.map((name, i) =>
        mcpCall("tools/call", { name: "greet", arguments: { name } }, i + 1),
      ),
    );
    for (let i = 0; i < names.length; i++) {
      const text = results[i].result?.content?.[0]?.text ?? "";
      expect(text).toContain(names[i]);
      // Guard against cross-talk: no response should contain another name.
      for (let j = 0; j < names.length; j++) {
        if (j !== i) expect(text).not.toContain(names[j]);
      }
    }
  });
});
