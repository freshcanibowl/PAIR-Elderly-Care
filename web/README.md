# Ai Missy — Senior-Facing Demo (PAIR × Ai Missy)

Static, zero-dependency demo for **SusHi Tech Tokyo 2027 — Slide 6 (Existing Product)**.
Pure HTML/CSS/JS. No build step, no framework, no API keys.

## Run locally
```
cd demo
npx http-server -p 8899     # or: python -m http.server 8899
open http://localhost:8899
```

## Deploy (pick one)
- **Vercel:** `npx vercel demo --prod` (framework preset: Other)
- **Netlify:** drag the `demo/` folder into app.netlify.com/drop
- **GitHub Pages:** push `demo/` to a repo → Settings → Pages → deploy from branch

## What it demonstrates (pitch mapping)
| Demo feature | Pitch slide | Claim it evidences |
|---|---|---|
| Deterministic food guardrail (CKD-003 sodium / CKD-007 potassium rules block miso soup, ramen, umeboshi, banana, spinach) | Slide 4/6 | "Zero-hallucination guardrails — rule-based, not model guesswork" |
| JA/EN one-tap UI, ≥44px targets, aria-live, WCAG AA contrast | Slide 4 | "Senior-first multimodal edge intake" |
| Offline banner reacts to real connectivity | Slide 5 | "Disaster-resilient offline edge" |
| Voice diary chips → passive sleep/pain/meds-flag analysis | Slide 5 | "Cognitive & frailty early-warning" |
| 30-second handoff summary + audit log (every guardrail decision timestamped) | Slide 3/12 | "PAIR Handoff Graph" + consent & audit trail |

## Demo script for the booth (60 seconds)
1. Tap 味噌汁 (miso soup) → red BLOCK card with rule ID `CKD-003`.
2. Tap ごはん (rice) → green PASS. Point out the rule IDs — determinism, not AI guessing.
3. Tap the sleep voice chip → passive analysis added to the handoff summary.
4. Switch to 家族へ → 30-second summary updated → いま送る → audit log records the FHIR export.
5. Flip on airplane mode → offline safety banner appears on-device.

## Honest limitation (say this if judges ask)
This demo runs the rule engine client-side with a fixture patient (Stage-3 CKD, 78F).
The production backend, FHIR endpoint and multi-tenant isolation live in the PAIR codebase.
