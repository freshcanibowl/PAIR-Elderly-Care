"""$Looi rewards & care-benefits engine — synthesis of looi-webapp Build 04.0
+ ace-recovery-observer dual-control authority.

Design invariants carried over unchanged:
- Dual-unit ledger: integer sen (MYR minor units) and integer Looi points are
  NEVER convertible to cash or to each other. No top-ups, transfers, cash-out.
- Four separated entitlements: Local (merchant discount face), Alliance
  (sponsor voucher), Care (sponsored service ceiling), Rewards (catalogue points).
  This engine implements the Rewards + Care layers; commerce layers stay in looi-webapp.
- Care eligibility is INDEPENDENT of purchases/points — no essential-service
  withdrawal for missed activity (ethical invariant, tested).
- Maker/checker dual control on policy changes (HMAC two-person rule, from Observer).
- Hash-chained append-only audit (from looi-webapp core.py).
- AI (Ai Missy) can EARN points for the member but can NEVER approve eligibility
  or allocate sponsor funds (maker/checker roles exclude AI actors).
"""
from __future__ import annotations
import hashlib, hmac, json

# ---- roles: maker proposes, checker approves; no actor holds both ----
ACTORS = {
    "member":        "member",
    "missy":         "ai",            # Ai Missy: can log activities, cannot approve
    "sponsor-maker": "maker",
    "sponsor-checker": "checker",
    "pair-eligibility": "checker",
}

def digest(parts: list[str]) -> str:
    return hashlib.sha256("|".join(parts).encode()).hexdigest()

class LooiError(Exception):
    pass

