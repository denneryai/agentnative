import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AgentNative, extractCitation } from '../agentnative.mjs';

const fx = (n) => JSON.parse(readFileSync(new URL(`../../fixtures/${n}.json`, import.meta.url)));
function client(name, calls = []) {
  const f = fx(name);
  return { calls, c: new AgentNative({ fetch: async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(f.body), { status: f.status, headers: f.headers });
  } }) };
}

test('listFeeds returns feeds with a list', async () => {
  const { c, calls } = client('live-list');
  const r = await c.listFeeds();
  assert.equal(r.ok, true);
  assert.ok(r.data.feeds.some((x) => x.id === 'usgs-earthquakes'));
  assert.ok(r.data.feeds.length >= 2);
  assert.equal(calls[0].url, 'https://agentnative.dennery.ai/v1/live');
  assert.match(calls[0].init.headers['user-agent'], /agentnative-client/);
});

test('getFeed carries source url and observed_at date', async () => {
  const { c, calls } = client('live-usgs');
  const r = await c.getFeed('usgs-earthquakes', { min_magnitude: 4 });
  assert.match(calls[0].url, /\/v1\/live\/usgs-earthquakes\?min_magnitude=4$/);
  assert.equal(r.source.url, 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php');
  assert.equal(r.asOf, fx('live-usgs').body.observed_at);
  assert.match(r.cite, /^Source: .*USGS.* \(as of 20\d\d-/);
});

test('current: asOf is the record date, not fetch time', async () => {
  const { c } = client('current-inflation');
  const r = await c.current('us-inflation');
  assert.equal(r.asOf, '2026-11-01');
  assert.match(r.source.url, /bls\.gov/);
  assert.ok(r.sources.length >= 1);
});

test('ask, findDatasets and sample are cited', async () => {
  for (const [name, call] of [['ask-cpi', (c) => c.ask('latest US CPI')], ['discovered-cpi', (c) => c.findDatasets('cpi')], ['sample-cpi', (c) => c.sample('core-us-cpi')]]) {
    const { c } = client(name);
    const r = await call(c);
    assert.ok(r.source?.url?.startsWith('https://'), name);
    assert.ok(r.asOf, name);
  }
});

test('402 returns payment instructions, never throws, makes no payment', async () => {
  const { c, calls } = client('query-402');
  const r = await c.query('core-us-cpi', { where: [{ field: 'series_id', op: 'eq', value: 'CUUR0000SA0' }], top: 10 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(r.ok, false);
  assert.equal(r.paymentRequired, true);
  assert.equal(r.error, null);
  assert.equal(r.payment.priceUsd, 0.01);
  assert.equal(r.payment.purchaseUrl, 'https://agentnative.dennery.ai/v1/purchases/charge');
  assert.equal(r.payment.purchaseBody.dataset_id, 'core-us-cpi');
  assert.match(r.payment.instructions, /USD 0\.01/);
  assert.match(r.payment.instructions, /download\.bls\.gov/);
  assert.equal(r.asOf, '2026-11-01');
  assert.ok(r.source.url.includes('bls.gov'));
});

test('payment URL falls back to the Link header', async () => {
  const c = new AgentNative({ fetch: async () => new Response('{"message":"pay"}', { status: 402, headers: { link: '<https://x.example/pay>; rel="payment"' } }) });
  const r = await c.query('d', { top: 1 });
  assert.equal(r.payment.purchaseUrl, 'https://x.example/pay');
  assert.equal(r.payment.priceUsd, null);
});

test('non-JSON and server errors are reported, not thrown', async () => {
  const c = new AgentNative({ fetch: async () => new Response('oops', { status: 502 }) });
  const r = await c.ask('x');
  assert.equal(r.ok, false);
  assert.equal(r.error, 'HTTP 502');
  assert.equal(r.source, null);
  assert.equal(r.cite, '');
});

test('extractCitation prefers record date over checked_at', () => {
  const r = extractCitation({ checked_at: '2026-12-11T00:00:00Z', as_of: '2026-11-01', source: { source_url: 'https://a.example' } });
  assert.equal(r.asOf, '2026-11-01');
  assert.equal(r.source.url, 'https://a.example');
});

test('the tests can fail: a client that drops the source is caught', async () => {
  const stripped = fx('live-usgs').body; delete stripped.source;
  assert.equal(extractCitation(stripped).source?.url?.includes('usgs.gov') ?? false, false);
});
