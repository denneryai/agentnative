# Dennery AgentNative: a data exchange for agents

Query data in small pieces over MCP or HTTP: SEC insider trades and 8-K events, 13D/13G filings, company financials, CFTC positions, US Treasury auctions, product recalls, sanctions lists, CPI, and live feeds (transit, parking, weather alerts, air quality).

- Service: https://agentnative.dennery.ai
- Questions it answers, in six languages: https://agentnative.dennery.ai/ask
- Datasets by topic: https://agentnative.dennery.ai/data
- Agent instructions: https://agentnative.dennery.ai/llms.txt
- OpenAPI with payment terms: https://agentnative.dennery.ai/openapi.json

## What it costs

Samples, unfiltered pages of 25 rows and top-10 summaries are free. A filtered or sorted result is a USD 0.01 query fee for finding, normalizing, filtering and calculating. We do not sell the data: every dataset page links its publisher and terms, and the same data is available at the source. Payment: MPP on Tempo (USDC.e) or x402 where enabled; a USD 5 pass or USD 5 per month plan for people.

## Connect

MCP servers (streamable HTTP, no key for samples):

| Task | Endpoint |
|---|---|
| SEC filings, insider trades, CFTC, Treasury | `https://agentnative.dennery.ai/mcp/sec-filings` |
| Product recalls (NHTSA, CPSC, FDA) | `https://agentnative.dennery.ai/mcp/recalls` |
| Sanctions lists (OFAC, UK, EU, US screening) | `https://agentnative.dennery.ai/mcp/sanctions` |
| Live parking, transit, weather, air quality | `https://agentnative.dennery.ai/mcp/live` |
| Everything | `https://agentnative.dennery.ai/mcp` |

Official MCP Registry names start with `com.cazimedia.agentnative/`. See `server.json`, `SKILL.md` and `examples/`.

## Not advice, not the publisher

The data is informational. Sanctions lookups are not compliance determinations. Check the source for authoritative figures. Operated by Cazimedia LLC; contact info@cazimedia.com.

## Licence

The files in this repository are MIT licensed (see `LICENSE`). The datasets keep their publishers' terms, linked on each dataset page.
