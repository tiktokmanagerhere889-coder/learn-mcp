# Step 01: Readiness Check — notes

## Live MCP endpoint

https://learn-mcp-step-01.hassankhan-2007-26.workers.dev/mcp

## Concurrency verification result

All 20 concurrent `greet` calls with distinct names completed successfully — every response returned the exact matching name without mixing anything up. The stateless handler (`createMcpHandler` factory per request, no shared McpServer across requests) ensures isolation between concurrent requests.

## Client verification (Claude & ChatGPT)

### Claude (claude.png)

Connected https://learn-mcp-step-01.hassankhan-2007-26.workers.dev/mcp as a custom connector and successfully called the `greet` tool. Response: `"Hello, Hassan! Welcome to Stockroom."`

### ChatGPT (chatgpt.png)

Attempted to register the custom connector on ChatGPT Free plan, which returned OpenAI's service message: `"A service needed to create the app is temporarily unavailable. Try again shortly."`

## File layout (all inside `step-01-hello-world/`)

```
├── package.json
├── tsconfig.json
├── wrangler.toml
├── .dev.vars.example
├── src/index.ts       (stateless handler + greet + get_time tools)
├── test/concurrency.test.ts
├── vitest.config.ts
├── worker-configuration.d.ts
├── README.md          (bootcamp-owned, untouched)
├── claude.png         (live test in Claude — greeted Hassan successfully)
└── chatgpt.png        (ChatGPT Free registration; OpenAI service message)
```

NOTES.md           (this file)

## Running and testing locally

```bash
# Install
npm install

# Type-check
npm run typecheck

# Run the Vitest concurrency test (requires Cloudflare workerd)
npm test
```

To test locally against your own Worker:

```bash
npx wrangler dev      # starts at http://localhost:8787/mcp
```

Use the [MCP Inspector](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector) at `http://localhost:8787/mcp` to interactively call tools.

## Deploying

```bash
npx wrangler login   # first time only
npx wrangler deploy   # publishes to your Cloudflare workers.dev URL
```

The deployed URL format is:
`https://<your-worker-name>.workers.dev/mcp`

## File layout (all inside `step-01-hello-world/`)

```
├── package.json
├── tsconfig.json
├── wrangler.toml
├── .dev.vars.example
├── src/index.ts       (stateless handler + greet + get_time tools)
├── test/concurrency.test.ts
├── vitest.config.ts
├── worker-configuration.d.ts
├── README.md          (bootcamp-owned, untouched)
└── NOTES.md           (this file)
```

## Tool design

- `greet` — required `name: string`, returns a friendly greeting; `readOnlyHint: true`
- `get_time` — optional `timezone?: string` (IANA), returns current time in that zone; `readOnlyHint: true`

Zod schemas validate inputs; structuredContent returned alongside short text summary.
