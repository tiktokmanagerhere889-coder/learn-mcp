https://learn-mcp-step-02.hassankhan-2007-26.workers.dev/mcp

# Step 02: Designing Good Tools — notes

## Live MCP endpoint

https://learn-mcp-step-02.hassankhan-2007-26.workers.dev/mcp

## Client verification (Claude & ChatGPT)

### Claude (`claude.png`)

Connected https://learn-mcp-step-02.hassankhan-2007-26.workers.dev/mcp as a custom connector and tested Stockroom's "Karachi Foods" note prompt. Verified `list_notes` works after fixing the KV listing/typing issue (Workers KV `list()` returns `{ keys, list_complete, cursor }` with `keys` as an `AsyncIterable`, not an array — handled with `for await...of`). Confirmed the saved note appears in the list without creating a duplicate.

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

## Deploying

```bash
npx wrangler login   # first time only
npx wrangler deploy   # publishes to https://learn-mcp-step-02.hassankhan-2007-26.workers.dev
```

## KV namespace

The `NOTES` KV namespace is bound in `wrangler.toml` (id `33b04b64bad04ce89036707cb7af078d`). Notes are stored under keys prefixed with `note:`.

Why memory would fail in production: Cloudflare runs many copies of your Worker across the edge, and any instance can serve any request. Anything kept in a module-level variable vanishes between requests and isn't shared across instances. Workers KV is a shared key-value store every copy can read, so the notes survive between calls. KV is eventually consistent (a change can take up to a minute to reach other regions), which is fine for notes; business data moves to Postgres in step 5.

## How Claude and ChatGPT use annotations

`readOnlyHint: true` marks a tool as read-only (safe, no side effects). Hosts can call these without a confirmation prompt. Applied to `list_notes` and `get_note`.

`destructiveHint: true` marks a tool as destructive (hard to reverse). Hosts use this to require explicit user confirmation before calling. Applied to `delete_note`.

`create_note` has neither annotation — it writes data but is not destructive.

## Tool design

| Tool | Operation | Schema highlights | Annotation |
|------|-----------|-------------------|------------|
| `list_notes` | Read | `limit` (1–100, default 50), optional `category` enum, optional `account` | `readOnlyHint: true` |
| `get_note` | Read | `noteId` (full `note:{id}` key, or bare id) | `readOnlyHint: true` |
| `create_note` | Write | `title` (1–200), `body` (1–5000), optional `account`, optional `category` enum | none |
| `delete_note` | Write | `noteId` (full key) | `destructiveHint: true` |

All return structured content alongside a short text summary. Errors are returned as recoverable `isError: true` messages, never thrown.

## File layout (all inside `step-02-tool-design/`)

```
├── package.json
├── tsconfig.json
├── wrangler.toml        (name learn-mcp-step-02, KV binding NOTES)
├── .dev.vars.example
├── src/
│   └── index.ts         (stateless handler + 4 notes tools + KV)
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