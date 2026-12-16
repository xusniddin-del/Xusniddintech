/* Kabinet va admin panel uchun umumiy: API, kirish, yordamchilar */
window.XT = (() => {
  const CFG = window.XT_CONFIG || {};
  const DEMO = /[?&]demo\b/.test(location.search) && /^(localhost|127\.0\.0\.1|)$/.test(location.hostname); /* jonli saytda demo yo'q */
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
      ${root.id !== "admin" && !/admin/.test(location.pathname) ? `<details class="lp" style="margin-top:6px"><summary class="mut" style="cursor:pointer;font-size:14px">Login va parol bilan kirish (ayollar kursi)</summary>
        <div style="display:grid;gap:8px;margin-top:10px"><input id="lpL" inputmode="numeric" placeholder="Login (9 raqam)" autocomplete="username" maxlength="12" style="height:46px;padding:0 14px;border:1px solid #d9d9d9;border-radius:12px;font:inherit">
        <input id="lpP" type="password" placeholder="Parol" autocomplete="current-password" maxlength="20" style="height:46px;padding:0 14px;border:1px solid #d9d9d9;border-radius:12px;font:inherit">
        <button class="btn p" id="lpGo" type="button">Kirish</button><p class="mut" id="lpE" style="font-size:13px;color:#c0392b" hidden></p></div></details>` : ""}
    </div></div>`;
    const lg = $("#lpGo");
    if (lg) lg.addEventListener("click", async () => {
      const e = $("#lpE"); e.hidden = true; lg.disabled = true;
      try { const r = await call("parolKirish", { login: $("#lpL").value, parol: $("#lpP").value, ua: "login-parol" }); if (r.ok) { setToken(r.token); location.reload(); return; } e.textContent = r.err || "Xatolik"; }
      catch (x) { e.textContent = "Ulanib bo'lmadi. Internetni tekshiring."; }
      e.hidden = false; lg.disabled = false;
    });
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

  /* Tungi/kunduzgi rejim (faqat kontent qismi) */
  const theme = t => { if (t) { try { localStorage.setItem("xt-theme", t); } catch (e) {} } let v = t; if (!v) { try { v = localStorage.getItem("xt-theme"); } catch (e) {} } document.documentElement.dataset.theme = v === "dark" ? "dark" : "light"; return v; };
  theme();

  /* Umumiy qobiq: chapda qora menyu, yuqorida panel */
  function shell(root, o) {
    const u = o.user, ini = esc((u.ism || "?").trim()[0] || "?");
    const it = ([k, t, i, x]) => `<button data-v="${k}">${i}${t}${x || ""}</button>`;
    root.innerHTML = `<div class="app">
      <aside class="side" id="side">
        <a class="logo" href="../"><svg viewBox="0 0 16 22" fill="currentColor"><path d="M2 1h5l8 10-8 10H2l8-10z"/></svg>xusniddin<span>tech</span></a>
        ${o.pick ? `<a class="pick" href="${o.pick.href}"><span class="pl">${IC.plus}</span><span style="min-width:0"><b>${esc(o.pick.t)}</b><small>${esc(o.pick.s)}</small></span>${IC.chev}</a>` : ""}
        ${o.groups.map(g => `<nav class="grp nav"><span class="h">${g.h}</span>${g.items.map(it).join("")}</nav>`).join("")}
        <div class="who"><div class="av">${ini}</div><div style="min-width:0"><b>${esc(u.ism)}</b><small>${esc(o.role || "")}</small></div></div>
      </aside>
      <main class="main"><div class="top"><button class="tb ic burger" id="bg" aria-label="Menyu">${IC.menu}</button><h1 id="ttl"></h1>
        <div class="r">${o.right || ""}
          <button class="tb ic" id="thm" aria-label="Tungi rejim">${IC.moon}</button>
          <div style="position:relative"><button class="tb me" id="meb" aria-label="Hisob"><span class="av">${ini}</span>${IC.down}</button>
            <div class="pop" id="mep" hidden><div class="row" style="gap:10px;margin-bottom:10px"><div class="av">${ini}</div><div style="min-width:0"><b style="display:block">${esc(u.ism)}</b><small class="mut">${u.username ? "@" + esc(u.username) : esc(o.role || "")}</small></div></div>
              <div class="list" style="border-radius:14px">${(o.menu || []).map(m => `<a class="li" style="padding:11px 14px" href="${m[0]}" ${m[3] || ""}><span class="ii" style="width:30px;height:30px">${m[2]}</span><b style="font-size:14px">${m[1]}</b></a>`).join("")}</div></div></div>
        </div></div><div class="view"><div class="sheet" id="v"></div></div></main>
    </div>`;
    $("#bg").onclick = () => $("#side").classList.toggle("open");
    $("#thm").onclick = () => theme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    $("#meb").onclick = e => { e.stopPropagation(); $("#mep").hidden = !$("#mep").hidden; };
    document.addEventListener("click", e => { const p = $("#mep"); if (p && !p.contains(e.target)) p.hidden = true; });
    root.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { location.hash = b.dataset.v; $("#side").classList.remove("open"); });
  }
  const mark = v => document.querySelectorAll("[data-v]").forEach(x => x.setAttribute("aria-current", x.dataset.v === v));

  if (DEMO) addEventListener("DOMContentLoaded", () => { const d = document.createElement("div"); d.className = "demo"; d.textContent = "DEMO rejim"; document.body.append(d); });

  return { shell, mark, theme, call, setToken, get token() { return token; }, DEMO, esc, som, date, day, $, toast, login };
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
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="m6 9 6 6 6-6"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c4 0 7-3 7-7 0-5-5-8-5-13-3 2-5 5-5 8-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 8 7z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  okc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>',
  gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>',
  crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.2L3 21l1.8-6.4A8 8 0 1 1 21 12z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  badge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 8 5-3 5 3-1.5-8"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
};
