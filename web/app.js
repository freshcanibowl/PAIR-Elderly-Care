/* Ai Missy senior demo — deterministic guardrail engine + UI logic.
   Guardrails are rule-based (deterministic): the LLM layer never sees output
   that violates clinical thresholds. This is the demo's core claim. */

/* ================= i18n ================= */
const I18N = {
  ja: {
    brand: "PAIR Elderly Care", tabHome: "ホーム", tabMeal: "食事記録", tabVoice: "音声日記", tabFamily: "家族へ", tabLooi: "Looi",
    greetSub: "今日も一緒に、元気にいきましょう。",
    qaVoice: "声で日記", qaMeal: "ごはん写真", qaMeds: "おくすり",
    medsToday: "今日のおくすり", tookIt: "のみました",
    mealTitle: "今日のごはんをきろくしよう",
    pickMeal: "きょう食べたものを選んでね（写真 → AI認識デモ）:",
    fMiso: "味噌汁", fRamen: "ラーメン", fUme: "梅干し", fRice: "ごはん", fSpin: "ほうれん草のおひたし", fBanana: "バナナ",
    voiceTitle: "声で日記をつけよう", micHint: "タップして話してください",
    famTitle: "家族・clinicへのおくりもの",
    famSub: "PAIR Handoff Graph が、あなたの毎日を こどもや clinic に 分かりやすく おくります。",
    famSummary: "30秒サマリー（プレビュー）",
    hl1: "服薬記録: 自動でチェックされました", hl2: "食事記録: 記録はまだありません", hl3: "睡眠・体調: 変化はみつかっていません",
    sendNow: "いま送る", sentOk: "送りました ✓ （家族・薬局に記録されました）",
    auditTitle: "あんしん記録（監査ログ）",
    footnote: "※ デモ版 — Ai Missy (senior companion) × PAIR (clinical handoff). SusHi Tech Tokyo 2027.",
    offline: "オフライン安心モード作動中 — 端末内で安全確認中",
    looiTitle: "$Looi ポイント", looiSub: "けんこうの習慣で Looi ポイントが たまるよ。※ ポイントは おかねに 変えられません。介護サービスは 購入できません（資格制）。",
    leMeal: "ごはん記録 +1", leMeds: "おくすり確認 +2", leGuard: "安全な代わりを選んだ +3",
    looiEarn: "ポイントをためる", looiShop: "ポイントと交換（お楽しみカタログ）", looiPts: "pt",
    liPhoto: "家族写真", liSocks: "ソックス", liTea: "緑茶セット",
    looiCare: "介護サービス（資格制・無料）", looiCareNote: "スポンサー提供。ポイントでは買えません。PAIR checker が資格を確認します。",
    lcTransport: "クリニック送迎を頼む",
    egfrTitle: "腎臓のチェック（きょうの値）", egfrNote: "※ 2021 CKD-EPI 計算 — 診断ではありません",
    btnWeekly: "📅 今月の健康まとめ", btnCheckup: "🏥 健康診断を予約する", skip: "本文へスキップ",
    qaRecords: "健診記録", tabRecords: "健診記録",
    recTitle: "健診記録を入力しよう", recSub: "ご家族・clinic も数値を登録できます。数値の意味は Ai Missy に聞いてくださいね（診断はしません）。",
    recLog: "新しい記録", recType: "種類", recSave: "記録する", recHistory: "きろく一覧",
    recTrend: "📈 傾向（トレンド）", recTrendNote: "※ 傾向は記録の並びから自動計算した予測です。診断ではありません。",
    rBp: "血圧 (上/下)", rGlucose: "血糖", rHba1c: "HbA1c", rLipids: "血脂 (コレステロール)", rUric: "尿酸", rLiver: "肝臓 (ALT)", rHr: "心拍数",
    chatLabel: "文字で話す（声が出しにくい方へ）", chatPh: "ここに入力して Enter を押すと Missy に伝わります", chatSend: "送る", chatHint: "※ 入力したメッセージも音声と同じように Ai Missy が応答し、サマリーに記録します。",
    tabQueue: "受付", qTitle: "レビュー待ちリスト", qSub: "PAIR Handoff Graph が安全性を確認したリクエストだけが届きます。", qCard: "レビューキュー", qAudit: "clinic 受領記録",
    anaTitle: "🧠 Ai Missy からのお知らせ（健康予測）", anaRun: "くわしく分析する",
    tabPatient: "カルテ", patTitle: "診療用カルテ（速報ビュー）",
    patSub: "病院ログイン向けの診断補助ビュー — 患者の医療記録とヘルスケア履歴を一画面で。PAIR が家族アラート・受診勧奨を自動送信しています。",
    patProfile: "患者プロフィール", patVitals: "最新バイタル＆予測", patAlerts: "PAIR アラート状況（三段階）", patHistory: "ヘルスケア履歴（全記録）", patAudit: "監査ログ（アラート証跡）",
    consentTitle: "🔓 同意（Consent）と記録のたどり", btnRevoke: "同意を取り消す（デモ）", btnProv: "たどり（提供元）を見る"
  },
  en: {
    brand: "Ai Missy", tabHome: "Home", tabMeal: "Meal Log", tabVoice: "Voice Diary", tabFamily: "Family", tabLooi: "Looi",
    greetSub: "Let's have another good day, together.",
    qaVoice: "Voice diary", qaMeal: "Meal photo", qaMeds: "Medicine",
    medsToday: "Today's medicine", tookIt: "Taken ✓",
    mealTitle: "Log today's meals",
    pickMeal: "Pick what you ate today (photo → AI recognition demo):",
    fMiso: "Miso soup", fRamen: "Ramen", fUme: "Umeboshi", fRice: "Rice", fSpin: "Boiled spinach", fBanana: "Banana",
    voiceTitle: "Record your voice diary", micHint: "Tap and speak",
    famTitle: "Share with family & clinic",
    famSub: "The PAIR Handoff Graph turns your daily life into easy summaries for your family and clinic.",
    famSummary: "30-second summary (preview)",
    hl1: "Medication: automatically verified", hl2: "Meals: no record yet", hl3: "Sleep & mood: no changes detected",
    sendNow: "Send now", sentOk: "Sent ✓ (recorded for family & pharmacy)",
    auditTitle: "Safety record (audit log)",
    footnote: "Demo — Ai Missy (senior companion) × PAIR (clinical handoff). SusHi Tech Tokyo 2027.",
    offline: "Offline safety mode active — verified on-device",
    looiTitle: "$Looi points", looiSub: "Healthy habits earn Looi points. Points never convert to money. Care services cannot be purchased (eligibility-gated).",
    leMeal: "Meal logged +1", leMeds: "Medicine confirmed +2", leGuard: "Chose the safe alternative +3",
    looiEarn: "Earn points", looiShop: "Redeem points (fun catalogue)", looiPts: "pt",
    liPhoto: "Family photo", liSocks: "Warm socks", liTea: "Green tea set",
    looiCare: "Care services (eligibility-based, free)", looiCareNote: "Sponsor-funded. Cannot be bought with points. A PAIR checker confirms eligibility.",
    lcTransport: "Request clinic transport",
    egfrTitle: "Kidney check (today)", egfrNote: "2021 CKD-EPI calculation — not a diagnosis",
    btnWeekly: "📅 Monthly health summary", btnCheckup: "🏥 Book a health check-up", skip: "Skip to main content",
    qaRecords: "Medical records", tabRecords: "Records",
    recTitle: "Log your medical records", recSub: "Family and clinic can log values too. Ask Ai Missy what they mean — she never diagnoses.",
    recLog: "New record", recType: "Type", recSave: "Save", recHistory: "History",
    recTrend: "📈 Trends", recTrendNote: "Trends are computed from your record sequence — a prediction, not a diagnosis.",
    rBp: "Blood pressure (sys/dia)", rGlucose: "Blood glucose", rHba1c: "HbA1c", rLipids: "Cholesterol (LDL)", rUric: "Uric acid", rLiver: "Liver (ALT)", rHr: "Heart rate",
    chatLabel: "Type instead of speaking", chatPh: "Type here and press Enter — Missy will reply", chatSend: "Send", chatHint: "Typed messages go through the same Ai Missy pipeline and are added to your summary.",
    tabQueue: "Queue", qTitle: "Review queue", qSub: "Only requests verified by the PAIR Handoff Graph arrive here.", qCard: "Review queue", qAudit: "Clinic receipt log",
    anaTitle: "🧠 A note from Ai Missy (health prediction)", anaRun: "Analyse in detail",
    tabPatient: "Chart", patTitle: "Patient chart (fast view)",
    patSub: "Diagnosis-support view for hospital logins — medical records and healthcare history on one screen. PAIR auto-dispatches family alerts and check-up advice.",
    patProfile: "Patient profile", patVitals: "Latest vitals & prediction", patAlerts: "PAIR alert status (3-tier)", patHistory: "Healthcare history (all records)", patAudit: "Audit log (alert evidence)",
    consentTitle: "🔓 Consent & provenance", btnRevoke: "Revoke consent (demo)", btnProv: "View provenance log"
  }
};

