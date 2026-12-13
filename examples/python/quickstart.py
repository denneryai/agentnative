"""Free sample, free search, then the one-cent paid lookup.

Without AGENTNATIVE_PAY=1 it stops at the 402 quote and pays nothing.
The wallet key is read only from the EVM_PRIVATE_KEY environment variable.
"""
import base64
import json
import os
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("AGENTNATIVE_BASE", "https://agentnative.dennery.ai")
PAY_TO = "0x600bfa9f82c6dc072a841aa372110fe9d3a26ff3"
USDC_BASE = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"
NETWORK = "eip155:8453"
AMOUNT = "10000"  # USD 0.01 in USDC atomic units; nothing larger is ever signed


def get(path):
    with urllib.request.urlopen(urllib.request.Request(BASE + path, headers={"accept": "application/json"})) as r:
        return json.load(r)


sample = get("/v1/warehouse/sample/core-us-cpi")
print("free sample:", len(sample["rows"]), "rows, as of", sample["as_of"], sample["source"]["source_url"])
found = get("/v1/datasets/discovered?q=cpi")
print("free search:", ", ".join(d["id"] for d in found["datasets"][:3]))

# One row by exact match is a point lookup: USD 0.01, and 3 more free within 24 hours.
request = {
    "dataset_id": "core-us-cpi", "top": 10, "skip": 0,
    "where": [{"field": "series_id", "op": "eq", "value": "CUUR0000SA0"},
              {"field": "date", "op": "eq", "value": "2026-11-01"}],
    "order_by": None, "select": None, "aggregate": None,
}
req = urllib.request.Request(BASE + "/v1/purchases/charge", data=json.dumps(request).encode(),
                             headers={"content-type": "application/json"}, method="POST")
try:
    urllib.request.urlopen(req)
    sys.exit("expected a 402 quote")
except urllib.error.HTTPError as e:
    if e.code != 402:
        raise
    header = e.headers["payment-required"]
offer = json.loads(base64.b64decode(header))
accepts = [a for a in offer["accepts"] if a["network"] == NETWORK and a["amount"] == AMOUNT
           and a["payTo"].lower() == PAY_TO and a["asset"].lower() == USDC_BASE]
if not accepts:
    sys.exit("offer does not match the published address, refusing to sign")
print("402 quote:", accepts[0]["amount"], "atomic USDC (6 decimals) to", accepts[0]["payTo"], "on", NETWORK)

if os.environ.get("AGENTNATIVE_PAY") != "1":
    print("Not paying. Fund a wallet, set EVM_PRIVATE_KEY and AGENTNATIVE_PAY=1 to buy this one-cent lookup.")
    sys.exit(0)
key = os.environ.get("EVM_PRIVATE_KEY")
if not key:
    sys.exit("set EVM_PRIVATE_KEY in the environment")

# pip install "x402[evm]"   (Python 3.10+)
# Only the offer checked above is signed: its accepts list is cut down to the matching entry.
from eth_account import Account
from x402 import x402ClientSync
from x402.http.utils import decode_payment_required_header, encode_payment_signature_header
from x402.mechanisms.evm.exact.register import register_exact_evm_client
from x402.mechanisms.evm.signers import EthAccountSigner

client = register_exact_evm_client(x402ClientSync(), EthAccountSigner(Account.from_key(key)), networks=[NETWORK])
checked = decode_payment_required_header(header)
checked.accepts = [a for a in checked.accepts if a.network == NETWORK and a.amount == AMOUNT
                   and a.pay_to.lower() == PAY_TO and a.asset.lower() == USDC_BASE]
payment = client.create_payment_payload(checked)
paid = urllib.request.Request(BASE + "/v1/purchases/charge", data=json.dumps(request).encode(), method="POST",
                              headers={"content-type": "application/json",
                                       "PAYMENT-SIGNATURE": encode_payment_signature_header(payment)})
with urllib.request.urlopen(paid) as r:
    print("paid call:", r.status)
    print(json.dumps(json.load(r), indent=2))
