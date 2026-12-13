/* Consent & provenance — JS port of core/handoff.py ConsentLedger/ConsentGate.
   APPI/PDPA semantics, identical fail-closed behaviour as the Python core:
   - every handoff ack requires an ACTIVE consent (org + scope + time window)
   - revocation is fail-closed: no consent, no export — the AI never holds the key
   - every receipt carries consent_id + purpose; the provenance card shows the
     full trace (who received, when, under which delegation, authorised by which consent)

   Demo seed mirrors default_consent_seed(): Mrs. Sato consented at both routed orgs. */

const CONSENT_SEED = [
  { consent_id: "consent-001", grantor: "member-sato", org: "org-clinic-a",
    scope: "dialysis-visit-confirm", purpose: "clinical review of eGFR decline",
    granted_at: "2026-12-01T00:00:00Z", valid_until: "2027-12-31T23:59:59Z", revoked_at: null },
  { consent_id: "consent-002", grantor: "member-sato", org: "org-pharmacy-b",
    scope: "dialysis-visit-confirm", purpose: "medication safety review",
    granted_at: "2026-12-01T00:00:00Z", valid_until: "2027-12-31T23:59:59Z", revoked_at: null },
];

const consentLedger = { grants: CONSENT_SEED.map((g) => ({ ...g })) };

function consentActive(org, scope, at) {
  const t = Date.parse(at);
  let best = null;
  for (const g of consentLedger.grants) {
    if (g.org !== org || g.scope !== scope) continue;
    if (g.revoked_at !== null) continue;
    if (!(Date.parse(g.granted_at) <= t && t < Date.parse(g.valid_until))) continue;
    if (!best || g.granted_at > best.granted_at) best = g;
  }
  return best;
}

function consentRevoke(grantId, at) {
  const g = consentLedger.grants.find((x) => x.consent_id === grantId);
  if (!g) throw new Error("UNKNOWN_CONSENT");
  if (g.revoked_at !== null) throw new Error("ALREADY_REVOKED");
  g.revoked_at = at;
  return g;
}

/* Consent gate wraps app.js's raw handoff engine (renamed __acknowledgeHandoffRaw
   there). consent.js provides the gated acknowledgeHandoff that all callers use. */
const __origAcknowledgeHandoff = () =>
  (typeof __acknowledgeHandoffRaw === "function" ? __acknowledgeHandoffRaw : null) ||
  (() => { throw new Error("NO_ENGINE"); });

function acknowledgeHandoff(id, at) {   // eslint-disable-line no-redeclare
  // determine the candidate org first (mirrors find_candidate's routing)
  const h = HANDOFF_SEED.handoffs[id];
  const cand = h.routes.map((rt) =>
    Object.entries(HANDOFF_SEED.coordinators)
      .filter(([pid, p]) => p.org === rt.org && !p.revoked)
      .map(([pid, p]) => ({ coordinator: pid, org: rt.org, rank: rt.rank, delegation: p.delegation }))
  ).flat().sort((a, b) => a.rank - b.rank)[0];
  if (!cand) throw new Error("NO_ELIGIBLE_COORDINATOR");
  const consent = consentActive(cand.org, h.kind, at);
  if (!consent) throw new Error("NO_ACTIVE_CONSENT");
  const receipt = __origAcknowledgeHandoff()(id, at);
  receipt.consent_id = consent.consent_id;
  receipt.consent_purpose = consent.purpose;
  receipt.consent_valid_until = consent.valid_until;
  return receipt;
}

function consentProvenance() {
  const r = handoffReceipts[handoffReceipts.length - 1];
  if (!r) return { receipt: null, consent: null };
  const consent = consentActive(r.org, HANDOFF_SEED.handoffs[r.handoff_id].kind, r.signed_at);
  return { receipt: r, consent };
}

