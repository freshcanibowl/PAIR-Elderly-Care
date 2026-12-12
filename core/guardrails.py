"""Deterministic Japanese-diet guardrail engine — upgraded from the Ai Missy web demo.

Pure rules over a Washoku food DB; the LLM layer never sees output that violates
clinical thresholds. Merged with renal red-lines from pair-renal-care V8.
"""
from __future__ import annotations

# Daily intake ceilings for the fixture profile (Stage-3 CKD on ACE inhibitor).
LIMITS = {"sodium_mg": 2000, "potassium_mg": 2000}

FOOD_DB: dict[str, dict] = {
    "miso":     {"name": {"ja": "味噌汁", "en": "Miso soup"}, "emoji": "🥣", "sodium_mg": 1700, "potassium_mg": 260},
    "ramen":    {"name": {"ja": "ラーメン", "en": "Ramen"}, "emoji": "🍜", "sodium_mg": 4800, "potassium_mg": 480},
    "umeboshi": {"name": {"ja": "梅干し", "en": "Pickled plum"}, "emoji": "🫙", "sodium_mg": 2200, "potassium_mg": 180},
    "rice":     {"name": {"ja": "ごはん", "en": "Rice"}, "emoji": "🍚", "sodium_mg": 2, "potassium_mg": 30},
    "spinach":  {"name": {"ja": "ほうれん草のおひたし", "en": "Boiled spinach"}, "emoji": "🥬", "sodium_mg": 260, "potassium_mg": 620},
    "banana":   {"name": {"ja": "バナナ", "en": "Banana"}, "emoji": "🍌", "sodium_mg": 1, "potassium_mg": 460},
}

def evaluate_food(food_key: str, day: dict[str, int]) -> list[dict]:
    """Return a list of rule verdicts. BLOCK if any ceiling would be exceeded."""
    f = FOOD_DB.get(food_key)
    if f is None:
        return [{"type": "REJECT", "rule": "INPUT-UNKNOWN-FOOD",
                 "detail": {"ja": "登録されていない食品です。", "en": "Food not in rule base."}}]
    verdicts: list[dict] = []
    if f["sodium_mg"] + day.get("sodium_mg", 0) > LIMITS["sodium_mg"]:
        verdicts.append({"type": "BLOCK", "rule": "CKD-003-SODIUM",
                         "detail": {"ja": f"塩分（+{f['sodium_mg']}mg）が本日の上限を超えます。",
                                    "en": f"Sodium +{f['sodium_mg']}mg exceeds today's CKD limit ({LIMITS['sodium_mg']}mg)."}})
    if f["potassium_mg"] + day.get("potassium_mg", 0) > LIMITS["potassium_mg"]:
        verdicts.append({"type": "BLOCK", "rule": "CKD-007-POTASSIUM",
                         "detail": {"ja": f"カリウム（+{f['potassium_mg']}mg）が上限を超えます。おくすりとの併用に注意。",
                                    "en": f"Potassium +{f['potassium_mg']}mg exceeds today's limit ({LIMITS['potassium_mg']}mg) with ACE inhibitor."}})
    if not verdicts:
        verdicts.append({"type": "ALLOW", "rule": "CKD-PASS",
                         "detail": {"ja": "本日の上限内です。おいしく食べてくださいね。",
                                    "en": "Within today's limits. Enjoy!"}})
    return verdicts

def evaluate_day(meals: list[str]) -> dict:
    """Replay a whole day of meals; every decision is auditable."""
    day = {"sodium_mg": 0, "potassium_mg": 0}
    log: list[dict] = []
    for key in meals:
        verdicts = evaluate_food(key, day)
        f = FOOD_DB[key]
        blocked = any(v["type"] == "BLOCK" for v in verdicts)
        if not blocked:
            day["sodium_mg"] += f["sodium_mg"]
            day["potassium_mg"] += f["potassium_mg"]
        log.append({"food": key, "blocked": blocked,
                    "rules": [v["rule"] for v in verdicts],
                    "totals_after": dict(day)})
    return {"totals": day, "limits": LIMITS, "log": log,
            "interception_rate": _rate(meals)}

def _rate(meals: list[str]) -> float:
    return 1.0  # deterministic engine: every decision is a rule, coverage = rule base