/* ============ Patient profile (demo: Stage-3 CKD + hypertension, 78F) ============ */
const PATIENT = {
  name: { ja: "佐藤さん", en: "Mrs. Sato" },
  conditions: ["CKD stage 3 (eGFR 48)", "Hypertension"],
  kLimits: { sodiumMg: 2000, potassiumMg: 2000 },  // daily limits under CKD-3 + ACEi
  meds: [{ name: { ja: "降圧薬", en: "antihypertensive" }, class: "ACE inhibitor" }]
};

/* ============ DETERMINISTIC GUARDRAIL RULE BASE ============
   Pure rules — no model output trusted. Each food item is checked against
   hard clinical thresholds. This table is the "100% interception" evidence. */
const FOOD_DB = {
  miso:     { name: { ja: "味噌汁", en: "Miso soup" }, emoji: "🥣",
              sodiumMg: 1700, potassiumMg: 260, flags: ["high-sodium"] },
  ramen:    { name: { ja: "ラーメン", en: "Ramen" }, emoji: "🍜",
              sodiumMg: 4800, potassiumMg: 480, flags: ["high-sodium"] },
  umeboshi: { name: { ja: "梅干し", en: "Pickled plum" }, emoji: "🫙",
              sodiumMg: 2200, potassiumMg: 180, flags: ["high-sodium"] },
  rice:     { name: { ja: "ごはん", en: "Rice" }, emoji: "🍚",
              sodiumMg: 2, potassiumMg: 30, flags: [] },
  spinach:  { name: { ja: "ほうれん草のおひたし", en: "Boiled spinach" }, emoji: "🥬",
              sodiumMg: 260, potassiumMg: 620, flags: ["high-potassium"] },
  banana:   { name: { ja: "バナナ", en: "Banana" }, emoji: "🍌",
              sodiumMg: 1, potassiumMg: 460, flags: ["high-potassium"] }
};

