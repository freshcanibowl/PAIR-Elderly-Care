/* Voice Diary chat engine — Web Speech API (ja-JP) + deterministic Ai Missy responses.
   Missy never diagnoses; she mirrors the guardrail/summary pipeline and can hand off
   to voice-logged actions (earn points, flag sleep/pain) per core intake guards. */

/* ACE Healthcare KB grounding (ace-healthcare-data skill, v0.1):
   - Missy drafts context; PAIR deterministic logic owns escalation (never the reverse)
   - A caregiver report is evidence with author/timing/confidence — never medication-use proof
   - Missing measurements stay missing; never mean-fill in care workflows
   - Correlation ≠ causation; one abnormal result never yields a diagnosis */
const MISSY_RULES = [
  { re: /(悲|寂|不安|心配|こわ|怖|つら|lonely|sad|anxious|afraid|scared|worried)/i, tag: "emotion", flag: "mood-low",
    ja: "話してくれてありがとう。ひとりじゃありませんよ、私がずっとここにいます。焦らなくて大丈夫。今日は、好きなお茶でも飲んで、ゆっくり休みましょうね。体調のことも、ご家族にそっと伝えておきますね。",
    en: "Thank you for telling me. You're not alone — I'm right here. No need to rush; have some tea and rest today. I'll gently let your family know how you're feeling." },
  { re: /(甘い|ケーキ|アイス|砂糖|cake|ice cream|sugar|dessert|お菓子)/i, tag: "diet-sweets", flag: null,
    ja: "甘いものは少しなら大丈夫ですよ。でも糖尿病の目安として、1回の量は小さめに。食後に短く散歩するのもおすすめです。詳しくは食事記録タブでチェックしてみてね。",
    en: "A little sweetness is fine — for diabetes care, keep portions small. A short walk after eating helps too. Run it through the Meal Log tab for a proper check." },
  { re: /(塩分|しょっぱ|醤油|漬物|味噌|ラーメン|salty|salt|soy sauce|pickles)/i, tag: "diet-salt", flag: null,
    ja: "塩分は腎臓と血圧の大きな負担になります。汁は飲み干さない、漬物は小さく、が目安です。その食べ物を食事記録タブで選ぶと、CKDのルールで安全チェックしますね。",
    en: "Salt is a heavy load on kidneys and blood pressure — leave the broth unfinished and keep pickles small. Pick it in the Meal Log tab and the CKD rules will verify it." },
  { re: /(血圧|血|血統|血か|blood pressure|血圧.*高)/i, tag: "medical-bp", flag: null,
    ja: "血圧の値は、1回だけでは判断できません。朝と夜、同じ姿勢で測って記録すると、トレンドが見えてきますよ。高い値が続くときは、clinicさんに早めに相談しましょう。",
    en: "One blood pressure reading can't tell the whole story — measure morning and evening in the same posture so trends emerge. If high readings persist, contact your clinic early." },
  { re: /(腎臓|透析|eGFR|クレアチニン|kidney|dialysis|creatinine)/i, tag: "medical-renal", flag: null,
    ja: "腎臓の値（eGFR）は、検査の方法や体の状態で変わることがあります。急に下がったときは、原因を推測せず、clinicさんに確認してもらうのが安全です。私の腎臓チェックカードにも記録していますね。",
    en: "Kidney values (eGFR) can shift with testing methods and body state. When they drop suddenly, the safe path is clinic confirmation — never guessing the cause. It's on my kidney check card too." },
  { re: /(眠れない|不眠|sleep)/i, tag: "sleep-help", flag: null,
    ja: "眠れないときは、寝る前のスマホを少し早めに置いて、白湯を一口。昼の散歩も夜の眠りに効きますよ。それでも続くなら、clinicで相談しましょう。",
    en: "For sleepless nights: put the phone away earlier, sip some warm water, and a daytime walk helps nighttime sleep. If it persists, talk to your clinic." },
  { re: /(楽しい|嬉し|元気|ありがとう|happy|glad|thank)/i, tag: "positive", flag: null,
    ja: "それは嬉しいですね！いい日は、Looiポイントもたくさん溜まりますよ。この調子でいきましょう。",
    en: "That's wonderful! Good days earn plenty of Looi points too — let's keep it up." },
  { re: /(眠れ|睡眠|むれ|夜中)/, tag: "sleep", flag: "sleep",
    ja: "ゆっくり眠れなかったんですね。きちんと記録しました。夜中に何回も起きるのが続くなら、clinicさんに伝えますね。",
    en: "I'm sorry your sleep was restless. I've logged it — if it keeps up, I'll flag it to your clinic." },
  { re: /(痛|つらい|大変|疲れ|苦しい)/, tag: "pain", flag: "pain",
    ja: "つらい思いをしたんですね。体調の変化として家族とclinicに伝えます。無理しないでくださいね。",
    en: "That sounds hard. I've flagged this as a condition change for your family and clinic. Please take it easy." },
  { re: /(薬|くすり|のみ忘れ|忘れて)/, tag: "meds", flag: "meds",
    ja: "おくすりのことですね。飲み忘れに気づいてくれてありがとう。次のリマインドを大事な通知にしますね。",
    en: "About your medicine — thank you for noticing the missed dose. I'll make the next reminder prominent." },
  { re: /(味噌汁|ラーメン|食べた|ごはん|バナナ|梅干し)/, tag: "meal", flag: null,
    ja: "食事のことですね。食事記録のタブから写真やメニューを選ぶと、安全チェック（CKDルール）をしますね。直接ここでも名前を教えてくれたらチェックしますよ。",
    en: "About your meal — use the Meal Log tab to run the safety check, or tell me what you ate and I'll check it here." },
  { re: /(ありがとう|感謝| thank)/i, tag: "thanks", flag: null,
    ja: "どういたしまして！いつでも話しかけてくださいね。",
    en: "You're very welcome! Talk to me anytime." },
  { re: /(ポイント|ルーイ|looi)/i, tag: "looi", flag: null,
    ja: "Looiポイントは、おくすりの確認や安全な選び方で増えますよ。Looiタブを見てみてください。",
    en: "Looi points grow when you confirm your medicine or make safe choices — check the Looi tab!" },
  { re: /(こんにちは|おはよう|こんばんは|hello|hi)/i, tag: "greet", flag: null,
    ja: "こんにちは！今日の体調や、食べたもの、何でも話してくださいね。",
    en: "Hello! Tell me how you're feeling, what you ate, or anything at all." },
];
const MISSY_FALLBACK = {
  ja: ["うんうん、聞いていますよ。他に何か変わったことはありましたか？",
       "そうだったんですね。体調やおくすり、食事のことなら、もっと詳しく教えてくださいね。",
       "思い出させてくれてありがとう。このお話は、ご家族へのサマリーにも書いておきますね。"],
  en: ["I'm listening. Anything else that changed recently?",
       "I see. If it's about how you feel, medicine, or meals, tell me more and I'll log it.",
       "Thanks for sharing — I'll include this in the family summary."]
};

