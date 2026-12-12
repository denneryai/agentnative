// agentnative-client: minimal zero-dependency client for https://agentnative.dennery.ai
// Node 18+ (global fetch). No wallet code and no secrets: a 402 answer is returned
// as clear payment instructions for you or your agent's wallet to act on.

/**
 * @typedef {{ name: string | null, url: string }} Source
 * @typedef {{
 *   priceUsd: number | null,
 *   purchaseUrl: string | null,
 *   purchaseBody: object | null,
 *   paymentLink: string | null,
 *   message: string,
 *   instructions: string
 * }} PaymentInstructions
 * @typedef {{
 *   ok: boolean,
 *   status: number,
 *   paymentRequired: boolean,
 *   data: any,
 *   source: Source | null,
 *   sources: Source[],
 *   asOf: string | null,
 *   cite: string,
 *   payment: PaymentInstructions | null,
 *   error: string | null
 * }} Result
 * @typedef {{ baseUrl?: string, fetch?: typeof fetch, userAgent?: string, timeoutMs?: number }} ClientOptions
 * @typedef {{ field: string, op: string, value: any }} Filter
 * @typedef {{ where?: Filter[], order_by?: any, select?: string[], top?: number, skip?: number }} QueryBody
 */

export const DEFAULT_BASE_URL = 'https://agentnative.dennery.ai';

/** Walk a response and collect every {name,url} source and the best as-of date. */
function walk(node, out, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return;
  if (Array.isArray(node)) {
    for (const v of node.slice(0, 50)) walk(v, out, depth + 1);
    return;
  }
  const s = node.source ?? node.provenance;
  if (s && typeof s === 'object' && !Array.isArray(s)) {
    const url = s.source_url ?? s.url;
    if (typeof url === 'string') out.sources.push({ name: s.name ?? null, url });
  }
  if (typeof node.source_url === 'string') out.sources.push({ name: null, url: node.source_url });
  for (const k of ['as_of', 'observed_at', 'latest_record_date', 'checked_at']) {
    if (typeof node[k] === 'string') out.dates[k] ??= node[k];
  }
  for (const v of Object.values(node)) walk(v, out, depth + 1);
}

/**
 * Extract source(s) and the as-of date from any AgentNative response body.
 * asOf prefers the record date (as_of, observed_at) over the fetch time (checked_at).
 * @param {any} body
 * @returns {{ source: Source | null, sources: Source[], asOf: string | null }}
 */
export function extractCitation(body) {
  const out = { sources: [], dates: {} };
  walk(body, out);
  const seen = new Set();
  const sources = out.sources.filter((s) => (seen.has(s.url) ? false : seen.add(s.url)));
  const d = out.dates;
  return {
    source: sources[0] ?? null,
    sources,
    asOf: d.as_of ?? d.observed_at ?? d.latest_record_date ?? d.checked_at ?? null,
  };
}

/** @param {any} body @param {string | null} linkHeader @returns {PaymentInstructions} */
export function paymentInstructions(body, linkHeader) {
  const b = body && typeof body === 'object' ? body : {};
  const minor = b.price?.amount_minor;
  const priceUsd = typeof minor === 'number' ? minor / 100 : null;
  const purchaseUrl = b.payment?.purchase_url ?? /<([^>]+)>;\s*rel="payment"/.exec(linkHeader ?? '')?.[1] ?? null;
  const src = b.source?.source_url;
  const instructions = [
    `Payment required${priceUsd !== null ? `: USD ${priceUsd.toFixed(2)} for this result` : ''}.`,
    purchaseUrl
      ? `Pay with your own wallet by POSTing the purchaseBody to ${purchaseUrl} (agent payment protocols such as x402 or MPP are handled by your wallet, not this client).`
      : 'No purchase URL was returned; read payment.message.',
    'Free alternatives: the unfiltered 25-row page (page()), the 3-row sample (sample()), or the data at its source' +
      (src ? `: ${src}` : '') + '.',
    'If you cannot pay, ask the person you work for to approve a pass (see payment.message).',
  ].join(' ');
  return {
    priceUsd,
    purchaseUrl,
    purchaseBody: b.payment?.body ?? null,
    paymentLink: linkHeader,
    message: b.message ?? '',
    instructions,
  };
}

function citeLine(source, asOf) {
  return source ? `Source: ${source.name ? source.name + ', ' : ''}${source.url}${asOf ? ` (as of ${asOf})` : ''}` : '';
}

export class AgentNative {
  /** @param {ClientOptions} [opts] */
  constructor(opts = {}) {
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this._fetch = opts.fetch ?? globalThis.fetch;
    this.userAgent = opts.userAgent ?? 'agentnative-client-js/0.1.0';
    this.timeoutMs = opts.timeoutMs ?? 20000;
  }

  /** @param {string} method @param {string} path @param {object} [json] @returns {Promise<Result>} */
  async request(method, path, json) {
    const res = await this._fetch(this.baseUrl + path, {
      method,
      headers: { accept: 'application/json', 'user-agent': this.userAgent, ...(json ? { 'content-type': 'application/json' } : {}) },
      body: json ? JSON.stringify(json) : undefined,
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON body */ }
    const { source, sources, asOf } = extractCitation(data);
    const paymentRequired = res.status === 402;
    return {
      ok: res.ok,
      status: res.status,
      paymentRequired,
      data,
      source,
      sources,
      asOf,
      cite: citeLine(source, asOf),
      payment: paymentRequired ? paymentInstructions(data, res.headers.get('link')) : null,
      error: res.ok || paymentRequired ? null : (data?.error ?? `HTTP ${res.status}`),
    };
  }

  /** Free. All live feeds (no API key), with params and examples. */
  listFeeds() { return this.request('GET', '/v1/live'); }

  /** Free. One live feed, e.g. getFeed('usgs-earthquakes') or getFeed('nws-alerts', { area: 'CA' }). */
  getFeed(id, params = {}) {
    const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
    return this.request('GET', `/v1/live/${encodeURIComponent(id)}${q ? '?' + q : ''}`);
  }

  /** Free. Ask in a sentence; returns ranked routes and often a free answer. */
  ask(question) { return this.request('GET', `/v1/ask?q=${encodeURIComponent(question)}`); }

  /** Free. Latest official figures for a topic, e.g. current('us-inflation'). */
  current(topic) { return this.request('GET', `/v1/current/${encodeURIComponent(topic)}`); }

  /** Free. Find datasets and feeds by keyword. */
  findDatasets(q) { return this.request('GET', `/v1/datasets/discovered?q=${encodeURIComponent(q)}`); }

  /** Free. Three-row sample of a dataset. */
  sample(datasetId) { return this.request('GET', `/v1/warehouse/sample/${encodeURIComponent(datasetId)}`); }

  /** Free. Unfiltered page of up to 25 rows (skip up to 475). */
  page(datasetId, { top = 25, skip = 0 } = {}) { return this.query(datasetId, { top, skip }); }

  /**
   * Query a dataset. Unfiltered pages are free; filtered or sorted queries cost USD 0.01 and
   * return result.paymentRequired === true with result.payment explaining how to pay.
   * @param {string} datasetId @param {QueryBody} [body]
   */
  query(datasetId, body = {}) { return this.request('POST', `/v1/warehouse/query/${encodeURIComponent(datasetId)}`, body); }
}
