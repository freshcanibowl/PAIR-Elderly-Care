# PAIR-Elderly-Care Design System

Generated with `design_token_generator.py` — brand `#B3405A` (deep rose), `modern` preset,
plus a documented **elder-first variant extension**. Files: `web/design-tokens.css` (CSS variables),
`web/design-tokens.json` (Figma/Tokens Studio import).

## Layer model

```
design-tokens.css  (generated primitives: colors.primary-50…900, spacing 8pt grid,
                    sizing, borders, shadows, motion, breakpoints)
        ↓ semantic bridge
styles.css         (component styles consume only semantic tokens:
                    --primary, --safe, --danger-ink, --warn-bg, --radius…)
```

## Elder-first extension (why we deviate from the generator defaults)

| Token | Generator default | Elder variant | Reason |
|---|---|---|---|
| root font | 16px | **18px** | presbyopia-friendly body text |
| body | 1rem (16px) | **1.5rem (24px)** | all body text ≥24px |
| touch target | 32–40px (sm/md buttons) | **≥44px, primary actions 56–96px** | WCAG 2.5.5 + tremor/dexterity |
| radius | 8px (modern) | **18px** | softer visual field, clearer card grouping |
| paper surface | #FFFFFF | **#fffdf7 warm** | reduces glare for cataract-friendly reading |

The generator's 32/40px button scale remains in tokens for the clinic/doctor views
where dense data tables are acceptable (working-age professional users).

## WCAG contrast audit (verified programmatically)

| Combination | Ratio | Level |
|---|---|---|
| ink #1a1a2e on paper #fffdf7 | 16.77:1 | AAA |
| ink-soft #44445c on white | 9.43:1 | AAA |
| warn-ink on warn-bg | 8.31:1 | AAA |
| danger-ink on danger-bg | 7.92:1 | AAA |
| safe #1d6e4a on white | 6.21:1 | AAA |
| white on primary #b3405a | 5.53:1 | AA (large text AAA) |
| primary #b3405a on white | 5.53:1 | AA |

## Component inventory (atoms → organisms)

| Tier | Components | Tokens consumed |
|---|---|---|
| Atom | `.big-btn`, `.pill-btn`, `.q-btn`, `.lang-btn`, `.chip` | colors.primary/safe/danger, sizing.touch-min, borders.radius, shadows |
| Atom | `.missy-avatar` | borders, shadows |
| Molecule | `.card`, `.meal-btn` grid, `.chat-msg` (user/missy variants), `.gr-header/body/footnote` | surface, spacing.md/lg, typography scale |
| Molecule | `.field input` (login), `.demo-acct` | colors.primary, borders, touch-min |
| Organism | tablist `.tabs/.tab` (ARIA tabs), `#guardrailResult` (block/caution/ok variants), `#handoffPreview`, clinic `#queueList` | semantic states (success/warning/error), typography, spacing |
| Organism | `.chat-log` with `aria-live`, `.audit-log`, `#roleBar` | motion (pulse), z-index, spacing |

### Component states implemented

- Buttons: hover (none — touch device), active (inverted), disabled (`.pill-btn:disabled`)
- Guardrail card: `block` (danger), `caution` (warning), `ok` (success) variants
- Tabs: ARIA `aria-selected` + visual `.active`
- Chat: `chat-user` vs `chat-missy` variants with tag
- Focus: visible outline on login inputs (3px primary)

## Responsive behavior

Mobile-first single column, max-width 30rem (34rem ≥480px), meal grid 2→3 columns at 480px.
The app is intentionally phone-shaped for all roles — clinic tablet use is a documented future variant
(it would consume the generator's untouched `sizing-container-md/lg` tokens).

## Developer handoff

- **CSS**: link `design-tokens.css` before `styles.css` (done in both index.html and login.html? — login.html inlines its own styles; it consumes the same semantic names via fallbacks)
- **Figma**: import `design-tokens.json` with Tokens Studio
- **Rule**: no hardcoded colors/radii in component CSS — additions must map to a token or extend the elder-first block with a comment
