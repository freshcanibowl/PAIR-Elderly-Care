/* Login gate — demo accounts, sessionStorage session. All credentials synthetic. */
const DEMO_ACCOUNTS = {
  sato:    { password: "demo123", role: "senior",       name: { ja: "佐藤さん", en: "Mrs. Sato" } },
  kinjo:   { password: "demo123", role: "family",       name: { ja: "金子さん（娘）", en: "Ms. Kaneko (daughter)" } },
  checker: { password: "demo123", role: "pair-checker", name: { ja: "薬局チェッカー", en: "Pharmacy checker" } },
  judge:   { password: "demo123", role: "judge",        name: { ja: "テスト官", en: "Judge / Tester" } },
};

const I18N = {
  ja: { sub: "シニアヘルスコンパニオン — ログイン", user: "ユーザーID", pass: "パスワード", go: "ログイン",
        demoTitle: "🧪 テスト官用デモアカウント", demoSub: "下のボタンを押すと自動入力されます（パスワード: demo123）",
        aSenior: "利用者（シニア）", aFamily: "家族", aChecker: "PAIR checker", aJudge: "テスト官 / Judge",
        note: "※ デモ版 — すべて合成データ。実資金・実患者データは使用しません。",
        errRequired: "ユーザーIDとパスワードを入れてください",
        errWrong: "ユーザーIDかパスワードが違います（デモ: demo123）" },
  en: { sub: "Senior Health Companion — Login", user: "User ID", pass: "Password", go: "Log in",
        demoTitle: "🧪 Demo accounts for testers", demoSub: "Tap a card to pre-fill (password: demo123)",
        aSenior: "Senior user", aFamily: "Family", aChecker: "PAIR checker", aJudge: "Judge / Tester",
        note: "Demo build — synthetic data only, no real funds or patient data.",
        errRequired: "Please enter user ID and password",
        errWrong: "Wrong user ID or password (demo: demo123)" }
};
let lang = (navigator.language || "ja").startsWith("en") ? "en" : "ja";

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (I18N[lang][k]) el.textContent = I18N[lang][k];
  });

  document.querySelectorAll(".demo-acct").forEach((b) => {
    b.addEventListener("click", () => {
      document.getElementById("username").value = b.dataset.u;
      document.getElementById("password").value = "demo123";
      document.getElementById("loginError").classList.add("hidden");
    });
  });

  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const u = document.getElementById("username").value.trim().toLowerCase();
    const p = document.getElementById("password").value;
    const err = document.getElementById("loginError");
    if (!u || !p) {
      err.textContent = I18N[lang].errRequired;
      err.classList.remove("hidden");
      return;
    }
    const acct = DEMO_ACCOUNTS[u];
    if (!acct || acct.password !== p) {
      err.textContent = I18N[lang].errWrong;
      err.classList.remove("hidden");
      return;
    }
    sessionStorage.setItem("aimissy_session", JSON.stringify({
      user: u, role: acct.role, name: acct.name[lang], ts: Date.now()
    }));
    location.replace("index.html");
  });
});
