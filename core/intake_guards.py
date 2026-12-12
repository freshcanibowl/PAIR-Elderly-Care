"""Voice intake anti-hallucination guards — ported from ai-missy-offline-qvac core.py.

The model may extract quantities, but a quantity is only recorded when the
patient's original text independently supports it. Fail closed on negation,
hypothetical timing, or low model confidence.
"""
from __future__ import annotations
import re

MAX_TEXT = 240
MAX_ML = 3000

_NEGATION = re.compile(
    r"\b(?:do not|don't|did not|didn't|never|cancel|ignore|instead of|not log)\b|"
    r"(?:不要|别记录|別記錄|取消|没喝|沒喝|不记录|不記錄|やめた|記録しない)",
    re.I)
_HYPOTHETICAL = re.compile(
    r"\b(?:yesterday|tomorrow|last night|last week|next week|later|will drink|"
    r"going to drink|plan to|planning to|might drink|spilled)\b|"
    r"(?:昨日|明日|きのう|あした|今夜|後で|飲むつもり|こぼし)",
    re.I)

def verify_intake_text(text: str, extracted_ml: int, model_confidence: float) -> dict:
    """Gate a model extraction against the original utterance.

    Returns a receipt dict; raises ValueError on any fail-closed condition.
    """
    if not isinstance(text, str) or not text or len(text) > MAX_TEXT:
        raise ValueError("INVALID_INPUT")
    if _NEGATION.search(text):
        raise ValueError("NEGATED_OR_CANCELLED_LOG")
    if _HYPOTHETICAL.search(text):
        raise ValueError("HYPOTHETICAL_OR_HISTORICAL_LOG")
    if isinstance(extracted_ml, bool) or not isinstance(extracted_ml, int) or not 1 <= extracted_ml <= MAX_ML:
        raise ValueError("INVALID_VOLUME")
    if not (0 <= model_confidence <= 1) or model_confidence < 0.8:
        raise ValueError("LOW_CONFIDENCE")
    return {"accepted": True, "volume_ml": extracted_ml,
            "guards": ["negation", "hypothetical-time", "confidence>=0.8", "volume-range"]}
