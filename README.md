# PAIR Elderly Care — Zero-Hallucination Clinical AI for Super-Aged Cities

**Ai Missy** (senior-facing multimodal companion) + **PAIR** (institutional handoff network).
This repo is the *unified synthesis* of six prior prototypes — keep only what is proven, deterministic, and testable.

Built for SusHi Tech Tokyo 2027 (Pitch Contest). All data synthetic; no diagnosis, no prescribing.

## What was merged from where

| Source repo | Kept here | Why |
|---|---|---|
| `freshcanibowl/pair-renal-care` | `core/renal_engine.py` — 2021 CKD-EPI eGFR, red-line flags (K≥6.0, SBP≥180, ΔeGFR≤−25%), explanation contract | Best deterministic clinical math, already test-validated |
| `corwinlim/pair-handoff-graph` | `core/handoff.py` — delegation + shift + route-rank eligibility, backup route on revoke, exactly-once receipts | The read-receipt/eligibility layer (rebuilt stdlib-only, no DB dependency) |
| `freshcanibowl/ai-missy-offline-qvac` | `core/intake_guards.py` — negation & hypothetical-time voice-log guards, confidence gate, fail-closed envelope | The anti-hallucination intake layer |
| `freshcanibowl/ACE` | gateway adapter pattern (schema-validated engine calls, read-only snapshots) | Referenced architecture; web demo follows the same boundary |
| `freshcanibowl/CareRelay` | tool-call verification pattern (metadata cross-check) | Informs receipt/ack design |
| `freshcanibowl/looi-webapp` | `core/looi.py` — $Looi dual-unit ledger (sen ⟂ points, never convertible), nonessential-only catalogue, **care eligibility independent of purchases**, hash-chained audit | The incentive layer; distilled from Build 04.0's four-entitlement spec |
| `freshcanibowl/ace-recovery-observer` | HMAC maker/checker dual-control (two-person rule) on programme changes | Authority gate; AI holds no approver role |
| `freshcanibowl/aimissy_hybrid` | — | Empty repo, nothing to merge |

**Dropped on purpose:** Tencent TokenHub adapters, QVAC subprocess runtime, OpenMinion dependency, ship-gate paperwork — hackathon-era scaffolding that adds install weight without adding to the pitch story. The unified core is **stdlib-only Python**; the web demo is **dependency-free static JS**.

## Architecture

```
Senior (JA/EN, ≥44px targets) ──voice/photo──▶ Intake Guards (negation / hypothetical / confidence)
                                                      │ fail-closed
                                               Deterministic Engines
                                               ├── Guardrails (Washoku sodium/K ceilings → BLOCK/PASS + rule IDs)
                                               ├── Renal Engine (CKD-EPI eGFR + red-lines)
                                               └── Handoff Graph (eligibility → receipt, exactly-once)
                                                      │
                              Audit log (every decision, timestamped) ──▶ Family / Pharmacy / Clinic
```

## Run

```bash
# core tests (19 tests, <1s, zero deps)
python -m unittest discover -s tests -v

# web demo
cd web && npx http-server -p 8899   # → http://localhost:8899
```

## Web demo tour (60-second booth script)

1. Home → clinical snapshot card: eGFR 55.0 → 32.9 (−40.2%), 🚩 prompt-review flag, cause explicitly *not* inferred.
2. Meal tab → tap Ramen → ⛔ `CKD-003-SODIUM` block card. Tap Rice → ✅ pass.
3. Voice tab → tap the "meds forgotten" chip → passive flag added to summary.
4. Family tab → 30-second summary updated → **いま送る** → handoff eligibility check → receipt shown; pressing again is **rejected as duplicate**.
5. Airplane mode → offline safety banner (on-device mode) + audit entry.
6. **Looi tab** → log a meal (+1pt) or confirm meds (+2pt) → redeem photo print (10pt) → try clinic transport **without eligibility** → rejected even with points → eligibility granted by PAIR checker (in core tests) → transport reserves at **0 points** (sponsor-funded).

## The $Looi economic design (why investors should care)

$Looi is the engagement + monetization bridge: healthy habits earn points (deterministic schedule,
AI companion can earn *for* the member but only on user-confirmed events), points redeem a
cost-capped **nonessential** catalogue, and sponsored **essential** care services (transport,
meal delivery, essentials) are eligibility-gated and **never purchasable** — the ethical firewall
is a tested invariant (`test_care_never_bought_with_points`). Programme changes require HMAC
maker/checker dual control; the AI actor holds no approver role. Full commerce layers
(Local/Alliance vouchers, settlement) remain in `looi-webapp` Build 04.0.

## Safety boundary

The deterministic engines control all escalation state. The LLM (Ai Missy) may only explain
confirmed evidence per the bundled `explanation_contract` (`may_explain` / `must_not_claim`).
Unknown foods fail closed. Duplicate acknowledgements are rejected. Every decision is audit-logged.

## Roadmap (post-application)

- JAHIS/HL7 FHIR export behind the handoff graph receipts
- Kampo–prescription interaction rule base
- On-device SLM offline pack (replaces the QVAC subprocess with a static bundle)
