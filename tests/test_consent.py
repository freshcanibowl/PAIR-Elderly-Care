"""Consent & provenance tests — the APPI/PDPA fail-closed gate.
Run: python -m unittest tests.test_consent -v"""
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.handoff import HandoffGraph, ConsentLedger, ConsentGate, default_seed, default_consent_seed

AT = "2026-12-11T06:30:00Z"


def _gate(revoke_clinic_consent=False, expire_clinic_consent=False):
    graph = HandoffGraph(default_seed())
    ledger = default_consent_seed()
    if revoke_clinic_consent:
        ledger.revoke("consent-001", "2026-12-10T00:00:00Z")
    if expire_clinic_consent:
        # re-grant with an expiry already inside the past
        ledger._grants["consent-001"]["valid_until"] = "2026-12-05T00:00:00Z"
    return ConsentGate(graph, ledger)


class TestConsentLedger(unittest.TestCase):
    def test_grant_and_active(self):
        led = ConsentLedger()
        g = led.grant("member-sato", "org-clinic-a", "dialysis-visit-confirm",
                      "clinical review", "2027-01-01T00:00:00Z", "2026-12-01T00:00:00Z")
        self.assertEqual(g["consent_id"], "consent-001")
        a = led.active("org-clinic-a", "dialysis-visit-confirm", "2026-12-11T06:00:00Z")
        self.assertIsNotNone(a)
        self.assertEqual(a["grantor"], "member-sato")

    def test_revoke_is_fail_closed(self):
        led = ConsentLedger()
        led.grant("member-sato", "org-clinic-a", "dialysis-visit-confirm",
                  "clinical review", "2027-01-01T00:00:00Z", "2026-12-01T00:00:00Z")
        led.revoke("consent-001", "2026-12-10T00:00:00Z")
        self.assertIsNone(led.active("org-clinic-a", "dialysis-visit-confirm", "2026-12-11T06:00:00Z"))
        with self.assertRaises(ValueError):
            led.revoke("consent-001", "2026-12-11T00:00:00Z")   # double revoke rejected

    def test_expiry_and_wrong_scope(self):
        led = ConsentLedger()
        led.grant("member-sato", "org-clinic-a", "dialysis-visit-confirm",
                  "clinical review", "2026-12-05T00:00:00Z", "2026-12-01T00:00:00Z")
        self.assertIsNone(led.active("org-clinic-a", "dialysis-visit-confirm", "2026-12-11T06:00:00Z"))  # expired
        self.assertIsNone(led.active("org-clinic-a", "meal-guardrail", "2026-12-02T06:00:00Z"))          # wrong scope
        self.assertIsNone(led.active("org-other", "dialysis-visit-confirm", "2026-12-02T06:00:00Z"))     # wrong org

    def test_grant_expires_at_grant_rejected(self):
        led = ConsentLedger()
        with self.assertRaises(ValueError):
            led.grant("m", "o", "s", "p", "2026-01-01T00:00:00Z", "2026-12-01T00:00:00Z")

    def test_freshest_grant_wins(self):
        led = ConsentLedger()
        led.grant("m", "o", "s", "old purpose", "2027-01-01T00:00:00Z", "2026-12-01T00:00:00Z")
        led.grant("m", "o", "s", "new purpose", "2027-02-01T00:00:00Z", "2026-12-02T00:00:00Z")
        self.assertEqual(led.active("o", "s", "2026-12-11T00:00:00Z")["purpose"], "new purpose")


class TestConsentGate(unittest.TestCase):
    def test_ack_requires_consent_and_carries_it(self):
        gate = _gate()
        r = gate.acknowledge("handoff-001", "coordinator-a", AT)
        self.assertEqual(r["consent_id"], "consent-001")
        self.assertEqual(r["consent_purpose"], "clinical review of eGFR decline")

    def test_revoked_consent_blocks_ack(self):
        gate = _gate(revoke_clinic_consent=True)
        with self.assertRaises(ValueError) as cm:
            gate.acknowledge("handoff-001", "coordinator-a", AT)
        self.assertEqual(str(cm.exception), "NO_ACTIVE_CONSENT")
        # the clinic fallback (pharmacy) still holds its own consent
        # but the primary route is the one eligible here -> fail closed overall
        self.assertIsNone(gate.graph.receipt("handoff-001"))

    def test_expired_consent_blocks_ack(self):
        gate = _gate(expire_clinic_consent=True)
        with self.assertRaises(ValueError):
            gate.acknowledge("handoff-001", "coordinator-a", AT)

    def test_backup_route_uses_its_own_consent(self):
        graph = HandoffGraph(default_seed())
        graph.g["coordinators"]["coordinator-a"]["delegations"][0]["revoked_at"] = "2026-12-11T00:00:00Z"
        gate = ConsentGate(graph, default_consent_seed())
        r = gate.acknowledge("handoff-001", "coordinator-b", AT)
        self.assertEqual(r["consent_id"], "consent-002")   # pharmacy's consent, not clinic's

    def test_provenance_card(self):
        gate = _gate()
        gate.acknowledge("handoff-001", "coordinator-a", AT)
        p = gate.provenance("handoff-001")
        self.assertEqual(p["receipt"]["coordinator"], "coordinator-a")
        self.assertEqual(p["consent"]["consent_id"], "consent-001")
        self.assertIn("fail-closed", p["note"])

    def test_provenance_before_any_ack(self):
        p = _gate().provenance("handoff-001")
        self.assertIsNone(p["receipt"])
        self.assertIsNone(p["consent"])


if __name__ == "__main__":
    unittest.main()
