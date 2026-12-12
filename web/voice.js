/* Voice Diary chat engine — Web Speech API (ja-JP) + deterministic Ai Missy responses.
   Missy never diagnoses; she mirrors the guardrail/summary pipeline and can hand off
   to voice-logged actions (earn points, flag sleep/pain) per core intake guards. */

const MISSY_RULES = [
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
  if (!log) return;
  const div = document.createElement("div");
  div.className = "chat-msg chat-" + role;
  div.innerHTML = (role === "missy" ? '<div class="chat-tag">🌸 ' + tagText + '</div>' : "") +
    esc(text);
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
  setTimeout(() => {
    pushChat("missy", reply, state.lang === "ja" ? "Ai Missy" : "Ai Missy");
    if (typeof speechSynthesis !== "undefined" && state.lang === "ja") {
      // speak replies aloud for seniors (Japanese only; EN kept silent to avoid odd TTS in demo)
      const u = new SpeechSynthesisUtterance(reply);
      u.lang = "ja-JP"; u.rate = 0.95;
      speechSynthesis.speak(u);
    }
  }, 350);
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
