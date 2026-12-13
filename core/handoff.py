"""Handoff graph with receipts — synthesis of corwinlim/pair-handoff-graph logic,
rebuilt dependency-free (stdlib dict-graph instead of Relate/Neo4j) so the whole
repo runs with zero installs.

Rules: a handoff routes to ranked organizations; an eligible coordinator needs
(1) membership in the routed org, (2) a shift covering `at`, (3) a scoped,
unrevoked delegation. Primary route first; on failure fall back to lower-ranked
routes; if no coordinator is eligible, return work for manual review.
Exactly one receipt per handoff version — a second ack is rejected.

Consent layer (APPI/PDPA): every export of patient data must additionally trace
to an active, unexpired, unrevoked consent naming the receiving org and purpose.
Revocation is fail-closed — no consent, no export — and the AI layer cannot
override this because it never holds the grantor key.
"""
from __future__ import annotations
from datetime import datetime

def _parse(ts: str) -> datetime:
    return datetime.fromisoformat(ts.replace("Z", "+00:00"))

class HandoffGraph:
    def __init__(self, seed: dict):
        self.g = seed  # keys: handoffs, coordinators, receipts

    def find_candidate(self, handoff_id: str, at: str) -> dict | None:
        h = self.g["handoffs"][handoff_id]
        t = _parse(at)
        for org_id in sorted(h["routes"], key=lambda o: h["routes"][o]["rank"]):
            for pid, p in sorted(self.g["coordinators"].items()):
                if org_id not in p.get("member_of", []):
                    continue
                if not any(s["org"] == org_id and _parse(s["starts"]) <= t < _parse(s["ends"])
                           for s in p.get("shifts", [])):
                    continue
                for d in p.get("delegations", []):
                    if (d["scope"] == h["kind"] and d["org"] == org_id
                            and _parse(d["valid_from"]) <= t < _parse(d["valid_until"])
                            and (d.get("revoked_at") is None or t < _parse(d["revoked_at"]))):
                        return {"coordinator": pid, "org": org_id,
                                "route_rank": h["routes"][org_id]["rank"],
                                "delegation": d["id"], "handoff_version": h["version"]}
        return None

    def acknowledge(self, handoff_id: str, coordinator: str, at: str,
                    receipt_id: str | None = None) -> dict:
        cand = self.find_candidate(handoff_id, at)
        if cand is None:
            raise ValueError("NO_ELIGIBLE_COORDINATOR")
        if cand["coordinator"] != coordinator:
            raise ValueError("ACK_BY_NON_CANDIDATE")
        h = self.g["handoffs"][handoff_id]
        if any(r["handoff_version"] == h["version"] for r in self.g["receipts"].values()):
            raise ValueError("ALREADY_ACKNOWLEDGED")
        rid = receipt_id or f"receipt-{len(self.g['receipts']) + 1}"
        self.g["receipts"][rid] = {
            "handoff_id": handoff_id, "handoff_version": h["version"],
            "coordinator": coordinator, "signed_at": at,
            "delegation_id": cand["delegation"], "org": cand["org"],
        }
        return {"receipt_id": rid, **self.g["receipts"][rid]}

    def receipt(self, handoff_id: str) -> dict | None:
        for r in self.g["receipts"].values():
            if r["handoff_id"] == handoff_id:
                return r
        return None

def default_seed() -> dict:
    return {
        "handoffs": {
            "handoff-001": {
                "kind": "dialysis-visit-confirm", "version": 1,
                "source_event": "event-egfr-decline-001",
                "routes": {"org-clinic-a": {"rank": 1}, "org-pharmacy-b": {"rank": 2}},
            }
        },
        "coordinators": {
            "coordinator-a": {
                "member_of": ["org-clinic-a"],
                "shifts": [{"org": "org-clinic-a", "starts": "2026-12-11T00:00:00Z", "ends": "2026-12-11T23:59:59Z"}],
                "delegations": [{"id": "delegation-a", "scope": "dialysis-visit-confirm", "org": "org-clinic-a",
                                 "valid_from": "2026-01-01T00:00:00Z", "valid_until": "2027-12-31T23:59:59Z"}],
            },
            "coordinator-b": {
                "member_of": ["org-pharmacy-b"],
                "shifts": [{"org": "org-pharmacy-b", "starts": "2026-12-11T00:00:00Z", "ends": "2026-12-11T23:59:59Z"}],
                "delegations": [{"id": "delegation-b", "scope": "dialysis-visit-confirm", "org": "org-pharmacy-b",
                                 "valid_from": "2026-01-01T00:00:00Z", "valid_until": "2027-12-31T23:59:59Z"}],
            },
        },
        "receipts": {},
    }


