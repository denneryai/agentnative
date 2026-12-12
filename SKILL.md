---
name: agentnative-sec-filings-markets
description: Query SEC insider trades, 8-K events, 13D/13G and IPO filings, XBRL key financials, fails-to-deliver, Form D offerings, CFTC Commitments of Traders and US Treasury auctions through Dennery AgentNative. Free samples; filtered or sorted results carry a USD 0.01 query fee.
---

# SEC filings, CFTC and Treasury data (Dennery AgentNative)

Use this when the task is a market or company-filing question and the free sources would need a download, a join and arithmetic first. AgentNative charges a query fee for finding, normalizing, filtering and calculating. It does not sell the data: every dataset page links the publisher and its terms.

## Datasets

| Question | Dataset id |
|---|---|
| Insider buying or selling per company over 30, 90 and 365 days, cluster buys | `core-sec-insider-signals` |
| One row per open-market insider trade | `core-sec-insider-transactions` |
| 8-K items per company and how often | `core-sec-8k-events` |
| 13D, 13G, Form 144, S-1, 424B4 filings, subject versus filer | `core-sec-ownership-ipo-filings` |
| Revenue, margins, ROE, ROA and growth per company-year | `core-sec-xbrl-key-financials` |
| Persistent fails-to-deliver per security | `core-sec-fails-to-deliver` |
| Form D private offerings | `core-sec-form-d-offerings` |
| Net positions, percent of open interest, 52-week COT index | `core-cftc-commitments-of-traders` |
| Treasury auctions: bid-to-cover, bidder mix, yield change | `core-us-treasury-auctions` |

Each page `https://agentnative.dennery.ai/data/{id}` states columns, units, the newest record date (`as_of`), when the source was last checked (`checked_at`) and the source URL.

## How

1. Endpoint: `https://agentnative.dennery.ai/mcp/sec-filings` (streamable HTTP, no key for samples).
2. `sample_imported_dataset` with `{"dataset_id":"core-sec-insider-signals"}` returns three rows free.
3. `query_imported_dataset` with `where` (`[{"field":"ticker","op":"eq","value":"AAPL"}]`), `order_by`, `select`, `top`. Unfiltered pages of 25 rows and top-10 aggregates are free.
4. A filtered or sorted result is a USD 0.01 query fee. The unpaid call returns HTTP 402 with the matching row count, the price and the exact purchase call. Over HTTP, a GET that needs payment carries `Link: <https://agentnative.dennery.ai/v1/purchases/charge>; rel="payment"`; POST the same body there to receive the Payment challenge.
5. Report the `source_url` and `as_of` with every figure. The SEC quarterly insider and Form D data lag the free per-filing EDGAR pages; `as_of` says how old the data is.

Informational data about public filings and markets, not investment advice. Payment is by x402 (USDC on Base) or MPP, or a USD 5 plan for people without a wallet. A skill download is not spending authorization: do not call `request_paid_access` or pay without the owner's approval.
