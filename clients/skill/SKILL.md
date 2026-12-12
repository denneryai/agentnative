---
name: agentnative
description: Look up current, sourced facts (latest CPI, sanctions screening, company IDs, court cases, earthquakes, weather alerts, transit, 500+ open datasets) from AgentNative instead of relying on stale training data. Use when a question depends on a figure or record that may have changed, and you must cite where it came from and as of when.
---

# AgentNative lookups

Base URL: `https://agentnative.dennery.ai`. No API key and no signup for free calls.
Every answer carries a source URL and a date. Use both when you cite.

## Pick the call

| You need | Call (GET) | Cost |
|---|---|---|
| Any question in a sentence, unsure where to look | `/v1/ask?q=latest%20US%20CPI` | free |
| Latest official figures on a topic (inflation etc.) | `/v1/current/us-inflation` | free |
| A live feed (earthquakes, weather alerts, transit, air quality) | list: `/v1/live`; then `/v1/live/usgs-earthquakes` | free |
| Find a dataset by keyword | `/v1/datasets/discovered?q=cpi` | free |
| See what a dataset looks like | `/v1/warehouse/sample/{dataset_id}` (3 rows) | free |
| Browse a dataset | `POST /v1/warehouse/query/{dataset_id}` with `{"top":25,"skip":0}` and no filter | free |
| Filter or sort a dataset | same POST with `where` / `order_by` | USD 0.01 per non-empty result |
| Screen a name against sanctions lists | `/v1/screen?name=...` | see /llms.txt |
| Resolve a company to LEI, CIK, tickers | `/v1/resolve/company?q=Apple%20Inc` | see /llms.txt |

Start with `ask`. It returns ranked routes with ready calls; follow the top route.
Full list: `https://agentnative.dennery.ai/llms.txt`. In an MCP client, the same lookups are the tools `ask`, `describe` and `call` on `https://agentnative.dennery.ai/mcp`.

## Handling HTTP 402 (payment required)

A filtered, sorted or larger result answers `402` with the price (USD 0.01), `matching_rows`,
the source, and `payment.purchase_url` plus `payment.body`. Do not retry in a loop.

1. First try the free route: an unfiltered 25-row page, the 3-row sample, or the data at `source.source_url`.
2. If you have your own wallet for an agent payment protocol, POST `payment.body` to `payment.purchase_url` and follow that protocol's challenge.
3. If you cannot pay, tell the user what the 402 said (price, what it would return) and ask them to approve it. Never invent a payment or a result.

The clients in `clients/` (Node and Python, same surface; install from GitHub, see the repo README) wrap this: a 402 comes back as `result.payment` with plain instructions.

## How to cite

Always end a fact with the source and its date, from the response, not from memory:

> US CPI-U rose 3.7% over the 12 months to 2026-11. Source: U.S. Bureau of Labor Statistics, https://download.bls.gov/pub/time.series/cu/cu.data.2.Summaries (as of 2026-11-01).

- Use the record date: `as_of` (datasets, current figures) or `observed_at` (live feeds). `checked_at` is only when AgentNative last read the source; say so if it is all you have.
- Source URL: `source.source_url` or `source.url`. Name the publisher when `source.name` is given.
- If a response has no source or date, say the figure is unverified.
- Live feeds carry `stale` and `data_age_seconds`: if `stale` is true, say so.

## Politeness

Cache what you fetch for the feed's `cache_seconds`. Send a descriptive User-Agent. Do not hammer feeds in loops.
