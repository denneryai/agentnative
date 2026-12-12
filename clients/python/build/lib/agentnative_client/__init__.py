"""agentnative-client: minimal zero-dependency client for https://agentnative.dennery.ai

Python 3.9+, standard library only. No wallet code and no secrets: a 402 answer is
returned as clear payment instructions for you or your agent's wallet to act on.
"""
from __future__ import annotations

import json
import re
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Callable, Optional

__version__ = "0.1.0"
DEFAULT_BASE_URL = "https://agentnative.dennery.ai"


@dataclass
class Source:
    url: str
    name: Optional[str] = None


@dataclass
class PaymentInstructions:
    price_usd: Optional[float]
    purchase_url: Optional[str]
    purchase_body: Optional[dict]
    payment_link: Optional[str]
    message: str
    instructions: str


@dataclass
class Result:
    ok: bool
    status: int
    payment_required: bool
    data: Any
    source: Optional[Source]
    sources: list = field(default_factory=list)
    as_of: Optional[str] = None
    cite: str = ""
    payment: Optional[PaymentInstructions] = None
    error: Optional[str] = None


def _walk(node: Any, out: dict, depth: int = 0) -> None:
    if depth > 6:
        return
    if isinstance(node, list):
        for v in node[:50]:
            _walk(v, out, depth + 1)
        return
    if not isinstance(node, dict):
        return
    s = node.get("source") if node.get("source") is not None else node.get("provenance")
    if isinstance(s, dict):
        url = s.get("source_url") or s.get("url")
        if isinstance(url, str):
            out["sources"].append(Source(url=url, name=s.get("name")))
    if isinstance(node.get("source_url"), str):
        out["sources"].append(Source(url=node["source_url"]))
    for k in ("as_of", "observed_at", "latest_record_date", "checked_at"):
        if isinstance(node.get(k), str):
            out["dates"].setdefault(k, node[k])
    for v in node.values():
        _walk(v, out, depth + 1)


def extract_citation(body: Any):
    """Return (source, sources, as_of). as_of prefers the record date over fetch time."""
    out: dict = {"sources": [], "dates": {}}
    _walk(body, out)
    seen, sources = set(), []
    for s in out["sources"]:
        if s.url not in seen:
            seen.add(s.url)
            sources.append(s)
    d = out["dates"]
    as_of = d.get("as_of") or d.get("observed_at") or d.get("latest_record_date") or d.get("checked_at")
    return (sources[0] if sources else None), sources, as_of


def payment_instructions(body: Any, link_header: Optional[str]) -> PaymentInstructions:
    b = body if isinstance(body, dict) else {}
    minor = (b.get("price") or {}).get("amount_minor")
    price = minor / 100 if isinstance(minor, (int, float)) else None
    pay = b.get("payment") or {}
    purchase_url = pay.get("purchase_url")
    if not purchase_url and link_header:
        m = re.search(r'<([^>]+)>;\s*rel="payment"', link_header)
        purchase_url = m.group(1) if m else None
    src = (b.get("source") or {}).get("source_url")
    text = " ".join([
        "Payment required" + (f": USD {price:.2f} for this result" if price is not None else "") + ".",
        (f"Pay with your own wallet by POSTing the purchase_body to {purchase_url} "
         "(agent payment protocols such as x402 or MPP are handled by your wallet, not this client)."
         if purchase_url else "No purchase URL was returned; read payment.message."),
        "Free alternatives: the unfiltered 25-row page (page()), the 3-row sample (sample()), or the data at its source"
        + (f": {src}" if src else "") + ".",
        "If you cannot pay, ask the person you work for to approve a pass (see payment.message).",
    ])
    return PaymentInstructions(price, purchase_url, pay.get("body"), link_header, b.get("message", ""), text)


def _cite(source: Optional[Source], as_of: Optional[str]) -> str:
    if not source:
        return ""
    name = f"{source.name}, " if source.name else ""
    return f"Source: {name}{source.url}" + (f" (as of {as_of})" if as_of else "")


def _urllib_transport(method: str, url: str, headers: dict, body: Optional[bytes], timeout: float):
    req = urllib.request.Request(url, data=body, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read()
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read()


class AgentNative:
    def __init__(self, base_url: str = DEFAULT_BASE_URL, user_agent: str = f"agentnative-client-py/{__version__}",
                 timeout: float = 20.0, transport: Optional[Callable] = None):
        """transport(method, url, headers, body_bytes, timeout) -> (status, headers, body_bytes); for tests."""
        self.base_url = base_url.rstrip("/")
        self.user_agent = user_agent
        self.timeout = timeout
        self._transport = transport or _urllib_transport

    def request(self, method: str, path: str, json_body: Optional[dict] = None) -> Result:
        headers = {"accept": "application/json", "user-agent": self.user_agent}
        data = None
        if json_body is not None:
            headers["content-type"] = "application/json"
            data = json.dumps(json_body).encode()
        status, rh, raw = self._transport(method, self.base_url + path, headers, data, self.timeout)
        try:
            body = json.loads(raw)
        except (ValueError, TypeError):
            body = None
        source, sources, as_of = extract_citation(body)
        pay_req = status == 402
        ok = 200 <= status < 300
        err = None
        if not ok and not pay_req:
            err = (body.get("error") if isinstance(body, dict) else None) or f"HTTP {status}"
        return Result(ok, status, pay_req, body, source, sources, as_of, _cite(source, as_of),
                      payment_instructions(body, rh.get("link")) if pay_req else None, err)

    def list_feeds(self) -> Result:
        """Free. All live feeds (no API key)."""
        return self.request("GET", "/v1/live")

    def get_feed(self, feed_id: str, **params) -> Result:
        """Free. One live feed, e.g. get_feed('usgs-earthquakes', min_magnitude=4)."""
        q = urllib.parse.urlencode({k: str(v) for k, v in params.items()})
        return self.request("GET", f"/v1/live/{urllib.parse.quote(feed_id, safe='')}" + (f"?{q}" if q else ""))

    def ask(self, question: str) -> Result:
        """Free. Ask in a sentence; returns ranked routes and often a free answer."""
        return self.request("GET", "/v1/ask?q=" + urllib.parse.quote(question, safe=""))

    def current(self, topic: str) -> Result:
        """Free. Latest official figures for a topic, e.g. 'us-inflation'."""
        return self.request("GET", f"/v1/current/{urllib.parse.quote(topic, safe='')}")

    def find_datasets(self, q: str) -> Result:
        """Free. Find datasets and feeds by keyword."""
        return self.request("GET", "/v1/datasets/discovered?q=" + urllib.parse.quote(q, safe=""))

    def sample(self, dataset_id: str) -> Result:
        """Free. Three-row sample of a dataset."""
        return self.request("GET", f"/v1/warehouse/sample/{urllib.parse.quote(dataset_id, safe='')}")

    def page(self, dataset_id: str, top: int = 25, skip: int = 0) -> Result:
        """Free. Unfiltered page of up to 25 rows (skip up to 475)."""
        return self.query(dataset_id, top=top, skip=skip)

    def query(self, dataset_id: str, where: Optional[list] = None, order_by: Any = None,
              select: Optional[list] = None, top: Optional[int] = None, skip: Optional[int] = None) -> Result:
        """Filtered or sorted queries cost USD 0.01: result.payment_required is True and
        result.payment says how to pay. Unfiltered pages are free."""
        body = {k: v for k, v in dict(where=where, order_by=order_by, select=select, top=top, skip=skip).items()
                if v is not None}
        return self.request("POST", f"/v1/warehouse/query/{urllib.parse.quote(dataset_id, safe='')}", body)
