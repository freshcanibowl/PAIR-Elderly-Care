/* Medical Data Analytics — deterministic trend prediction over logged vitals.
   Pre-caution over cure: Ai Missy watches the numbers so the family doesn't have to.
   Design rules (mirrors core guardrail philosophy):
   - Prediction = trend math (least-squares slope) + thresholds. No cause inference, no diagnosis.
   - Alerting: "act" risk alerts family members; "urgent" additionally recommends a prompt
     check-up at the nearest clinic. Alert goes through the audit log (evidence trail).
   - Missing data stays missing — an empty record set is reported as "no data yet", never zero. */

/* ============ Risk thresholds per record type ============
   projDays: how far ahead to project the trend.
   guard: projected value at which family is alerted (act),
          and the urgent ceiling that recommends a prompt clinic visit. */
const ANA_DEFS = {
  bp:      { metric: "sys", projDays: 30, act: 150, urgent: 180,
             label: { ja: "血圧（上）", en: "Blood pressure (systolic)" }, unit: "mmHg" },
  glucose: { projDays: 30, act: 160, urgent: 200,
             label: { ja: "血糖", en: "Blood glucose" }, unit: "mg/dL" },
  hba1c:   { projDays: 90, act: 7.0, urgent: 9.0,
             label: { ja: "HbA1c", en: "HbA1c" }, unit: "%" },
  lipids:  { projDays: 90, act: 170, urgent: 250,
             label: { ja: "血脂（LDL）", en: "Cholesterol (LDL)" }, unit: "mg/dL" },
  uric:    { projDays: 90, act: 8.0, urgent: 12,
             label: { ja: "尿酸", en: "Uric acid" }, unit: "mg/dL" },
  liver:   { projDays: 90, act: 60, urgent: 300,
             label: { ja: "肝臓（ALT）", en: "Liver (ALT)" }, unit: "U/L" },
  hr:      { projDays: 30, act: 105, urgent: 150,
             label: { ja: "心拍数", en: "Heart rate" }, unit: "bpm" },
};

/* Family members who receive alerts (demo roster) */
const FAMILY = [
  { name: { ja: "娘（花子）", en: "Daughter (Hanako)" }, phone: "+81-90-****-2211" },
  { name: { ja: "息子（太郎）", en: "Son (Taro)" }, phone: "+81-90-****-4588" },
];

const NEARBY_CLINIC = {
  name: { ja: "田中クリニック（車で5分）", en: "Tanaka Clinic (5 min by car)" },
  hours: { ja: "受付 9:00–17:00", en: "Reception 9:00–17:00" },
};

/* Least-squares slope over the record sequence (x = 0..n-1, days between records
   unknown in demo, so sequence position approximates time). Returns per-step delta. */
function trendSlope(values) {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  values.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  return den === 0 ? 0 : num / den;
}

function latestValue(type) {
  const def = ANA_DEFS[type];
  const recs = recStore.filter((r) => r.type === type);
  if (!recs.length) return null;
  const vals = recs.map((r) => (def.metric === "sys" ? r.v1 : r.v1));
  const slope = trendSlope(vals);
  const cur = vals[vals.length - 1];
  const projected = cur + slope * 3;   // ~3 records ahead as the projection horizon
  let risk = "stable";
  if (projected >= def.urgent || cur >= def.urgent) risk = "urgent";
  else if (projected >= def.act || cur >= def.act) risk = "act";
  return { type, def, cur, slope, projected, risk, count: vals.length };
}

/* ============ Analytics engine ============ */
function runAnalytics() {
  const results = Object.keys(ANA_DEFS).map(latestValue).filter(Boolean);
  let worst = results[0] || null;
  results.forEach((r) => { if (riskRank(r.risk) > riskRank(worst.risk)) worst = r; });
  return {
    results,
    worst,
    alertsSent: [],
    familyAlerted: false,
  };
}

function riskRank(r) { return { stable: 0, act: 1, urgent: 2 }[r] || 0; }

/* Send the pre-caution alert: family first, clinic when urgent. */
function dispatchAlerts(report) {
  report.results.forEach((r) => {
    if (r.risk === "act" || r.risk === "urgent") {
      report.familyAlerted = true;
      report.alertsSent.push({ metric: r.def.label, risk: r.risk, projected: r.projected });
      audit("ANALYTICS-ALERT", r.type + " proj " + Math.round(r.projected) + r.def.unit + " -> family notified");
    }
    if (r.risk === "urgent") {
      audit("ANALYTICS-URGENT", r.type + " -> prompt check-up recommended (" + NEARBY_CLINIC.name.en + ")");
      enqueueClinicalReview(r);
    }
  });
}

