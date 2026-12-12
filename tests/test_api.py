"""API tests — runs the server in-process against a live port."""
import json
import sys
import unittest
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from server import Handler, ApiState  # noqa: E402
from http.server import ThreadingHTTPServer  # noqa: E402

PORT = 8091
BASE = f"http://127.0.0.1:{PORT}"


class TestApi(unittest.TestCase):
    srv = None

    @classmethod
    def setUpClass(cls):
        import server as srvmod
        srvmod.STATE = ApiState()  # fresh state for the test run
        cls.srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
        cls.srv.daemon_threads = True
        import threading
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def _post(self, path, body, expect=200):
        req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req) as r:
                code, data = r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            code, data = e.code, json.loads(e.read())
        self.assertEqual(code, expect, msg=data)
        return data

    def _get(self, path, expect=200):
        with urllib.request.urlopen(BASE + path) as r:
            self.assertEqual(r.status, expect)
            return json.loads(r.read())

    def test_healthz(self):
        self.assertEqual(self._get("/healthz")["status"], "ok")

    def test_meal_allow_and_block(self):
        ok = self._post("/api/meal", {"food": "rice", "day": {"sodium_mg": 0, "potassium_mg": 0}})
        self.assertEqual(ok["verdicts"][0]["type"], "ALLOW")
        blocked = self._post("/api/meal", {"food": "ramen", "day": {"sodium_mg": 0, "potassium_mg": 0}})
        self.assertEqual(blocked["verdicts"][0]["type"], "BLOCK")

    def test_meal_unknown_fails_closed(self):
        self._post("/api/meal", {"food": "burger"}, expect=422)

    def test_egfr_hero_case(self):
        d = self._post("/api/egfr", {"sex": "female", "age_years": 78,
                                     "baseline_umol_l": 92, "current_umol_l": 141})
        self.assertLessEqual(d["egfr_percent_change"], -25)
        self.assertEqual(d["safety_flags"][0]["code"], "EGFR_LARGE_DECLINE")

    def test_intake_rejects_negation(self):
        self._post("/api/intake", {"text": "I did not drink", "volume_ml": 200,
                                   "confidence": 0.9}, expect=422)
        ok = self._post("/api/intake", {"text": "drank 200 ml water", "volume_ml": 200, "confidence": 0.9})
        self.assertTrue(ok["accepted"])

    def test_handoff_exactly_once(self):
        d = self._post("/api/handoff/ack", {"coordinator": "coordinator-a", "at": "2026-12-11T06:30:00Z"})
        self.assertEqual(d["coordinator"], "coordinator-a")
        self._post("/api/handoff/ack", {"coordinator": "coordinator-a", "at": "2026-12-11T07:00:00Z"},
                   expect=422)  # ALREADY_ACKNOWLEDGED -> ValueError -> 422

    def test_looi_earn_redeem_and_care_firewall(self):
        r = self._post("/api/looi/earn", {"actor": "missy", "member": "member",
                                          "activity": "MEDICATION_CONFIRMED", "confirmed_by_user": True})
        self.assertEqual(r["balance_points"], 2)
        self._post("/api/looi/earn", {"actor": "missy", "member": "member",
                                      "activity": "MEDICATION_CONFIRMED", "confirmed_by_user": False},
                   expect=403)  # unconfirmed -> fail closed
        bal = self._get("/api/looi/balance?member=member")
        self.assertEqual(bal["balance_points"], 2)

    def test_oversized_body_rejected(self):
        req = urllib.request.Request(BASE + "/api/meal", data=b"x" * 20000, method="POST")
        try:
            urllib.request.urlopen(req)
            self.fail("expected 400")
        except urllib.error.HTTPError as e:
            self.assertEqual(e.code, 400)

    def test_security_headers_present(self):
        with urllib.request.urlopen(BASE + "/healthz") as r:
            self.assertEqual(r.headers.get("X-Content-Type-Options"), "nosniff")
            self.assertEqual(r.headers.get("X-Frame-Options"), "DENY")


if __name__ == "__main__":
    unittest.main()
