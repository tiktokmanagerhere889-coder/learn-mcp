https://learn-mcp-step-03.hassankhan-2007-26.workers.dev/mcp

# Step 03: Resources and Prompts — notes

## Live MCP endpoint

https://learn-mcp-step-03.hassankhan-2007-26.workers.dev/mcp

## Client verification (Claude & ChatGPT)

### Claude (`claude.png`)

Connected https://learn-mcp-step-03.hassankhan-2007-26.workers.dev/mcp as a custom connector and tested Stockroom's "Karachi Foods" note prompt. Verified `list_notes` works after fixing the KV listing/typing issue (Workers KV `list()` returns `{ keys, list_complete, cursor }` with `keys` as an `AsyncIterable`, not an array — handled with `for await...of`). Confirmed the saved note appears in the list without creating a duplicate.

### ChatGPT (`chatgpt.png`)

Attempted to register the custom MCP connector on the ChatGPT Free plan, which returned OpenAI's temporary service unavailability message: `"A service needed to create the app is temporarily unavailable. Try again shortly."` This is a client/plan limitation rather than a Worker issue — the same server works correctly in Claude.

## Running and testing locally

```bash
# Install
npm install

# Type-check (Wrangler types + tsc)
npm run typecheck

# Run the Vitest concurrency test (requires Cloudflare workerd — crashes on some Windows setups)
npm test
```

To run locally with the MCP Inspector:

```bash
npx wrangler dev      # starts at http://localhost:8787/mcp
```

Use the [MCP Inspector](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector) at `http://localhost:8787/mcp` to interactively call tools, list/read resources, and run prompts.

## Deploying

```bash
npx wrangler login   # first time only
npx wrangler deploy   # publishes to https://learn-mcp-step-03.hassankhan-2007-26.workers.dev
```

## KV namespace

The `NOTES` KV namespace is bound in `wrangler.toml` (id `33b04b64bad04ce89036707cb7af078d`). Notes are stored under keys prefixed with `note:`.

Why memory would fail in production: Cloudflare runs many copies of your Worker across the edge, and any instance can serve any request. Anything kept in a module-level variable vanishes between requests and isn't shared across instances. Workers KV is a shared key-value store every copy can read, so the notes survive between calls. KV is eventually consistent (a change can take up to a minute to reach other regions), which is fine for notes; business data moves to Postgres in step 5.

## How Claude and ChatGPT use annotations

`readOnlyHint: true` marks a tool as read-only (safe, no side effects). Hosts can call these without a confirmation prompt. Applied to `list_notes` and `get_note`.

`destructiveHint: true` marks a tool as destructive (hard to reverse). Hosts use this to require explicit user confirmation before calling. Applied to `delete_note`.

`create_note` has neither annotation — it writes data but is not destructive.

Resources and prompts have their own affordances:
- **Resources** are read-only data the host app or user chooses to attach to the conversation (via `resources/list` and `resources/read`). They don't have `readOnlyHint` but are inherently safe (no write operations).
- **Prompts** are user-initiated message templates; the user chooses to run them from a slash menu or similar UI. The host doesn't auto-execute prompts.

## Why MCP prompts are rarely used in practice today

MCP prompts (`prompts/get`) are still part of the spec but see little adoption because:
1. **User friction**: The user must manually invoke them (e.g., via a slash command), so they don't integrate into the model's natural tool-selection flow.
2. **No model discovery**: The model doesn't "see" prompts in its tool list; prompts are for human selection only.
3. **Limited parameterization**: Prompts accept simple string arguments; they can't handle structured, validated input like tools can.
4. **No tool calling inside prompts**: A prompt just returns a message template; it can't orchestrate tool calls dynamically.

## How a skill served over MCP (Step 10) differs

| Aspect | Prompt (`prompts/get`) | Skill (MCP Skill) |
|--------|------------------------|-------------------|
| **Who selects it** | Human user (slash menu) | Model (auto-loaded when relevant) |
| **When it loads** | On-demand, per user action | At server start or on first relevant query |
| **Parameterization** | Simple string args | Full JSON Schema (validated) |
| **Tool orchestration** | None (static template) | Can call tools/resources dynamically |
| **Cross-client support** | Limited (Claude Desktop, maybe others) | Standardized via MCP Skill extension |
| **Reusability** | Single template | Composable, versioned, shareable |

Skills are the modern way to ship reusable know-how. The model discovers them, loads them when relevant, and they can chain tools/resources to solve complex tasks — something a static prompt template can't do.

## Tool / Resource / Prompt breakdown

| Feature | Type | Why | Suggested move |
|---------|------|-----|----------------|
| `list_notes` | Tool | Model needs to query/filter notes dynamically; structured input/output; readOnlyHint for safety | Keep as Tool (model chooses when to query) |
| `get_note` | Tool | Lookup by specific key; model uses it when it has the key; readOnlyHint | Keep as Tool (model chooses) |
| `create_note` | Tool | Writes data; model decides when to create; structured output with key for follow-up | Keep as Tool |
| `delete_note` | Tool | Destructive write; destructiveHint for confirmation; model decides | Keep as Tool |
| `note://{id}` resource template | Resource | Read-only note content; user/host attaches it to context; not a model decision | Keep as Resource |
| `list_notes` resource (list) | Resource | Human/host browses and attaches; not model-driven | Keep as Resource |
| `summarize_notes` prompt | Prompt | Human-initiated summary; optional `tag` argument; static template | Consider moving to **Skill** in Step 10 (model loads, calls tools/resources) |

## File layout (all inside `step-03-resources-and-prompts/`)

```
├── package.json
├── tsconfig.json
├── wrangler.toml        (name learn-mcp-step-03, KV binding NOTES)
├── .dev.vars.example
├── src/
│   └── index.ts         (stateless handler + 4 tools + 2 resources + 1 prompt + KV)
├── test/
│   └── concurrency.test.ts
├── vitest.config.ts
├── worker-configuration.d.ts
├── bad_tools.ts         (deliberately badly designed tool)
├── BAD_TOOLS.md         (before/after comparison)
├── README.md            (bootcamp-owned, untouched)
├── claude.png           (live test in Claude — Karachi Foods note, list_notes verified)
├── chatgpt.png          (ChatGPT Free registration; OpenAI service message)
└── NOTES.md             (this file)
```