let chatState = { flags: new Set(), fallbackIdx: 0, listening: false, recognition: null };

function pushChat(role, text, tagText) {
  const log = document.getElementById("chatLog");
  if (!log || text == null || text === "") return;
  const div = document.createElement("div");
  div.className = "chat-msg chat-" + role;
  div.innerHTML = (role === "missy"
    ? '<div class="chat-tag"><img src="assets/PAIR.jpg" alt="" class="chat-tag-logo"> ' + tagText + '</div>'
    : "") + esc(text);
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function missyReply(userText) {
  const langK = state.lang === "ja" ? "ja" : "en";
  const rule = MISSY_RULES.find((r) => r.re.test(userText));
  let reply;
  if (rule) {
    if (rule.flag) {
      chatState.flags.add(rule.flag);
      state.day.voiceFlags = Array.from(new Set([...state.day.voiceFlags, rule.flag]));
      renderHandoff();
      audit("VOICE-FRAILTY", rule.flag + " (chat)");
    }
    reply = rule[langK];
  } else {
    reply = MISSY_FALLBACK[langK][chatState.fallbackIdx % MISSY_FALLBACK[langK].length];
    chatState.fallbackIdx++;
  }
  // report / appointment / analytics intents via natural language
  if (/(分析|予測|傾向|体調は|健康状態|analy|predict|trend)/i.test(userText)) {
    reply = runAnalyticsFull();
  } else if (/(まとめ|サマリー|summary|report|レポート|振り返り)/i.test(userText)) {
    reply = buildHealthReport(/週|week/i.test(userText) ? "week" : "month");
  } else if (/(予約|診察|健診|健康診断|透析|appointment|book|check.?up|schedule)/i.test(userText)) {
    const type = /透析|dialysis/i.test(userText) ? "dialysis" : (/健診|健康診断|check.?up/i.test(userText) ? "checkup" : "doctor");
    reply = proposeAppointment(type);
  }
  setTimeout(() => {
    pushChat("missy", reply, "PAIR Elderly Care");
    if (typeof speechSynthesis !== "undefined" && state.lang === "ja") {
      // speak replies aloud for seniors (Japanese only; EN kept silent to avoid odd TTS in demo)
      const u = new SpeechSynthesisUtterance(reply);
      u.lang = "ja-JP"; u.rate = 0.95;
      speechSynthesis.speak(u);
    }
  }, 350);
}

/* ===== Weekly / monthly health report + appointment scheduling (PAIR handoff-aware) ===== */
const APPT_TYPES = {
  checkup:   { ja: "健康診断", en: "health check-up" },
  dialysis:  { ja: "透析", en: "dialysis session" },
  doctor:    { ja: "院長診察", en: "doctor appointment" },
};

function buildHealthReport(period) {
  const langK = state.lang === "ja" ? "ja" : "en";
  const f = state.day;   // current session day; demo uses today + flags as proxy
  const lines = [];
  if (langK === "ja") {
    lines.push("📋 " + (period === "week" ? "今週" : "今月") + "の健康まとめです：");
    lines.push("• 服薬記録: " + (f.medsTaken ? "確認済み ✓" : "まだ未確認の日があります"));
    lines.push("• 食事: " + (f.meals.length ? f.meals.length + "件の記録（Na " + f.sodiumMg + "mg / K " + f.potassiumMg + "mg）" : "記録なし"));
    const flags = Array.from(f.voiceFlags);
    if (flags.includes("sleep")) lines.push("• 睡眠: 変化あり → clinicへ相談候補");
    if (flags.includes("pain")) lines.push("• 痛みの訴え: あり → 家族・clinicへ通知済み");
    if (flags.includes("mood-low")) lines.push("• 気分: 落ち込みの傾向 → こまめに話しかけてくださいね");
    if (!flags.length) lines.push("• 体調: 大きな変化はなし");
    lines.push("⚠️ これは記録の整理で、診断ではありません（ACEエビデンス分類: synthetic demo）。");
  } else {
    lines.push("📋 Your " + (period === "week" ? "weekly" : "monthly") + " health summary:");
    lines.push("• Medication: " + (f.medsTaken ? "confirmed ✓" : "some days unconfirmed"));
    lines.push("• Meals: " + (f.meals.length ? f.meals.length + " logged (Na " + f.sodiumMg + "mg / K " + f.potassiumMg + "mg)" : "no records"));
    const flags = Array.from(f.voiceFlags);
    if (flags.includes("sleep")) lines.push("• Sleep: changes detected → clinic review candidate");
    if (flags.includes("pain")) lines.push("• Pain reports: yes → family & clinic notified");
    if (flags.includes("mood-low")) lines.push("• Mood: low-mood tendency → chat with me often!");
    if (!flags.length) lines.push("• Condition: no significant changes");
    lines.push("⚠️ This organizes records — it is not a diagnosis (ACE evidence class: synthetic demo).");
  }
  return lines.join("\n");
}

function proposeAppointment(type) {
  const langK = state.lang === "ja" ? "ja" : "en";
  const t = APPT_TYPES[type];
  // deterministic proposal; PAIR handoff graph owns the actual booking confirmation
  const proposal = langK === "ja"
    ? "📅 " + t.ja + "の予約を提案しますね。\n• 第1候補: 来週 火曜 10:00\n• 第2候補: 来週 木曜 14:00\n\nご家族とclinicに確認リクエストを送ります。確定はclinicの確認（PAIR receipt）が必要です。"
    : "📅 Here's a proposal for a " + t.en + ":\n• Option 1: next Tuesday 10:00\n• Option 2: next Thursday 14:00\n\nI'll send a confirmation request to your family and clinic. Booking completes only with the clinic's PAIR receipt.";
  audit("APPT-PROPOSE", type + " -> pending clinic receipt");
  return proposal;
}

function handleFinalTranscript(text) {
  window.__chatFromVoice = true;   // pushChat here; analyseVoice must not double-push
  const tr = document.getElementById("transcript");
  tr.classList.remove("hidden");
  tr.textContent = "🗣️ " + text;
  pushChat("user", text);
  // run the passive analysis pipeline too (sleep/pain/meds flags feed the handoff summary)
  analyseVoice(text);
  missyReply(text);
}

/* --- speech recognition with graceful fallback to chips --- */
function startListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = document.getElementById("micBtn");
  const status = document.getElementById("micStatus");
  if (!SR) {
    status.textContent = state.lang === "ja"
      ? "このブラウザは音声認識に対応していません。下の例文をタップして会話を試せます。"
      : "This browser doesn't support speech recognition — tap a sample phrase below to chat.";
    return;
  }
  if (chatState.listening) { chatState.recognition && chatState.recognition.stop(); return; }
  const rec = new SR();
  chatState.recognition = rec;
  rec.lang = state.lang === "ja" ? "ja-JP" : "en-US";
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (e) => {
    for (const res of e.results) {
      if (res.isFinal) handleFinalTranscript(res[0].transcript.trim());
    }
  };
  rec.onstart = () => {
    chatState.listening = true;
    btn.classList.add("recording");
    status.textContent = state.lang === "ja" ? "聞いています… 話してください（止めるときはもう一度タップ）"
                                             : "Listening… speak now (tap again to stop)";
  };
  rec.onend = () => {
    chatState.listening = false;
    btn.classList.remove("recording");
    status.textContent = I18N[state.lang] ? (state.lang === "ja" ? "タップして話してください" : "Tap and speak") : "";
  };
  rec.onerror = (e) => {
    chatState.listening = false;
    btn.classList.remove("recording");
    status.textContent = state.lang === "ja"
      ? "マイクにアクセスできませんでした（" + e.error + "）。例文のタップで試せます。"
      : "Mic unavailable (" + e.error + "). Try a sample phrase instead.";
  };
  rec.start();
}

/* replace old toggleMic wiring */
function toggleMic() { startListening(); }

/* report + appointment buttons */
document.addEventListener("DOMContentLoaded", () => {
  const bw = document.getElementById("btnWeekly");
  const bc = document.getElementById("btnCheckup");
  if (bw) bw.addEventListener("click", () => {
    pushChat("user", bw.textContent.trim());
    pushChat("missy", buildHealthReport("week"), "PAIR Elderly Care");
    audit("REPORT-WEEKLY", "generated");
  });
  if (bc) bc.addEventListener("click", () => {
    pushChat("user", bc.textContent.trim());
    pushChat("missy", proposeAppointment("checkup"), "PAIR Elderly Care");
    audit("APPT-PROPOSE-UI", "checkup via button");
  });
});

/* ===== Text chat input (speech-impaired users) — same Missy pipeline ===== */
document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("chatInput");
  const send = document.getElementById("chatSend");
  if (!input || !send) return;
  function sendText() {
    const t = input.value.trim();
    if (!t) return;
    input.value = "";
    handleFinalTranscript(t);   // identical pipeline: transcript + analysis + Missy reply
  }
  send.addEventListener("click", sendText);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sendText(); } });
});
