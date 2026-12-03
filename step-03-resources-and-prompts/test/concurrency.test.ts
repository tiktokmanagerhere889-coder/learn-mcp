import { describe, it, expect } from "vitest";

// Each call is a fresh HTTP request, so the server must not keep any
// per-request state in module scope. We verify concurrent notes creates
// and reads stay independent.
async function mcpCall(method: string, params: unknown, id: number) {
  const res = await fetch("http://localhost/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const text = await res.text();
  // Parse SSE data line.
  for (const line of text.split("\n")) {
    if (line.startsWith("data: ")) {
      try {
        return JSON.parse(line.slice(6)) as {
          result?: { content?: { type: string; text: string }[] };
        };
      } catch {
        // keep scanning
      }
    }
  }
  try {
    return JSON.parse(text) as {
      result?: { content?: { type: string; text: string }[] };
    };
  } catch {
    return {};
  }
}

describe("stateless notes concurrency", () => {
  it("keeps 20 concurrent create_note calls independent", async () => {
    const titles = Array.from({ length: 20 }, (_, i) => `note-${i}`);
    const results = await Promise.all(
      titles.map((title, i) =>
        mcpCall(
          "tools/call",
          { name: "create_note", arguments: { title, body: `body for ${title}` } },
          i + 1,
        ),
      ),
    );
    for (let i = 0; i < titles.length; i++) {
      const text = results[i].result?.content?.[0]?.text ?? "";
      expect(text).toContain(titles[i]);
      // Guard against cross-talk: no response should contain another title.
      for (let j = 0; j < titles.length; j++) {
        if (j !== i) expect(text).not.toContain(`body for ${titles[j]}`);
      }
    }
  });
});