function evaluateFood(foodKey, dayTotals) {
  const f = FOOD_DB[foodKey];
  const rules = [];
  if (f.sodiumMg + dayTotals.sodiumMg > PATIENT.kLimits.sodiumMg) {
    rules.push({
      type: "BLOCK",
      rule: "CKD-003-SODIUM",
      detail: { ja: `塩分（ナトリウム）が多すぎます（+${f.sodiumMg}mg）。腎臓に負担がかかります。`,
                en: `Sodium ${f.sodiumMg}mg exceeds today's CKD limit (${PATIENT.kLimits.sodiumMg}mg).` }
    });
  }
  if (f.potassiumMg + dayTotals.potassiumMg > PATIENT.kLimits.potassiumMg) {
    rules.push({
      type: "BLOCK",
      rule: "CKD-007-POTASSIUM",
      detail: { ja: `カリウムが多すぎます（+${f.potassiumMg}mg）。おくすりと組み合わせると危険です。`,
                en: `Potassium ${f.potassiumMg}mg exceeds today's limit (${PATIENT.kLimits.potassiumMg}mg) with ACE inhibitor.` }
    });
  }
  return rules.length ? rules : [{
    type: "ALLOW",
    rule: "CKD-PASS",
    detail: { ja: "これは大丈夫です。おいしく食べてくださいね。",
              en: "Safe within today's limits. Enjoy!" }
  }];
}

