"""Deterministic renal engine — ported from pair-renal-care V8 (unchanged math).

2021 CKD-EPI creatinine eGFR + hard safety red-lines. Calculation aid, not diagnosis.
"""
from __future__ import annotations
from typing import Any

def creatinine_to_mg_dl(value: float, unit: str) -> float:
    if unit == "mg/dL":
        return value
    if unit == "umol/L":
        return value / 88.4
    raise ValueError(f"Unsupported creatinine unit: {unit}")

def calculate_egfr_2021(sex: str, age_years: int, creatinine_value: float, unit: str) -> float:
    if sex not in ("female", "male"):
        raise ValueError("sex must be female or male")
    if not (18 <= age_years <= 120):
        raise ValueError("age out of adult range")
    scr = creatinine_to_mg_dl(creatinine_value, unit)
    kappa = 0.7 if sex == "female" else 0.9
    alpha = -0.241 if sex == "female" else -0.302
    sex_factor = 1.012 if sex == "female" else 1.0
    ratio = scr / kappa
    egfr = 142 * min(ratio, 1) ** alpha * max(ratio, 1) ** -1.200 * 0.9938 ** age_years * sex_factor
    return round(egfr, 1)

def percent_change(previous: float, current: float) -> float:
    if previous == 0:
        raise ValueError("previous value cannot be zero")
    return round(((current - previous) / previous) * 100.0, 1)

def safety_flags(potassium_mmol_l: float | None, systolic_bp: float | None,
                 egfr_change_pct: float | None) -> list[dict[str, str]]:
    flags: list[dict[str, str]] = []
    if potassium_mmol_l is not None and potassium_mmol_l >= 6.0:
        flags.append({"level": "urgent_professional_assessment", "code": "POTASSIUM_HIGH",
                      "message": "This potassium result may require urgent professional assessment."})
    if systolic_bp is not None and systolic_bp >= 180:
        flags.append({"level": "urgent_professional_assessment", "code": "SBP_HIGH",
                      "message": "This blood-pressure reading may require urgent professional assessment."})
    if egfr_change_pct is not None and egfr_change_pct <= -25:
        flags.append({"level": "prompt_medical_review", "code": "EGFR_LARGE_DECLINE",
                      "message": "The eGFR change is large enough to merit prompt medical review; one result alone does not identify the cause."})
    if not flags:
        flags.append({"level": "review_context", "code": "NO_RED_FLAG",
                      "message": "No red-line rule fired. Review trends and context, not single values."})
    return flags

# Explanation contract: the LLM (Ai Missy) may only explain confirmed evidence.
EXPLANATION_CONTRACT = {
    "may_explain": [
        "that eGFR is an estimate",
        "that trends can matter more than one isolated result",
        "possible contextual factors such as hydration, illness, medicines, exercise, or recent tests",
    ],
    "must_not_claim": [
        "a definitive diagnosis",
        "that a specific food or drink caused the change",
        "acute kidney injury based on this pipeline alone",
    ],
    "next_questions": [
        "Any vomiting, diarrhoea, fever, or reduced fluid intake?",
        "Any recent NSAID use, medication change, or contrast imaging?",
        "Any major change in urine output, swelling, breathlessness?",
        "Was the repeat test performed by the same laboratory?",
    ],
}

def evaluate(profile: dict[str, Any], previous: dict[str, Any], current: dict[str, Any]) -> dict[str, Any]:
    prev_egfr = previous.get("egfr_reported") or calculate_egfr_2021(
        profile["sex"], profile["age_years"], previous["serum_creatinine_value"], previous["serum_creatinine_unit"])
    cur_egfr = current.get("egfr_reported") or calculate_egfr_2021(
        profile["sex"], profile["age_years"], current["serum_creatinine_value"], current["serum_creatinine_unit"])
    change = percent_change(prev_egfr, cur_egfr)
    return {
        "trend": {"previous_egfr_used": prev_egfr, "current_egfr_used": cur_egfr, "egfr_percent_change": change},
        "safety_flags": safety_flags(current.get("potassium_mmol_l"), current.get("systolic_bp"), change),
        "explanation_contract": EXPLANATION_CONTRACT,
        "disclaimer": "Deterministic calculation aid using simulated data. Does not diagnose or prescribe.",
    }