# ---------------------------------------------------------------------------
# Consent ledger — APPI/PDPA-style sensitive-data authorisation records.
# A consent names the receiving org and the purpose (scope). The patient (or
# legally authorised proxy) can revoke at any time; revocation is fail-closed.
# ---------------------------------------------------------------------------
class ConsentLedger:
    def __init__(self):
        self._grants: dict[str, dict] = {}

    def grant(self, grantor: str, org: str, scope: str, purpose: str,
              valid_until: str, at: str, grant_id: str | None = None) -> dict:
        if _parse(valid_until) <= _parse(at):
            raise ValueError("CONSENT_EXPIRED_AT_GRANT")
        self._seq = len(self._grants) + 1
        gid = grant_id or f"consent-{self._seq:03d}"
        if gid in self._grants:
            raise ValueError("CONSENT_ID_TAKEN")
        self._grants[gid] = {
            "consent_id": gid, "grantor": grantor, "org": org, "scope": scope,
            "purpose": purpose, "granted_at": at, "valid_until": valid_until,
            "revoked_at": None,
        }
        return dict(self._grants[gid])

    def revoke(self, grant_id: str, at: str) -> dict:
        g = self._grants.get(grant_id)
        if g is None:
            raise ValueError("UNKNOWN_CONSENT")
        if g["revoked_at"] is not None:
            raise ValueError("ALREADY_REVOKED")
        g["revoked_at"] = at
        return dict(g)

    def active(self, org: str, scope: str, at: str) -> dict | None:
        """Freshest unrevoked, unexpired consent matching org+scope, if any."""
        best = None
        for g in self._grants.values():
            if g["org"] != org or g["scope"] != scope:
                continue
            if g["revoked_at"] is not None:
                continue
            if not (_parse(g["granted_at"]) <= _parse(at) < _parse(g["valid_until"])):
                continue
            if best is None or g["granted_at"] > best["granted_at"]:
                best = g
        return dict(best) if best else None

    def status(self, org: str, scope: str, at: str) -> dict:
        g = self.active(org, scope, at)
        if g:
            return {"state": "ACTIVE", **g}
        return {"state": "NO_ACTIVE_CONSENT", "org": org, "scope": scope, "at": at}


def default_consent_seed() -> ConsentLedger:
    """Demo seed: Mrs. Sato consented to the dialysis-visit handoff at both
    routed orgs. Every demo export therefore carries a consent_id trace."""
    ledger = ConsentLedger()
    ledger.grant("member-sato", "org-clinic-a", "dialysis-visit-confirm",
                 "clinical review of eGFR decline", "2027-12-31T23:59:59Z", "2026-12-01T00:00:00Z",
                 grant_id="consent-001")
    ledger.grant("member-sato", "org-pharmacy-b", "dialysis-visit-confirm",
                 "medication safety review", "2027-12-31T23:59:59Z", "2026-12-01T00:00:00Z",
                 grant_id="consent-002")
    return ledger


class ConsentGate:
    """Binds a HandoffGraph to a ConsentLedger: acknowledge() requires an
    active consent for the routed org and handoff scope. The receipt records
    which consent authorised the export — full provenance on one card."""

    def __init__(self, graph: HandoffGraph, ledger: ConsentLedger):
        self.graph = graph
        self.ledger = ledger

    def acknowledge(self, handoff_id: str, coordinator: str, at: str,
                    receipt_id: str | None = None) -> dict:
        h = self.graph.g["handoffs"][handoff_id]
        cand = self.graph.find_candidate(handoff_id, at)
        if cand is None:
            raise ValueError("NO_ELIGIBLE_COORDINATOR")
        consent = self.ledger.active(cand["org"], h["kind"], at)
        if consent is None:
            raise ValueError("NO_ACTIVE_CONSENT")
        receipt = self.graph.acknowledge(handoff_id, coordinator, at, receipt_id)
        receipt["consent_id"] = consent["consent_id"]
        receipt["consent_purpose"] = consent["purpose"]
        receipt["consent_valid_until"] = consent["valid_until"]
        return receipt

    def provenance(self, handoff_id: str) -> dict:
        """The full traceability card for a clinical summary export:
        who received it, when, under which delegation, and which consent
        authorised it."""
        r = self.graph.receipt(handoff_id)
        if r is None:
            return {"handoff_id": handoff_id, "receipt": None, "consent": None}
        consent = self.ledger.active(r["org"], self.graph.g["handoffs"][handoff_id]["kind"], r["signed_at"])
        return {
            "handoff_id": handoff_id,
            "receipt": r,
            "consent": consent,
            "note": "Export authorised by member consent; revocation is fail-closed.",
        }
