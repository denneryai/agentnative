// One polite live smoke: five free requests to agentnative.dennery.ai. Run with AGENTNATIVE_LIVE=1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AgentNative } from '../agentnative.mjs';

const live = process.env.AGENTNATIVE_LIVE === '1';
test('live smoke: free calls are cited, filtered query returns 402 instructions', { skip: !live, timeout: 90000 }, async () => {
  const c = new AgentNative({ userAgent: 'agentnative-client-js-smoke/0.1.0' });
  const feeds = await c.listFeeds();
  assert.ok(feeds.ok && feeds.data.feeds.length > 0);
  const quakes = await c.getFeed('usgs-earthquakes');
  assert.ok(quakes.ok && quakes.source?.url && quakes.asOf);
  const ask = await c.ask('latest US CPI');
  assert.ok(ask.ok && ask.source?.url && ask.asOf);
  const cur = await c.sample('core-us-cpi');
  assert.ok(cur.ok && cur.source?.url && cur.asOf);
  const paid = await c.query('core-us-cpi', { where: [{ field: 'series_id', op: 'eq', value: 'CUUR0000SA0' }], top: 10 });
  assert.equal(paid.status, 402);
  assert.ok(paid.payment.purchaseUrl.startsWith('https://'));
  assert.equal(paid.payment.priceUsd, 0.01);
});