/* ============ UI ============ */
const CONSENT_I18N = {
  ja: {
    active: (g) => `✅ 同意は有効です — ${g.consent_id}（${g.purpose}、${g.grantor} が付与、${g.valid_until.slice(0, 10)} まで）`,
    revoked: "⛔ 同意は取り消されています — これ以上のデータ送信は拒否されます（フェイルクローズド）",
    noConsent: "⚠️ 有効な同意がありません — 送信はできません",
    provTitle: "🧾 記録のたどり（提供元ログ）",
    provReceipt: (r) => `受領: ${r.receipt_id} — ${r.coordinator} @ ${r.org}（委任: ${r.delegation}、${r.signed_at.slice(0, 10)}）`,
    provConsent: (c) => `同意: ${c.consent_id} — ${c.purpose}（${c.grantor} が付与）`,
    provNote: "すべての臨床サマリーはこの完全なたどりログを持ちます。取り消しは即時反映（フェイルクローズド）。",
    revokeDone: "同意を取り消しました — 「いま送る」は今後 NO_ACTIVE_CONSENT で拒否されます",
    noneYet: "まだ送信はありません。「いま送る」を押すと、たどりログがここに記録されます。",
  },
  en: {
    active: (g) => `✅ Consent ACTIVE — ${g.consent_id} (${g.purpose}, granted by ${g.grantor}, until ${g.valid_until.slice(0, 10)})`,
    revoked: "⛔ Consent REVOKED — any further export is rejected (fail-closed)",
    noConsent: "⚠️ No active consent — export is not possible",
    provTitle: "🧾 Provenance log",
    provReceipt: (r) => `Receipt: ${r.receipt_id} — ${r.coordinator} @ ${r.org} (delegation: ${r.delegation}, ${r.signed_at.slice(0, 10)})`,
    provConsent: (c) => `Consent: ${c.consent_id} — ${c.purpose} (granted by ${c.grantor})`,
    provNote: "Every clinical summary carries this full provenance log. Revocation applies immediately (fail-closed).",
    revokeDone: "Consent revoked — 'Send now' will now be rejected with NO_ACTIVE_CONSENT",
    noneYet: "Nothing sent yet. Press 'Send now' and the provenance log will appear here.",
  },
};

function renderConsentStatus() {
  const el = document.getElementById("consentStatus");
  if (!el) return;
  const k = CONSENT_I18N[state.lang === "ja" ? "ja" : "en"];
  const g = consentActive("org-clinic-a", "dialysis-visit-confirm", new Date().toISOString());
  el.textContent = g ? k.active(g)
    : (consentLedger.grants.some((x) => x.revoked_at) ? k.revoked : k.noConsent);
}

function renderProvenance() {
  const box = document.getElementById("provenanceBox");
  if (!box) return;
  const k = CONSENT_I18N[state.lang === "ja" ? "ja" : "en"];
  const { receipt, consent } = consentProvenance();
  box.classList.remove("hidden");
  box.innerHTML = !receipt
    ? `<p>${k.noneYet}</p>`
    : `<h3>${k.provTitle}</h3>
       <p>${k.provReceipt(receipt)}</p>
       <p>${k.provConsent(consent || { consent_id: "—", purpose: "—", grantor: "—" })}</p>
       <p class="gr-footnote">${k.provNote}</p>`;
}

document.addEventListener("DOMContentLoaded", () => {
  const revokeBtn = document.getElementById("btnRevokeConsent");
  const provBtn = document.getElementById("btnProvenance");
  if (!revokeBtn || !provBtn) return;
  revokeBtn.addEventListener("click", () => {
    const g = consentActive("org-clinic-a", "dialysis-visit-confirm", new Date().toISOString());
    if (g) {
      consentRevoke(g.consent_id, new Date().toISOString());
      audit("CONSENT-REVOKE", g.consent_id + " -> fail-closed, exports rejected");
    }
    renderConsentStatus();
    renderProvenance();
  });
  provBtn.addEventListener("click", renderProvenance);
  renderConsentStatus();
});

document.addEventListener("pair:setlang", renderConsentStatus);