class LooiEngine:
    """In-memory synthetic ledger. JPY note: points are dimensionless integers."""

    POINTS_PER_ACTIVITY = {          # deterministic earn schedule
        "MEDICATION_CONFIRMED": 2,
        "MEAL_LOGGED": 1,
        "VOICE_DIARY": 1,
        "CARE_PLAN_REVIEW": 5,
        "GUARDRAIL_FOLLOWED": 3,     # member accepted a BLOCK and chose safe alternative
    }

    CATALOGUE = {                    # nonessential catalogue only, cost-capped
        "green-tea-set": {"points": 30, "stock": 50, "label": {"ja": "緑茶セット", "en": "Green tea set"}},
        "warm-socks":    {"points": 20, "stock": 80, "label": {"ja": "あったかソックス", "en": "Warm socks"}},
        "photo-print":   {"points": 10, "stock": 200, "label": {"ja": "家族写真プリント", "en": "Family photo print"}},
    }
    CARE_CATALOGUE = {               # essentials via sponsor ceiling — eligibility-gated
        "transport":  {"ceiling_sen": 1200, "label": {"ja": "クリニック送迎", "en": "Clinic transport"}},
        "nutrition":  {"ceiling_sen": 800,  "label": {"ja": "配食サポート", "en": "Meal delivery"}},
        "essentials": {"ceiling_sen": 600,  "label": {"ja": "生活用品", "en": "Daily essentials"}},
    }

    def __init__(self, maker_key: bytes, checker_key: bytes):
        self.maker_key, self.checker_key = maker_key, checker_key
        self.points: dict[str, int] = {}
        self.eligibility: set[str] = set()          # members with active care eligibility
        self.program_active = True
        self.audit: list[dict] = []
        self._prev_hash = "GENESIS"

    # ---- audit chain ----
    def _audit(self, actor: str, kind: str, payload: dict) -> str:
        body = json.dumps(payload, sort_keys=True)
        h = digest([self._prev_hash, actor, kind, body])
        self.audit.append({"seq": len(self.audit) + 1, "actor": actor, "kind": kind,
                           "payload": payload, "prev": self._prev_hash, "hash": h})
        self._prev_hash = h
        return h

    def _role(self, actor: str, role: str) -> None:
        if ACTORS.get(actor) != role:
            raise LooiError("ROLE_DENIED")

    # ---- dual control (Observer two-person rule) ----
    def _sign(self, key: bytes, command: list) -> str:
        return hmac.new(key, json.dumps(command, sort_keys=True).encode(), hashlib.sha256).hexdigest()

    def propose_program(self, maker: str, programme: dict, maker_sig: str) -> str:
        self._role(maker, "maker")
        cmd = ["propose-program", programme["id"], programme["monthly_budget_sen"]]
        if not hmac.compare_digest(maker_sig, self._sign(self.maker_key, cmd)):
            raise LooiError("BAD_MAKER_SIGNATURE")
        self._audit(maker, "PROPOSE_PROGRAM", programme)
        return "PENDING_APPROVAL"

    def approve_program(self, checker: str, programme_id: str, budget_sen: int, checker_sig: str) -> str:
        self._role(checker, "checker")
        cmd = ["propose-program", programme_id, budget_sen]
        if not hmac.compare_digest(checker_sig, self._sign(self.checker_key, cmd)):
            raise LooiError("BAD_CHECKER_SIGNATURE")
        if not self.program_active and budget_sen <= 0:
            raise LooiError("INVALID_BUDGET")
        self.program_active = True
        self._audit(checker, "APPROVE_PROGRAM", {"id": programme_id, "budget_sen": budget_sen})
        return "ACTIVE"

    # ---- earning: member or their AI companion logs confirmed activity ----
    def earn(self, actor: str, member: str, activity: str, proof: dict) -> dict:
        if actor != member and ACTORS.get(actor) != "ai":
            raise LooiError("ROLE_DENIED")
        pts = self.POINTS_PER_ACTIVITY.get(activity)
        if pts is None:
            raise LooiError("UNKNOWN_ACTIVITY")
        if not proof.get("confirmed_by_user"):
            raise LooiError("UNCONFIRMED_ACTIVITY")      # same fail-closed rule as intake guards
        self.points[member] = self.points.get(member, 0) + pts
        self._audit(actor, "EARN", {"member": member, "activity": activity, "points": pts})
        return {"member": member, "balance_points": self.points[member], "earned": pts}

    # ---- redemption: nonessential catalogue, points only, stock-capped ----
    def redeem(self, actor: str, member: str, item: str) -> dict:
        self._role(actor, "member")
        if not self.program_active:
            raise LooiError("PROGRAM_INACTIVE")
        c = self.CATALOGUE.get(item)
        if c is None:
            raise LooiError("UNKNOWN_ITEM")
        bal = self.points.get(member, 0)
        if bal < c["points"]:
            raise LooiError("INSUFFICIENT_POINTS")
        if c["stock"] <= 0:
            raise LooiError("OUT_OF_STOCK")
        self.points[member] = bal - c["points"]
        c["stock"] -= 1
        self._audit(actor, "REDEEM", {"member": member, "item": item, "points": c["points"]})
        return {"item": item, "points_spent": c["points"], "balance_points": self.points[member]}

    # ---- care benefits: eligibility-gated, NEVER purchasable with points ----
    def grant_care_eligibility(self, checker: str, member: str, consent_ref: str) -> dict:
        self._role(checker, "checker")                    # PAIR eligibility checker (human role)
        self.eligibility.add(member)
        self._audit(checker, "GRANT_ELIGIBILITY", {"member": member, "consent": consent_ref})
        return {"member": member, "eligible": True, "consent_ref": consent_ref}

    def reserve_care_service(self, actor: str, member: str, service: str) -> dict:
        if actor != member and ACTORS.get(actor) != "ai":
            raise LooiError("ROLE_DENIED")
        if member not in self.eligibility:
            raise LooiError("NOT_ELIGIBLE")               # fails closed even with huge point balance
        c = self.CARE_CATALOGUE[service]
        self._audit(actor, "RESERVE_CARE", {"member": member, "service": service,
                                            "ceiling_sen": c["ceiling_sen"]})
        return {"service": service, "status": "RESERVED", "sponsor_pays_sen": c["ceiling_sen"],
                "points_charged": 0}                   # zero points: care is not bought

    def verify_chain(self) -> bool:
        prev = "GENESIS"
        for e in self.audit:
            h = digest([prev, e["actor"], e["kind"], json.dumps(e["payload"], sort_keys=True)])
            if h != e["hash"] or e["prev"] != prev:
                return False
            prev = h
        return True
