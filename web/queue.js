/* Clinic queue — review items surfaced by the PAIR handoff graph.
   Clinic/doctor roles only. Items are proposals; booking completes with an
   exactly-once receipt (mirrors core/handoff.py). All data synthetic. */

const QUEUE_SEED = [
  { id: "q-001", kind: { ja: "健康診断の予約申請", en: "Health check-up booking request" },
    who: { ja: "佐藤さん", en: "Mrs. Sato" }, detail: { ja: "第1候補: 火曜 10:00", en: "Option 1: Tue 10:00" },
    source: "APPT-PROPOSE" },
  { id: "q-002", kind: { ja: "eGFR 大幅低下 → 診察レビュー", en: "eGFR large decline → clinical review" },
    who: { ja: "佐藤さん", en: "Mrs. Sato" }, detail: { ja: "55.0 → 32.9 (−40.2%)、原因は未確定", en: "55.0 → 32.9 (−40.2%), cause not inferred" },
    source: "EGFR_LARGE_DECLINE" },
];

/* Queue state is shared across roles/tabs via localStorage: urgent analytics items
   raised in the senior session must appear in the clinic session (and survive reloads). */
const QUEUE_KEY = "pair_queue_state";

function loadQueue() {
  try {
    const saved = JSON.parse(localStorage.getItem(QUEUE_KEY) || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (e) { /* fall through to seed */ }
  return QUEUE_SEED.map((q) => ({ ...q, status: "pending" }));
}

function saveQueue() {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(window.__queueState)); } catch (e) { /* demo-only */ }
}

/* live cross-tab sync: an urgent item raised in the senior tab appears in an
   already-open clinic tab without a reload (storage fires only in OTHER tabs) */
window.addEventListener("storage", (e) => {
  if (e.key !== QUEUE_KEY || !window.__queueState) return;
  try {
    window.__queueState = JSON.parse(e.newValue || "null") || window.__queueState;
    renderQueue();
  } catch (err) { /* demo-only */ }
});

function initQueue() {
  const list = document.getElementById("queueList");
  if (!list) return;
  const langK = state.lang === "ja" ? "ja" : "en";
  window.__queueState = loadQueue();
  renderQueue();
}

function renderQueue() {
  const list = document.getElementById("queueList");
  if (!list) return;
  const langK = state.lang === "ja" ? "ja" : "en";
  list.innerHTML = "";
  window.__queueState.forEach((q) => {
    const div = document.createElement("div");
    div.className = "queue-item";
    const statusText = { pending: langK === "ja" ? "未処理" : "Pending",
      confirmed: langK === "ja" ? "✅ 受領済み" : "✅ Confirmed",
      denied: langK === "ja" ? "⛔ 却下" : "⛔ Denied" }[q.status];
    div.innerHTML = "<strong>" + esc(q.kind[langK]) + "</strong> — " + esc(q.who[langK]) +
      '<div class="q-meta">' + esc(q.detail[langK]) + " · [" + esc(q.source) + "]</div>" +
      '<div class="q-status">' + statusText + "</div>";
    if (q.status === "pending") {
      const actions = document.createElement("div");
      actions.className = "q-actions";
      const ok = document.createElement("button");
      ok.className = "q-btn";
      ok.textContent = langK === "ja" ? "受領 (receipt)" : "Acknowledge";
      ok.addEventListener("click", () => confirmQueue(q.id));
      const no = document.createElement("button");
      no.className = "q-btn deny";
      no.textContent = langK === "ja" ? "却下" : "Deny";
      no.addEventListener("click", () => denyQueue(q.id));
      actions.appendChild(ok); actions.appendChild(no);
      div.appendChild(actions);
    }
    list.appendChild(div);
  });
  saveQueue();
}

function confirmQueue(id) {
  const item = window.__queueState.find((q) => q.id === id);
  if (!item || item.status !== "pending") return;
  try {
    // exactly-once receipt through the same handoff graph as the family tab
    const r = acknowledgeHandoff("handoff-001", new Date().toISOString().replace(/\.\d+Z$/, "Z"));
    item.status = "confirmed";
    audit("QUEUE-CONFIRM", item.id + " -> receipt " + r.receipt_id);
    renderQueue();
    renderQueueAudit();
  } catch (e) {
    audit("QUEUE-REJECT", item.id + " " + e.message);
    renderQueueAudit();
    alert(state.lang === "ja" ? "このhandoffはすでに受領済みです（家族側で受領された可能性）" : "This handoff was already acknowledged (possibly by the family side)");
  }
}

function denyQueue(id) {
  const item = window.__queueState.find((q) => q.id === id);
  if (!item || item.status !== "pending") return;
  item.status = "denied";
  audit("QUEUE-DENY", item.id + " (" + item.source + ")");
  renderQueue();
  renderQueueAudit();
}

function renderQueueAudit() {
  const el = document.getElementById("queueAudit");
  if (!el) return;
  const items = state.audit.filter((a) => a.rule.startsWith("QUEUE-") || a.rule.startsWith("APPT-"));
  el.innerHTML = items.slice(0, 10).map((a) =>
    "<li><time>" + esc(a.t) + "</time> — <strong>" + esc(a.rule) + "</strong> → " + esc(a.outcome) + "</li>").join("");
}

/* role gating: show queue tab only for clinic/doctor */
function applyRoleView() {
  const s = window.AIMISSY_SESSION;
  if (!s) return;
  const isClinical = s.role === "clinic" || s.role === "doctor";
  document.querySelectorAll(".clinic-only").forEach((el) => el.classList.toggle("hidden", !isClinical));
  document.querySelectorAll(".senior-only").forEach((el) => el.classList.toggle("hidden", s.role !== "senior"));
  if (isClinical) initQueue();
  // clinical roles land on the patient chart (fastest path to diagnosis); queue stays one tab away
  if (isClinical) {
    const ptab = document.getElementById("tab-patient");
    if (ptab) ptab.click();
    else { const qtab = document.getElementById("tab-queue"); if (qtab) qtab.click(); }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // run after app.js init has built the audit log
  setTimeout(applyRoleView, 0);
});
