/* Kabinet va admin panel uchun umumiy: API, kirish, yordamchilar */
window.XT = (() => {
  const CFG = window.XT_CONFIG || {};
  const DEMO = /[?&]demo\b/.test(location.search);
  const API = CFG.API || "";
  const KEY = "xt-token";
  let token = "";
  try { token = localStorage.getItem(KEY) || ""; } catch (e) {}

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const som = n => Number(n || 0).toLocaleString("ru-RU").replace(/ /g, " ") + " so'm";
  const date = d => { if (!d) return ""; const x = new Date(d); return isNaN(x) ? String(d) : x.toLocaleDateString("ru-RU") + " " + x.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }); };
  const day = d => { if (!d) return ""; const x = new Date(d); return isNaN(x) ? String(d) : x.toLocaleDateString("ru-RU"); };
  const $ = (s, r) => (r || document).querySelector(s);

  async function call(action, data) {
    if (DEMO) return window.XT_DEMO(action, data || {});
    if (!API) throw new Error("noapi");
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ action, token }, data || {})) });
    const j = await r.json();
    if (j && j.auth === false) { setToken(""); location.reload(); throw new Error("auth"); }
    return j;
  }
  const setToken = t => { token = t; try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) {} };

  function toast(t) {
    const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.append(d);
    setTimeout(() => d.remove(), 2600);
  }

  /* Telegram orqali kirish ekrani */
  function login(root, title, sub) {
    root.innerHTML = `<div class="login"><div class="card box">
      <a class="logo" href="../"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3h4l6 9-6 9H7l6-9z"/></svg>xusniddin<span>tech</span></a>
      <h1>${title}</h1><p class="mut">${sub}</p>
      <button class="btn tgb" id="tgIn"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3 18.7 19.5c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.2l-4.8-1.5c-1-.3-1.1-1 .2-1.5l18.9-7.3c.9-.3 1.6.2 1.4 1.4z"/></svg>Telegram orqali kirish</button>
      <div class="wait" id="wait" hidden><div class="spin"></div><b>Telegram'da «Ha, bu men» ni bosing</b><p class="mut" style="font-size:14px">Bot ochilmadimi? <a id="tgLink" href="#" target="_blank" rel="noopener">Shu yerni bosing</a></p></div>
      <p class="mut" id="lerr" hidden></p>
      <p class="mut" style="font-size:13px">Parol kerak emas. Telegram akkauntingiz orqali xavfsiz kirasiz.</p>
    </div></div>`;
    const err = m => { const e = $("#lerr"); e.textContent = m; e.hidden = false; $("#wait").hidden = true; $("#tgIn").hidden = false; };
    $("#tgIn").addEventListener("click", async () => {
      $("#lerr").hidden = true;
      let r;
      try { r = await call("loginStart", { ua: navigator.userAgent.match(/(Chrome|Firefox|Safari|Edg|YaBrowser)\/[\d.]+/)?.[0] + " · " + (navigator.platform || "") }); }
      catch (e) { return err(e.message === "noapi" ? "Tizim hali ulanmagan (config.js → API)." : "Ulanib bo'lmadi. Internetni tekshiring."); }
      if (!r.ok) return err("Xatolik. Qaytadan urinib ko'ring.");
      $("#tgLink").href = r.link; $("#tgIn").hidden = true; $("#wait").hidden = false;
      if (!DEMO) window.open(r.link, "_blank");
      const t0 = Date.now();
      const poll = async () => {
        if (Date.now() - t0 > 590000) return err("Vaqt tugadi. Qaytadan bosing.");
        let c; try { c = await call("loginCheck", { code: r.code }); } catch (e) { return setTimeout(poll, 3000); }
        if (c.st === "ok") { setToken(c.token); location.reload(); }
        else if (c.st === "no") err("Kirish bekor qilindi.");
        else if (c.st === "expired") err("Havola eskirdi. Qaytadan bosing.");
        else setTimeout(poll, 2000);
      };
      setTimeout(poll, 1500);
    });
  }

  if (DEMO) addEventListener("DOMContentLoaded", () => { const d = document.createElement("div"); d.className = "demo"; d.textContent = "DEMO rejim"; document.body.append(d); });

  return { call, setToken, get token() { return token; }, DEMO, esc, som, date, day, $, toast, login };
})();

/* Ikonkalar */
const IC = {
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg>',
  task: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/></svg>',
  live: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
};