/* ============ Missy's narrative (bilingual, never diagnoses) ============ */
function analyticsNarrative(report) {
  const ja = state.lang === "ja";
  const lines = [];
  if (!report.results.length) {
    lines.push(ja
      ? "まだ数値の記録がありません。「健診記録」タブで血圧や血糖を入力すると、私が傾向を見て、ご家族に必要なら先にお知らせします。予防は治療に勝りますからね。"
      : "There are no records yet. Log your blood pressure or glucose in the Medical Records tab, and I'll watch the trends and alert your family early if needed — pre-caution beats cure.");
    return lines.join("\n");
  }
  lines.push(ja ? "📈 記録を分析しました：" : "📈 I've analysed your records:");
  report.results.forEach((r) => {
    const dir = r.slope > 0 ? (ja ? "上がり" : "rising") : r.slope < 0 ? (ja ? "下がり" : "falling") : (ja ? "横ばい" : "flat");
    const stat = {
      stable: ja ? "✅ 安定" : "✅ Stable",
      act: ja ? "🚩 注意ゾーンへ向かっています" : "🚩 Heading toward the caution zone",
      urgent: ja ? "🚨 早めの受診をおすすめ" : "🚨 Prompt care recommended",
    }[r.risk];
    lines.push(ja
      ? `• ${r.def.label.ja}: いま ${r.cur} ${r.def.unit}、傾向はゆるやかに${dir}（予測 ${Math.round(r.projected)} ${r.def.unit}）${stat}`
      : `• ${r.def.label.en}: now ${r.cur} ${r.def.unit}, slowly ${dir} (projected ${Math.round(r.projected)} ${r.def.unit}). ${stat}`);
  });
  const w = report.worst;
  if (w && w.risk === "urgent") {
    lines.push(ja
      ? `🚨 ${w.def.label.ja}の予測が緊急ゾーンに達する可能性があります。ご家族（${FAMILY.map((f) => f.name.ja).join("・")}）に通知します。${NEARBY_CLINIC.name.ja}へ、できるだけ早く受診してください（${NEARBY_CLINIC.hours.ja}）。これは予測であり診断ではありません — 必ずclinicで確認を。`
      : `🚨 ${w.def.label.en} may reach the urgent zone. I've notified your family (${FAMILY.map((f) => f.name.en).join(", ")}). Please visit ${NEARBY_CLINIC.name.en} as soon as possible (${NEARBY_CLINIC.hours.en}). This is a prediction, not a diagnosis — your clinic must confirm.`);
  } else if (w && w.risk === "act") {
    lines.push(ja
      ? `🚩 ${w.def.label.ja}の傾向に注意が必要です。ご家族に「そっと見守ってほしい」とお知らせしました。続くようならclinicで相談しましょう。`
      : `🚩 ${w.def.label.en} needs attention. I've asked your family to gently keep an eye on it. If the trend continues, talk to your clinic.`);
  } else {
    lines.push(ja
      ? "大きな心配は見つかりませんでした。記録を続けてくださいね — 予防は治療に勝ります。"
      : "Nothing worrying found. Keep logging — pre-caution beats cure!");
  }
  lines.push(ja
    ? "⚠️ これは数値の傾向整理であり、診断ではありません。"
    : "⚠️ This organises value trends — it is not a diagnosis.");
  return lines.join("\n");
}

/* Critical trend -> auto-raise a clinical review item in the clinic queue.
   Idempotent per metric+day so re-running the analysis never floods the queue. */
