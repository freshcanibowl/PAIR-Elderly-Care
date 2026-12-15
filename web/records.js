/* Medical Records — deterministic value checks (portable subset of clinical ranges).
   Records are evidence with author/time; Ai Missy explains ranges but NEVER diagnoses.
   Out-of-range values are flagged as "clinic review candidates" — mirroring the
   renal-engine red-line pattern (flag, don't conclude). */

const REC_DEFS = {
  bp:      { label: { ja: "血圧", en: "Blood pressure" }, unit: "mmHg", two: true,
             check: (sys, dia) => sys >= 180 || dia >= 110 ? "urgent" : (sys >= 140 || dia >= 90 ? "review" : "ok") },
  glucose: { label: { ja: "血糖", en: "Blood glucose" }, unit: "mg/dL", two: false, range: [70, 200],
             check: (v) => v >= 200 ? "urgent" : (v > 140 || v < 70 ? "review" : "ok") },
  hba1c:   { label: { ja: "HbA1c", en: "HbA1c" }, unit: "%", two: false, range: [4.0, 9.0],
             check: (v) => v >= 9 ? "urgent" : (v >= 6.5 ? "review" : "ok") },
  lipids:  { label: { ja: "血脂（LDL）", en: "Cholesterol (LDL)" }, unit: "mg/dL", two: false, range: [60, 250],
             check: (v) => v >= 250 ? "urgent" : (v >= 160 ? "review" : "ok") },
  uric:    { label: { ja: "尿酸", en: "Uric acid" }, unit: "mg/dL", two: false, range: [2.5, 12],
             check: (v) => v >= 12 ? "urgent" : (v >= 7.5 ? "review" : "ok") },
  liver:   { label: { ja: "肝臓 ALT", en: "Liver ALT" }, unit: "U/L", two: false, range: [5, 300],
             check: (v) => v >= 300 ? "urgent" : (v >= 45 ? "review" : "ok") },
  hr:      { label: { ja: "心拍数", en: "Heart rate" }, unit: "bpm", two: false, range: [35, 190],
             check: (v) => v >= 150 || v <= 40 ? "urgent" : (v >= 100 || v <= 50 ? "review" : "ok") },
};

const REC_STATUS = {
  ok:     { ja: "✅ 基準範囲内", en: "✅ Within range" },
  review: { ja: "🚩 clinic で相談候補", en: "🚩 Clinic review candidate" },
  urgent: { ja: "🚨 早めの受診を", en: "🚨 Seek care promptly" },
};

const recStore = [];

function recInputsHTML(type) {
  const langK = state.lang === "ja" ? "ja" : "en";
  const def = REC_DEFS[type];
  if (def.two) {
    return `<input id="recV1" type="number" inputmode="numeric" placeholder="${langK === "ja" ? "上（収縮期）" : "Systolic"}" aria-label="${def.label[langK]} systolic">
            <input id="recV2" type="number" inputmode="numeric" placeholder="${langK === "ja" ? "下（拡張期）" : "Diastolic"}" aria-label="${def.label[langK]} diastolic">`;
  }
  return `<input id="recV1" type="number" inputmode="decimal" step="0.1" placeholder="${def.unit}" aria-label="${def.label[langK]} value">`;
}

function renderRecInputs() {
  const type = document.getElementById("recType").value;
  document.getElementById("recInputs").innerHTML = recInputsHTML(type);
}

function renderRecList() {
  const list = document.getElementById("recList");
  const langK = state.lang === "ja" ? "ja" : "en";
  list.innerHTML = recStore.slice().reverse().map((r) => {
    const def = REC_DEFS[r.type];
    const val = def.two ? `${r.v1}/${r.v2}` : r.v1;
    return `<div class="rec-item"><strong>${def.label[langK]}</strong>: ${val} ${def.unit}
      <span class="r-flag">${REC_STATUS[r.flag][langK]}</span>
      <div class="r-date">${r.t}</div></div>`;
  }).join("") || `<p class="gr-footnote">${langK === "ja" ? "まだ記録はありません" : "No records yet"}</p>`;
}

