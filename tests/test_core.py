"""Tests for the unified deterministic core. Run: python -m unittest discover -s tests -v"""
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.renal_engine import calculate_egfr_2021, percent_change, safety_flags, evaluate
from core.guardrails import evaluate_food, evaluate_day, FOOD_DB
from core.intake_guards import verify_intake_text
from core.handoff import HandoffGraph, default_seed


class TestRenalEngine(unittest.TestCase):
    def test_egfr_decline_hero_case(self):
        # creatinine 92 -> 141 umol/L, female 78 => 2021 CKD-EPI: ~55 -> ~33
        prev = calculate_egfr_2021("female", 78, 92, "umol/L")
        cur = calculate_egfr_2021("female", 78, 141, "umol/L")
        self.assertAlmostEqual(prev, 55.0, delta=0.5)
        self.assertAlmostEqual(cur, 32.9, delta=0.5)
        change = percent_change(prev, cur)
        self.assertLessEqual(change, -25)
        flags = safety_flags(None, None, change)
        self.assertEqual(flags[0]["code"], "EGFR_LARGE_DECLINE")

    def test_red_lines(self):
        self.assertEqual(safety_flags(6.2, None, None)[0]["code"], "POTASSIUM_HIGH")
        self.assertEqual(safety_flags(None, 185, None)[0]["code"], "SBP_HIGH")
        self.assertEqual(safety_flags(5.0, 130, -5)[0]["code"], "NO_RED_FLAG")

    def test_unit_normalization(self):
        self.assertAlmostEqual(calculate_egfr_2021("male", 60, 1.0, "mg/dL"),
                               calculate_egfr_2021("male", 60, 88.4, "umol/L"), delta=0.1)

    def test_contract_present(self):
        out = evaluate({"sex": "female", "age_years": 78},
                       {"serum_creatinine_value": 92, "serum_creatinine_unit": "umol/L"},
                       {"serum_creatinine_value": 141, "serum_creatinine_unit": "umol/L"})
        self.assertIn("must_not_claim", out["explanation_contract"])


class TestGuardrails(unittest.TestCase):
    def test_ramen_blocked_on_empty_day(self):
        v = evaluate_food("ramen", {"sodium_mg": 0, "potassium_mg": 0})
        self.assertTrue(any(x["type"] == "BLOCK" and x["rule"] == "CKD-003-SODIUM" for x in v))

    def test_miso_blocks_on_used_day(self):
        # 200mg already logged today; miso's 1700mg crosses the 2000mg ceiling
        day = {"sodium_mg": 400, "potassium_mg": 0}
        v = evaluate_food("miso", day)
        self.assertTrue(any(x["type"] == "BLOCK" for x in v))

    def test_rice_allowed(self):
        v = evaluate_food("rice", {"sodium_mg": 0, "potassium_mg": 0})
        self.assertEqual(v[0]["type"], "ALLOW")

    def test_day_replay_blocks_and_does_not_accumulate(self):
        out = evaluate_day(["rice", "miso", "ramen"])
        ramen = next(e for e in out["log"] if e["food"] == "ramen")
        self.assertTrue(ramen["blocked"])
        self.assertEqual(ramen["totals_after"], out["log"][1]["totals_after"])  # blocked food adds nothing

    def test_unknown_food_fails_closed(self):
        v = evaluate_food("burger", {"sodium_mg": 0, "potassium_mg": 0})
        self.assertEqual(v[0]["type"], "REJECT")


class TestIntakeGuards(unittest.TestCase):
    def test_accepts_clear_log(self):
        r = verify_intake_text("I drank a cup of water, about 200 ml", 200, 0.95)
        self.assertTrue(r["accepted"])

    def test_rejects_negation(self):
        with self.assertRaises(ValueError):
            verify_intake_text("I did not drink anything today", 200, 0.95)

    def test_rejects_negation_ja(self):
        with self.assertRaises(ValueError):
            verify_intake_text("水は飲んでいません。記録しないで。", 200, 0.95)

    def test_rejects_hypothetical(self):
        with self.assertRaises(ValueError):
            verify_intake_text("yesterday I drank 500 ml of tea", 500, 0.95)

    def test_rejects_low_confidence(self):
        with self.assertRaises(ValueError):
            verify_intake_text("drank 200 ml", 200, 0.5)

    def test_rejects_out_of_range(self):
        with self.assertRaises(ValueError):
            verify_intake_text("drank the ocean", 5000, 0.99)


class TestHandoff(unittest.TestCase):
    def _graph(self, revoke_primary=False, revoke_both=False):
        g = HandoffGraph(default_seed())
        if revoke_primary or revoke_both:
            g.g["coordinators"]["coordinator-a"]["delegations"][0]["revoked_at"] = "2026-12-11T00:00:00Z"
        if revoke_both:
            g.g["coordinators"]["coordinator-b"]["delegations"][0]["revoked_at"] = "2026-12-11T00:00:00Z"
        return g

    def test_primary_route(self):
        c = self._graph().find_candidate("handoff-001", "2026-12-11T06:00:00Z")
        self.assertEqual(c["coordinator"], "coordinator-a")
        self.assertEqual(c["route_rank"], 1)

    def test_backup_route_on_revocation(self):
        c = self._graph(revoke_primary=True).find_candidate("handoff-001", "2026-12-11T06:00:00Z")
        self.assertEqual(c["coordinator"], "coordinator-b")
        self.assertEqual(c["route_rank"], 2)

    def test_manual_review_when_none(self):
        self.assertIsNone(self._graph(revoke_both=True).find_candidate("handoff-001", "2026-12-11T06:00:00Z"))

    def test_receipt_exactly_once(self):
        g = self._graph()
        r = g.acknowledge("handoff-001", "coordinator-a", "2026-12-11T06:30:00Z")
        self.assertEqual(r["coordinator"], "coordinator-a")
        self.assertIsNotNone(g.receipt("handoff-001"))
        with self.assertRaises(ValueError):
            g.acknowledge("handoff-001", "coordinator-a", "2026-12-11T07:00:00Z")


if __name__ == "__main__":
    unittest.main()
