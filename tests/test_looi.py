import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

class TestLooi(unittest.TestCase):
    def _eng(self):
        from core.looi import LooiEngine
        return LooiEngine(b"maker-key-demo", b"checker-key-demo")

    def test_earn_and_redeem(self):
        e = self._eng()
        r = e.earn("member", "member", "MEAL_LOGGED", {"confirmed_by_user": True})
        self.assertEqual(r["balance_points"], 1)
        for _ in range(29):
            e.earn("missy", "member", "MEDICATION_CONFIRMED", {"confirmed_by_user": True})
        r = e.redeem("member", "member", "warm-socks")
        self.assertEqual(r["points_spent"], 20)
        self.assertEqual(r["balance_points"], 39)

    def test_ai_cannot_approve_or_grant(self):
        e = self._eng()
        with self.assertRaises(Exception):
            e.approve_program("missy", "p1", 10000, "x")
        with self.assertRaises(Exception):
            e.grant_care_eligibility("missy", "member", "c1")

    def test_unconfirmed_activity_fails_closed(self):
        e = self._eng()
        with self.assertRaises(Exception):
            e.earn("missy", "member", "MEDICATION_CONFIRMED", {"confirmed_by_user": False})

    def test_care_never_bought_with_points(self):
        e = self._eng()
        for _ in range(100):   # huge balance
            e.earn("member", "member", "GUARDRAIL_FOLLOWED", {"confirmed_by_user": True})
        with self.assertRaises(Exception):
            e.reserve_care_service("member", "member", "transport")   # not eligible
        e.grant_care_eligibility("pair-eligibility", "member", "consent-001")
        r = e.reserve_care_service("missy", "member", "transport")
        self.assertEqual(r["points_charged"], 0)

    def test_dual_control_signatures(self):
        e = self._eng()
        import hmac, json, hashlib
        def sig(key, cmd):
            return hmac.new(key, json.dumps(cmd, sort_keys=True).encode(), hashlib.sha256).hexdigest()
        with self.assertRaises(Exception):
            e.propose_program("sponsor-maker", {"id": "p1", "monthly_budget_sen": 50000}, "bad")
        s = sig(b"maker-key-demo", ["propose-program", "p1", 50000])
        self.assertEqual(e.propose_program("sponsor-maker", {"id": "p1", "monthly_budget_sen": 50000}, s), "PENDING_APPROVAL")
        with self.assertRaises(Exception):
            e.approve_program("sponsor-checker", "p1", 50000, "bad")
        s2 = sig(b"checker-key-demo", ["propose-program", "p1", 50000])
        self.assertEqual(e.approve_program("sponsor-checker", "p1", 50000, s2), "ACTIVE")

    def test_audit_chain_tamper_evident(self):
        e = self._eng()
        e.earn("member", "member", "VOICE_DIARY", {"confirmed_by_user": True})
        e.earn("missy", "member", "MEAL_LOGGED", {"confirmed_by_user": True})
        self.assertTrue(e.verify_chain())
        e.audit[0]["payload"]["points"] = 999    # tamper
        self.assertFalse(e.verify_chain())

    def test_stock_and_balance_gates(self):
        e = self._eng()
        with self.assertRaises(Exception):
            e.redeem("member", "member", "green-tea-set")
        for _ in range(15):
            e.earn("member", "member", "CARE_PLAN_REVIEW", {"confirmed_by_user": True})
        e.redeem("member", "member", "green-tea-set")   # exactly 30 pts
        self.assertEqual(e.points["member"], 45)

    def test_unknown_item_fails_closed(self):
        e = self._eng()
        e.earn("member", "member", "MEAL_LOGGED", {"confirmed_by_user": True})
        from core.looi import LooiError
        with self.assertRaises(LooiError):
            e.redeem("member", "member", "laptop")
