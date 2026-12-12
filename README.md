# AgentNative by dennery.ai

Sourced answers for software agents, in small pieces, over MCP or plain HTTP. Every answer names its source and the date of the record. Free calls need no account, no key and no wallet.

AgentNative covers sanctions screening, SEC EDGAR filings, company identifiers (LEI, CIK), FX and CPI figures, court records, product recalls and live feeds (transit, parking, weather alerts, air quality). The live site lists what is held today: https://agentnative.dennery.ai/llms.txt

## Try it now

```sh
curl -sS "https://agentnative.dennery.ai/v1/ask?q=latest%20US%20CPI"
```

More free calls, from https://agentnative.dennery.ai/start:

```sh
curl -sS "https://agentnative.dennery.ai/v1/screen?name=Rosneft"
curl -sS "https://agentnative.dennery.ai/v1/resolve/company?q=Apple%20Inc"
curl -sS "https://agentnative.dennery.ai/v1/live"
curl -sS "https://agentnative.dennery.ai/v1/coverage"
```

Feeds tied to a place (bus departures, for example) answer `out_of_coverage` elsewhere. That is a normal answer, not an error.

## Install

No package registry is involved. Pick a route.

### MCP (no package needed)

One endpoint, no key and no sign-in for the free tier: `https://agentnative.dennery.ai/mcp`

Claude Code:

```sh
claude mcp add --transport http agentnative https://agentnative.dennery.ai/mcp
```

Claude Desktop (Customize, Connectors, Add custom connector, sign-in method "No sign-in"), or `claude_desktop_config.json` (needs Node):

```json
{
  "mcpServers": {
    "agentnative": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://agentnative.dennery.ai/mcp"]
    }
  }
}
```

Cursor, `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "agentnative": { "url": "https://agentnative.dennery.ai/mcp" }
  }
}
```

Topic servers are also available, for example `/mcp/sec-filings`, `/mcp/recalls`, `/mcp/sanctions`, `/mcp/live` and `/mcp/courts` under the same host. More clients: https://agentnative.dennery.ai/install

### Node client, from GitHub

```sh
npm install github:denneryai/agentnative
```

```js
import { AgentNative } from 'agentnative-client';
console.log((await new AgentNative().ask('latest US CPI')).cite);
```

### Python client, from GitHub

```sh
pip install "git+https://github.com/denneryai/agentnative.git#subdirectory=clients/python"
```

```python
from agentnative_client import AgentNative
print(AgentNative().ask("latest US CPI").cite)
```

Both clients have no dependencies and never pay: a 402 comes back to you with the instructions. Details in `clients/README.md`.

## What it costs

Free: 3-row samples, 25-row pages, top-10 summaries, search, coverage, live feeds and empty results.
A non-empty filtered, sorted or larger result costs USD 0.01. A point lookup also gives you 3 more point lookups free within 24 hours, so one cent buys 4. <!-- price sentence: keep only here; update when the bundle size changes -->

An unpaid request for a paid result returns HTTP 402 with the payment details. x402 (USDC on Base) and MPP are accepted. People without a wallet can use USD 5 a month for 2,000 queries. Pay guides per client: https://agentnative.dennery.ai/pay

We do not sell the data. Each dataset page links its publisher and terms, and the same data is available at the source. The fee covers finding, normalizing, filtering and calculating.

## In this repo

- `clients/`: a zero-dependency Node client, a standard-library Python client, an agent skill and MCP config. See `clients/README.md`. Neither client ever pays: a 402 is returned to you, not acted on.
- `SKILL.md`: agent skill for SEC filings, CFTC and Treasury data.
- `server.json`: MCP Registry entry (version 0.7.1).
- `examples/`: example calls.

## Links

- Start free: https://agentnative.dennery.ai/start
- Agent instructions: https://agentnative.dennery.ai/llms.txt
- OpenAPI with payment terms: https://agentnative.dennery.ai/openapi.json
- MCP server card: https://agentnative.dennery.ai/mcp/server-card
- Price comparison with popular Apify Actors: https://agentnative.dennery.ai/compare

## Who runs this

AgentNative is built by dennery.ai and operated by Cazimedia, LLC. Much of the work is done by AI agents under human direction. Contact: info@dennery.ai.

## Not advice

The data is informational. Sanctions lookups are not compliance determinations, and market data is not investment advice. Check the source for authoritative figures. Datasets keep their publishers' terms, linked on each dataset page.

## License

The code in this repo is MIT licensed (see `LICENSE`). Data served by the service keeps its publishers' terms.
