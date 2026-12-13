"""PAIR-Elderly-Care REST API — stdlib only (senior-backend pattern: fail-closed,
bounded input, security headers, per-request engine state).

Endpoints:
  POST /api/meal        {food: key, day?: {sodium_mg, potassium_mg}}  -> guardrail verdicts
  POST /api/egfr        {sex, age_years, baseline_umol_l, current_umol_l} -> renal trend
  POST /api/intake      {text, volume_ml, confidence}                     -> intake guard receipt
  POST /api/handoff/ack {coordinator, at}                                 -> receipt (exactly-once, consent-gated)
  GET  /api/handoff/receipt                                               -> receipt or null
  GET  /api/handoff/provenance                                            -> receipt + authorising consent (traceability card)
  GET  /api/consent/status                                                -> active consent state for the demo handoff
  POST /api/consent/revoke {consent_id, at}                               -> fail-closed revocation
  POST /api/looi/earn   {actor, member, activity, confirmed_by_user}      -> balance
  POST /api/looi/redeem {member, item}                                    -> balance
  GET  /api/looi/balance?member=...                                      -> balance
  GET  /healthz                                                          -> ok

Run: python server.py  (default 127.0.0.1:8090, localhost-only by design)
"""
from __future__ import annotations
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

sys.path.insert(0, str(Path(__file__).resolve().parent))
from core.guardrails import evaluate_food, FOOD_DB, LIMITS          # noqa: E402
from core.renal_engine import calculate_egfr_2021, percent_change, safety_flags  # noqa: E402
from core.intake_guards import verify_intake_text                   # noqa: E402
from core.handoff import (HandoffGraph, ConsentLedger, ConsentGate,     # noqa: E402
                          default_seed, default_consent_seed)
from core.looi import LooiEngine, LooiError                         # noqa: E402

MAX_BODY = 16 * 1024  # 16 KB bound: reject oversized payloads before parsing

class ApiState:
    """Process-wide deterministic state. Single-threaded semantics via ThreadingHTTPServer
    are preserved by the GIL only for these small ops; the demo accepts this limitation."""

    def __init__(self):
        self.handoff = HandoffGraph(default_seed())
        self.consent = ConsentGate(self.handoff, default_consent_seed())
        self.looi = LooiEngine(b"maker-key-demo", b"checker-key-demo")

STATE = ApiState()

def _now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")

