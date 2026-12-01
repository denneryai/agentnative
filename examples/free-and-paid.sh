#!/usr/bin/env bash
# Free steps need no wallet. The last call only shows the 402 and the exact purchase call; it pays nothing.
set -euo pipefail
B=https://agentnative.dennery.ai
curl -s "$B/v1/datasets/discovered?q=insider+transactions" | head -c 600; echo
curl -s "$B/v1/warehouse/sample/core-sec-insider-signals" | head -c 600; echo           # three free rows
curl -s "$B/v1/warehouse/query/core-us-treasury-auctions?\$top=5"  | head -c 600; echo  # free unfiltered page
# A filtered result needs the query fee: an unpaid GET answers 402 with Link: <.../v1/purchases/charge>; rel="payment"
curl -si -G "$B/v1/warehouse/query/core-us-treasury-auctions" --data-urlencode 'order_by={"field":"auction_date","dir":"desc"}' --data-urlencode top=5 | grep -iE '^HTTP|^link' 
# Pay from a Tempo wallet (owner funded, limited key):  tempo request --payment-intent charge --max-spend 0.01 -X POST \
#   --json '{"dataset_id":"core-us-treasury-auctions","top":5,"where":[],"order_by":{"field":"auction_date","dir":"desc"},"select":null,"aggregate":null}' "$B/v1/purchases/charge"
