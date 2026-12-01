const LIVE_URL = "https://learn-mcp-step-02.hassankhan-2007-26.workers.dev/mcp";

async function mcpCall(method, params, id) {
  const res = await fetch(LIVE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const text = await res.text();
  for (const line of text.split("\n")) {
    if (line.startsWith("data: ")) {
      try { return JSON.parse(line.slice(6)); } catch {}
    }
  }
  try { return JSON.parse(text); } catch { return { error: "no data", raw: text.slice(0, 200) }; }
}

(async () => {
  // 1. list_notes (empty)
  const r1 = await mcpCall("tools/call", { name: "list_notes", arguments: {} }, 1);
  console.log("1. list_notes:", JSON.stringify(r1));

  // 2. create_note
  const r2 = await mcpCall("tools/call", { name: "create_note", arguments: { title: "Karachi Foods price list", body: "Called Ali at Karachi Foods, wants a price list on Friday.", account: "Karachi Foods", category: "call" } }, 2);
  console.log("2. create_note:", JSON.stringify(r2));
  const noteKey = r2.result?.structuredContent?.key;

  // 3. get_note
  const r3 = noteKey ? await mcpCall("tools/call", { name: "get_note", arguments: { noteId: noteKey } }, 3) : { error: "no key" };
  console.log("3. get_note:", JSON.stringify(r3));

  // 4. delete_note
  const r4 = noteKey ? await mcpCall("tools/call", { name: "delete_note", arguments: { noteId: noteKey } }, 4) : { error: "no key" };
  console.log("4. delete_note:", JSON.stringify(r4));

  // 5. list_notes (should be empty again)
  const r5 = await mcpCall("tools/call", { name: "list_notes", arguments: {} }, 5);
  console.log("5. list_notes (after delete):", JSON.stringify(r5));
})();