class Handler(BaseHTTPRequestHandler):
    server_version = "PAIR-Elderly-Care/0.2"

    # ---- security headers on every response (OWASP baseline) ----
    def _send(self, code: int, payload: dict | list) -> None:
        body = json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "http://localhost:8899")
        self.end_headers()
        self.wfile.write(body)

    def _error(self, code: int, err: str) -> None:
        self._send(code, {"error": err, "synthetic": True})

    def log_message(self, fmt, *args):  # quiet: no PHI-like payloads in logs
        pass

    def _read_json(self) -> dict:
        n = int(self.headers.get("Content-Length", 0))
        if n <= 0 or n > MAX_BODY:
            raise ValueError("INVALID_BODY_SIZE")
        raw = self.rfile.read(n)
        obj = json.loads(raw)
        if not isinstance(obj, dict):
            raise ValueError("INVALID_JSON_OBJECT")
        return obj

    # ---- routing ----
    def do_OPTIONS(self):  # demo CORS preflight (locked to the demo origin)
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "http://localhost:8899")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self):
        route = urlparse(self.path)
        if route.path == "/healthz":
            return self._send(200, {"status": "ok", "synthetic": True})
        if route.path == "/api/handoff/receipt":
            return self._send(200, {"receipt": self.handoff.receipt("handoff-001"), "synthetic": True})
        if route.path == "/api/handoff/provenance":
            return self._send(200, {**STATE.consent.provenance("handoff-001"), "synthetic": True})
        if route.path == "/api/consent/status":
            h = STATE.handoff.g["handoffs"]["handoff-001"]
            org = "org-clinic-a"   # primary route of the demo handoff
            return self._send(200, {**STATE.consent.ledger.status(org, h["kind"], _now_iso()),
                                    "synthetic": True})
        if route.path == "/api/looi/balance":
            member = (parse_qs(route.query).get("member") or [""])[0]
            if member != "member":
                return self._error(403, "MEMBER_DENIED")
            return self._send(200, {"member": member, "balance_points": STATE.looi.points.get(member, 0),
                                    "synthetic": True})
        return self._error(404, "NOT_FOUND")

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            body = self._read_json()
        except (ValueError, json.JSONDecodeError) as e:
            return self._error(400, str(e) or "INVALID_JSON")

        try:
            if path == "/api/meal":
                return self._meal(body)
            if path == "/api/egfr":
                return self._egfr(body)
            if path == "/api/intake":
                return self._intake(body)
            if path == "/api/handoff/ack":
                return self._ack(body)
            if path == "/api/consent/revoke":
                return self._consent_revoke(body)
            if path == "/api/looi/earn":
                return self._looi_earn(body)
            if path == "/api/looi/redeem":
                return self._looi_redeem(body)
            return self._error(404, "NOT_FOUND")
        except LooiError as e:
            return self._error(403, str(e))
        except ValueError as e:
            return self._error(422, str(e))

    # ---- handlers (each validates explicit field sets — fail closed) ----
    def _meal(self, b):
        if set(b) - {"food", "day"}:
            return self._error(422, "UNEXPECTED_FIELDS")
        food = b.get("food")
        if not isinstance(food, str) or food not in FOOD_DB:
            return self._error(422, "UNKNOWN_FOOD")
        day = b.get("day") or {"sodium_mg": 0, "potassium_mg": 0}
        if not (isinstance(day, dict) and isinstance(day.get("sodium_mg"), int)
                and isinstance(day.get("potassium_mg"), int)):
            return self._error(422, "INVALID_DAY_TOTALS")
        return self._send(200, {"food": food, "verdicts": evaluate_food(food, day),
                                "limits": LIMITS, "synthetic": True})

    def _egfr(self, b):
        req = {"sex", "age_years", "baseline_umol_l", "current_umol_l"}
        if set(b) != req:
            return self._error(422, "FIELD_SET_MISMATCH")
        prev = calculate_egfr_2021(b["sex"], b["age_years"], b["baseline_umol_l"], "umol/L")
        cur = calculate_egfr_2021(b["sex"], b["age_years"], b["current_umol_l"], "umol/L")
        change = percent_change(prev, cur)
        return self._send(200, {"previous_egfr": prev, "current_egfr": cur,
                                "egfr_percent_change": change,
                                "safety_flags": safety_flags(None, None, change),
                                "synthetic": True})

    def _intake(self, b):
        if set(b) != {"text", "volume_ml", "confidence"}:
            return self._error(422, "FIELD_SET_MISMATCH")
        receipt = verify_intake_text(b["text"], b["volume_ml"], b["confidence"])
        return self._send(200, {**receipt, "synthetic": True})

    def _ack(self, b):
        if set(b) - {"coordinator", "at"}:
            return self._error(422, "UNEXPECTED_FIELDS")
        coord = b.get("coordinator")
        at = b.get("at")
        if not isinstance(coord, str) or not isinstance(at, str) or len(at) > 40:
            return self._error(422, "INVALID_FIELDS")
        receipt = STATE.consent.acknowledge("handoff-001", coord, at)
        return self._send(200, {**receipt, "synthetic": True})

    def _consent_revoke(self, b):
        if set(b) - {"consent_id", "at"}:
            return self._error(422, "UNEXPECTED_FIELDS")
        cid = b.get("consent_id")
        at = b.get("at")
        if not isinstance(cid, str) or not isinstance(at, str) or len(at) > 40 or len(cid) > 40:
            return self._error(422, "INVALID_FIELDS")
        try:
            rec = STATE.consent.ledger.revoke(cid, at)
        except ValueError as e:
            return self._error(422, str(e))
        return self._send(200, {"revoked": True, **rec, "effect": "fail-closed: further acks rejected",
                                "synthetic": True})

    def _looi_earn(self, b):
        if set(b) != {"actor", "member", "activity", "confirmed_by_user"}:
            return self._error(422, "FIELD_SET_MISMATCH")
        r = STATE.looi.earn(b["actor"], b["member"], b["activity"],
                            {"confirmed_by_user": b["confirmed_by_user"]})
        return self._send(200, {**r, "synthetic": True})

    def _looi_redeem(self, b):
        if set(b) != {"member", "item"}:
            return self._error(422, "FIELD_SET_MISMATCH")
        if b["member"] != "member":
            return self._error(403, "MEMBER_DENIED")
        r = STATE.looi.redeem(b["member"], b["member"], b["item"])
        return self._send(200, {**r, "synthetic": True})

def main():
    host, port = "127.0.0.1", 8090   # localhost-only: never expose without auth hardening
    srv = ThreadingHTTPServer((host, port), Handler)
    print(f"PAIR-Elderly-Care API on http://{host}:{port}  (synthetic demo)")
    srv.serve_forever()

if __name__ == "__main__":
    main()
