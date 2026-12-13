/* Patient medical chart — clinic/doctor "fast diagnosis" view.
   Hospital login lands here: the patient's medical records and healthcare history
   on one screen, so the fastest path to a diagnosis is reading, not hunting.
   The 3-tier PAIR response is preserved and visible:
   - act: family (Hanako/Taro) gently notified
   - urgent: alert sent + prompt check-up at the nearby clinic recommended
   - every dispatch is in the audit log (ANALYTICS-ALERT / ANALYTICS-URGENT)
   All data synthetic; Missy/analytics engine never diagnoses. */

/* Seed history for the demo patient (Mrs. Sato, 78F — mirrors PATIENT in app.js).
   Clinical logins see this immediately; senior logins see only their own session records. */
const PATIENT_SEED = [
  { type: "bp",      v1: 138, v2: 84,  t: "12-02 09:10", flag: null },
  { type: "bp",      v1: 142, v2: 88,  t: "12-05 09:05", flag: null },
  { type: "bp",      v1: 148, v2: 92,  t: "12-08 09:12", flag: null },
  { type: "glucose", v1: 118, v2: null, t: "12-02 07:40", flag: null },
  { type: "glucose", v1: 126, v2: null, t: "12-05 07:38", flag: null },
  { type: "glucose", v1: 131, v2: null, t: "12-09 07:45", flag: null },
  { type: "hba1c",   v1: 6.2,  v2: null, t: "11-28 定期", flag: null },
  { type: "lipids",  v1: 138,  v2: null, t: "11-28 定期", flag: null },
  { type: "uric",    v1: 6.1,  v2: null, t: "11-28 定期", flag: null },
  { type: "liver",   v1: 28,   v2: null, t: "11-28 定期", flag: null },
  { type: "hr",      v1: 78,   v2: null, t: "12-08 09:12", flag: null },
];

const PATIENT_HISTORY_NOTES = [
  { ja: "CKD stage 3（eGFR 48 → 33、経過観察中）", en: "CKD stage 3 (eGFR 48 → 33, under observation)" },
  { ja: "高血圧 — ACE阻害薬（AMSUL-DF 50mg）朝1回", en: "Hypertension — ACE inhibitor (AMSUL-DF 50mg) every morning" },
  { ja: "2026-11 eGFR大幅低下 → clinicレビュー済み（PAIR受領）", en: "2026-11 large eGFR decline → clinic review completed (PAIR receipt)" },
  { ja: "睡眠中断・夜間頻尿の訴え（音声日記より 12-06）", en: "Sleep interruption / nocturia reports (voice diary, 12-06)" },
];

function seedPatientRecords() {
  if (recStore.length) return;   // senior session already has records — don't duplicate
  PATIENT_SEED.forEach((r) => {
    const def = REC_DEFS[r.type];
    const flag = def.two ? def.check(r.v1, r.v2) : def.check(r.v1);
    recStore.push({ ...r, flag });
  });
}