/* Trend view: per-type sparkline-style sequence + Missy's trend line (no diagnosis). */
function renderRecTrend() {
  const box = document.getElementById("recTrend");
  if (!box) return;
  const ja = state.lang === "ja";
  const types = Object.keys(REC_DEFS);
  const sections = types.map((type) => {
    const recs = recStore.filter((r) => r.type === type);
    if (!recs.length) return "";
    const def = REC_DEFS[type];
    const vals = recs.map((r) => r.v1);
    const slope = trendSlope(vals);
    const dir = slope > 0 ? (ja ? "上がり傾向 ↑" : "rising ↑") : slope < 0 ? (ja ? "下がり傾向 ↓" : "falling ↓") : (ja ? "横ばい →" : "flat →");
    const max = Math.max(...vals), min = Math.min(...vals);
    const span = max - min || 1;
    // tiny inline bar chart: one bar per record, height scaled 30–100%
    const bars = vals.map((v) => {
      const h = Math.round(30 + ((v - min) / span) * 70);
      return `<span class="trend-bar" style="height:${h}%" title="${v} ${def.unit}"></span>`;
    }).join("");
    return `<div class="trend-row">
      <strong>${def.label[ja ? "ja" : "en"]}</strong>
      <span class="trend-dir">${dir}</span>
      <div class="trend-chart" role="img" aria-label="${def.label[ja ? "ja" : "en"]} ${ja ? "記録" : "records"}: ${vals.join(", ")} ${def.unit}">${bars}</div>
      <span class="gr-footnote">${ja ? "最新" : "latest"} ${vals[vals.length - 1]} ${def.unit} · ${recs.length}${ja ? "件" : " rec"}</span>
    </div>`;
  }).join("");
  box.innerHTML = sections || `<p class="gr-footnote">${ja
    ? "まだ記録がありません。上で入力すると、ここに傾向が表示されます。"
    : "No records yet — log a value above and the trend will appear here."}</p>`;
}

document.addEventListener("DOMContentLoaded", () => {
  const sel = document.getElementById("recType");
  if (!sel) return;
  sel.addEventListener("change", renderRecInputs);
  renderRecInputs();
  renderRecTrend();

  document.getElementById("recSave").addEventListener("click", () => {
    const type = sel.value;
    const def = REC_DEFS[type];
    const v1 = parseFloat(document.getElementById("recV1").value);
    const v2 = def.two ? parseFloat(document.getElementById("recV2").value) : null;
    const msg = document.getElementById("recMsg");
    const langK = state.lang === "ja" ? "ja" : "en";
    if (isNaN(v1) || (def.two && isNaN(v2))) {
      msg.textContent = langK === "ja" ? "数値を入れてください" : "Please enter a value";
      msg.classList.remove("hidden");
      return;
    }
    const flag = def.two ? def.check(v1, v2) : def.check(v1);
    recStore.push({ type, v1, v2, flag, t: new Date().toLocaleTimeString(langK === "ja" ? "ja-JP" : "en-US") });
    audit("RECORD-" + type.toUpperCase(), `${def.two ? v1 + "/" + v2 : v1} ${def.unit} -> ${flag}`);
    renderRecList();
    renderRecTrend();
    msg.textContent = langK === "ja"
      ? "記録しました ✓ " + REC_STATUS[flag][langK] + (flag !== "ok" ? " — 原因は推測しません。clinicで確認してください。" : "")
      : "Recorded ✓ " + REC_STATUS[flag][langK] + (flag !== "ok" ? " — cause not inferred; please confirm with your clinic." : "");
    msg.classList.remove("hidden");
    renderHandoff();
    document.dispatchEvent(new CustomEvent("rec:saved", { detail: { type, flag, v1, v2 } }));
  });

  document.getElementById("quickRecords").addEventListener("click", () => document.getElementById("tab-records").click());
});
