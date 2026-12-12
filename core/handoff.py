"""Handoff graph with receipts — synthesis of corwinlim/pair-handoff-graph logic,
rebuilt dependency-free (stdlib dict-graph instead of Relate/Neo4j) so the whole
repo runs with zero installs.

Rules: a handoff routes to ranked organizations; an eligible coordinator needs
(1) membership in the routed org, (2) a shift covering `at`, (3) a scoped,
unrevoked delegation. Primary route first; on failure fall back to lower-ranked
routes; if no coordinator is eligible, return work for manual review.
Exactly one receipt per handoff version — a second ack is rejected.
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