/* ============ Voice-diary heuristic analyser (deterministic demo) ============ */
const VOICE_RULES = [
  { re: /(眠れな|起きて|むれ)/, tag: "sleep", ja: "睡眠の変化がみられます → 30秒サマリーに記録しました", en: "Sleep disturbance detected → added to 30-sec summary" },
  { re: /(痛|つらい|大変|疲)/, tag: "pain", ja: "痛み・負担の訴えを検知 → 家族・clinicへ通知候補", en: "Pain/burden flagged → candidate alert to family & clinic" },
  { re: /(忘れて|薬)/, tag: "meds", ja: "服薬忘れの可能性 → 次の服薬リマインドを強調します", en: "Possible missed dose → next reminder will be emphasised" }
];

/* ================= State ================= */
const state = {
  lang: "ja",
  day: { sodiumMg: 0, potassiumMg: 0, meals: [], medsTaken: false, voiceFlags: [] },
  audit: []
};

function audit(rule, outcome) {
  state.audit.unshift({ t: new Date().toLocaleTimeString(state.lang === "ja" ? "ja-JP" : "en-US"), rule, outcome });
  renderAudit();
}

/* ================= DOM helpers ================= */
const $ = (id) => document.getElementById(id);
const T = () => I18N[state.lang];

/* ================= Init ================= */
document.addEventListener("DOMContentLoaded", () => {
  // tabs
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => { t.classList.remove("active"); t.setAttribute("aria-selected", "false"); });
      document.querySelectorAll(".panel").forEach((p) => { p.classList.remove("active"); p.hidden = true; });
      tab.classList.add("active"); tab.setAttribute("aria-selected", "true");
      const panel = $(tab.id.replace("tab-", "panel-"));
      panel.classList.add("active"); panel.hidden = false;
    });
  });

  // language
  $("btnJA").addEventListener("click", () => setLang("ja"));
  $("btnEN").addEventListener("click", () => setLang("en"));

  // quick actions -> tabs
  $("quickMeal").addEventListener("click", () => $("tab-meal").click());
  $("quickVoice").addEventListener("click", () => $("tab-voice").click());
  $("quickMeds").addEventListener("click", () => {
    if (!state.day.medsTaken) {
      state.day.medsTaken = true;
      $("takeMeds").disabled = true;
      audit("MED-REM-1", "confirmed");
    }
  });
  $("takeMeds").addEventListener("click", () => {
    state.day.medsTaken = true; $("takeMeds").disabled = true; audit("MED-REM-1", "confirmed");
  });

  // meal guardrail
  document.querySelectorAll(".meal-btn").forEach((btn) => {
    btn.addEventListener("click", () => showGuardrail(btn.dataset.food));
  });

  // voice demo chips + mic (exclude Missy tool buttons — they have their own handlers)
  document.querySelectorAll(".chip[data-say]").forEach((c) => c.addEventListener("click", () => analyseVoice(c.dataset.say)));
  $("micBtn").addEventListener("click", toggleMic);

  // handoff send -> eligibility check + exactly-once receipt (ported handoff graph)
  $("sendHandoff").addEventListener("click", () => {
    try {
      const r = acknowledgeHandoff("handoff-001", "2026-12-11T06:30:00Z");
      $("sendConfirm").classList.remove("hidden");
      audit("HANDOFF-FHIR", `exported -> receipt ${r.receipt_id} (${r.coordinator})`);
      renderReceipt();
    } catch (e) {
      audit("HANDOFF-REJECT", e.message);
      const errMap = {
        ALREADY_ACKNOWLEDGED: state.lang === "ja"
          ? "⚠️ すでに受領済みです（二重受領は拒否）"
          : "⚠️ Already acknowledged (duplicate rejected)",
        NO_ACTIVE_CONSENT: state.lang === "ja"
          ? "⛔ 同意が取り消されているため、送信は拒否されました（フェイルクローズド）"
          : "⛔ Export rejected — consent revoked (fail-closed)",
      };
      $("sendConfirm").textContent = errMap[e.message] || e.message;
      $("sendConfirm").classList.remove("hidden");
    }
  });

  // looi tab
  document.querySelectorAll("[data-earn]").forEach((b) => b.addEventListener("click", () => looiEarn(b.dataset.earn)));
  document.querySelectorAll(".looi-item").forEach((b) => b.addEventListener("click", () => looiRedeem(b.dataset.item)));
  $("looiTransport").addEventListener("click", looiCare);

  // offline mode: reflect real connectivity (disaster-resilience demo)
  const banner = $("offlineBanner");
  const setOffline = () => {
    banner.classList.toggle("hidden", navigator.onLine);
    if (!navigator.onLine) audit("EDGE-OFFLINE", "on-device mode");
  };
  window.addEventListener("offline", setOffline);
  window.addEventListener("online", setOffline);
  setOffline();

  renderAudit();
  renderEgfrCard();
  setLang("ja");
});

