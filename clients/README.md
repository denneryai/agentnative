# AgentNative distribution kit

First-use helpers for agent builders. Free calls need no key and no wallet.

- `node/agentnative.mjs`: single-file ESM client, Node 18+, JSDoc types, zero dependencies.
- `python/agentnative_client/`: same surface, Python 3.9+, standard library only.
- `skill/SKILL.md`: agent skill (Claude Code and other skill-aware agents): which lookup to call, how to cite.
- `mcp/mcp-config.md`: copy-paste MCP config for Claude Code, Claude Desktop, Cursor.
- `fixtures/`: recorded responses (2026-12-11) used by both test suites.

## Use

```js
import { AgentNative } from './agentnative.mjs';
const an = new AgentNative();
const r = await an.ask('latest US CPI');
console.log(r.cite);          // Source: ..., https://... (as of 2026-11-01)
const q = await an.query('core-us-cpi', { where: [{ field: 'series_id', op: 'eq', value: 'CUUR0000SA0' }], top: 10 });
if (q.paymentRequired) console.log(q.payment.instructions, q.payment.purchaseUrl, q.payment.purchaseBody);
```

```python
from agentnative_client import AgentNative
an = AgentNative()
r = an.get_feed("usgs-earthquakes"); print(r.cite)
q = an.query("core-us-cpi", where=[{"field": "series_id", "op": "eq", "value": "CUUR0000SA0"}], top=10)
if q.payment_required: print(q.payment.instructions)
```

Methods (both clients): list feeds, get feed, ask, current, find datasets, sample, page (free), query (filtered is USD 0.01).
Every result carries `source`, `sources`, `asOf` (record date, not fetch time) and a ready `cite` line. A 402 is returned, never thrown and never paid.

## Tests

```sh
cd node && npm test                      # recorded fixtures
cd python && PYTHONPATH=. python3 -m unittest tests.test_unit
AGENTNATIVE_LIVE=1 npm run test:live     # 5 free requests to agentnative.dennery.ai
AGENTNATIVE_LIVE=1 PYTHONPATH=. python3 -m unittest tests.test_live
```
