// Free sample, free search, then the one-cent paid lookup.
// Without AGENTNATIVE_PAY=1 it stops at the 402 quote and pays nothing.
// The wallet key is read only from the EVM_PRIVATE_KEY environment variable.
const BASE = process.env.AGENTNATIVE_BASE || 'https://agentnative.dennery.ai';
const PAY_TO = '0x600bfa9f82c6dc072a841aa372110fe9d3a26ff3';
const USDC_BASE = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const NETWORK = 'eip155:8453';
const AMOUNT = '10000'; // USD 0.01 in USDC atomic units; nothing larger is ever signed
const json = async (path, init) => {
  const res = await fetch(BASE + path, init);
  return { res, body: await res.json() };
};

const sample = (await json('/v1/warehouse/sample/core-us-cpi')).body;
console.log('free sample:', sample.rows.length, 'rows, as of', sample.as_of, sample.source.source_url);

const found = (await json('/v1/datasets/discovered?q=cpi')).body;
console.log('free search:', found.datasets.slice(0, 3).map((d) => d.id).join(', '));

// One row by exact match is a point lookup: USD 0.01, and 3 more free within 24 hours.
const request = {
  dataset_id: 'core-us-cpi', top: 10, skip: 0,
  where: [{ field: 'series_id', op: 'eq', value: 'CUUR0000SA0' }, { field: 'date', op: 'eq', value: '2026-11-01' }],
  order_by: null, select: null, aggregate: null,
};
const post = (headers = {}) => fetch(BASE + '/v1/purchases/charge', {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(request),
});

const quote = await post();
if (quote.status !== 402) throw new Error(`expected a 402 quote, got ${quote.status}`);
const header = quote.headers.get('payment-required');
const offer = JSON.parse(Buffer.from(header, 'base64').toString('utf8'));
const accepts = offer.accepts.filter((a) => a.network === NETWORK && a.amount === AMOUNT
  && a.payTo.toLowerCase() === PAY_TO && a.asset.toLowerCase() === USDC_BASE);
if (!accepts.length) throw new Error('offer does not match the published address, refusing to sign');
console.log('402 quote:', accepts[0].amount, 'atomic USDC (6 decimals) to', accepts[0].payTo, 'on', NETWORK);

if (process.env.AGENTNATIVE_PAY !== '1') {
  console.log('Not paying. Fund a wallet, set EVM_PRIVATE_KEY and AGENTNATIVE_PAY=1 to buy this one-cent lookup.');
  process.exit(0);
}
const key = process.env.EVM_PRIVATE_KEY;
if (!key) throw new Error('set EVM_PRIVATE_KEY in the environment');

const { x402Client } = await import('@x402/core/client');
const { encodePaymentSignatureHeader } = await import('@x402/core/http');
const { ExactEvmScheme } = await import('@x402/evm/exact/client');
const { privateKeyToAccount } = await import('viem/accounts');
const client = new x402Client();
client.register(NETWORK, new ExactEvmScheme(privateKeyToAccount(key)));
const payment = await client.createPaymentPayload({ ...offer, accepts });
const paid = await post({ 'PAYMENT-SIGNATURE': encodePaymentSignatureHeader(payment) });
console.log('paid call:', paid.status);
console.log(JSON.stringify(await paid.json(), null, 2));