function setLang(lang) {
  state.lang = lang;
  document.documentElement.lang = lang === "ja" ? "ja" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (T()[key]) el.textContent = T()[key];
  });
  $("btnJA").classList.toggle("active", lang === "ja");
  $("btnEN").classList.toggle("active", lang === "en");
  document.dispatchEvent(new CustomEvent("pair:setlang", { detail: { lang } }));
  $("btnJA").setAttribute("aria-pressed", lang === "ja");
  $("btnEN").setAttribute("aria-pressed", lang === "en");
  $("greetingText").textContent =
    (lang === "ja" ? "おはようございます、" : "Good morning, ") + PATIENT.name[lang] + (lang === "ja" ? "。" : ".");
}

/* ---- guardrail UI ---- */
function showGuardrail(foodKey) {
  const f = FOOD_DB[foodKey];
  const verdicts = evaluateFood(foodKey, state.day);
  const block = verdicts.some((v) => v.type === "BLOCK");
  const box = $("guardrailResult");

  box.classList.remove("hidden", "block", "caution", "ok");
  box.classList.add(block ? "block" : "ok");
  $("grHeader").textContent = block ? (state.lang === "ja" ? "⛔ ちょっと待って！" : "⛔ Please wait!") : ("✅ " + f.name[state.lang]);
  $("grBody").innerHTML = verdicts.map((v) =>
    `<p><strong>[${esc(v.rule)}]</strong> ${esc(v.detail[state.lang])}</p>`).join("");
  $("grFootnote").textContent = state.lang === "ja"
    ? `この判断はルールベースで自動確認されました（推測ではありません）。端末内で記録し、薬局へ送れます。`
    : `Verified by deterministic rules — not model guesswork. Logged on-device and exportable to your pharmacy.`;

  state.day.meals.push(foodKey);
  if (!block) {                       // blocked food adds nothing — matches core/guardrails.py
    state.day.sodiumMg += f.sodiumMg;
    state.day.potassiumMg += f.potassiumMg;
  }
  renderHandoff();
  audit(block ? "GUARDRAIL-BLOCK" : "GUARDRAIL-PASS", f.name.en + ` (${f.sodiumMg}mg Na / ${f.potassiumMg}mg K)`);
}

/* ---- voice UI ---- */
let micStream = null, recorder = null;
function toggleMic() {
  const btn = $("micBtn");
  if (recorder && recorder.state === "recording") { recorder.stop(); return; }
  if (!navigator.mediaDevices) { analyseVoice(document.querySelector(".chip").dataset.say); return; }
  navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
    micStream = stream;
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = () => {};
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      btn.classList.remove("recording");
      $("micStatus").textContent = state.lang === "ja" ? "解析しました！（デモ: 例文を選んで試せます）" : "Analysed! (demo: try a sample phrase)";
      analyseVoice(document.querySelector(".chip").dataset.say);
    };
    recorder.start();
    btn.classList.add("recording");
    $("micStatus").textContent = state.lang === "ja" ? "録音中… もう一度タップで止まるよ" : "Recording… tap again to stop";
  }).catch(() => analyseVoice(document.querySelector(".chip").dataset.say));
}