function enqueueClinicalReview(r) {
  let queue = window.__queueState;
  if (!queue) {
    // senior session never opened the queue tab: load the shared store directly
    try { queue = JSON.parse(localStorage.getItem("pair_queue_state") || "null"); } catch (e) { queue = null; }
    if (!Array.isArray(queue)) queue = [
      { id: "q-001", kind: { ja: "健康診断の予約申請", en: "Health check-up booking request" },
        who: { ja: "佐藤さん", en: "Mrs. Sato" }, detail: { ja: "第1候補: 火曜 10:00", en: "Option 1: Tue 10:00" },
        source: "APPT-PROPOSE", status: "pending" },
      { id: "q-002", kind: { ja: "eGFR 大幅低下 → 診察レビュー", en: "eGFR large decline → clinical review" },
        who: { ja: "佐藤さん", en: "Mrs. Sato" }, detail: { ja: "55.0 → 32.9 (−40.2%)、原因は未確定", en: "55.0 → 32.9 (−40.2%), cause not inferred" },
        source: "EGFR_LARGE_DECLINE", status: "pending" },
    ];
    window.__queueState = queue;
  }
  const dayKey = new Date().toISOString().slice(0, 10);
  const id = "q-ana-" + r.type + "-" + dayKey;
  if (queue.some((q) => q.id === id)) return;
  queue.push({
    id,
    kind: {
      ja: "緊急予測 → 診察レビュー (" + r.def.label.ja + ")",
      en: "Urgent prediction → clinical review (" + r.def.label.en + ")",
    },
    who: { ja: "佐藤さん", en: "Mrs. Sato" },
    detail: {
      ja: "いま " + r.cur + r.def.unit + " / 予測 " + Math.round(r.projected) + r.def.unit + " — 原因は未確定",
      en: "now " + r.cur + r.def.unit + " / projected " + Math.round(r.projected) + r.def.unit + " — cause not inferred",
    },
    source: "ANALYTICS-URGENT",
    status: "pending",
  });
  audit("QUEUE-ENQUEUE", id + " from ANALYTICS-URGENT");
  try { localStorage.setItem("pair_queue_state", JSON.stringify(window.__queueState)); } catch (e) { /* demo-only */ }
  if (typeof renderQueue === "function") renderQueue();
}

/* ============ UI: home card + Missy chat + records refresh hook ============ */
function renderAnalyticsCard() {
  const body = document.getElementById("analyticsBody");
  if (!body) return;
  const report = runAnalytics();
  const ja = state.lang === "ja";
  if (!report.results.length || !report.worst) {
    body.innerHTML = `<p class="analytics-empty">${ja
      ? "まだ記録がありません。「健診記録」で血圧・血糖などを入力すると、Ai Missy が傾向を予測してご家族に先回りしてお知らせします。"
      : "No records yet. Log vitals in Medical Records and Ai Missy will predict trends and alert your family ahead of trouble."}</p>`;
    return;
  }
  const worst = report.worst;
  const cls = worst.risk === "urgent" ? "ana-urgent" : worst.risk === "act" ? "ana-act" : "ana-stable";
  const head = {
    stable: ja ? "安定しています ✅" : "All stable ✅",
    act: ja ? "注意が必要な傾向があります 🚩" : "A trend needs attention 🚩",
    urgent: ja ? "早めの受診をおすすめします 🚨" : "Prompt check-up recommended 🚨",
  }[worst.risk];
  const worstLine = ja
    ? `${worst.def.label.ja} ${worst.cur}${worst.def.unit} → 予測 ${Math.round(worst.projected)}${worst.def.unit}`
    : `${worst.def.label.en} ${worst.cur}${worst.def.unit} → projected ${Math.round(worst.projected)}${worst.def.unit}`;
  body.innerHTML = `<p class="analytics-head ${cls}">${head}</p>
    <p class="analytics-worst">${worstLine}</p>
    ${worst.risk !== "stable" ? `<p class="analytics-family">👨‍👩‍👧 ${ja
      ? `ご家族（${FAMILY.map((f) => f.name.ja).join("・")}）に通知します`
      : `Family (${FAMILY.map((f) => f.name.en).join(", ")}) will be notified`}</p>
      ${worst.risk === "urgent" ? `<p class="analytics-clinic">🏥 ${ja
        ? `${NEARBY_CLINIC.name.ja}へ早めに受診を — ${NEARBY_CLINIC.hours.ja}`
        : `${NEARBY_CLINIC.name.en} as soon as possible — ${NEARBY_CLINIC.hours.en}`}</p>` : ""}` : ""}
    <p class="gr-footnote">${ja ? "※ 予測は数値の傾向から自動計算。診断ではありません。" : "Prediction computed from value trends — not a diagnosis."}</p>`;
}

function runAnalyticsFull() {
  const report = runAnalytics();
  dispatchAlerts(report);
  if (typeof renderHandoff === "function") renderHandoff();
  return analyticsNarrative(report);
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("runAnalytics");
  if (btn) btn.addEventListener("click", () => {
    const narrative = runAnalyticsFull();
    document.getElementById("analyticsBody").innerHTML =
      `<p class="analytics-detail">${esc(narrative).replace(/\n/g, "<br>")}</p>`;
  });
  renderAnalyticsCard();
});

/* Records tab saves a record -> refresh the home card immediately (pre-caution loop) */
document.addEventListener("rec:saved", renderAnalyticsCard);
