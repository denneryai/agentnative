import json
import pathlib
import unittest

from agentnative_client import AgentNative, extract_citation

FX = pathlib.Path(__file__).resolve().parents[2] / "fixtures"


def client(name, calls=None):
    f = json.loads((FX / f"{name}.json").read_text())
    calls = calls if calls is not None else []

    def transport(method, url, headers, body, timeout):
        calls.append((method, url, headers, body))
        return f["status"], {k.lower(): v for k, v in f["headers"].items()}, json.dumps(f["body"]).encode()

    return AgentNative(transport=transport), calls, f


class Unit(unittest.TestCase):
    def test_list_feeds(self):
        c, calls, _ = client("live-list")
        r = c.list_feeds()
        self.assertTrue(r.ok)
        self.assertTrue(any(f["id"] == "usgs-earthquakes" for f in r.data["feeds"]))
        self.assertEqual(calls[0][1], "https://agentnative.dennery.ai/v1/live")
        self.assertIn("agentnative-client", calls[0][2]["user-agent"])

    def test_feed_cited(self):
        c, calls, f = client("live-usgs")
        r = c.get_feed("usgs-earthquakes", min_magnitude=4)
        self.assertTrue(calls[0][1].endswith("/v1/live/usgs-earthquakes?min_magnitude=4"))
        self.assertEqual(r.source.url, "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php")
        self.assertEqual(r.as_of, f["body"]["observed_at"])
        self.assertTrue(r.cite.startswith("Source: ") and "(as of 20" in r.cite)

    def test_current_record_date(self):
        c, _, _ = client("current-inflation")
        r = c.current("us-inflation")
        self.assertEqual(r.as_of, "2026-11-01")
        self.assertIn("bls.gov", r.source.url)

    def test_others_cited(self):
        for name, call in [("ask-cpi", lambda c: c.ask("latest US CPI")),
                           ("discovered-cpi", lambda c: c.find_datasets("cpi")),
                           ("sample-cpi", lambda c: c.sample("core-us-cpi"))]:
            c, _, _ = client(name)
            r = call(c)
            self.assertTrue(r.source and r.source.url.startswith("https://"), name)
            self.assertTrue(r.as_of, name)

    def test_402_instructions(self):
        c, calls, _ = client("query-402")
        r = c.query("core-us-cpi", where=[{"field": "series_id", "op": "eq", "value": "CUUR0000SA0"}], top=10)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0][0], "POST")
        self.assertEqual(json.loads(calls[0][3])["top"], 10)
        self.assertFalse(r.ok)
        self.assertTrue(r.payment_required)
        self.assertIsNone(r.error)
        self.assertEqual(r.payment.price_usd, 0.01)
        self.assertEqual(r.payment.purchase_url, "https://agentnative.dennery.ai/v1/purchases/charge")
        self.assertEqual(r.payment.purchase_body["dataset_id"], "core-us-cpi")
        self.assertIn("USD 0.01", r.payment.instructions)
        self.assertIn("download.bls.gov", r.payment.instructions)
        self.assertEqual(r.as_of, "2026-11-01")

    def test_link_header_fallback(self):
        c = AgentNative(transport=lambda *a: (402, {"link": '<https://x.example/pay>; rel="payment"'}, b'{"message":"pay"}'))
        r = c.query("d", top=1)
        self.assertEqual(r.payment.purchase_url, "https://x.example/pay")
        self.assertIsNone(r.payment.price_usd)

    def test_errors_not_raised(self):
        c = AgentNative(transport=lambda *a: (502, {}, b"oops"))
        r = c.ask("x")
        self.assertFalse(r.ok)
        self.assertEqual(r.error, "HTTP 502")
        self.assertIsNone(r.source)
        self.assertEqual(r.cite, "")

    def test_record_date_beats_checked_at(self):
        s, _, as_of = extract_citation({"checked_at": "2026-12-11T00:00:00Z", "as_of": "2026-11-01",
                                         "source": {"source_url": "https://a.example"}})
        self.assertEqual(as_of, "2026-11-01")
        self.assertEqual(s.url, "https://a.example")

    def test_can_fail(self):
        body = json.loads((FX / "live-usgs.json").read_text())["body"]
        del body["source"]
        s, _, _ = extract_citation(body)
        self.assertFalse(s and "usgs.gov" in s.url)


if __name__ == "__main__":
    unittest.main()