function renderPatientView() {
  const langK = state.lang === "ja" ? "ja" : "en";
  const ja = langK === "ja";

  // profile
  const prof = document.getElementById("patProfile");
  if (prof) {
    prof.innerHTML =
      `<p><strong>${ja ? "患者" : "Patient"}:</strong> ${ja ? "佐藤 幸子（78歳・女性）" : "Sachiko Sato (78F)"}</p>
       <p><strong>${ja ? "通院先" : "Registered clinic"}:</strong> ${NEARBY_CLINIC.name[langK]}</p>
       <p><strong>${ja ? "既往・現在治療" : "History & current care"}:</strong></p>
       <ul class="pat-notes">${PATIENT_HISTORY_NOTES.map((n) => `<li>• ${n[langK]}</li>`).join("")}</ul>`;
  }

  // latest vitals + prediction (uses the same analytics engine)
  const vitals = document.getElementById("patVitals");
  if (vitals) {
    const report = runAnalytics();
    if (!report.results.length) {
      vitals.innerHTML = `<p class="gr-footnote">${ja ? "記録なし" : "No records"}</p>`;
    } else {
      vitals.innerHTML = report.results.map((r) => {
        const cls = r.risk === "urgent" ? "r-urgent" : r.risk === "act" ? "r-act" : "r-ok";
        const dir = ja ? (r.slope > 0 ? "上昇↗" : r.slope < 0 ? "下降↘" : "横ばい→") : (r.slope > 0 ? "rising↗" : r.slope < 0 ? "falling↘" : "flat→");
        return `<div class="rec-item"><strong>${r.def.label[langK]}</strong>: ${r.cur} ${r.def.unit}
          <span class="r-flag ${cls}">${dir} · ${ja ? "予測" : "proj"} ${Math.round(r.projected)}${r.def.unit}</span>
          <div class="r-date">${r.count} ${ja ? "件の記録" : "records"}</div></div>`;
      }).join("");
    }
  }

  // 3-tier alert status (re-derives from the same engine, then reports dispatch state)
  const alerts = document.getElementById("patAlerts");
  if (alerts) {
    const report = runAnalytics();
    const w = report.worst;
    const tier = w ? w.risk : "stable";
    const rows = ja ? [
      ["stable", "✅ 安定 — 注意喚起は不要"],
      ["act", "🚩 注意ゾーン — 家族（花子・太郎）へ「そっと見守って」通知済み"],
      ["urgent", "🚨 緊急ゾーン — 家族へアラート送信 + 近隣clinic（田中クリニック）へ早めの受診を案内済み"],
    ] : [
      ["stable", "✅ Stable — no alert warranted"],
      ["act", "🚩 Caution zone — family (Hanako/Taro) notified to gently keep watch"],
      ["urgent", "🚨 Urgent zone — alert sent to family + prompt check-up at nearby clinic (Tanaka) advised"],
    ];
    const cur = rows.find((r) => r[0] === tier) || rows[0];
    alerts.innerHTML = `<p class="pat-alert-line ${tier === "urgent" ? "r-urgent" : tier === "act" ? "r-act" : "r-ok"}"><strong>${cur[1]}</strong></p>
      <p class="gr-footnote">${ja
        ? "※ アラートは傾向計算に基づき自動送信（ANALYTICS-ALERT / ANALYTICS-URGENT として監査ログに記録）。診断ではありません。"
        : "Alerts auto-dispatch from trend math and are recorded in the audit log (ANALYTICS-ALERT / ANALYTICS-URGENT). Not a diagnosis."}</p>`;
  }

  // full healthcare history
  const hist = document.getElementById("patHistory");
  if (hist) {
    hist.innerHTML = recStore.slice().reverse().map((r) => {
      const def = REC_DEFS[r.type];
      const val = def.two ? `${r.v1}/${r.v2}` : r.v1;
      return `<div class="rec-item"><strong>${def.label[langK]}</strong>: ${val} ${def.unit}
        <span class="r-flag">${REC_STATUS[r.flag][langK]}</span>
        <div class="r-date">${esc(r.t)}</div></div>`;
    }).join("") || `<p class="gr-footnote">${ja ? "まだ記録はありません" : "No records yet"}</p>`;
  }

  // audit trail of alert evidence
  const auditEl = document.getElementById("patAuditLog");
  if (auditEl) {
    const items = state.audit.filter((a) => a.rule.startsWith("ANALYTICS-") || a.rule.startsWith("RECORD-"));
    auditEl.innerHTML = (items.length ? items : [{ t: "—", rule: "ANALYTICS-ALERT", outcome: ja ? "待機中（アラート条件未達）" : "standby (threshold not met)" }])
      .slice(0, 10).map((a) => `<li><time>${esc(a.t)}</time> — <strong>${esc(a.rule)}</strong> → ${esc(a.outcome)}</li>`).join("");
  }
}

/* Clinical login lands on the patient chart (fastest path to diagnosis). */
document.addEventListener("DOMContentLoaded", () => {
  const s = window.AIMISSY_SESSION;
  if (!s || (s.role !== "clinic" && s.role !== "doctor")) return;
  seedPatientRecords();
  dispatchAlerts(runAnalytics());   // record the alert evidence trail for this view
  renderPatientView();
});

/* Language switch re-renders the chart */
document.addEventListener("pair:setlang", renderPatientView);
