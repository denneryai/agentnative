# Contributing

Bug reports and fixes for the clients, skill and examples are welcome. Open an issue first for anything larger than a small fix.

- Keep the clients dependency-free (Node 18+, Python 3.9+ standard library).
- Clients must never pay on their own: a 402 is returned to the caller.
- Run the recorded-fixture tests before sending a change: `cd clients/node && npm test` and `cd clients/python && PYTHONPATH=. python3 -m unittest tests.test_unit`.
- Live tests (`AGENTNATIVE_LIVE=1`) send a few free requests; run them sparingly.
- Do not commit keys, tokens or wallet details.

Requests for new data sources or capabilities: info@dennery.ai.
