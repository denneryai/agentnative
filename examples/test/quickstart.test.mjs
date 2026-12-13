// Offline test: runs both quickstart scripts against a local stub that replays recorded fixtures.
// The paid step is exercised against the stub only; no real payment is ever made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const fx = (n) => JSON.parse(readFileSync(here(`../../clients/fixtures/${n}.json`), 'utf8'));
const charge = fx('charge-402');
const seen = { signatures: [] };

const server = http.createServer((req, res) => {
  const send = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)); };
  if (req.url.startsWith('/v1/warehouse/sample/')) return send(200, fx('sample-cpi').body);
  if (req.url.startsWith('/v1/datasets/discovered')) return send(200, fx('discovered-cpi').body);
  if (req.method === 'POST' && req.url === '/v1/purchases/charge') {
    req.resume();
    const sig = req.headers['payment-signature'];
    if (!sig) return send(402, charge.body, { 'payment-required': charge.headers['payment-required'] });
    seen.signatures.push(JSON.parse(Buffer.from(sig, 'base64').toString('utf8')));
    return send(200, { stub: 'paid reply from the test stub' });
  }
  send(404, {});
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const env = { ...process.env, AGENTNATIVE_BASE: base, EVM_PRIVATE_KEY: '', AGENTNATIVE_PAY: '' };
const scripts = [['node', [here('../node/quickstart.mjs')]], ['python3', ['-I', here('../python/quickstart.py')]]];

for (const [cmd, args] of scripts) {
  test(`${cmd}: free steps and the 402 quote, nothing paid`, async () => {
    const { stdout } = await run(cmd, args, { env });
    assert.match(stdout, /free sample: \d+ rows/);
    assert.match(stdout, /free search: core-us-cpi/);
    assert.match(stdout, /402 quote: 10000 atomic USDC/);
    assert.match(stdout, /Not paying/);
  });
}

test('node: refuses to pay without a key in the environment', async () => {
  await assert.rejects(run('node', scripts[0][1], { env: { ...env, AGENTNATIVE_PAY: '1' } }), /EVM_PRIVATE_KEY/);
});

test('node: signs and retries against the stub when deps are installed', { skip: !existsSync(here('../node/node_modules/@x402')) }, async () => {
  const throwaway = '0x' + '11'.repeat(32); // test-only key, controls no funds
  const { stdout } = await run('node', scripts[0][1], { env: { ...env, AGENTNATIVE_PAY: '1', EVM_PRIVATE_KEY: throwaway } });
  assert.match(stdout, /paid call: 200/);
  assert.equal(seen.signatures.length, 1);
  assert.equal(seen.signatures[0].accepted.payTo.toLowerCase(), '0x600bfa9f82c6dc072a841aa372110fe9d3a26ff3');
});

const pyx = process.env.PYTHON_X402; // path to a python with x402[evm] installed
test('python: signs only the checked offer and retries against the stub', { skip: !pyx }, async () => {
  const throwaway = '0x' + '11'.repeat(32);
  const before = seen.signatures.length;
  const { stdout } = await run(pyx, ['-I', here('../python/quickstart.py')], { env: { ...env, AGENTNATIVE_PAY: '1', EVM_PRIVATE_KEY: throwaway } });
  assert.match(stdout, /paid call: 200/);
  assert.equal(seen.signatures.length, before + 1);
  const accepted = seen.signatures.at(-1).accepted;
  assert.equal(accepted.payTo.toLowerCase(), '0x600bfa9f82c6dc072a841aa372110fe9d3a26ff3');
  assert.equal(accepted.amount, '10000');
});

test('script source never contains a key literal', () => {
  for (const f of ['../node/quickstart.mjs', '../python/quickstart.py']) {
    assert.doesNotMatch(readFileSync(here(f), 'utf8'), /0x[0-9a-fA-F]{64}/);
  }
});

test.after(() => server.close());