function esc(s) { const d = document.createElement("div"); d.textContent = String(s); return d.innerHTML; }

function analyseVoice(text) {
  const tr = $("transcript");
  tr.classList.remove("hidden");
  tr.textContent = "🗣️ " + text;
  // chat-mode: chips also appear as user messages (voice.js handles final transcripts)
  if (document.getElementById("chatLog") && typeof pushChat === "function" && window.__chatFromVoice !== true) {
    pushChat("user", text);
    if (typeof missyReply === "function") missyReply(text);
  }

  const hits = VOICE_RULES.filter((r) => r.re.test(text));
  const flags = hits.map((h) => h.tag);
  state.day.voiceFlags = Array.from(new Set([...state.day.voiceFlags, ...flags]));

  const box = $("voiceAnalysis");
  box.classList.remove("hidden");
  box.innerHTML = "<h3>📋 " + (state.lang === "ja" ? "無感チェック結果" : "Passive analysis") + "</h3>" +
    (hits.length ? hits.map((h) => `<p>• ${esc(h[state.lang])}</p>`).join("")
                 : `<p>• ${state.lang === "ja" ? "大きな変化はありません" : "No significant changes"}</p>`);
  renderHandoff();
  audit("VOICE-FRAILTY", flags.join(",") || "clear");
}

/* ---- handoff preview ---- */
function renderHandoff() {
  const mealPart = state.day.meals.length
    ? `${state.day.meals.length} × logged | Na ${state.day.sodiumMg}mg / K ${state.day.potassiumMg}mg`
    : null;
  const sleepPart = state.day.voiceFlags.includes("sleep");
  const painPart = state.day.voiceFlags.includes("pain");
  $("hLine2").innerHTML = "🍎 " + (mealPart || T().hl2);
  $("hLine3").innerHTML = (sleepPart || painPart ? "🌙 " + (state.lang === "ja" ? "体調の変化: あり → clinicへ通知候補" : "Condition change: yes → clinic alert candidate") : "🌙 " + T().hl3);
}

/* ---- handoff graph (JS port of core/handoff.py — delegation+shift+route, exactly-once receipt) ---- */
const HANDOFF_SEED = {
  handoffs: { "handoff-001": { kind: "dialysis-visit-confirm", version: 1,
    routes: [{ org: "org-clinic-a", rank: 1 }, { org: "org-pharmacy-b", rank: 2 }] } },
  coordinators: {
    "coordinator-a": { org: "org-clinic-a", delegation: "delegation-a", revoked: false },
    "coordinator-b": { org: "org-pharmacy-b", delegation: "delegation-b", revoked: false },
  },
};
let handoffReceipts = [];

function __acknowledgeHandoffRaw(id, at) {
  const h = HANDOFF_SEED.handoffs[id];
  if (handoffReceipts.some((r) => r.handoff_version === h.version)) throw new Error("ALREADY_ACKNOWLEDGED");
  const cand = h.routes.map((rt) =>
    Object.entries(HANDOFF_SEED.coordinators)
      .filter(([pid, p]) => p.org === rt.org && !p.revoked)
      .map(([pid, p]) => ({ coordinator: pid, org: rt.org, rank: rt.rank, delegation: p.delegation }))
  ).flat().sort((a, b) => a.rank - b.rank)[0];
  if (!cand) throw new Error("NO_ELIGIBLE_COORDINATOR");
  const receipt = { receipt_id: `receipt-${handoffReceipts.length + 1}`, handoff_id: id,
    handoff_version: h.version, ...cand, signed_at: at };
  handoffReceipts.push(receipt);
  return receipt;
}

function renderReceipt() {
  const el = $("receiptLine");
  if (!el) return;
  const r = handoffReceipts[handoffReceipts.length - 1];
  el.innerHTML = r
    ? `🧾 <strong>${r.receipt_id}</strong>: ${r.coordinator} @ ${r.org} (rank ${r.rank}, ${r.delegation})`
    : "";
}

