"""One polite live smoke: five free requests. Run with AGENTNATIVE_LIVE=1."""
import os
import unittest

from agentnative_client import AgentNative


@unittest.skipUnless(os.environ.get("AGENTNATIVE_LIVE") == "1", "set AGENTNATIVE_LIVE=1")
class Live(unittest.TestCase):
    def test_smoke(self):
        c = AgentNative(user_agent="agentnative-client-py-smoke/0.1.0")
        self.assertTrue(c.list_feeds().data["feeds"])
        q = c.get_feed("usgs-earthquakes")
        self.assertTrue(q.ok and q.source and q.as_of)
        a = c.ask("latest US CPI")
        self.assertTrue(a.ok and a.source and a.as_of)
        s = c.sample("core-us-cpi")
        self.assertTrue(s.ok and s.source and s.as_of)
        p = c.query("core-us-cpi", where=[{"field": "series_id", "op": "eq", "value": "CUUR0000SA0"}], top=10)
        self.assertEqual(p.status, 402)
        self.assertTrue(p.payment.purchase_url.startswith("https://"))
        self.assertEqual(p.payment.price_usd, 0.01)


if __name__ == "__main__":
    unittest.main()