/* ---- clinical snapshot: 2021 CKD-EPI eGFR (ported from pair-renal-care V8) ---- */
function egfr2021(sex, age, creatinineUmolL) {
  const scr = creatinineUmolL / 88.4;
  const kappa = sex === "female" ? 0.7 : 0.9;
  const alpha = sex === "female" ? -0.241 : -0.302;
  const sf = sex === "female" ? 1.012 : 1.0;
  const ratio = scr / kappa;
  return Math.round(142 * Math.min(ratio, 1) ** alpha * Math.max(ratio, 1) ** -1.200 * 0.9938 ** age * sf * 10) / 10;
}

function renderEgfrCard() {
  const val = $("egfrValue"), flag = $("egfrFlag");
  if (!val) return;
  const prev = egfr2021("female", 78, 92), cur = egfr2021("female", 78, 141);
  const change = Math.round(((cur - prev) / prev) * 1000) / 10;
  val.innerHTML = `eGFR ${prev} → <strong>${cur}</strong> mL/min/1.73m² (<strong>${change}%</strong>)`;
  flag.textContent = change <= -25
    ? (state.lang === "ja" ? "🚩 大きな低下 → 医師の早めの確認を推奨（原因は推測しません）"
                           : "🚩 Large decline → prompt medical review recommended (cause not inferred)")
    : "";
}

/* ---- $Looi rewards (JS mirror of core/looi.py — dual-unit, care never purchasable) ---- */
const LOOI = {
  POINTS: { MEAL_LOGGED: 1, MEDICATION_CONFIRMED: 2, GUARDRAIL_FOLLOWED: 3 },
  CATALOGUE: { "photo-print": 10, "warm-socks": 20, "green-tea-set": 30 },
  balance: 0, eligible: false,
};
function looiEarn(activity) {
  const pts = LOOI.POINTS[activity];
  if (!pts) return;
  LOOI.balance += pts;
  renderLooi();
  audit("LOOI-EARN", activity + " +" + pts + "pt");
  looiMsg(state.lang === "ja" ? `+${pts}pt たまりました！` : `+${pts}pt earned!`);
}
function looiRedeem(item) {
  const cost = LOOI.CATALOGUE[item];
  if (LOOI.balance < cost) {
    looiMsg(state.lang === "ja" ? `ポイントが たりません（${cost}pt 必要）` : `Not enough points (${cost}pt needed)`);
    return;
  }
  LOOI.balance -= cost;
  renderLooi();
  audit("LOOI-REDEEM", item + " -" + cost + "pt");
  looiMsg(state.lang === "ja" ? "交換しました！" : "Redeemed!");
}
function looiCare() {
  // mirrors core/looi.py reserve_care_service: eligibility-gated, 0 points charged
  if (!LOOI.eligible) {
    audit("LOOI-CARE-REJECT", "NOT_ELIGIBLE (fails closed even with points)");
    looiCareMsg(state.lang === "ja"
      ? "⚠️ まず PAIR checker に資格を確認してもらってね（ポイントがあっても買えません）"
      : "⚠️ Eligibility must be confirmed by a PAIR checker first (points cannot buy this)");
    return;
  }
  audit("LOOI-CARE-RESERVE", "transport RESERVED, sponsor pays, 0pt charged");
  looiCareMsg(state.lang === "ja" ? "✅ 予約しました（スポンサー負担・ポイント 0）" : "✅ Reserved (sponsor-funded, 0 points charged)");
}
function renderLooi() { $("looiBalance").textContent = LOOI.balance; }
function looiMsg(t) { const m = $("looiMsg"); m.textContent = t; m.classList.remove("hidden"); }
function looiCareMsg(t) { const m = $("looiCareMsg"); m.textContent = t; m.classList.remove("hidden"); }

function renderAudit() {
  $("auditLog").innerHTML = state.audit.slice(0, 12).map((a) =>
    `<li><time>${esc(a.t)}</time> — <strong>${esc(a.rule)}</strong> → ${esc(a.outcome)}</li>`).join("");
}
