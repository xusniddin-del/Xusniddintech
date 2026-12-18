/**
 * XUSNIDDIN TECH — platforma backendi (Google Apps Script + Google Sheets)
 * Sayt arizalari, kabinet, admin panel va platforma boti shu bitta faylda.
 *
 * O'RNATISH (bir marta, ~10 daqiqa):
 * 1. @BotFather → /newbot → platforma uchun YANGI bot oching (masalan @xusniddintech_kabinet_bot).
 *    Eski @xusniddintechbot ga tegmang — u o'z ishini qilaversin.
 * 2. sheets.new → yangi jadval → Kengaytmalar → Apps Script → shu kodni to'liq qo'ying → Saqlash.
 * 3. ⚙ Loyiha sozlamalari → Script Properties:
 *      BOT_TOKEN  = yangi botning tokeni
 *      (ADMIN_IDS endi ishlatilmaydi — adminlar faqat kod ichidagi OWNER, SALOMAT va «Adminlar» varag'i, pastda)
 *      KARTA      = (ixtiyoriy) TezCheck ulanmagan bo'lsa — karta raqami, chek rasmi bilan to'lov
 *      TEZCHECK_KEY  = TezCheck maxfiy API kalit (aps_…)  } ikkalasi bo'lsa — to'lov Click/Payme/Uzum/karta
 *      TEZCHECK_DESK = TezCheck kassa kodi (cdk_…)        } orqali, kirish AVTOMATIK ochiladi
 *      SAYT       = https://xusniddintech.uz
 * 4. Yuqoridan funksiya tanlang: setup → Run (ruxsat so'raydi — "Allow").
 *    Jadvallar yaratiladi, kurslar va darslar namunasi qo'shiladi.
 * 5. Deploy → New deployment → Web app · Execute as: Me · Who has access: Anyone → Deploy.
 *    Berilgan /exec manzilini Script Properties ga WEBAPP_URL deb qo'shing.
 * 6. Funksiya: setWebhook → Run. Bot endi shu skriptga ulandi.
 * 7. /exec manzilini saytdagi config.js faylidagi API ga yozing.
 * 8. Tez javob uchun Cloudflare Worker (worker/telegram-proxy.js ichidagi ko'rsatma):
 *    WORKER_URL va WH_SECRET ni qo'shib, setWebhook ni qayta Run qiling.
 * Kodni o'zgartirsangiz: Deploy → Manage deployments → ✎ → Version: New version → Deploy (URL o'zgarmaydi).
 */

const P = PropertiesService.getScriptProperties();
const prop = k => (P.getProperty(k) || "").trim();
/* Admin panel, to'lovni tasdiqlash va admin xabarlari — FAQAT shu Telegram ID.
 * Script Properties'dagi ADMIN_IDS e'tiborga olinmaydi: uni kimdir o'zgartirsa ham admin bo'lolmaydi. */
const OWNER = "8042301004";
const SALOMAT = "5842398564"; /* Salomatxon — doimiy to'liq admin (kodda) */
const ROLLAR = { admin: "To'liq admin", mentor: "Mentor (vazifa va darslar)" };
const adminRows = () => {
  const C = CacheService.getScriptCache(), c = C.get("adl");
  if (c) { try { return JSON.parse(c); } catch (e) {} }
  const r = rows("Adminlar").map(x => ({ id: x.id, tg_id: String(x.tg_id), ism: x.ism, rol: x.rol, sana: x.sana ? new Date(x.sana).toISOString() : "" }));
  C.put("adl", JSON.stringify(r), 600); return r;
};
const rolOf = id => { id = String(id); if (id === OWNER) return "owner"; if (id === SALOMAT) return "admin"; const r = adminRows().find(x => x.tg_id === id); return r ? r.rol : ""; };
const ADMINS = () => [OWNER, SALOMAT].concat(adminRows().filter(r => r.rol === "admin").map(r => r.tg_id)).filter((v, i, a) => a.indexOf(v) === i);
const isMentor = id => rolOf(id) === "mentor";
const isAdmin = id => ADMINS().indexOf(String(id)) >= 0; /* faqat TO'LIQ adminlar (egasi, Salomatxon, qo'shilgan adminlar) */
const NOW = () => new Date();
const TZ = "Asia/Tashkent";
const fmtD = d => Utilities.formatDate(new Date(d), TZ, "dd.MM.yyyy HH:mm");
const som = n => Number(n || 0).toLocaleString("ru-RU").replace(/ /g, " ") + " so'm";

const TARIFLAR = [
  { id: "klub1", nom: "AI Klub · 1 oy", summa: 99000, oy: 1 },
  { id: "klub3", nom: "AI Klub · 3 oy", summa: 267000, oy: 3 },
  { id: "klub6", nom: "AI Klub · 6 oy", summa: 504000, oy: 6 },
  { id: "klub12", nom: "AI Klub · 12 oy", summa: 948000, oy: 12 },
  { id: "k:on-vibe", nom: "Vibe coding kursi", summa: 699000, kurs: "on-vibe" },
  { id: "k:on-prompt", nom: "Prompt injiniring kursi", summa: 699000, kurs: "on-prompt" },
  { id: "k:on-ks", nom: "Kompyuter savodxonligi kursi", summa: 699000, kurs: "on-ks" }
];

/* ---------------- JADVALLAR ---------------- */
const S = {
  Arizalar: ["id", "sana", "ism", "telefon", "yosh", "format", "kurs", "vaqt", "ota_ona", "sahifa", "holat", "izoh"],
  Foydalanuvchilar: ["id", "ism", "username", "telefon", "sana", "oxirgi", "ref", "bonus"],
  Obunalar: ["id", "tg_id", "tur", "kurs_id", "boshlanish", "tugash", "summa", "izoh"],
  Tolovlar: ["id", "sana", "tg_id", "ism", "tarif", "summa", "chek", "holat", "izoh"],
  Kurslar: ["id", "nom", "tavsif", "tartib", "faol"],
  Darslar: ["id", "kurs_id", "tartib", "nom", "youtube", "daqiqa", "vazifa", "bepul"],
  Progress: ["tg_id", "dars_id", "sana"],
  Topshiriqlar: ["id", "sana", "tg_id", "ism", "dars_id", "javob", "holat", "baho", "izoh"],
  Efirlar: ["id", "nom", "sana", "havola", "youtube", "tavsif", "jonli", "holat"],
  EfirSavol: ["id", "efir_id", "sana", "tg_id", "ism", "matn", "javob", "tur"],
  EfirDavomat: ["efir_id", "tg_id", "ism", "sana"],
  Promokodlar: ["id", "kod", "foiz", "limit", "ishlatildi", "tugash", "faol", "izoh"],
  Sertifikatlar: ["id", "sana", "tg_id", "ism", "kurs_id", "kurs"],
  KanalPost: ["id", "vaqt", "kanal", "tur", "matn", "rasm", "variantlar", "holat", "natija", "tugmalar", "pollId", "ovozlar"],
  EfirRoyxat: ["efir_id", "tg_id", "ism", "sana"],
  Masterklass: ["id", "slug", "nom", "sana", "sarlavha", "tavsif", "havola", "faol"],
  MKRoyxat: ["id", "sana", "mk_id", "mk", "ism", "telefon", "manba"],
  Sessiyalar: ["token", "tg_id", "sana", "qurilma"],
  Adminlar: ["id", "tg_id", "ism", "rol", "sana"],
  Ayollar: ["id", "sana", "ism", "telefon", "tg_id", "shahar", "kasb", "kompyuter", "daraja", "login", "parol", "holat", "izoh", "yosh"],
  AyollarArxiv: ["id", "sana", "ism", "telefon", "tg_id", "shahar", "kasb", "kompyuter", "daraja", "login", "parol", "holat", "izoh", "yosh", "arxiv_sana"],
  SmsNavbat: ["id", "sana", "telefon", "ism", "matn", "manba", "holat", "xato", "urinish", "olingan", "yuborildi", "yetkazildi"]
};
const HDR = {};
function sh(n) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(n);
  if (!s) { s = ss.insertSheet(n); s.appendRow(S[n]); s.setFrozenRows(1); s.getRange(1, 1, 1, S[n].length).setFontWeight("bold"); }
  else if (!HDR[n]) { HDR[n] = 1; const w = s.getLastColumn(); if (w < S[n].length) s.getRange(1, 1, 1, S[n].length).setValues([S[n]]).setFontWeight("bold"); } /* yangi ustunlar qo'shilganda */
  return s;
}
function rows(n) {
  const v = sh(n).getDataRange().getValues(), h = v.shift();
  return v.map((r, i) => { const o = { _r: i + 2 }; h.forEach((k, j) => o[k] = r[j]); return o; });
}
function add(n, o) { sh(n).appendRow(S[n].map(k => o[k] === undefined ? "" : o[k])); return o; }
function upd(n, key, val, patch) {
  const s = sh(n), h = S[n], all = rows(n), r = all.find(x => String(x[key]) === String(val));
  if (!r) return null;
  Object.keys(patch).forEach(k => { const c = h.indexOf(k); if (c >= 0) s.getRange(r._r, c + 1).setValue(patch[k]); });
  return Object.assign(r, patch);
}
function del(n, key, val) { const r = rows(n).find(x => String(x[key]) === String(val)); if (r) sh(n).deleteRow(r._r); return !!r; }
const uid = p => (p || "") + Utilities.getUuid().slice(0, 8);
const clean = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").slice(0, n || 300);
const clip = o => { const c = Object.assign({}, o); delete c._r; return c; };

/* ---------------- TELEGRAM ---------------- */
function tg(method, payload) {
  const t = prop("BOT_TOKEN"); if (!t) return null;
  const r = UrlFetchApp.fetch("https://api.telegram.org/bot" + t + "/" + method, { method: "post", contentType: "application/json", muteHttpExceptions: true, payload: JSON.stringify(payload) });
  try { return JSON.parse(r.getContentText()); } catch (e) { return null; }
}
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const send = (id, text, extra) => tg("sendMessage", Object.assign({ chat_id: id, text: text, parse_mode: "HTML", disable_web_page_preview: true }, extra || {}));
const toAdmins = (text, extra) => ADMINS().forEach(a => send(a, text, extra));
function botName() {
  const c = CacheService.getScriptCache(); let n = c.get("botname");
  if (!n) { const r = tg("getMe", {}); n = r && r.ok ? r.result.username : ""; if (n) c.put("botname", n, 21600); }
  return n;
}

/* ---------------- KIRISH NUQTALARI ---------------- */
const VER = "12.19-5"; /* admin panel shu raqamni tekshiradi — kod yangilanmasa ogohlantiradi */
function doGet() { return out({ ok: true, bot: botName(), ver: VER }); }
function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents || "{}"); } catch (x) { return out({ ok: false }); }
  if (d.update_id !== undefined) {
    if (prop("WH_SECRET") && (e.parameter || {}).k !== prop("WH_SECRET")) return out({ ok: false });
    const c = CacheService.getScriptCache(), k = "u" + d.update_id;
    if (!c.get(k)) { c.put(k, "1", 21600); try { if (d.poll) kanalOvoz(d.poll); else bot(d); } catch (x) { console.error(x); } }
    return out({ ok: true });
  }
  if (!d.action && d.data && d.data.bill_id) { try { tcWebhook(d.data.bill_id); } catch (x) { console.error(x); } return out({ ok: true }); }
  try { return out(api(d)); } catch (x) { console.error(x); return out({ ok: false, err: "Server xatosi" }); }
}
const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

/* ---------------- SESSIYA ---------------- */
function me(token) {
  if (!token || String(token).length < 20) return null;
  const c = CacheService.getScriptCache(); let id = c.get("s" + token);
  if (!id) { const s = rows("Sessiyalar").find(x => x.token === token); if (!s) return null; id = String(s.tg_id); c.put("s" + token, id, 21600); }
  const u = rows("Foydalanuvchilar").find(x => String(x.id) === id);
  return u ? Object.assign(clip(u), { admin: isAdmin(id) || isMentor(id), rol: rolOf(id) }) : null;
}
function access(id) {
  if (isAdmin(id)) return { klub: true, tugash: "", kurslar: ["*"] };
  const now = NOW(), ob = rows("Obunalar").filter(o => String(o.tg_id) === String(id));
  const kl = ob.filter(o => o.tur === "klub" && new Date(o.tugash) >= now).sort((a, b) => new Date(b.tugash) - new Date(a.tugash))[0];
  return { klub: !!kl, tugash: kl ? fmtD(kl.tugash) : "", kurslar: kl ? ["*"] : ob.filter(o => o.tur === "kurs").map(o => o.kurs_id) };
}
const canSee = (acc, kurs) => acc.kurslar.indexOf("*") >= 0 || acc.kurslar.indexOf(kurs) >= 0;
function grant(tg_id, tarifId, izoh) {
  const t = TARIFLAR.find(x => x.id === tarifId); if (!t) return null;
  if (t.kurs) return add("Obunalar", { id: uid("o"), tg_id: tg_id, tur: "kurs", kurs_id: t.kurs, boshlanish: NOW(), tugash: "", summa: t.summa, izoh: izoh || t.nom });
  const cur = rows("Obunalar").filter(o => String(o.tg_id) === String(tg_id) && o.tur === "klub" && new Date(o.tugash) > NOW()).map(o => new Date(o.tugash)).sort((a, b) => b - a)[0];
  const from = cur || NOW(), to = new Date(from); to.setMonth(to.getMonth() + t.oy);
  return add("Obunalar", { id: uid("o"), tg_id: tg_id, tur: "klub", kurs_id: "", boshlanish: from, tugash: to, summa: t.summa, izoh: izoh || t.nom });
}

/* ---------------- API ---------------- */
function api(d) {
  const a = d.action;

  if (a === "info") return { ok: true, bot: botName(), tariflar: TARIFLAR };

  if (a === "ariza") {
    const phone = clean(d.telefon).replace(/[^\d+]/g, "");
    if (clean(d.ism).length < 2 || !/^\+998\d{9}$/.test(phone)) return { ok: false };
    const c = CacheService.getScriptCache(); if (c.get("ar" + phone)) return { ok: true };
    c.put("ar" + phone, "1", 120);
    const r = add("Arizalar", { id: uid("a"), sana: NOW(), ism: clean(d.ism, 80), telefon: phone, yosh: clean(d.yosh, 3), format: clean(d.format, 10), kurs: clean(d.kurs, 120), vaqt: clean(d.vaqt, 20), ota_ona: clean(d.ota_ona, 20), sahifa: clean(d.sahifa, 60), holat: "Yangi", izoh: "" });
    toAdmins(["🆕 <b>Yangi ariza</b>", "", "👤 " + esc(r.ism) + " (" + esc(r.yosh) + " yosh)", "📞 " + esc(r.telefon), "🎓 " + esc(r.kurs), "📍 " + (r.format === "onlayn" ? "Onlayn" : "Oflayn · Marg'ilon") + (r.vaqt ? " · " + esc(r.vaqt) : ""), r.ota_ona ? "👨‍👩‍👦 Ota-ona: " + esc(r.ota_ona) : ""].filter(String).join("\n"));
    return { ok: true };
  }

  if (a === "mkInfo") {
    const pubMk = m => ({ slug: m.slug, nom: m.nom, sana: m.sana ? new Date(m.sana).toISOString() : "", sarlavha: m.sarlavha, tavsif: m.tavsif });
    const L = rows("Masterklass").filter(m => m.faol === true || m.faol === "TRUE");
    if (!d.slug) return { ok: true, list: L.map(pubMk) };
    const m = L.find(x => String(x.slug) === String(d.slug)); return m ? { ok: true, mk: pubMk(m) } : { ok: false, err: "Topilmadi" };
  }
  if (a === "mkReg") {
    const m = rows("Masterklass").find(x => String(x.slug) === String(d.slug) && (x.faol === true || x.faol === "TRUE"));
    if (!m) return { ok: false, err: "Master-klass topilmadi" };
    const phone = clean(d.telefon).replace(/[^\d+]/g, ""), ism = clean(d.ism, 80);
    if (ism.length < 2 || !/^\+998\d{9}$/.test(phone)) return { ok: false, err: "Ism va telefonni to'g'ri yozing" };
    const lk = LockService.getScriptLock(); lk.waitLock(10000);
    try {
      if (!rows("MKRoyxat").some(r => r.mk_id === m.id && String(r.telefon) === phone)) {
        add("MKRoyxat", { id: uid("r"), sana: NOW(), mk_id: m.id, mk: m.nom, ism: ism, telefon: phone, manba: clean(d.manba, 40) || "to'g'ridan" });
        const n = rows("MKRoyxat").filter(r => r.mk_id === m.id).length;
        toAdmins(["🎟 <b>Bepul darsga yozildi</b> (" + n + "-kishi)", "", "📌 " + esc(m.nom), "👤 " + esc(ism), "📞 " + esc(phone), "📣 Manba: " + esc(clean(d.manba, 40) || "to'g'ridan")].join("\n"));
      }
    } finally { lk.releaseLock(); }
    return { ok: true, havola: m.havola };
  }

  if (a === "loginStart") {
    const code = Utilities.getUuid().replace(/-/g, "").slice(0, 16);
    CacheService.getScriptCache().put("L" + code, JSON.stringify({ st: "wait", ua: clean(d.ua, 80) }), 600);
    return { ok: true, code: code, link: "https://t.me/" + botName() + "?start=login_" + code };
  }
  if (a === "loginCheck") {
    const c = CacheService.getScriptCache(), raw = c.get("L" + clean(d.code, 20));
    if (!raw) return { ok: false, st: "expired" };
    const L = JSON.parse(raw);
    if (L.st !== "ok") return { ok: true, st: L.st };
    c.remove("L" + d.code);
    const token = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
    add("Sessiyalar", { token: token, tg_id: L.id, sana: NOW(), qurilma: L.ua });
    return { ok: true, st: "ok", token: token };
  }

  if (a === "ayolInfo") return { ok: true, max: AYOL_MAX, band: ayolBand(), bosh: AYOL_BOSH };
  if (a === "ayolReg") return ayolReg(d);
  if (a === "parolKirish") return parolKirish(d);

  if (a === "sertTekshir") {
    const c = rows("Sertifikatlar").find(x => x.id === clean(d.id, 20).toUpperCase());
    return c ? { ok: true, ism: c.ism, kurs: c.kurs, sana: Utilities.formatDate(new Date(c.sana), TZ, "dd.MM.yyyy"), id: c.id } : { ok: false };
  }
  /* «AI Klub SMS» telefon ilovasi (sessiyasiz, o'z dt kaliti bilan) */
  if (a === "smsPair" || a === "smsPull" || a === "smsReport") return smsDevice(a, d);

  const u = me(d.token);
  if (!u) return { ok: false, auth: false };

  if (a === "logout") { del("Sessiyalar", "token", d.token); CacheService.getScriptCache().removeAll(["s" + d.token, "au" + d.token]); return { ok: true }; }

  if (a === "me") {
    const acc = access(u.id), cc = CacheService.getScriptCache();
    if (!cc.get("seen" + u.id)) { cc.put("seen" + u.id, "1", 3600); upd("Foydalanuvchilar", "id", u.id, { oxirgi: NOW() }); }
    const kurslar = rows("Kurslar").filter(k => k.faol !== false && k.faol !== "FALSE").sort((x, y) => x.tartib - y.tartib);
    const darslar = rows("Darslar").sort((x, y) => x.tartib - y.tartib);
    const prog = rows("Progress").filter(p => String(p.tg_id) === String(u.id)).map(p => p.dars_id);
    const tops = rows("Topshiriqlar").filter(t => String(t.tg_id) === String(u.id)).map(clip);
    const ef = rows("Efirlar").map(clip).sort((x, y) => new Date(y.sana) - new Date(x.sana));
    return {
      ok: true, user: u, access: acc, tariflar: TARIFLAR, bot: botName(), karta: prop("KARTA"), tezcheck: tcOn(), ref: refInfo(u), sertifikatlar: rows("Sertifikatlar").filter(c => String(c.tg_id) === String(u.id)).map(clip),
      kurslar: kurslar.map(k => ({
        id: k.id, nom: k.nom, tavsif: k.tavsif, ochiq: canSee(acc, k.id),
        darslar: darslar.filter(x => x.kurs_id === k.id).map(x => {
          const ok = canSee(acc, k.id) || x.bepul === true || x.bepul === "TRUE";
          return { id: x.id, nom: x.nom, daqiqa: x.daqiqa, bepul: x.bepul === true || x.bepul === "TRUE", ochiq: ok, youtube: ok ? x.youtube : "", vazifa: ok ? x.vazifa : "", tugadi: prog.indexOf(x.id) >= 0 };
        })
      })),
      topshiriqlar: tops,
      efirlar: ef.map(e => { const ok = acc.klub || (canSee(acc, "ayollar") && /ayollar/i.test(e.nom || "")); return Object.assign(e, { sana: e.sana ? new Date(e.sana).toISOString() : "", youtube: ok ? e.youtube : "", havola: ok ? e.havola : "", jonli: ok ? e.jonli : "", holat: e.holat || "", ruxsat: ok }); })
    };
  }
  if (a === "done") {
    const ex = rows("Progress").find(p => String(p.tg_id) === String(u.id) && p.dars_id === d.dars);
    if (!ex) add("Progress", { tg_id: u.id, dars_id: clean(d.dars, 20), sana: NOW() });
    let c = null; try { c = sertCheck(u, d.dars); } catch (x) { console.error(x); }
    return { ok: true, sert: c ? clip(c) : null };
  }
  if (a === "submit") {
    const ds = rows("Darslar").find(x => x.id === d.dars); if (!ds) return { ok: false };
    const javob = clean(d.javob, 2000); if (javob.length < 2) return { ok: false, err: "Javob bo'sh" };
    const old = rows("Topshiriqlar").find(x => String(x.tg_id) === String(u.id) && x.dars_id === ds.id && x.holat === "Tekshirilmoqda");
    if (old) { if (String(old.javob) === javob) return { ok: true, t: clip(old), same: true }; return { ok: true, t: clip(upd("Topshiriqlar", "id", old.id, { javob: javob, sana: NOW() })), upd: true }; }
    const t = add("Topshiriqlar", { id: uid("t"), sana: NOW(), tg_id: u.id, ism: u.ism, dars_id: ds.id, javob: javob, holat: "Tekshirilmoqda", baho: "", izoh: "" });
    toAdmins("📝 <b>Yangi vazifa</b>\n👤 " + esc(u.ism) + "\n📚 " + esc(ds.nom) + "\n\n" + esc(javob.slice(0, 500)));
    return { ok: true, t: clip(t) };
  }
  if (a === "sert") {
    const c = rows("Sertifikatlar").find(x => x.id === d.id); if (!c || (String(c.tg_id) !== String(u.id) && !u.admin)) return { ok: false };
    return { ok: true, pdf: "data:application/pdf;base64," + Utilities.base64Encode(sertPdf(c).getBytes()), name: "Sertifikat-" + c.id + ".pdf" };
  }
  if (a === "profile") { upd("Foydalanuvchilar", "id", u.id, { ism: clean(d.ism, 80) || u.ism }); return { ok: true }; }


  /* ----- JONLI EFIR (sayt ichida: YouTube + chat) ----- */
  if (a === "efirKir" || a === "efirPing" || a === "efirYoz") return efirUser(a, d, u);

  /* ----- ADMIN ----- */
  if (!u.admin) return { ok: false, err: "Ruxsat yo'q" };
  const gate = admGate(a, d, u); if (gate) return gate;
  if (u.rol === "mentor" && ["adm", "grade", "efirAdm", "efirHolat", "efirBelgi", "ayolSet", "ayolTiklash", "ayolGuruh", "ayolGuruhYubor"].indexOf(a) < 0 && !((a === "save" || a === "remove") && ["Kurslar", "Darslar", "Efirlar"].indexOf(d.sheet) >= 0)) return { ok: false, err: "Ruxsat yo'q" };
  if (/^sms[A-Z]/.test(a)) return smsAdmin(a, d);
  if (a === "adminQosh" || a === "adminOchir") return adminBosh(a, d, u);

  if (a === "adm" && u.rol === "mentor") {
    const R = n => rows(n).map(clip);
    return { ok: true, rol: "mentor", arizalar: [], users: R("Foydalanuvchilar").map(x => ({ id: x.id, ism: x.ism, username: x.username })), obunalar: [], tolovlar: [], kurslar: R("Kurslar"), darslar: R("Darslar"), topshiriqlar: R("Topshiriqlar"), efirlar: R("Efirlar"), efirRoyxat: [], progress: R("Progress"), promokodlar: [], sertifikatlar: [], masterklass: [], mkRoyxat: [], ayollar: R("Ayollar").map(x => Object.assign(x, { parol: "" })), ayolMax: AYOL_MAX, ayolGuruh: prop("AYOL_GURUH"), ayolArxiv: R("AyollarArxiv").map(x => Object.assign(x, { parol: "" })), tariflar: [], bot: botName(), ver: VER, avto: {} };
  }
  if (a === "adm") {
    try { ayolBekorTozala(); } catch (e) {}
    const R = n => rows(n).map(clip);
    return { ok: true, arizalar: R("Arizalar"), users: R("Foydalanuvchilar"), obunalar: R("Obunalar"), tolovlar: R("Tolovlar"), kurslar: R("Kurslar"), darslar: R("Darslar"), topshiriqlar: R("Topshiriqlar"), efirlar: R("Efirlar"), efirRoyxat: R("EfirRoyxat"), progress: R("Progress"), promokodlar: R("Promokodlar"), sertifikatlar: R("Sertifikatlar"), masterklass: R("Masterklass"), mkRoyxat: R("MKRoyxat"), ayollar: R("Ayollar").map(x => Object.assign(x, { parol: "" })), ayolMax: AYOL_MAX, ayolGuruh: prop("AYOL_GURUH"), ayolArxiv: R("AyollarArxiv").map(x => Object.assign(x, { parol: "" })), rol: u.rol, adminlar: u.rol === "owner" ? adminRows().concat([{ id: "_s", tg_id: SALOMAT, ism: "Salomatxon", rol: "admin", doimiy: true }]) : [], roller: ROLLAR, tariflar: TARIFLAR, tezcheck: tcOn(), bot: botName(), ver: VER,
      avto: { promo: sotuvKod(), n1: Number(prop("SOTUV_N1") || 0), n2: Number(prop("SOTUV_N2") || 0), yoqilgan: ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "sotuv") } };
  }
  if (a === "efirAdm") {
    const id = clean(d.id, 30), e = rows("Efirlar").find(x => String(x.id) === id); if (!e) return { ok: false, err: "Efir topilmadi" };
    efHb(id, u);
    return { ok: true, holat: e.holat || "", jonli: e.jonli || "", soni: efCount(id), chat: efChat(id), savollar: rows("EfirSavol").filter(x => String(x.efir_id) === id && x.tur !== "a").map(x => ({ id: x.id, ism: x.ism, matn: x.matn, javob: x.javob === 1 || x.javob === "1", sana: x.sana ? new Date(x.sana).toISOString() : "" })), davomat: rows("EfirDavomat").filter(x => String(x.efir_id) === id).map(x => ({ tg_id: x.tg_id, ism: x.ism, sana: x.sana ? new Date(x.sana).toISOString() : "" })), royxat: rows("EfirRoyxat").filter(x => String(x.efir_id) === id).length };
  }
  if (a === "efirHolat") {
    const id = clean(d.id, 30), e = rows("Efirlar").find(x => String(x.id) === id); if (!e) return { ok: false, err: "Efir topilmadi" };
    CacheService.getScriptCache().remove("efs" + id);
    if (d.holat === "jonli") {
      const y = ytId(d.jonli || e.jonli || ""); if (!/^[\w-]{11}$/.test(y)) return { ok: false, err: "YouTube havolasi noto'g'ri" };
      upd("Efirlar", "id", id, { jonli: y, holat: "jonli" });
      let n = 0; if (d.xabar && String(e.holat) !== "jonli") { try { n = efXabar(Object.assign({}, e, { jonli: y })); } catch (x) { console.error(x); } }
      return { ok: true, xabar: n };
    }
    upd("Efirlar", "id", id, e.jonli && !e.youtube ? { holat: "tugadi", youtube: e.jonli } : { holat: "tugadi" });
    return { ok: true, davomat: rows("EfirDavomat").filter(x => String(x.efir_id) === id).length };
  }
  if (a === "efirBelgi") { const r = upd("EfirSavol", "id", clean(d.id, 20), { javob: d.javob ? 1 : "" }); return { ok: !!r }; }
  if (a === "sertCfg") return { ok: true, s: sigs().map(g => { let img = ""; if (g.file) { try { const b = DriveApp.getFileById(g.file).getBlob(); img = "data:" + b.getContentType() + ";base64," + Utilities.base64Encode(b.getBytes()); } catch (e) {} } return { n: g.n, ism: g.ism, rol: g.rol, img: img }; }) };
  if (a === "sertSave") {
    const n = d.n === 2 ? 2 : 1;
    P.setProperty("SIG" + n + "_ISM", clean(d.ism, 60)); P.setProperty("SIG" + n + "_ROL", clean(d.rol, 60));
    if (d.img === "") { const old = prop("SIG" + n + "_FILE"); if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} } P.deleteProperty("SIG" + n + "_FILE"); }
    else if (d.img) {
      const m = String(d.img).match(/^data:(image\/(png|jpeg));base64,(.+)$/); if (!m) return { ok: false, err: "PNG yoki JPG kerak" };
      const bytes = Utilities.base64Decode(m[3]); if (bytes.length > 1.5e6) return { ok: false, err: "Fayl juda katta" };
      const old = prop("SIG" + n + "_FILE"); if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} }
      P.setProperty("SIG" + n + "_FILE", DriveApp.createFile(Utilities.newBlob(bytes, m[1], "imzo-" + n + "." + (m[2] === "png" ? "png" : "jpg"))).getId());
    }
    return { ok: true };
  }
  if (a === "kanal") return { ok: true, vars: (k => ({ SAYT: k[0], KLUB: k[1], BOT: k[2], EFIR_LINK: k[3], EFIR: k[4] }))(kanalMatn("{SAYT}|{KLUB}|{BOT}|{EFIR_LINK}|{EFIR}").split("|")), kanallar: kanallar(), postlar: rows("KanalPost").map(clip).map(x => Object.assign(x, { vaqt: x.vaqt ? new Date(x.vaqt).toISOString() : "" })), bot: !!prop("POST_BOT_TOKEN"), ovoz: !!prop("POLL_HOOK"), trigger: ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "kanalPost") };
  if (a === "kanalCheck") { const me2 = ptg("getMe", {}); return { ok: true, bot: me2 && me2.ok ? me2.result.username : "", kanallar: kanallar().map(k => { const c = ptg("getChat", { chat_id: k }); const m = me2 && me2.ok ? ptg("getChatMember", { chat_id: k, user_id: me2.result.id }) : null; return { k: k, nom: c && c.ok ? c.result.title : "", admin: !!(m && m.ok && ["administrator", "creator"].indexOf(m.result.status) >= 0 && m.result.can_post_messages !== false), xato: c && !c.ok ? c.description : "" }; }) }; }
  if (a === "kanalSave") {
    const r = d.row || {}, o = { vaqt: r.vaqt ? new Date(r.vaqt) : "", kanal: clean(r.kanal, 200), tur: r.tur === "poll" ? "poll" : "post", matn: String(r.matn || "").slice(0, r.tur === "poll" ? 300 : 4000), rasm: /^(drive:[\w-]+|https?:\/\/\S+)$/.test(String(r.rasm || "").trim()) ? String(r.rasm).trim().slice(0, 500) : "", variantlar: String(r.variantlar || "").split("\n").map(x => x.trim().slice(0, 100)).filter(String).slice(0, 10).join("\n"), holat: ["Qoralama", "Tasdiqlangan"].indexOf(r.holat) >= 0 ? r.holat : "Qoralama", natija: "", tugmalar: String(r.tugmalar || "").split("\n").map(x => x.trim()).filter(x => /\|/.test(x)).slice(0, 6).join("\n") };
    if (o.tur === "poll" && o.variantlar.split("\n").length < 2) return { ok: false, err: "So'rovnomaga kamida 2 ta variant kerak" };
    let pid = r.id; if (pid && rows("KanalPost").some(x => x.id === pid)) upd("KanalPost", "id", pid, o); else { pid = o.id = uid("k"); add("KanalPost", o); }
    return { ok: true, id: pid };
  }
  if (a === "kanalUpload") {
    const m = String(d.data || "").match(/^data:(image\/(png|jpeg|webp));base64,(.+)$/); if (!m) return { ok: false, err: "Rasm PNG yoki JPG bo'lsin" };
    const bytes = Utilities.base64Decode(m[3]); if (bytes.length > 8e6) return { ok: false, err: "Rasm 8 MB dan katta" };
    const it = DriveApp.getFoldersByName("XT kanal rasmlari"), fo = it.hasNext() ? it.next() : DriveApp.createFolder("XT kanal rasmlari");
    const f = fo.createFile(Utilities.newBlob(bytes, m[1], "post-" + Date.now() + "." + (m[2] === "jpeg" ? "jpg" : m[2])));
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (x) {}
    return { ok: true, rasm: "drive:" + f.getId() };
  }
  if (a === "ayolSet") return ayolSet(d);
  if (a === "ayolTiklash") { const id = clean(d.id, 30), r = rows("AyollarArxiv").find(x => x.id === id); if (!r) return { ok: false, err: "Topilmadi" }; add("Ayollar", Object.assign({}, r, { holat: "Jarayonda", parol: "" })); del("AyollarArxiv", "id", id); return { ok: true }; }
  if (a === "ayolGuruh") { const h = clean(d.havola, 200); if (h && !/^https:\/\/t\.me\//i.test(h)) return { ok: false, err: "Havola https://t.me/ bilan boshlanishi kerak" }; if (h) P.setProperty("AYOL_GURUH", h); else P.deleteProperty("AYOL_GURUH"); return { ok: true }; }
  if (a === "ayolGuruhYubor") return ayolGuruhYubor();
  if (a === "kanalDel") return { ok: del("KanalPost", "id", d.id) };
  if (a === "kanalApprove") { const ids = [].concat(d.ids || []); rows("KanalPost").filter(x => ids.indexOf(x.id) >= 0 && x.holat === "Qoralama").forEach(x => upd("KanalPost", "id", x.id, { holat: "Tasdiqlangan" })); return { ok: true }; }
  if (a === "kanalPreview") { const x = rows("KanalPost").find(y => y.id === d.id); if (!x) return { ok: false }; const r = kanalSend(x, u.id, true); return { ok: !!(r && r.ok), err: r && r.description }; }
  if (a === "kanalOvozUlash") return kanalOvozUlash();
  if (a === "kanalNow") { /* «Hozir yuborish» — vaqtini kutmasdan darhol kanal(lar)ga chiqaradi */
    const x = rows("KanalPost").find(y => y.id === d.id); if (!x) return { ok: false, err: "Post topilmadi" };
    const res = kanalYubor(x); if (!res) return { ok: false, err: "Hozir yuborilmoqda — bir ozdan keyin qarang" };
    return { ok: res.length > 0 && res.every(r => r.ok), res: res, err: res.length ? "" : "Kanal ko'rsatilmagan" };
  }
  if (a === "kanalSeed") { const r = kanalSeed(); if (r.ok) kanalBoyit(); return r; }
  if (a === "kanalBoyit") return kanalBoyit();
  if (a === "sertTest") { sertSinov(u.id); return { ok: true }; }
  if (a === "nudge") return { ok: true, n: d.kind === "inactive" ? nudgeInactive(true) : d.kind === "sotuv" ? sotuv() : nudgeExpiring(7) };
  if (a === "arizaSet") { upd("Arizalar", "id", d.id, { holat: clean(d.holat, 30), izoh: clean(d.izoh, 300) }); return { ok: true }; }
  if (a === "grant") {
    const o = grant(String(d.tg_id), d.tarif, "Admin: " + u.ism); if (!o) return { ok: false };
    send(d.tg_id, "✅ <b>Kirish ochildi</b>\n" + esc(TARIFLAR.find(x => x.id === d.tarif).nom) + (o.tugash ? "\nAmal qiladi: " + fmtD(o.tugash) + " gacha" : "") + "\n\nKabinet: " + prop("SAYT") + "/kabinet/");
    return { ok: true };
  }
  if (a === "revoke") { del("Obunalar", "id", d.id); return { ok: true }; }
  if (a === "payDecide") return { ok: payDecide(d.id, d.ok, u.ism) };
  if (a === "chek") {
    const p = rows("Tolovlar").find(x => x.id === d.id); if (!p || !p.chek) return { ok: false };
    if (String(p.chek).indexOf("tc:") === 0) return { ok: false, err: "Bu to'lov TezCheck orqali — chek rasmi yo'q" };
    const f = tg("getFile", { file_id: p.chek }); if (!f || !f.ok) return { ok: false };
    const b = UrlFetchApp.fetch("https://api.telegram.org/file/bot" + prop("BOT_TOKEN") + "/" + f.result.file_path).getBlob();
    return { ok: true, img: "data:" + b.getContentType() + ";base64," + Utilities.base64Encode(b.getBytes()) };
  }
  if (a === "save") {
    const n = d.sheet; if (["Kurslar", "Darslar", "Efirlar", "Promokodlar", "Masterklass"].indexOf(n) < 0) return { ok: false };
    const o = {}; S[n].forEach(k => { if (d.row[k] !== undefined) o[k] = k === "vazifa" || k === "tavsif" ? clean(d.row[k], 2000) : clean(d.row[k]); });
    if (o.youtube) o.youtube = ytId(o.youtube);
    if (n === "Masterklass") { o.slug = String(o.slug || o.nom || "").toLowerCase().replace(/['ʻʼ‘’`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); if (!o.slug || !o.nom) return { ok: false, err: "Nom va manzil kerak" }; if (rows(n).some(r => r.slug === o.slug && String(r.id) !== String(o.id))) return { ok: false, err: "Bu manzil band" }; if (o.havola && !/^https:\/\//.test(o.havola)) return { ok: false, err: "Guruh havolasi https:// bilan boshlansin" }; }
    if (n === "Promokodlar") { o.kod = String(o.kod || "").toUpperCase().replace(/[^A-Z0-9_-]/g, ""); if (!o.kod || !(Number(o.foiz) > 0 && Number(o.foiz) < 100)) return { ok: false, err: "Kod va foiz (1–99) kerak" }; if (rows(n).some(r => r.kod === o.kod && String(r.id) !== String(o.id))) return { ok: false, err: "Bu kod allaqachon bor" }; if (!o.id) o.ishlatildi = 0; }
    if (o.id && rows(n).some(r => String(r.id) === String(o.id))) upd(n, "id", o.id, o); else { o.id = o.id || uid(n[0].toLowerCase()); add(n, o); }
    return { ok: true, id: o.id };
  }
  if (a === "remove") { if (["Kurslar", "Darslar", "Efirlar", "Arizalar", "Promokodlar", "Masterklass"].indexOf(d.sheet) < 0) return { ok: false }; return { ok: del(d.sheet, "id", d.id) }; }
  if (a === "grade") {
    const t = upd("Topshiriqlar", "id", d.id, { holat: "Baholandi", baho: clean(d.baho, 5), izoh: clean(d.izoh, 1000) });
    if (t) { const ds = rows("Darslar").find(x => x.id === t.dars_id); send(t.tg_id, "📝 <b>Vazifangiz tekshirildi</b>\n📚 " + esc(ds ? ds.nom : "") + "\n⭐ Baho: " + esc(t.baho) + "/10" + (t.izoh ? "\n💬 " + esc(t.izoh) : "")); }
    return { ok: !!t };
  }
  if (a === "broadcast") {
    const txt = clean(d.text, 3500); if (txt.length < 3) return { ok: false };
    const acc = {}; rows("Obunalar").forEach(o => { if (o.tur === "kurs" || new Date(o.tugash) >= NOW()) acc[o.tg_id] = 1; });
    const list = rows("Foydalanuvchilar").filter(x => d.to === "all" || acc[x.id]);
    let n = 0; list.forEach(x => { const r = send(x.id, esc(txt)); if (r && r.ok) n++; Utilities.sleep(40); });
    return { ok: true, n: n };
  }
  return { ok: false, err: "Noma'lum amal" };
}

/* ================= JONLI EFIR ================= */
function efOk(u, nom) { const acc = access(u.id); return !!(acc.klub || (canSee(acc, "ayollar") && /ayollar/i.test(nom || ""))); }
function efState(id) {
  const C = CacheService.getScriptCache(), c = C.get("efs" + id); if (c) return JSON.parse(c);
  const e = rows("Efirlar").find(x => String(x.id) === String(id)); if (!e) return null;
  const st = { id: e.id, nom: e.nom, sana: e.sana ? new Date(e.sana).toISOString() : "", tavsif: e.tavsif || "", holat: e.holat || "", jonli: e.jonli || "", yozuv: e.youtube || "" };
  C.put("efs" + id, JSON.stringify(st), 15); return st;
}
function efHb(id, u) {
  const C = CacheService.getScriptCache(), k = "evw" + id, t = Date.now(), L = LockService.getScriptLock();
  if (!L.tryLock(800)) return;
  try { let m = {}; try { m = JSON.parse(C.get(k) || "{}"); } catch (x) {} m[u.id] = t; Object.keys(m).forEach(x => { if (t - m[x] > 40000) delete m[x]; }); C.put(k, JSON.stringify(m), 300); } finally { L.releaseLock(); }
}
function efCount(id) {
  let m = {}; try { m = JSON.parse(CacheService.getScriptCache().get("evw" + id) || "{}"); } catch (x) {}
  const t = Date.now(); return Object.keys(m).filter(x => t - m[x] <= 40000).length;
}
function efChat(id) {
  const C = CacheService.getScriptCache(), c = C.get("efc" + id); if (c) return JSON.parse(c);
  const l = rows("EfirSavol").filter(x => String(x.efir_id) === String(id)).slice(-40).map(x => ({ i: x.id, n: x.ism, t: x.matn, a: x.tur === "a" ? 1 : 0, ts: x.sana ? new Date(x.sana).getTime() : 0 }));
  C.put("efc" + id, JSON.stringify(l), 21600); return l;
}
function efirUser(a, d, u) {
  const C = CacheService.getScriptCache(), id = clean(d.id, 30), st = efState(id); if (!st) return { ok: false, err: "Efir topilmadi" };
  const kk = "efk" + id + "_" + u.id;
  if (!C.get(kk)) { if (!efOk(u, st.nom)) return { ok: false, yopiq: true, err: "Efir AI Klub a'zolari uchun" }; C.put(kk, "1", 600); }
  if (a === "efirYoz") {
    const t = clean(d.matn, 300); if (!t) return { ok: false };
    if (C.get("efr" + u.id)) return { ok: false, err: "Biroz kuting" }; C.put("efr" + u.id, "1", 3);
    const m = { i: uid("q"), n: u.ism || "Ishtirokchi", t: t, a: u.admin ? 1 : 0, ts: Date.now() };
    add("EfirSavol", { id: m.i, efir_id: id, sana: NOW(), tg_id: u.id, ism: m.n, matn: t, javob: "", tur: m.a ? "a" : "s" });
    const L = LockService.getScriptLock(); if (L.tryLock(1500)) { try { const l = efChat(id); l.push(m); C.put("efc" + id, JSON.stringify(l.slice(-40)), 21600); } finally { L.releaseLock(); } }
    return { ok: true };
  }
  if (st.holat === "jonli") {
    efHb(id, u);
    const ak = "efa" + id + "_" + u.id;
    if (!u.admin && !C.get(ak)) { if (!rows("EfirDavomat").some(r => String(r.efir_id) === id && String(r.tg_id) === String(u.id))) add("EfirDavomat", { efir_id: id, tg_id: u.id, ism: u.ism || "", sana: NOW() }); C.put(ak, "1", 21600); }
  }
  const since = Number(d.since) || 0;
  return { ok: true, e: st, soni: st.holat === "jonli" ? efCount(id) : 0, chat: efChat(id).filter(x => x.ts > since) };
}
function efXabar(e) {
  const site = (prop("SAYT") || "https://xusniddintech.uz").replace(/\/$/, ""), ids = {};
  if (/ayollar/i.test(e.nom || "")) rows("Ayollar").forEach(r => { if (r.tg_id) ids[String(r.tg_id)] = 1; });
  else rows("Obunalar").filter(o => o.tur === "klub" && new Date(o.tugash) >= NOW()).forEach(o => ids[String(o.tg_id)] = 1);
  const ks = Object.keys(ids);
  ks.forEach(x => { try { send(x, "🔴 <b>Efir boshlandi!</b>\n" + esc(e.nom), { reply_markup: { inline_keyboard: [[{ text: "▶️ Efirga kirish", url: site + "/kabinet/#efir-" + e.id }]] } }); } catch (z) {} });
  return ks.length;
}

function ytId(v) { const m = String(v).match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/); return m ? m[1] : String(v).trim().slice(0, 11); }

function payDecide(id, ok, by) {
  const p = rows("Tolovlar").find(x => x.id === id); if (!p || (p.holat !== "Kutilmoqda" && p.holat !== "To'lanmoqda")) return false;
  if (ok) {
    const first = !rows("Tolovlar").some(x => String(x.tg_id) === String(p.tg_id) && x.holat === "Tasdiqlandi");
    const o = grant(String(p.tg_id), p.tarif, "To'lov " + p.id);
    upd("Tolovlar", "id", id, { holat: "Tasdiqlandi", izoh: String(p.izoh || "").trim() + " by " + by });
    const pm = String(p.izoh).match(/promo:(\S+)/); if (pm) { const pr = rows("Promokodlar").find(x => x.kod === pm[1]); if (pr) upd("Promokodlar", "id", pr.id, { ishlatildi: Number(pr.ishlatildi || 0) + 1 }); }
    try { refAfterPay(p, first); } catch (x) { console.error(x); }
    send(p.tg_id, "✅ <b>To'lov tasdiqlandi!</b>\n" + esc((TARIFLAR.find(x => x.id === p.tarif) || {}).nom) + (o && o.tugash ? "\nAmal qiladi: " + fmtD(o.tugash) + " gacha" : "") + "\n\nKabinetga kiring: " + prop("SAYT") + "/kabinet/", { reply_markup: { inline_keyboard: [[{ text: "🎓 Kabinetni ochish", url: prop("SAYT") + "/kabinet/" }]] } });
  } else {
    upd("Tolovlar", "id", id, { holat: "Rad etildi", izoh: "by " + by });
    send(p.tg_id, "❌ To'lov tasdiqlanmadi. Chekni tekshirib, qaytadan yuboring yoki adminga yozing: @mot_075");
  }
  return true;
}

/* ---------------- TEZCHECK (Click, Payme, Uzum, karta) ----------------
 * Script Properties: TEZCHECK_KEY = aps_…, TEZCHECK_DESK = cdk_…  → keyin tezcheckUlash → Run.
 * TezCheck kabinetida Webhook manzili = WEBAPP_URL (/exec). Webhook'ga ko'r-ko'rona ishonilmaydi:
 * har safar chek holati TezCheck'ning o'zidan so'raladi. */
const TC_API = "https://api.tezcheck.uz/api/merchant/v1";
const tcOn = () => !!(prop("TEZCHECK_KEY") && prop("TEZCHECK_DESK"));
function tcCall(path, body, idem) {
  const h = { Authorization: "Bearer " + prop("TEZCHECK_KEY"), "X-Cash-Desk-Code": prop("TEZCHECK_DESK"), Accept: "application/json" };
  if (idem) h["Idempotency-Key"] = idem;
  const r = UrlFetchApp.fetch(TC_API + path, { method: "post", contentType: "application/json", headers: h, payload: JSON.stringify(body || {}), muteHttpExceptions: true });
  let j = {}; try { j = JSON.parse(r.getContentText()); } catch (x) {}
  const code = r.getResponseCode();
  if (code < 200 || code >= 300) { const er = j.error || {}; throw new Error("TezCheck " + code + ": " + (er.code || "") + " " + (er.message || j.message || r.getContentText().slice(0, 200))); }
  return j.data || {};
}
/* Botda tarif tanlanganda: chek ochib, «To'lash» tugmasini beradi */
function tcStart(f, t, pr) {
  const u = upsertUser(f), id = uid("p"), H = hisob(f.id, t, pr), sum = H.sum;
  const body = { amount_minor: Math.round(sum * 100), currency: "UZS", title: "Xusniddin Tech — " + t.nom, description: (u.ism || f.first_name || "") + " · " + f.id + " · " + id, external_reference: id };
  let d;
  try { d = tcCall("/bills", Object.assign({ return_url: "https://t.me/" + botName() }, body), id); }
  catch (x) {
    console.error(x);
    try { d = tcCall("/bills", body, id + "-n"); } catch (y) { console.error(y); return send(f.id, "⚠️ To'lov tizimi hozir javob bermadi. Birozdan so'ng qayta urinib ko'ring yoki adminga yozing: @mot_075", { reply_markup: MENU }); }
  }
  const b = d.bill || {}, url = d.payment_url || b.payment_url;
  if (!b.id || !url) return send(f.id, "⚠️ To'lov havolasini olib bo'lmadi. Qayta urinib ko'ring.", { reply_markup: MENU });
  add("Tolovlar", { id: id, sana: NOW(), tg_id: f.id, ism: u.ism || f.first_name, tarif: t.id, summa: sum, chek: "tc:" + b.id, holat: "To'lanmoqda", izoh: "TezCheck " + H.tag });
  return send(f.id, "💳 <b>" + esc(t.nom) + "</b>\nSumma: <b>" + som(sum) + "</b>" + (sum < t.summa ? " <s>" + som(t.summa) + "</s>\n" + H.txt : "") + "\n\nClick, Payme, Uzum yoki karta bilan to'lang. To'lov o'tishi bilan kirish <b>avtomatik</b> ochiladi.",
    { reply_markup: { inline_keyboard: [[{ text: "💳 To'lash — " + som(sum), url: url }], [{ text: "🔄 To'ladim, tekshirish", callback_data: "chk:" + id }]] } });
}
/* Chek holatini TezCheck'dan so'raydi → "paid" | "wait" | "dead" */
function tcVerify(payId) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const p = rows("Tolovlar").find(x => x.id === payId);
    if (!p || p.holat !== "To'lanmoqda" || String(p.chek).indexOf("tc:") !== 0) return p && p.holat === "Tasdiqlandi" ? "paid" : "dead";
    const d = tcCall("/bills/" + encodeURIComponent(String(p.chek).slice(3)), {});
    const b = d.bill || {}, pm = d.payment || {};
    const paid = d.paid === true || b.paid === true || pm.state === "succeeded";
    const test = String(d.environment || b.environment || pm.environment || "") === "test" || d.livemode === false || b.livemode === false;
    const sumOk = !pm.amount_minor || Number(pm.amount_minor) >= Number(p.summa) * 100;
    if (paid && sumOk && (!test || prop("TEZCHECK_TEST") === "ha")) {
      payDecide(p.id, true, "TezCheck" + (test ? " (test)" : ""));
      toAdmins("💰 <b>To'lov keldi (TezCheck)</b>\n👤 " + esc(p.ism) + "\n📦 " + esc((TARIFLAR.find(x => x.id === p.tarif) || {}).nom) + "\n💵 " + som(p.summa));
      return "paid";
    }
    if (paid) { upd("Tolovlar", "id", p.id, { izoh: test ? "Test to'lovi — kirish ochilmadi" : "Summa kam: " + Number(pm.amount_minor) / 100 }); return "wait"; }
    if (["expired", "revoked", "exhausted", "cancelled", "canceled"].indexOf(String(b.state)) >= 0) { upd("Tolovlar", "id", p.id, { holat: "Bekor", izoh: "Chek: " + b.state }); return "dead"; }
    return "wait";
  } finally { lock.releaseLock(); }
}
function tcWebhook(billId) {
  const p = rows("Tolovlar").find(x => x.chek === "tc:" + billId);
  if (p) tcVerify(p.id);
}
/* Har 10 daqiqada: o'quvchi «tekshirish»ni bosmasa ham to'lov hisobga olinadi */
function tcSweep() {
  if (!tcOn()) return;
  const now = Date.now();
  rows("Tolovlar").filter(p => p.holat === "To'lanmoqda").slice(-30).forEach(p => {
    if (now - new Date(p.sana).getTime() > 3 * 864e5) return upd("Tolovlar", "id", p.id, { holat: "Bekor", izoh: "Muddati o'tdi" });
    try { tcVerify(p.id); } catch (x) { console.error(x); }
  });
}
/* Bir marta Run qiling: kalitlarni tekshiradi va 10 daqiqalik taymerni qo'yadi */
function tezcheckUlash() {
  if (!tcOn()) throw new Error("Avval Script Properties'ga TEZCHECK_KEY va TEZCHECK_DESK qo'shing");
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "tcSweep").forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("tcSweep").timeBased().everyMinutes(10).create();
  console.log("✅ TezCheck ulandi. Taymer qo'yildi. TezCheck kabinetida Webhook manzili: " + prop("WEBAPP_URL"));
}

/* ---------------- PROMOKOD ---------------- */
function promo(kod) {
  kod = String(kod || "").toUpperCase().trim(); if (!kod) return null;
  const p = rows("Promokodlar").find(x => x.kod === kod);
  if (!p || p.faol === false || p.faol === "FALSE") return null;
  if (p.limit !== "" && Number(p.limit) > 0 && Number(p.ishlatildi || 0) >= Number(p.limit)) return null;
  if (p.tugash && new Date(p.tugash).getTime() + 864e5 < NOW().getTime()) return null;
  return p;
}
const narx = (t, p) => p ? Math.round(Number(t.summa) * (100 - Number(p.foiz)) / 100 / 1000) * 1000 : Number(t.summa);
function tarifKb(pr, id) {
  const X = id ? hCtx(id) : null;
  return { inline_keyboard: TARIFLAR.map(t => [{ text: t.nom + " — " + som(X ? hisob(id, t, pr, X).sum : narx(t, pr)), callback_data: "tar:" + t.id }]).concat(pr ? [] : [[{ text: "🎟 Promokodim bor", callback_data: "promo" }]]) };
}
/* Yakuniy narx: promokod YOKI referal (kattasi) + bonus balans (narxning 50% igacha) */
const hCtx = tgId => ({ u: rows("Foydalanuvchilar").find(x => String(x.id) === String(tgId)) || {}, paid: rows("Tolovlar").some(x => String(x.tg_id) === String(tgId) && x.holat === "Tasdiqlandi") });
function hisob(tgId, t, pr, ctx) {
  const X = ctx || hCtx(tgId), u = X.u, paid = X.paid;
  const rf = u.ref && !paid ? 10 : 0, pf = pr ? Number(pr.foiz) : 0, f = Math.max(rf, pf);
  let sum = f ? Math.round(Number(t.summa) * (100 - f) / 100 / 1000) * 1000 : Number(t.summa), tag = "", txt = "";
  if (f && pf >= rf) { tag += "promo:" + pr.kod + " "; txt += "🎟 " + esc(pr.kod) + ": −" + pf + "%\n"; }
  else if (f) { tag += "ref:" + u.ref + " "; txt += "🤝 Do'st taklifi: −10%\n"; }
  const b = Math.min(Number(u.bonus || 0), Math.floor(sum * 0.5 / 1000) * 1000);
  if (b > 0) { sum -= b; tag += "bonus:" + b; txt += "🎁 Bonus: −" + som(b) + "\n"; }
  return { sum: sum, tag: tag.trim(), txt: txt };
}
function promoApply(f, kod) {
  const C = CacheService.getScriptCache(), p = promo(kod);
  if (!p) return send(f.id, "❌ Bunday promokod yo'q yoki muddati tugagan. Qayta yozing yoki tarifni tanlang.", { reply_markup: tarifKb(null, f.id) });
  C.put("promo" + f.id, p.kod, 3600);
  return send(f.id, "✅ <b>" + esc(p.kod) + "</b> — " + Number(p.foiz) + "% chegirma qo'llandi.\nTarifni tanlang:", { reply_markup: tarifKb(p, f.id) });
}

/* ---------------- AVTO-ESLATMALAR ----------------
 * avtoUlash → Run (bir marta): har kuni 9:00 da remind, har 15 daqiqada efirRemind (+ TezCheck bo'lsa tcSweep). */
function avtoUlash() {
  const want = { remind: 1, efirRemind: 1, sotuv: 1, kanalPost: 1, tcSweep: tcOn() ? 1 : 0 };
  ScriptApp.getProjectTriggers().filter(t => want[t.getHandlerFunction()] !== undefined).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("remind").timeBased().everyDays(1).atHour(9).inTimezone(TZ).create();
  ScriptApp.newTrigger("efirRemind").timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger("sotuv").timeBased().everyHours(1).create();
  ScriptApp.newTrigger("kanalPost").timeBased().everyMinutes(5).create();
  sotuvKod();
  if (want.tcSweep) ScriptApp.newTrigger("tcSweep").timeBased().everyMinutes(10).create();
  console.log("✅ Avto-eslatmalar yoqildi");
}
const kabBtn = t => ({ reply_markup: { inline_keyboard: [[{ text: t || "🎓 Kabinetni ochish", url: (prop("SAYT") || "https://xusniddintech.uz") + "/kabinet/" }]] } });
function hasAccess(id, ob) { const now = NOW(); return ob.some(o => String(o.tg_id) === String(id) && (o.tur === "kurs" || new Date(o.tugash) >= now)); }
/* Obunasi N kun ichida tugaydiganlar */
function nudgeExpiring(days) {
  const now = NOW(), lim = new Date(now.getTime() + days * 864e5), ob = rows("Obunalar"); let n = 0;
  const last = {}; ob.filter(o => o.tur === "klub").forEach(o => { const t = new Date(o.tugash); if (!last[o.tg_id] || t > last[o.tg_id]) last[o.tg_id] = t; });
  Object.keys(last).forEach(id => { const t = last[id]; if (t > now && t <= lim) { const r = send(id, "⏰ AI Klub obunangiz <b>" + fmtD(t) + "</b> da tugaydi.\nUzaytirish uchun: «💳 To'lov qilish».", { reply_markup: MENU }); if (r && r.ok) n++; } });
  return n;
}
/* 7 kundan beri faol bo'lmaganlar (haftada ko'pi bilan 1 marta) */
function nudgeInactive(force) {
  const now = Date.now(), ob = rows("Obunalar"), pr = rows("Progress"), dars = rows("Darslar"); let n = 0;
  rows("Foydalanuvchilar").forEach(u => {
    if (isAdmin(u.id) || !hasAccess(u.id, ob)) return;
    const my = pr.filter(p => String(p.tg_id) === String(u.id));
    const lastP = my.reduce((m, p) => Math.max(m, new Date(p.sana).getTime() || 0), 0);
    const seen = Math.max(lastP, new Date(u.oxirgi).getTime() || 0, new Date(u.sana).getTime() || 0);
    if (now - seen < 7 * 864e5) return;
    const k = "nudge_" + u.id, was = Number(P.getProperty(k) || 0);
    if (!force && now - was < 7 * 864e5) return;
    const done = my.map(p => p.dars_id), nx = dars.sort((a, b) => a.tartib - b.tartib).find(d => done.indexOf(d.id) < 0);
    const r = send(u.id, "👋 " + esc(String(u.ism || "").split(" ")[0]) + ", sizni sog'indik!\n" + (nx ? "Keyingi dars kutyapti: <b>" + esc(nx.nom) + "</b>\n" : "") + "Bugun 15 daqiqa ajrating — davom etamiz 💪", kabBtn("▶️ Davom etish"));
    if (r && r.ok) { n++; P.setProperty(k, String(now)); }
  });
  return n;
}
/* Efirdan ~1 soat oldin klub a'zolariga */
function efirRemind() {
  const now = Date.now(), ob = rows("Obunalar");
  rows("Efirlar").forEach(e => {
    const t = new Date(e.sana).getTime(); if (!t || t - now > 75 * 6e4 || t - now < 0) return;
    const k = "efr_" + e.id; if (P.getProperty(k)) return; P.setProperty(k, "1");
    const ids = {}; ob.forEach(o => { if (o.tur === "klub" && new Date(o.tugash) >= NOW()) ids[o.tg_id] = 1; }); ADMINS().forEach(a => ids[a] = 1);
    rows("EfirRoyxat").filter(r => r.efir_id === e.id).forEach(r => ids[r.tg_id] = 1);
    Object.keys(ids).forEach(id => { send(id, "🔴 <b>1 soatdan keyin jonli efir!</b>\n" + esc(e.nom) + "\n🕒 " + fmtD(e.sana), e.havola ? { reply_markup: { inline_keyboard: [[{ text: "▶️ Efirga qo'shilish", url: String(e.havola) }]] } } : kabBtn()); Utilities.sleep(40); });
  });
}

/* ---------------- ADMIN QULFI ----------------
 * Panelga kirish uch bosqichli: 1) Telegram orqali (faqat OWNER), 2) admin paroli,
 * 3) botga keladigan 6 xonali kod. Ochilgan sessiya 6 soat amal qiladi.
 * Parol 5 marta xato kiritilsa — 15 daqiqa qulf va sizga xabar keladi.
 * Parolni unutsangiz: Script Properties → ADMIN_PAROL ni o'chiring, keyingi kirishda yangisini o'rnatasiz. */
const sha = s => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(b => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
const parolHash = p => sha(prop("ADMIN_TUZ") + "|" + p);
function admGate(a, d, u) {
  const C = CacheService.getScriptCache(), tk = String(d.token), me = String(u.id), sx = me === OWNER ? "" : "_" + me;
  const kP = "ADMIN_PAROL" + sx, kQ = "ADM_QULF" + sx, kX = "ADM_XATO" + sx, nm = me === OWNER ? "" : " (" + esc(u.ism || me) + ")";
  const alert = t => { send(me, t); if (me !== OWNER) send(OWNER, t.replace(/\n\nBu siz bo'lmasangiz[^]*$/, "") + "\n👤 " + esc(u.ism || me)); };
  if (a === "admStatus") return { ok: true, parolBor: !!prop(kP), ochiq: !!C.get("au" + tk) };
  if (a === "admParolSet") {
    if (prop(kP)) return { ok: false, err: "Parol allaqachon o'rnatilgan" };
    const p = String(d.parol || ""); if (p.length < 8) return { ok: false, err: "Parol kamida 8 belgi bo'lsin" };
    if (!prop("ADMIN_TUZ")) P.setProperty("ADMIN_TUZ", Utilities.getUuid());
    P.setProperty(kP, parolHash(p));
    if (me !== OWNER) send(OWNER, "🔔 <b>Yangi admin parol o'rnatdi</b>\n👤 " + esc(u.ism || me));
    return admKodYubor(C, tk, me);
  }
  if (a === "admKirish") {
    const q = Number(prop(kQ) || 0);
    if (q > Date.now()) return { ok: false, err: "Juda ko'p urinish. " + Math.ceil((q - Date.now()) / 6e4) + " daqiqadan keyin qayta urinib ko'ring." };
    if (!prop(kP) || parolHash(String(d.parol || "")) !== prop(kP)) {
      const n = Number(prop(kX) || 0) + 1;
      if (n >= 5) { P.setProperty(kQ, String(Date.now() + 15 * 6e4)); P.setProperty(kX, "0"); } else P.setProperty(kX, String(n));
      if (n >= 3) alert("⚠️ <b>Admin parol " + n + "-marta noto'g'ri kiritildi.</b>" + (n >= 5 ? "\nPanel 15 daqiqaga qulflandi." : "") + "\nBu siz bo'lmasangiz — parolni almashtiring.");
      return { ok: false, err: "Parol noto'g'ri" };
    }
    P.setProperty(kX, "0");
    return admKodYubor(C, tk, me);
  }
  if (a === "admKod") {
    const k = C.get("ak" + tk), n = Number(C.get("akn" + tk) || 0);
    if (!k) return { ok: false, qayta: true, err: "Kod eskirgan. Parolni qaytadan kiriting." };
    if (String(d.kod || "").replace(/\D/g, "") !== k) {
      if (n >= 4) { C.removeAll(["ak" + tk, "akn" + tk]); return { ok: false, qayta: true, err: "Kod 5 marta xato. Parolni qaytadan kiriting." }; }
      C.put("akn" + tk, String(n + 1), 300); return { ok: false, err: "Kod noto'g'ri" };
    }
    C.removeAll(["ak" + tk, "akn" + tk]); C.put("au" + tk, "1", 21600);
    const s = rows("Sessiyalar").find(x => x.token === tk);
    alert("✅ <b>Admin panelga kirildi</b>\n🕒 " + fmtD(NOW()) + (s && s.qurilma ? "\n💻 " + esc(s.qurilma) : "") + "\n\nBu siz bo'lmasangiz — darhol parolni almashtiring.");
    return { ok: true };
  }
  if (!C.get("au" + tk)) return { ok: false, qulf: true, err: "Admin paroli kerak" };
  return null;
}
function admKodYubor(C, tk, to) {
  const k = String(parseInt(Utilities.getUuid().replace(/-/g, "").slice(0, 12), 16) % 900000 + 100000);
  C.put("ak" + tk, k, 300); C.remove("akn" + tk);
  send(to || OWNER, "🔐 <b>Admin panelga kirish kodi:</b> <code>" + k + "</code>\n\n5 daqiqa amal qiladi. Kodni hech kimga bermang.\nSiz kirmayotgan bo'lsangiz — e'tibor bermang va parolni almashtiring.");
  return { ok: true, kod: true };
}

/* ---------------- AI KLUB SMS ----------------
 * SMS'lar adminning o'z telefonidagi «AI Klub SMS» ilovasi orqali, o'z SIM kartasidan ketadi.
 * Ilova har 30 soniyada navbatni so'raydi (ish vaqti 08:00–21:00). Bitta telefon ulanadi.
 * Telefon ma'lumoti Script Properties'da (SMS_DT, SMS_DEV), navbat — «SmsNavbat» varag'ida. */
const SMS_CFG = { from: "08:00", to: "21:00", gap: 20, limit: 100, off: false, biz: true };
const smsKun = () => "smsN" + Utilities.formatDate(NOW(), TZ, "yyyyMMdd");
function smsTel(v) {
  let x = String(v || "").replace(/\D/g, "");
  if (x.length === 9) x = "998" + x;
  return /^998\d{9}$/.test(x) ? "+" + x : "";
}
function smsDevice(a, d) {
  const C = CacheService.getScriptCache();
  if (a === "smsPair") {
    const code = String(d.code || "").replace(/\D/g, "");
    if (code.length !== 6 || !C.get("smspair_" + code)) return { error: "Kod noto'g'ri yoki eskirgan. Admin paneldan yangi kod oling" };
    C.remove("smspair_" + code);
    const dt = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
    const dev = { model: clean(d.model, 60), sim: clean(d.sim, 60), appVer: clean(d.appVer, 20), sana: NOW().toISOString() };
    P.setProperty("SMS_DT", dt); P.setProperty("SMS_DEV", JSON.stringify(dev)); C.put("smsPing", String(Date.now()), 21600);
    send(OWNER, "📱 <b>AI Klub SMS</b> telefoni ulandi: " + esc(dev.model || "Android") + "\nEndi admin paneldan SMS yubora olasiz.");
    return { dt: dt, name: "Xusniddin Tech", shop: "AI Klub", cfg: SMS_CFG };
  }
  if (!d.dt || String(d.dt) !== prop("SMS_DT")) return { error: "DEVICE" };
  C.put("smsPing", String(Date.now()), 21600);
  if (d.sim || d.appVer) { const dev = JSON.parse(prop("SMS_DEV") || "{}"); if (dev.sim !== String(d.sim || dev.sim) || dev.appVer !== String(d.appVer || dev.appVer)) { dev.sim = clean(d.sim || dev.sim, 60); dev.appVer = clean(d.appVer || dev.appVer, 20); P.setProperty("SMS_DEV", JSON.stringify(dev)); } }
  if (a === "smsReport") {
    const st = { sent: "yuborildi", delivered: "yetkazildi", failed: "xato" }[String(d.status)]; if (!st) return { error: "Holat noto'g'ri" };
    const r = rows("SmsNavbat").find(x => x.id === String(d.id || "")); if (!r) return { ok: false };
    if (r.holat === "yetkazildi" && st !== "yetkazildi") return { ok: true };
    const pt = { holat: st };
    if (st === "yuborildi") { pt.yuborildi = NOW().toISOString(); pt.xato = ""; C.put(smsKun(), String(Number(C.get(smsKun()) || 0) + 1), 90000); }
    if (st === "yetkazildi") { pt.yetkazildi = NOW().toISOString(); if (!r.yuborildi) pt.yuborildi = pt.yetkazildi; }
    if (st === "xato") pt.xato = clean(d.error, 200) || "Xato";
    upd("SmsNavbat", "id", r.id, pt);
    return { ok: true };
  }
  /* smsPull: navbatdan ko'pi bilan 5 ta */
  const out = { cfg: SMS_CFG, items: [] };
  if (d.ping || C.get("smsQ") === "0") return out;
  const room = Math.min(5, SMS_CFG.limit - Number(C.get(smsKun()) || 0)); if (room <= 0) { out.limit = true; return out; }
  const L = LockService.getScriptLock(); if (!L.tryLock(5000)) return out;
  try {
    const all = rows("SmsNavbat"), now = Date.now(), s = sh("SmsNavbat"), H = S.SmsNavbat;
    all.filter(r => r.holat === "yuborilmoqda" && now - new Date(r.olingan).getTime() > 10 * 6e4 && Number(r.urinish) < 3).forEach(r => { r.holat = "kutmoqda"; });
    const q = all.filter(r => r.holat === "kutmoqda").slice(0, room);
    if (!q.length && !all.some(r => r.holat === "yuborilmoqda")) C.put("smsQ", "0", 600);
    q.forEach(r => {
      const pt = { holat: "yuborilmoqda", olingan: NOW().toISOString(), urinish: Number(r.urinish || 0) + 1 };
      s.getRange(r._r, 1, 1, H.length).setValues([H.map(k => pt[k] !== undefined ? pt[k] : r[k])]);
      out.items.push({ id: r.id, phone: String(r.telefon), text: String(r.matn) });
    });
  } finally { L.releaseLock(); }
  return out;
}
function smsAdmin(a, d) {
  const C = CacheService.getScriptCache();
  if (a === "smsHolat") {
    const dev = prop("SMS_DT") ? JSON.parse(prop("SMS_DEV") || "{}") : null, ping = Number(C.get("smsPing") || 0);
    const all = rows("SmsNavbat"), cnt = {}; all.forEach(r => cnt[r.holat] = (cnt[r.holat] || 0) + 1);
    return { ok: true, qurilma: dev ? Object.assign(dev, { onlayn: Date.now() - ping < 3 * 6e4, oxirgi: ping ? new Date(ping).toISOString() : "" }) : null,
      bugun: Number(C.get(smsKun()) || 0), limit: SMS_CFG.limit, soni: cnt,
      navbat: all.slice(-100).reverse().map(r => ({ id: r.id, sana: r.sana ? new Date(r.sana).toISOString() : "", telefon: r.telefon, ism: r.ism, matn: r.matn, manba: r.manba, holat: r.holat, xato: r.xato })) };
  }
  if (a === "smsKod") {
    let code = ""; for (let i = 0; i < 5; i++) { code = String(parseInt(Utilities.getUuid().replace(/-/g, "").slice(0, 12), 16) % 900000 + 100000); if (!C.get("smspair_" + code)) break; }
    C.put("smspair_" + code, "1", 600);
    return { ok: true, kod: code };
  }
  if (a === "smsUzish") { P.deleteProperty("SMS_DT"); P.deleteProperty("SMS_DEV"); C.remove("smsPing"); return { ok: true }; }
  if (a === "smsBekor") {
    const s = sh("SmsNavbat"), c = S.SmsNavbat.indexOf("holat") + 1; let n = 0;
    rows("SmsNavbat").forEach(r => { if (r.holat === "kutmoqda") { s.getRange(r._r, c).setValue("bekor"); n++; } });
    C.put("smsQ", "0", 600); return { ok: true, n: n };
  }
  if (a === "smsQosh") {
    const matn = String(d.matn || "").trim().slice(0, 480); if (matn.length < 5) return { ok: false, err: "Matn juda qisqa" };
    let list = [];
    if (d.mk_id) list = rows("MKRoyxat").filter(r => String(r.mk_id) === String(d.mk_id)).map(r => ({ tel: r.telefon, ism: r.ism }));
    else list = String(d.raqamlar || "").split(/[\n,;]+/).map(x => ({ tel: x, ism: "" }));
    const old = {}; rows("SmsNavbat").forEach(r => { if (r.holat === "kutmoqda" || r.holat === "yuborilmoqda") old[r.telefon + "|" + r.matn] = 1; });
    const seen = {}, add2 = [], H = S.SmsNavbat, manba = clean(d.manba || (d.mk_id ? "bepul-dars" : "qo'lda"), 40);
    list.forEach(x => {
      const t = smsTel(x.tel); if (!t || seen[t]) return; seen[t] = 1;
      const ism = String(x.ism || "").trim().split(/\s+/)[0] || "";
      const m = matn.replace(/\{ism\}/g, ism || "do'stim").replace(/\s+([,!.])/g, "$1");
      if (old[t + "|" + m]) return;
      add2.push({ id: uid("s"), sana: NOW(), telefon: t, ism: clean(x.ism, 80), matn: m, manba: manba, holat: "kutmoqda", xato: "", urinish: 0, olingan: "", yuborildi: "", yetkazildi: "" });
    });
    if (add2.length) { const s = sh("SmsNavbat"); s.getRange(s.getLastRow() + 1, 1, add2.length, H.length).setNumberFormat("@").setValues(add2.map(o => H.map(k => k === "sana" ? o[k].toISOString() : String(o[k])))); C.put("smsQ", "1", 21600); }
    return { ok: true, n: add2.length, tashlandi: list.length - add2.length, ulangan: !!prop("SMS_DT") };
  }
  return { ok: false, err: "Noma'lum amal" };
}

/* ---------------- REFERAL ----------------
 * Har o'quvchining havolasi: t.me/BOT?start=ref_ID. Do'st: birinchi to'lovga −10%.
 * Taklif qilgan: do'sti to'laganda summaning 10% i bonus balansga tushadi (keyingi to'lovda ishlatiladi). */
function refInfo(u) {
  const all = rows("Foydalanuvchilar"), me2 = all.find(x => String(x.id) === String(u.id)) || {};
  const fr = all.filter(x => String(x.ref) === String(u.id)), ok = rows("Tolovlar").filter(p => p.holat === "Tasdiqlandi");
  return { link: "https://t.me/" + botName() + "?start=ref_" + u.id, bonus: Number(me2.bonus || 0), dost: fr.length, tolagan: fr.filter(x => ok.some(p => String(p.tg_id) === String(x.id))).length };
}
function refAfterPay(p, first) {
  const users = rows("Foydalanuvchilar"), u = users.find(x => String(x.id) === String(p.tg_id)); if (!u) return;
  const bm = String(p.izoh).match(/bonus:(\d+)/);
  if (bm) upd("Foydalanuvchilar", "id", u.id, { bonus: Math.max(0, Number(u.bonus || 0) - Number(bm[1])) });
  if (first && u.ref) {
    const r = users.find(x => String(x.id) === String(u.ref)); if (!r) return;
    const b = Math.round(Number(p.summa) * 0.1 / 1000) * 1000; if (b <= 0) return;
    upd("Foydalanuvchilar", "id", r.id, { bonus: Number(r.bonus || 0) + b });
    send(r.id, "🎁 <b>+" + som(b) + " bonus!</b>\n" + esc(u.ism) + " sizning havolangiz orqali to'lov qildi.\nBonus keyingi to'lovingizda avtomatik ayiriladi.", { reply_markup: MENU });
  }
}

/* ---------------- SERTIFIKAT ---------------- */
function sertCheck(u, darsId) {
  const ds = rows("Darslar"), d = ds.find(x => x.id === darsId); if (!d) return null;
  const all = ds.filter(x => x.kurs_id === d.kurs_id); if (!all.length) return null;
  const done = rows("Progress").filter(p => String(p.tg_id) === String(u.id)).map(p => p.dars_id);
  if (!all.every(x => done.indexOf(x.id) >= 0)) return null;
  if (rows("Sertifikatlar").some(c => String(c.tg_id) === String(u.id) && c.kurs_id === d.kurs_id)) return null;
  const k = rows("Kurslar").find(x => x.id === d.kurs_id) || { nom: d.kurs_id };
  const c = add("Sertifikatlar", { id: "XT-" + Utilities.formatDate(NOW(), TZ, "yyMM") + "-" + Utilities.getUuid().slice(0, 4).toUpperCase(), sana: NOW(), tg_id: u.id, ism: u.ism, kurs_id: d.kurs_id, kurs: k.nom });
  sertSend(c);
  toAdmins("🎓 <b>Sertifikat berildi</b>\n👤 " + esc(c.ism) + "\n📚 " + esc(c.kurs) + "\n№ " + c.id);
  return c;
}
function sertSend(c) {
  const site = (prop("SAYT") || "https://xusniddintech.uz").replace(/\/$/, "");
  const r = tg("sendMessage", { chat_id: String(c.tg_id), parse_mode: "HTML", disable_web_page_preview: true,
    text: "🎓 <b>Tabriklaymiz, " + esc(String(c.ism).split(" ")[0]) + "!</b>\n«" + esc(c.kurs) + "» kursini to'liq tugatdingiz.\nSertifikat № " + c.id + "\n\nPDF (A4) yuklab olish uchun tugmani bosing 👇",
    reply_markup: { inline_keyboard: [[{ text: "📄 Sertifikatni yuklab olish", url: site + "/sertifikat/?id=" + c.id + "&pdf=1" }]] } });
  return !!(r && r.ok);
}
/* Sertifikat: Google Slides orqali. Fon, rasm va logotiplar saytda: img/sert-bg.jpg (1800×1013), keyin PDF. Koordinatalar 720×405 pt sahifada. */
function sertImg(url) { try { return UrlFetchApp.fetch(url).getBlob(); } catch (x) { console.error("rasm", url, x); return null; } }
function sertPdf(c) {
  const site = (prop("SAYT") || "https://xusniddintech.uz").replace(/\/$/, "");
  const pres = SlidesApp.create("Sertifikat " + c.id), id = pres.getId();
  try {
    const sl = pres.getSlides()[0]; sl.getPageElements().forEach(e => e.remove());
    const k = pres.getPageWidth() / 720;
    try { sl.getBackground().setPictureFill(UrlFetchApp.fetch(site + "/img/sert-bg.jpg").getBlob()); } catch (x) { console.error("fon", x); }
    const T = (txt, x, y, w, size, weight, color, right) => {
      const b = sl.insertTextBox(String(txt), (x - 7.2) * k, (y - 4) * k, (w + 14.4) * k, (size * 1.6 + 8) * k);
      const st = b.getText().getTextStyle(); st.setFontSize(size * k).setForegroundColor(color || "#151515");
      try { st.setFontFamilyAndWeight("Onest", weight || 400); } catch (x) { st.setFontFamily("Arial").setBold((weight || 400) >= 700); }
      b.getText().getParagraphStyle().setParagraphAlignment(right ? SlidesApp.ParagraphAlignment.END : SlidesApp.ParagraphAlignment.START).setSpaceAbove(0).setSpaceBelow(0).setLineSpacing(100);
      return b;
    };
    const box = (x, y, w, h, fill, line) => {
      const r = sl.insertShape(SlidesApp.ShapeType.ROUND_RECTANGLE, x * k, y * k, w * k, h * k);
      r.getFill().setSolidFill(fill);
      if (line) { r.getBorder().getLineFill().setSolidFill(line); r.getBorder().setWeight(1 * k); } else r.getBorder().setTransparent();
      return r;
    };
    const dt = new Date(c.sana);
    /* Ism va kurs */
    T(c.ism, 34, 203, 480, 26, 800);
    const kt = c.kurs + " kursini muvaffaqiyatli tamomlagani uchun Xusniddin Tech sertifikatni topshirdi.";
    const kb = T(kt, 34, 244, 420, 12.8, 400, "#3b3935");
    kb.getText().getParagraphStyle().setLineSpacing(135);
    const tx = kb.getText(), n1 = String(c.kurs).length, n2 = kt.indexOf("Xusniddin Tech");
    try { tx.getRange(0, n1).getTextStyle().setForegroundColor("#151515").setBold(true); tx.getRange(n2, n2 + 14).getTextStyle().setForegroundColor("#e2480f").setBold(true); } catch (x) {}
    /* O'ng panel: sana, tekshirish matni, QR */
    const pill = box(518, 13.6, 74.4, 18.4, "#ffffff", "#151515");
    pill.getText().setText(Utilities.formatDate(dt, TZ, "dd.MM.yyyy"));
    const ps = pill.getText().getTextStyle(); ps.setFontSize(10.4 * k).setForegroundColor("#151515"); try { ps.setFontFamilyAndWeight("Onest", 500); } catch (x) {}
    pill.setContentAlignment(SlidesApp.ContentAlignment.MIDDLE); pill.getText().getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
    T("Haqiqiyligini QR kod orqali tekshirish mumkin\nTasdiqlash kodi: " + c.id, 518, 39, 125, 8, 700, "#ffffff");
    box(654.4, 13.6, 51.2, 51.2, "#ffffff");
    try {
      const qr = UrlFetchApp.fetch("https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=0&data=" + encodeURIComponent(site + "/sertifikat/?id=" + c.id)).getBlob();
      sl.insertImage(qr, 658.4 * k, 17.6 * k, 43.2 * k, 43.2 * k);
    } catch (x) { console.error("qr", x); }
    /* Imzolar: Drive'dagi fayl, bo'lmasa saytdagi standart rasm, bo'lmasa qo'lyozma shrift */
    const def = ["imzo-xusniddin", "imzo-salomat"], X = [35.2, 320], W = [74, 84];
    sigs().forEach((g, i) => {
      let blob = null;
      if (g.file) { try { blob = DriveApp.getFileById(g.file).getBlob(); } catch (e) { g.file = ""; } }
      if (!blob && def[i] && !prop("SIG" + g.n + "_ISM")) blob = sertImg(site + "/img/" + def[i] + ".png");
      if (blob) { try { const im = sl.insertImage(blob); const r = im.getWidth() / im.getHeight(), w = W[i], h = Math.min(60, w / r); im.setLeft((X[i] + (i ? 25 : 26)) * k).setTop((350 - h) * k).setHeight(h * k).setWidth(h * r * k); } catch (e) { blob = null; } }
      if (!blob) { const b = T(g.qisqa, X[i] + 20, 318, 150, 24, 400, "#2b2b2b"); try { b.getText().getTextStyle().setFontFamily("Caveat"); } catch (e) {} b.setRotation(-4); }
      T(g.ism, X[i], 358, 170, 9.6, 700);
      T(g.rol, X[i], 372, 170, 8.4, 400, "#6b6964");
    });
    /* Muhr: ikki imzo o'rtasida, haqiqiy o'lchamda (~4 sm) */
    let st = null;
    const pf = prop("PECHAT_FILE");
    if (pf) { try { st = DriveApp.getFileById(pf).getBlob(); } catch (e) {} }
    if (!st) st = sertImg(site + "/img/pechat.png");
    if (st) { try { const im = sl.insertImage(st); const r = im.getWidth() / im.getHeight(); im.setHeight(94 * k).setWidth(94 * r * k).setLeft((245 - 47 * r) * k).setTop(286 * k).setRotation(-8); } catch (e) { console.error("muhr", e); } }
    pres.saveAndClose();
    return DriveApp.getFileById(id).getAs("application/pdf").setName("Sertifikat-" + c.id + ".pdf");
  } finally { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) {} }
}
/* Imzolar: admin paneldan o'zgartiriladi (ism, lavozim, PNG imzo — Drive'da saqlanadi) */
function sigs() {
  const D = [["Xusniddin Sharofiddinov", "Asoschi, bosh mentor"], ["Salomatxon Toshmurotova", "Mentor"]];
  return [1, 2].map((n, i) => { const ism = prop("SIG" + n + "_ISM") || D[i][0]; return { n: n, ism: ism, rol: prop("SIG" + n + "_ROL") || D[i][1], file: prop("SIG" + n + "_FILE"), qisqa: ism.split(" ")[0] + " " + (ism.split(" ")[1] || "").charAt(0) + "." }; });
}
/* Admin uchun sinov: Run → oxirgi sertifikatni o'zingizga yuboradi (yoki namunani) */
function sertSinov(to) {
  const c = rows("Sertifikatlar").slice(-1)[0] || { id: "XT-NAMUNA", sana: NOW(), ism: "Ism Familiya", kurs: "Vibe coding", kurs_id: "on-vibe" };
  sertSend(Object.assign({}, c, { tg_id: to || ADMINS()[0] }));
}

/* ---------------- AVTO-SOTUV ----------------
 * Bepul darsni ko'rib (yoki botga kirib) to'lamaganlarga: 1 kundan keyin va 3 kundan keyin promokod bilan xabar. */
function sotuvKod() {
  const k = prop("SOTUV_PROMO") || "START10";
  if (!rows("Promokodlar").some(x => x.kod === k)) add("Promokodlar", { id: uid("pr"), kod: k, foiz: 10, limit: "", ishlatildi: 0, tugash: "", faol: true, izoh: "Avto-sotuv uchun (o'chirmang)" });
  return k;
}
function sotuv() {
  const k = sotuvKod(), pr = promo(k), now = Date.now(), ob = rows("Obunalar"), pg = rows("Progress"), ok = rows("Tolovlar").filter(p => p.holat === "Tasdiqlandi");
  if (!pr) return 0;
  let n = 0;
  rows("Foydalanuvchilar").forEach(u => {
    if (isAdmin(u.id) || hasAccess(u.id, ob) || ok.some(p => String(p.tg_id) === String(u.id))) return;
    const ps = pg.filter(p => String(p.tg_id) === String(u.id)).map(p => new Date(p.sana).getTime()).filter(Boolean);
    const t0 = ps.length ? Math.min.apply(null, ps) : new Date(u.sana).getTime(); if (!t0) return;
    const age = now - t0; if (age > 10 * 864e5) return;
    const nm = esc(String(u.ism || "").split(" ")[0]), btn = { reply_markup: { inline_keyboard: [[{ text: "💳 " + pr.foiz + "% chegirma bilan to'lash", url: "https://t.me/" + botName() + "?start=promo_" + k }], [{ text: "🎓 Kabinet", url: (prop("SAYT") || "https://xusniddintech.uz") + "/kabinet/" }]] } };
    if (age >= 864e5 && !P.getProperty("s1_" + u.id)) {
      const r = send(u.id, "👋 " + nm + ", " + (ps.length ? "bepul darsni ko'rdingiz — zo'r boshlanish! 👏" : "platformaga xush kelibsiz!") + "\n\nDavomi AI Klubda: barcha kurslar, jonli efirlar va mentor yordami.\n🎁 Siz uchun <b>" + esc(k) + "</b> promokodi — <b>" + pr.foiz + "% chegirma</b>.", btn);
      P.setProperty("s1_" + u.id, String(now)); if (r && r.ok) { n++; P.setProperty("SOTUV_N1", String(Number(prop("SOTUV_N1") || 0) + 1)); }
    } else if (age >= 3 * 864e5 && P.getProperty("s1_" + u.id) && !P.getProperty("s2_" + u.id)) {
      const r = send(u.id, "⏳ " + nm + ", eslatib qo'yaman: <b>" + esc(k) + "</b> bilan " + pr.foiz + "% chegirma hali ham ishlaydi.\n\nBoshlagan ishni yarim yo'lda qoldirmang — keyingi darslar sizni kutyapti 💪\nSavol bo'lsa, shu yerga yozing.", btn);
      P.setProperty("s2_" + u.id, String(now)); if (r && r.ok) { n++; P.setProperty("SOTUV_N2", String(Number(prop("SOTUV_N2") || 0) + 1)); }
    }
  });
  return n;
}

/* ---------------- KANAL REJASI ----------------
 * Postlarni @xusniddintech_post_bot chiqaradi: Script Properties → POST_BOT_TOKEN (yo'q bo'lsa asosiy bot).
 * KANALLAR = @kanal1,@kanal2 (bot ikkalasida admin). Faqat «Tasdiqlangan» postlar chiqadi (har 5 daqiqada tekshiriladi). */
const kanallar = () => prop("KANALLAR").split(",").map(x => x.trim()).filter(String);
function ptg(method, payload) {
  const t = prop("POST_BOT_TOKEN") || prop("BOT_TOKEN"); if (!t) return null;
  const r = UrlFetchApp.fetch("https://api.telegram.org/bot" + t + "/" + method, { method: "post", contentType: "application/json", muteHttpExceptions: true, payload: JSON.stringify(payload) });
  try { return JSON.parse(r.getContentText()); } catch (e) { return null; }
}
function kanalMatn(t) {
  const site = (prop("SAYT") || "https://xusniddintech.uz").replace(/\/$/, ""), ef = rows("Efirlar").filter(e => e.sana && new Date(e.sana) > NOW()).sort((a, b) => new Date(a.sana) - new Date(b.sana))[0];
  const OY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const efT = ef ? new Date(ef.sana).getDate() + "-" + OY[new Date(ef.sana).getMonth()] + ", soat " + Utilities.formatDate(new Date(ef.sana), TZ, "HH:mm") : "15-dekabr";
  return String(t).replace(/\{SAYT\}/g, site).replace(/\{KLUB\}/g, site + "/klub/").replace(/\{BOT\}/g, "https://t.me/" + botName()).replace(/\{EFIR_LINK\}/g, "https://t.me/" + botName() + "?start=efir").replace(/\{EFIR\}/g, efT);
}
function kanalKb(x) {
  const rows2 = String(x.tugmalar || "").split("\n").map(l => l.split("|")).filter(a => a.length >= 2).map(a => [{ text: a[0].trim().slice(0, 60), url: kanalMatn(a.slice(1).join("|").trim()) }]).filter(r => /^https?:\/\//.test(r[0].url));
  return rows2.length ? { inline_keyboard: rows2 } : null;
}
function kanalSend(x, chat, preview) {
  const txt = kanalMatn(x.matn), kb = kanalKb(x), K2 = kb ? { reply_markup: kb } : {};
  if (x.tur === "poll") return ptg("sendPoll", Object.assign({ chat_id: chat, question: txt.slice(0, 300), options: String(x.variantlar).split("\n").filter(String).map(o => ({ text: o })), is_anonymous: true }, K2));
  const okImg = /^(drive:[\w-]+|https?:\/\/\S+)$/.test(String(x.rasm || "").trim());
  if (okImg) {
    const long = txt.length > 1024, cap = long ? "" : txt;
    let r;
    if (String(x.rasm).indexOf("drive:") === 0) {
      const t = prop("POST_BOT_TOKEN") || prop("BOT_TOKEN"), pl = { chat_id: String(chat), photo: DriveApp.getFileById(String(x.rasm).slice(6)).getBlob() };
      if (cap) { pl.caption = cap; pl.parse_mode = "HTML"; }
      if (kb && !long) pl.reply_markup = JSON.stringify(kb);
      try { r = JSON.parse(UrlFetchApp.fetch("https://api.telegram.org/bot" + t + "/sendPhoto", { method: "post", payload: pl, muteHttpExceptions: true }).getContentText()); } catch (e) { r = { ok: false, description: String(e) }; }
    } else r = ptg("sendPhoto", Object.assign({ chat_id: chat, photo: kanalMatn(x.rasm) }, cap ? Object.assign({ caption: cap, parse_mode: "HTML" }, K2) : {}));
    if (r && r.ok && long) return ptg("sendMessage", Object.assign({ chat_id: chat, text: txt, parse_mode: "HTML", disable_web_page_preview: true }, K2));
    if (r && !r.ok) { const t2 = ptg("sendMessage", Object.assign({ chat_id: chat, text: txt, parse_mode: "HTML" }, K2)); if (t2 && t2.ok) return { ok: true, description: "rasm chiqmadi: " + r.description }; }
    return r;
  }
  return ptg("sendMessage", Object.assign({ chat_id: chat, text: txt, parse_mode: "HTML", disable_web_page_preview: false }, K2));
}
/* Postni kanal(lar)ga yuboradi va holat/natijani yozadi. Qaytaradi: [{k, ok, xato}] (boshqa jarayon allaqachon yuborayotgan bo'lsa — null) */
function kanalYubor(x) {
  const lk = LockService.getScriptLock(); let own = false;
  try { lk.waitLock(15000); own = true; } catch (e) {}
  try {
    const cur = rows("KanalPost").find(y => y.id === x.id); if (!cur || cur.holat === "Yuborilmoqda") return null;
    upd("KanalPost", "id", x.id, { holat: "Yuborilmoqda" }); x = cur;
  } finally { if (own) lk.releaseLock(); }
  const list = String(x.kanal || kanallar()[0] || "").split(",").map(k => k.trim()).filter(String);
  const res = list.map(k => { let r; try { r = kanalSend(x, k); } catch (e) { r = { ok: false, description: String(e) }; } return { k: k, ok: !!(r && r.ok), xato: r ? (r.description || "") : "javob yo'q", pid: r && r.ok && r.result && r.result.poll ? r.result.poll.id : "" }; });
  const pids = res.filter(r => r.pid).map(r => ({ k: r.k, id: r.pid }));
  if (pids.length) upd("KanalPost", "id", x.id, { pollId: JSON.stringify(jparse(x.pollId, []).concat(pids)) });
  upd("KanalPost", "id", x.id, { holat: res.length && res.every(r => r.ok) ? "Yuborildi" : "Xato", natija: res.map(r => r.k + ": " + (r.ok ? "✓" + (r.xato ? " (" + r.xato + ")" : "") : "✗ " + r.xato)).join(" | ") || "Kanal ko'rsatilmagan" });
  return res;
}
/* Trigger (har 5 daqiqa): vaqti kelgan tasdiqlangan postlarni chiqaradi */
function kanalPost() {
  const now = NOW();
  rows("KanalPost").filter(x => x.holat === "Tasdiqlangan" && x.vaqt && new Date(x.vaqt) <= now).forEach(x => kanalYubor(x));
}
/* ---- So'rovnoma natijalari ----
 * Telegram post botga faqat o'zi yuborgan so'rovnomalarning «poll» yangilanishini jo'natadi (har ovozda). Shuni webhook orqali qabul qilamiz.
 * Ulash: admin → Kanal rejasi → «Natijalarni ulash» (yoki kanalOvozUlash ni Run qiling). Ovoz bergan odamlar ismi yo'q — faqat sonlar. */
const jparse = (t, d) => { try { return t ? JSON.parse(t) : d; } catch (e) { return d; } };
function kanalOvoz(pl) {
  if (!pl || !pl.id) return;
  const all = rows("KanalPost").filter(x => x.tur === "poll");
  let row = all.find(x => String(x.pollId).indexOf(pl.id) >= 0);
  if (!row) row = all.find(x => ["Yuborildi", "Xato"].indexOf(x.holat) >= 0 && kanalMatn(x.matn).slice(0, 300) === String(pl.question || "")); /* eski (id saqlanmagan) so'rovnomalar savol matni bo'yicha topiladi */
  if (!row) return;
  const ids = jparse(row.pollId, []); if (!ids.some(i => i.id === pl.id)) ids.push({ k: "", id: pl.id });
  const ov = jparse(row.ovozlar, {}); ov[pl.id] = { jami: pl.total_voter_count || 0, v: (pl.options || []).map(o => [o.text, o.voter_count || 0]), t: Date.now() };
  upd("KanalPost", "id", row.id, { pollId: JSON.stringify(ids), ovozlar: JSON.stringify(ov) });
}
function kanalOvozUlash() {
  const url = prop("WORKER_URL") || prop("WEBAPP_URL");
  if (!url) return { ok: false, err: "Script Properties'da WORKER_URL (yoki WEBAPP_URL) yo'q" };
  if (!prop("POST_BOT_TOKEN") || prop("POST_BOT_TOKEN") === prop("BOT_TOKEN")) return { ok: false, err: "Natijalar uchun alohida POST_BOT_TOKEN kerak (asosiy botga tegilmaydi)" };
  const r = ptg("setWebhook", Object.assign({ url: url, allowed_updates: ["poll"] }, prop("WH_SECRET") ? { secret_token: prop("WH_SECRET") } : {}));
  if (r && r.ok) P.setProperty("POLL_HOOK", "1");
  return { ok: !!(r && r.ok), err: r && r.description };
}
/* Tayyor muqova (sayt: img/postlar/NN.jpg) va tugmalarni rejadagi postlarga qo'yish */
const BOYIT = {
  "09 19:00": ["01", "🎓 Saytni ko'rish | {SAYT}"], "11 19:00": ["02", "🤖 AI Klub haqida | {KLUB}"],
  "12 19:00": ["03", "✅ Joy band qilish | {EFIR_LINK}"], "13 19:00": ["04", "✅ Joy band qilish | {EFIR_LINK}"],
  "14 19:00": ["05", "✅ Joy band qilish | {EFIR_LINK}"], "15 10:00": ["06", "✅ Joy band qilish | {EFIR_LINK}"],
  "16 12:00": ["07", "🎟 Promokodni ishlatish | {BOT}?start=promo_EFIR15"],
  "19 19:00": ["08", "🔥 Klubga qo'shilish | {BOT}?start=tolov\n📋 Batafsil | {KLUB}"], "21 19:00": ["09", "📋 AI Klub haqida | {KLUB}"],
  "24 19:00": ["10", "🔥 Klubga qo'shilish | {BOT}?start=tolov"], "26 19:00": ["11", "🔥 Klubga qo'shilish | {BOT}?start=tolov"],
  "28 10:00": ["12", "🎓 Kabinetga kirish | {SAYT}/kabinet/\n💳 Klubga qo'shilish | {BOT}?start=tolov"]
};
function kanalBoyit() {
  const site = (prop("SAYT") || "https://xusniddintech.uz").replace(/\/$/, ""); let n = 0;
  rows("KanalPost").forEach(x => {
    if (x.tur !== "post" || ["Yuborildi", "Yuborilmoqda"].indexOf(x.holat) >= 0 || !x.vaqt) return;
    const b = BOYIT[Utilities.formatDate(new Date(x.vaqt), TZ, "dd HH:mm")]; if (!b || Utilities.formatDate(new Date(x.vaqt), TZ, "yyyy-MM") !== "2026-12") return;
    const pt = {}; if (!x.rasm) pt.rasm = site + "/img/postlar/" + b[0] + ".jpg"; if (!x.tugmalar) pt.tugmalar = b[1];
    if (Object.keys(pt).length) { upd("KanalPost", "id", x.id, pt); n++; }
  });
  return { ok: true, n: n };
}
/* Tayyor reja: 9–28-dekabr (qoralama — tasdiqlamaguncha chiqmaydi) */
function kanalSeed() {
  const k = kanallar()[0]; if (!k) return { ok: false, err: "Avval Script Properties'ga KANALLAR ni qo'shing (masalan @xusniddintech)" };
  if (rows("KanalPost").some(x => String(x.natija) === "seed")) return { ok: false, err: "Tayyor reja allaqachon qo'shilgan" };
  const T = (d, h) => new Date("2026-12-" + (d < 10 ? "0" + d : d) + "T" + h + ":00+05:00");
  const P = [
    [9, "19:00", "post", "👋 <b>Assalomu alaykum! Keling, tanishamiz.</b>\n\nMen — Xusniddin Sharofiddinov, Marg'ilondanman.\n\n💻 2018-yildan beri IT sohasida\n🎓 1000 dan ortiq o'quvchiga dars berganman\n🛡 Kiberxavfsizlik yo'nalishida o'qiyman\n🚀 AI yordamida o'zim yasagan loyihalar: Vector ta'lim, Kitobim, Nevra, Oldi-Berdi\n\nBu kanalda <b>AI'ni o'zbek tilida, oddiy so'zlar bilan</b> o'rgataman: sayt, bot, avtomatlashtirish va kontent — kod yozmasdan.\n\nKeyingi postlarda sizdan bir nechta savol so'rayman — javobingizga qarab darslarni tuzaman 👇"],
    [10, "19:00", "poll", "AI bilan qanchalik tanishsiz? 🤖", "Umuman ishlatmaganman\nChatGPT'ga savol berib ko'rganman\nIshimda har kuni ishlataman\nAI bilan sayt yoki bot yasaganman"],
    [11, "19:00", "post", "🤔 <b>Nega ko'pchilik AI'ni o'rganib, ishlata olmaydi?</b>\n\n1️⃣ Video ko'radi, lekin o'zi qilib ko'rmaydi\n2️⃣ AI'ga noaniq vazifa beradi — natija ham noaniq\n3️⃣ Bir vaqtda 10 ta vositani o'rganadi, bittasini ham oxiriga yetkazmaydi\n\n✅ To'g'ri yo'l: <b>bitta kichik loyiha</b> tanlash va uni AI bilan boshidan oxirigacha qilish. Masalan — o'zingiz uchun sayt yoki Telegram bot.\n\nSizga nima xalaqit beryapti? Pastdagi so'rovnomada belgilang 👇"],
    [11, "19:05", "poll", "AI o'rganishda sizga eng ko'p nima xalaqit beryapti?", "Qayerdan boshlashni bilmayman\nIngliz tili qiyin\nVaqtim yo'q\nO'rganaman, lekin amalda qo'llay olmayman"],
    [12, "19:00", "post", "🔴 <b>{EFIR} — BEPUL jonli efir!</b>\n\nEfirda men bilan birga <b>noldan, kod yozmasdan</b> real loyiha yasaymiz. Siz ekranda ko'rasiz, savol berasiz, men javob beraman.\n\nMavzuni o'zingiz tanlaysiz — pastdagi so'rovnomada ovoz bering 👇\n\n📝 Joyni band qilish (bot eslatib turadi): {EFIR_LINK}"],
    [12, "19:05", "poll", "Bepul efirda nimani birga qilamiz? 🔴", "30 daqiqada sayt yasash\nTelegram bot yasash\nAI bilan ishni avtomatlashtirish\nInstagram uchun kontent yasash"],
    [13, "19:00", "post", "📊 <b>So'rovnomalarda qatnashganingiz uchun rahmat!</b>\n\nJavoblaringizga qarab efirni tuzdim: eng ko'p ovoz olgan mavzuni jonli qilamiz, boshlovchilar uchun esa «qayerdan boshlash kerak» degan savoldan boshlayman — birinchi qadamdan tayyor natijagacha, oddiy tilda.\n\n🗓 {EFIR}\n📝 Ro'yxatdan o'ting: {EFIR_LINK}"],
    [14, "19:00", "post", "⏰ <b>Ertaga — bepul efir!</b>\n\nNima olasiz:\n✅ AI bilan ishlashning to'g'ri tartibi\n✅ Jonli ko'rsatiladigan real loyiha\n✅ Savollaringizga javob\n✅ Efir ishtirokchilari uchun maxsus sovg'a 🎁\n\n🗓 {EFIR}\n📝 Hali ro'yxatdan o'tmagan bo'lsangiz: {EFIR_LINK}"],
    [15, "10:00", "post", "🔴 <b>BUGUN — jonli efir!</b>\n\n🗓 {EFIR}\nHavola efirdan 1 soat oldin botda keladi.\n\n📝 Ro'yxatdan o'tish: {EFIR_LINK}\n\nKechqurun ko'rishguncha! 👋"],
    [16, "12:00", "post", "🙏 <b>Kechagi efirga kelgan hammaga rahmat!</b>\n\nVa'da qilingan sovg'a: <b>EFIR15</b> promokodi — AI Klubga <b>15% chegirma</b> 🎁\n\nBotda: «💳 To'lov qilish» → «🎟 Promokodim bor» → <code>EFIR15</code>\n👉 {BOT}?start=promo_EFIR15"],
    [17, "19:00", "poll", "Agar AI'ni o'zbek tilida, jonli efir va mentor bilan o'rgatadigan klub bo'lsa, qatnashasizmi?", "Ha, albatta 🔥\nNarxiga qarab\nHozircha kuzataman"],
    [19, "19:00", "post", "🤖 <b>AI Klub — 28-dekabrdan start!</b>\n\nBitta obunada:\n📚 Barcha onlayn kurslar: Vibe coding, Prompt injiniring, Kompyuter savodxonligi\n🔴 Oyiga 4 ta jonli efir\n🧑‍🏫 Mentor yordami va vazifalarni tekshirish\n🎓 Kurs tugaganda sertifikat\n\n💰 Oyiga <b>99 000 so'm</b> (uzoqroq muddatga — arzonroq)\n\n👉 Batafsil: {KLUB}"],
    [21, "19:00", "post", "🚀 <b>AI bilan nimalar qilsa bo'ladi? O'zimning loyihalarim:</b>\n\n📘 <b>Kitobim</b> — kitobxonlar kundaligi\n🎙 <b>Nevra</b> — o'zbekcha matnni ovozga aylantirish\n💸 <b>Oldi-Berdi</b> — qarz daftari ilovasi\n🎓 <b>Vector ta'lim</b> — onlayn ta'lim platformasi\n\nHammasi AI yordamida qurilgan. AI Klubda aynan shu yo'lni bosqichma-bosqich o'rgataman.\n\n👉 {KLUB}"],
    [24, "19:00", "post", "🧑‍🏫 <b>AI Klubda kimlar bilan o'qiysiz?</b>\n\n<b>Xusniddin Sharofiddinov</b> — asoschi, bosh mentor. 2018-yildan IT'da, 1000+ o'quvchi.\n<b>Salomatxon Toshmurotova</b> — mentor. Mening sobiq o'quvchim, bugun Kitobim va Vector ta'lim loyihalarida ishlaydi.\n\nSavollaringizga tez javob beramiz, vazifalaringizni tekshiramiz.\n\n👉 {KLUB}"],
    [26, "19:00", "post", "⏳ <b>AI Klub startiga 2 kun qoldi!</b>\n\n28-dekabr — birinchi dars va tanishuv.\n\nEfirda bo'lganlar uchun <b>EFIR15</b> promokodi hali ishlaydi 🎁\n\n👉 Qo'shilish: {BOT}?start=tolov"],
    [28, "10:00", "post", "🎉 <b>AI Klub ochildi!</b>\n\nBugundan boshlaymiz. Kabinetga kiring, birinchi darsni ko'ring va vazifani bajaring — natijangizni kutaman 💪\n\n🎓 Kabinet: {SAYT}/kabinet/\n💳 Qo'shilish: {BOT}?start=tolov"]
  ];
  if (!rows("Promokodlar").some(x => x.kod === "EFIR15")) add("Promokodlar", { id: uid("pr"), kod: "EFIR15", foiz: 15, limit: "", ishlatildi: 0, tugash: "2026-12-31", faol: true, izoh: "15-dekabr efiri ishtirokchilari uchun" });
  P.forEach(x => add("KanalPost", { id: uid("k"), vaqt: T(x[0], x[1]), kanal: k, tur: x[2], matn: x[3], rasm: "", variantlar: x[4] || "", holat: "Qoralama", natija: "seed" }));
  return { ok: true, n: P.length };
}

/* ---------------- ADMINLAR BOSHQARUVI (faqat egasi) ---------------- */
function adminBosh(a, d, u) {
  if (u.rol !== "owner") return { ok: false, err: "Adminlarni faqat egasi boshqaradi" };
  const C = CacheService.getScriptCache();
  if (a === "adminOchir") {
    const r = rows("Adminlar").find(x => String(x.id) === String(d.id)); if (!r) return { ok: false, err: "Topilmadi" };
    del("Adminlar", "id", r.id); C.remove("adl");
    ["ADMIN_PAROL_", "ADM_QULF_", "ADM_XATO_"].forEach(k => P.deleteProperty(k + r.tg_id));
    send(r.tg_id, "ℹ️ Sizning admin huquqingiz olib tashlandi.");
    return { ok: true };
  }
  const id = String(d.tg_id || "").replace(/\D/g, ""), ism = clean(d.ism, 60), rol = d.rol === "mentor" ? "mentor" : d.rol === "admin" ? "admin" : "";
  if (id.length < 5 || id.length > 15) return { ok: false, err: "Telegram ID noto'g'ri (faqat raqamlar)" };
  if (ism.length < 2) return { ok: false, err: "Ismni yozing" };
  if (!rol) return { ok: false, err: "Rolni tanlang" };
  if (id === OWNER || id === SALOMAT) return { ok: false, err: "Bu odam allaqachon doimiy adminlar ichida" };
  const ex = rows("Adminlar").find(x => String(x.tg_id) === id);
  if (ex) upd("Adminlar", "id", ex.id, { ism: ism, rol: rol }); else add("Adminlar", { id: uid("a"), tg_id: id, ism: ism, rol: rol, sana: NOW() });
  C.remove("adl");
  const site = prop("SAYT") || "https://xusniddintech.uz";
  const r = send(id, "👋 <b>" + esc(ism) + "</b>, siz Xusniddin Tech platformasida <b>" + esc(ROLLAR[rol]) + "</b> qilib tayinlandingiz.\n\n🔐 Panel: " + site + "/admin/\nBirinchi kirishda o'z parolingizni o'rnatasiz, kirish kodi shu botga keladi.", { reply_markup: { inline_keyboard: [[{ text: "Panelni ochish", url: site + "/admin/" }]] } });
  return { ok: true, botda: !!(r && r.ok) };
}

/* ---------------- AYOLLAR UCHUN BEPUL KURS ----------------
 * xusniddintech.uz/ayollar → ism+telefon → bot savollar beradi → login va parol → kabinet.
 * Atigi AYOL_MAX o'rin. Kurs «ayollar» (24 dars), kabinetdagi oddiy kurs sifatida ochiladi. */
const AYOL_MAX = 20, AYOL_BOSH = "2026-12-28";
const AYOL_DARS = [
  "Kompyuter qismlari, yoqish va o'chirish", "Sichqoncha va klaviatura", "Fayl va papka", "Internet va brauzer", "Qidiruv va xavfsizlik", "Telegram va pochta kompyuterda", "Word asoslari", "Word amaliyoti va mini sinov",
  "Excel asoslari", "Excel jadval", "PDF va rasm bilan ishlash", "Canva: oddiy dizayn", "Zoom va Google Meet", "Davlat xizmatlari va onlayn to'lov xavfsizligi", "Sun'iy intellekt bilan tanishuv", "Sun'iy intellekt bilan kundalik savollar",
  "Matn yozish va tarjima", "Rasm yaratish", "Kasb va ishga qo'llash", "Uydan ishlash yo'llari", "Yakuniy loyiha: reja", "Yakuniy loyiha: tayyorlash", "Yakuniy loyiha: taqdimot", "Sertifikat va AI Klub"
];
function ayolKurs() {
  if (rows("Kurslar").some(k => k.id === "ayollar")) return;
  add("Kurslar", { id: "ayollar", nom: "Kompyuter savodxonligi (ayollar uchun)", tavsif: "Noldan boshlab: kompyuter, internet, Word, Excel va sun'iy intellekt. Bepul, 3 oy, haftasiga 2 dars.", tartib: 0, faol: true });
  AYOL_DARS.forEach((n, i) => add("Darslar", { id: "ayollar-" + (i + 1), kurs_id: "ayollar", tartib: i + 1, nom: n, youtube: "", daqiqa: "", vazifa: "Darsda ko'rsatilganini kompyuterda o'zingiz bajaring va natijani (qisqa izoh yoki havola) yuboring.", bepul: false }));
}
const ayolBand = () => rows("Ayollar").filter(r => r.holat === "Qabul").length;
function ayolReg(d) {
  const phone = clean(d.telefon).replace(/[^\d+]/g, ""), ism = clean(d.ism, 80);
  if (ism.length < 2 || !/^\+998\d{9}$/.test(phone)) return { ok: false, err: "Ism va telefonni to'g'ri yozing" };
  const lk = LockService.getScriptLock(); lk.waitLock(10000);
  try {
    ayolKurs();
    let r = rows("Ayollar").find(x => String(x.telefon) === phone);
    if (!r) { r = add("Ayollar", { id: uid("ay"), sana: NOW(), ism: ism, telefon: phone, holat: "Botda kutmoqda" }); toAdmins("🌸 <b>Ayollar kursiga yozildi</b>\n👤 " + esc(ism) + "\n📞 " + esc(phone) + "\n\nHozir " + ayolBand() + "/" + AYOL_MAX + " o'rin band."); }
    return { ok: true, link: "https://t.me/" + botName() + "?start=ay_" + r.id, qabul: r.holat === "Qabul", toldi: ayolBand() >= AYOL_MAX && r.holat !== "Qabul" };
  } finally { lk.releaseLock(); }
}
const AYOL_MIN_YOSH = 20; /* qabul: 20 yoshdan KATTA (21+) */
const AYOL_Q_YOSH = "🎂 <b>1/5.</b> Yoshingiz nechada? (faqat raqam bilan, masalan: 32)";
const AYOL_YOSH_YOQ = "Rahmat! 🌸\n\nBu bepul kurs <b>20 yoshdan katta</b> ayollar uchun, shuning uchun hozir sizni qabul qila olmaymiz. Yangi guruhlar va kurslar e'lon qilinganda @xusniddintech kanalida ko'rasiz.";
const AYOL_Q = [
  "🏙 <b>2/5.</b> Qaysi shahar yoki tumanda yashaysiz?",
  "💼 <b>3/5.</b> Kasbingiz nima? (masalan: shifokor, o'qituvchi, uy bekasi)"
];
function ayolStart(f, id) {
  const C = CacheService.getScriptCache(), r = rows("Ayollar").find(x => x.id === id);
  if (!r) return send(f.id, "Havola eskirgan. Qaytadan yozilish: xusniddintech.uz/ayollar");
  upsertUser(f, r.telefon);
  upd("Ayollar", "id", id, { tg_id: f.id });
  if (r.holat === "Qabul") return ayolDone(f, r, true);
  if (r.holat === "Yosh mos emas") return send(f.id, AYOL_YOSH_YOQ);
  if (r.holat === "Jarayonda") return send(f.id, "Arizangiz ko'rib chiqilmoqda 🌸 Tez orada siz bilan bog'lanamiz.");
  if (r.holat === "Bekor") return send(f.id, "Afsuski, arizangiz bekor qilingan. Yangi guruhlar e'lon qilinganda @xusniddintech kanalida ko'rasiz.");
  const ya = parseInt(r.yosh, 10), yok = ya > AYOL_MIN_YOSH;
  C.put("aq" + f.id, JSON.stringify({ id: id, s: yok ? 0 : "y" }), 3600);
  return send(f.id, "Assalomu alaykum, <b>" + esc(r.ism.split(" ")[0]) + "</b>! 🌸\n\n«Kompyuter savodxonligi» bepul kursiga xush kelibsiz. 5 ta qisqa savolga javob bering — shundan keyin kabinetingiz ochiladi.\n\n" + (yok ? AYOL_Q[0] : AYOL_Q_YOSH));
}
function ayolText(f, txt) {
  const C = CacheService.getScriptCache(), st = JSON.parse(C.get("aq" + f.id) || "{}");
  if (!st.id) return;
  if (st.s === "y") {
    const yo = parseInt(String(txt).replace(/\D/g, ""), 10);
    if (!(yo >= 5 && yo <= 99)) return send(f.id, "Yoshingizni raqam bilan yozing, masalan: <b>32</b>");
    if (yo <= AYOL_MIN_YOSH) { upd("Ayollar", "id", st.id, { yosh: yo, holat: "Yosh mos emas" }); C.remove("aq" + f.id); const rr = rows("Ayollar").find(x => x.id === st.id); toAdmins("🌸 Ayollar kursi: <b>" + esc(rr ? rr.ism : "") + "</b> — yoshi " + yo + ", qabul qilinmadi (20 dan katta bo'lishi kerak)."); return send(f.id, AYOL_YOSH_YOQ); }
    upd("Ayollar", "id", st.id, { yosh: yo }); C.put("aq" + f.id, JSON.stringify({ id: st.id, s: 0 }), 3600); return send(f.id, AYOL_Q[0]);
  }
  if (st.s === 0) { upd("Ayollar", "id", st.id, { shahar: clean(txt, 60) }); C.put("aq" + f.id, JSON.stringify({ id: st.id, s: 1 }), 3600); return send(f.id, AYOL_Q[1]); }
  if (st.s === 1) {
    upd("Ayollar", "id", st.id, { kasb: clean(txt, 60) }); C.put("aq" + f.id, JSON.stringify({ id: st.id, s: 2 }), 3600);
    return send(f.id, "💻 <b>4/5.</b> Uyda kompyuter yoki noutbukingiz bormi?\n<i>Vazifalarni kompyuterda bajarish shart.</i>", { reply_markup: { inline_keyboard: [[{ text: "Ha, bor", callback_data: "ay:k1" }, { text: "Hozircha yo'q", callback_data: "ay:k0" }]] } });
  }
  return send(f.id, "Iltimos, pastdagi tugmalardan birini tanlang 👇");
}
function ayolCb(f, q, v) {
  const C = CacheService.getScriptCache(), st = JSON.parse(C.get("aq" + f.id) || "{}");
  const ed = t => tg("editMessageText", { chat_id: f.id, message_id: q.message.message_id, text: t, parse_mode: "HTML" });
  if (!st.id) return ed("⌛ Savollar eskirgan. Havolani qaytadan bosing yoki xusniddintech.uz/ayollar ga kiring.");
  if (v === "k0" || v === "k1") {
    upd("Ayollar", "id", st.id, { kompyuter: v === "k1" ? "Ha" : "Yo'q" }); C.put("aq" + f.id, JSON.stringify({ id: st.id, s: 3 }), 3600);
    tg("editMessageText", { chat_id: f.id, message_id: q.message.message_id, text: "💻 Kompyuter: <b>" + (v === "k1" ? "bor" : "hozircha yo'q") + "</b>", parse_mode: "HTML" });
    return send(f.id, "🎯 <b>5/5.</b> Kompyuterda qanchalik ishlay olasiz?", { reply_markup: { inline_keyboard: [[{ text: "Umuman bilmayman", callback_data: "ay:d0" }], [{ text: "Telefonda yaxshi ishlayman", callback_data: "ay:d1" }], [{ text: "Ozgina bilaman", callback_data: "ay:d2" }]] } });
  }
  if (/^d[012]$/.test(v)) {
    const dn = ["Umuman bilmaydi", "Telefonda ishlaydi", "Ozgina biladi"][+v[1]];
    ed("🎯 Daraja: <b>" + dn + "</b>"); C.remove("aq" + f.id);
    const lk = LockService.getScriptLock(); lk.waitLock(10000);
    try {
      let r = rows("Ayollar").find(x => x.id === st.id); if (!r) return;
      upd("Ayollar", "id", st.id, { daraja: dn });
      if (r.kompyuter !== "Ha") { upd("Ayollar", "id", st.id, { holat: "Kompyuter yo'q" }); toAdmins("🌸 Ayollar kursi: <b>" + esc(r.ism) + "</b> — kompyuteri yo'q, qabul qilinmadi."); return send(f.id, "Rahmat, <b>" + esc(r.ism.split(" ")[0]) + "</b>! 🌸\n\nKurs vazifalari kompyuterda bajariladi, shuning uchun kompyuter bo'lishi shart. Kompyuter topilganda shu havolani qayta bosing — o'rningizni ochamiz."); }
      if (ayolBand() >= AYOL_MAX) { upd("Ayollar", "id", st.id, { holat: "Navbat" }); toAdmins("🌸 Ayollar kursi: o'rinlar to'ldi. Navbatga yozildi: <b>" + esc(r.ism) + "</b>"); return send(f.id, "Rahmat, <b>" + esc(r.ism.split(" ")[0]) + "</b>! 🌸\n\nBu guruhdagi " + AYOL_MAX + " ta o'rin to'ldi. Siz <b>navbatga</b> yozildingiz — o'rin bo'shasa yoki yangi guruh ochilsa, birinchi bo'lib shu yerda xabar beraman."); }
      upd("Ayollar", "id", st.id, { holat: "Jarayonda" });
      r = rows("Ayollar").find(x => x.id === st.id);
      toAdmins("🌸 <b>Ayollar kursi: yangi ariza (jarayonda)</b>\n👤 " + esc(r.ism) + "\n📞 " + esc(r.telefon) + "\n🏙 " + esc(r.shahar) + " · 💼 " + esc(r.kasb) + "\n💻 Kompyuter: " + esc(r.kompyuter) + "\n🎯 " + esc(dn) + "\n\nBog'lanib, adminkada «Qabul qilish» yoki «Bekor qilish» ni bosing.");
      return send(f.id, "Rahmat, <b>" + esc(r.ism.split(" ")[0]) + "</b>! 🌸\n\nArizangiz qabul qilindi. Tez orada siz bilan bog'lanamiz va kursga qabul qilingach, kabinet hamda yopiq guruh havolasini shu yerda yuboramiz.");
    } finally { lk.releaseLock(); }
  }
}
function grant2(tgId) {
  if (!rows("Obunalar").some(o => String(o.tg_id) === String(tgId) && o.tur === "kurs" && o.kurs_id === "ayollar"))
    add("Obunalar", { id: uid("o"), tg_id: tgId, tur: "kurs", kurs_id: "ayollar", boshlanish: NOW(), tugash: "", summa: 0, izoh: "Ayollar bepul kursi" });
}
const ayolLogin = r => String(r.telefon).replace(/\D/g, "").slice(-9);
const ayolHash = (l, p) => sha("ayol|" + l + "|" + p);
function ayolDone(f, r, qayta) {
  const login = ayolLogin(r), A = "abcdefghjkmnpqrstuvwxyz23456789";
  let parol = ""; for (let i = 0; i < 6; i++) parol += A[Math.floor(Math.random() * A.length)];
  upd("Ayollar", "id", r.id, { login: login, parol: ayolHash(login, parol) });
  const site = prop("SAYT") || "https://xusniddintech.uz";
  return send(f.id, (qayta ? "Siz allaqachon ro'yxatdasiz ✅\nYangi parol berildi.\n\n" : "🎉 <b>Tabriklaymiz, siz kursga qabul qilindingiz!</b>\n\n") + "🔑 <b>Kabinetga kirish</b>\nLogin: <code>" + login + "</code>\nParol: <code>" + parol + "</code>\n\n📅 Darslar <b>28-dekabrdan</b> boshlanadi, haftasiga 2 marta, soat 19:00 da.\nJonli efir havolasi va vazifalar kabinetda bo'ladi.\n\n<i>Parolni saqlab qo'ying. Unutsangiz, shu botda havolani qayta bosing — yangisini beraman.</i>" + (prop("AYOL_GURUH") ? "\n\n👥 Yopiq guruhga qo'shiling — savollar va e'lonlar o'sha yerda." : ""), { reply_markup: { inline_keyboard: [[{ text: "🎓 Kabinetni ochish", url: site + "/kabinet/" }]].concat(prop("AYOL_GURUH") ? [[{ text: "👥 Yopiq guruhga qo'shilish", url: prop("AYOL_GURUH") }]] : []) } });
}
function ayolSet(d) {
  const id = clean(d.id, 30), h = String(d.holat || ""), r = rows("Ayollar").find(x => x.id === id);
  if (!r) return { ok: false, err: "Topilmadi" };
  if (["Qabul", "Jarayonda", "Bekor"].indexOf(h) < 0) return { ok: false, err: "Noto'g'ri holat" };
  if (h === "Qabul") {
    if (r.holat !== "Qabul" && ayolBand() >= AYOL_MAX) return { ok: false, err: "O'rinlar to'ldi (" + AYOL_MAX + ")" };
    if (!r.tg_id) return { ok: false, err: "U hali botga kirmagan, xabar yuborib bo'lmaydi" };
    const was = r.holat === "Qabul";
    upd("Ayollar", "id", id, { holat: "Qabul" }); grant2(r.tg_id);
    ayolDone({ id: r.tg_id }, rows("Ayollar").find(x => x.id === id), was);
    return { ok: true };
  }
  if (h === "Jarayonda") { upd("Ayollar", "id", id, { holat: h }); return { ok: true }; }
  /* Bekor: arxivga olinadi (ro'yxatdan chiqadi, kabinet va bot yopiladi) */
  if (r.tg_id) { const o = rows("Obunalar").find(x => String(x.tg_id) === String(r.tg_id) && x.tur === "kurs" && x.kurs_id === "ayollar"); if (o) del("Obunalar", "id", o.id); try { CacheService.getScriptCache().remove("aq" + r.tg_id); } catch (e) {} }
  ayolArxiv(id);
  return { ok: true, o: 1 };
}
function ayolArxiv(id) {
  const r = rows("Ayollar").find(x => x.id === id); if (!r) return;
  add("AyollarArxiv", Object.assign({}, r, { holat: "Bekor", parol: "", arxiv_sana: NOW() }));
  del("Ayollar", "id", id);
}
function ayolBekorTozala() { rows("Ayollar").filter(x => x.holat === "Bekor").forEach(x => { if (x.tg_id) { const o = rows("Obunalar").find(y => String(y.tg_id) === String(x.tg_id) && y.tur === "kurs" && y.kurs_id === "ayollar"); if (o) del("Obunalar", "id", o.id); } ayolArxiv(x.id); }); }
function ayolGuruhYubor() {
  const g = prop("AYOL_GURUH"); if (!g) return { ok: false, err: "Avval guruh havolasini saqlang" };
  let n = 0;
  rows("Ayollar").filter(x => x.holat === "Qabul" && x.tg_id).forEach(x => { try { send(x.tg_id, "👥 <b>Yopiq guruh</b>\n\nKurs ishtirokchilari guruhiga qo'shiling — savollar, e'lonlar va yordam o'sha yerda.", { reply_markup: { inline_keyboard: [[{ text: "👥 Guruhga qo'shilish", url: g }]] } }); n++; } catch (e) {} });
  return { ok: true, n: n };
}
function parolKirish(d) {
  const C = CacheService.getScriptCache(), login = clean(d.login, 20).replace(/\D/g, "").slice(-9), p = String(d.parol || "").trim().toLowerCase().slice(0, 30), k = "pk" + login;
  if (login.length !== 9 || !p) return { ok: false, err: "Login va parolni yozing" };
  const n = Number(C.get(k) || 0); if (n >= 5) return { ok: false, err: "Juda ko'p urinish. 15 daqiqadan keyin qayta urinib ko'ring." };
  const r = rows("Ayollar").find(x => x.holat === "Qabul" && x.login === login);
  if (!r || !r.parol || r.parol !== ayolHash(login, p)) { C.put(k, String(n + 1), 900); return { ok: false, err: "Login yoki parol noto'g'ri" }; }
  C.remove(k);
  const token = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
  add("Sessiyalar", { token: token, tg_id: r.tg_id, sana: NOW(), qurilma: clean(d.ua, 80) || "login-parol" });
  return { ok: true, token: token };
}

/* ---------------- BOT ---------------- */
function upsertUser(f, phone, ref) {
  const id = String(f.id), ism = [f.first_name, f.last_name].filter(Boolean).join(" ");
  const ex = rows("Foydalanuvchilar").find(x => String(x.id) === id);
  if (ex) { upd("Foydalanuvchilar", "id", id, Object.assign({ ism: ex.ism || ism, username: f.username || "", oxirgi: NOW() }, phone ? { telefon: phone } : {})); return ex; }
  return add("Foydalanuvchilar", { id: id, ism: ism, username: f.username || "", telefon: phone || "", sana: NOW(), oxirgi: NOW(), ref: ref || "", bonus: 0 });
}
const MENU = { keyboard: [[{ text: "🎓 Kabinet" }, { text: "💳 To'lov qilish" }], [{ text: "📋 Obunam" }, { text: "💬 Savol berish" }]], resize_keyboard: true };

function bot(up) {
  const C = CacheService.getScriptCache();
  if (up.callback_query) {
    const q = up.callback_query, f = q.from, data = q.data || "";
    tg("answerCallbackQuery", { callback_query_id: q.id });
    if (data.indexOf("ok:") === 0 || data.indexOf("no:") === 0) {
      const code = data.slice(3), raw = C.get("L" + code);
      if (!raw) return tg("editMessageText", { chat_id: f.id, message_id: q.message.message_id, text: "⌛ Havola eskirgan. Saytda qaytadan \"Telegram orqali kirish\" ni bosing." });
      if (data[0] === "n") { C.put("L" + code, JSON.stringify({ st: "no" }), 600); return tg("editMessageText", { chat_id: f.id, message_id: q.message.message_id, text: "❌ Bekor qilindi. Agar bu siz bo'lmasangiz — hech narsa qilish shart emas." }); }
      const L = JSON.parse(raw); upsertUser(f);
      C.put("L" + code, JSON.stringify({ st: "ok", id: String(f.id), ua: L.ua }), 600);
      tg("editMessageText", { chat_id: f.id, message_id: q.message.message_id, text: "✅ Tasdiqlandi! Saytga qayting — kabinetingiz ochiladi." });
      const u = rows("Foydalanuvchilar").find(x => String(x.id) === String(f.id));
      if (u && !u.telefon) send(f.id, "📱 Telefon raqamingizni ulang — to'lov va eslatmalar uchun kerak.", { reply_markup: { keyboard: [[{ text: "📱 Raqamni yuborish", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
      return;
    }
    if (data.indexOf("tar:") === 0) {
      const t = TARIFLAR.find(x => x.id === data.slice(4)); if (!t) return;
      const pr = promo(C.get("promo" + f.id));
      if (tcOn()) return tcStart(f, t, pr);
      C.put("pay" + f.id, t.id + (pr ? "|" + pr.kod : ""), 3600);
      return send(f.id, "💳 <b>" + esc(t.nom) + "</b>\nSumma: <b>" + som(hisob(f.id, t, pr).sum) + "</b>\n\nKarta: <code>" + esc(prop("KARTA") || "admin yuboradi") + "</code>\n\nTo'lov qilib, <b>chek rasmini shu yerga yuboring</b>. Admin tekshirgach, kirish avtomatik ochiladi.");
    }
    if (data.indexOf("ay:") === 0) return ayolCb(f, q, data.slice(3));
    if (data === "promo") { C.put("ap" + f.id, "1", 600); return send(f.id, "🎟 Promokodni yozing:"); }
    if (data.indexOf("chk:") === 0) {
      const p0 = rows("Tolovlar").find(x => x.id === data.slice(4) && String(x.tg_id) === String(f.id));
      if (!p0) return;
      if (p0.holat === "Tasdiqlandi") return send(f.id, "✅ Bu to'lov allaqachon tasdiqlangan.", { reply_markup: MENU });
      const st = tcVerify(p0.id);
      if (st === "paid") return;
      return send(f.id, st === "dead" ? "⌛ Bu to'lov havolasi eskirgan. Qaytadan «💳 To'lov qilish» ni bosing." : "⏳ To'lov hali kelmadi. To'lagan bo'lsangiz, 1–2 daqiqadan so'ng yana tekshiring — kirish o'zi ham ochiladi.");
    }
    if ((data.indexOf("pa:") === 0 || data.indexOf("pr:") === 0) && isAdmin(f.id)) {
      const okk = payDecide(data.slice(3), data[1] === "a", f.first_name);
      return tg("editMessageCaption", { chat_id: q.message.chat.id, message_id: q.message.message_id, caption: (q.message.caption || "") + "\n\n" + (okk ? (data[1] === "a" ? "✅ Tasdiqlandi" : "❌ Rad etildi") + " — " + f.first_name : "⚠️ Allaqachon ko'rib chiqilgan") });
    }
    return;
  }

  const m = up.message; if (!m || !m.from || m.chat.type !== "private") return;
  const f = m.from, txt = (m.text || "").trim();

  if (m.contact && m.contact.user_id === f.id) {
    upsertUser(f, "+" + String(m.contact.phone_number).replace(/\D/g, ""));
    return send(f.id, "✅ Raqam saqlandi.", { reply_markup: MENU });
  }

  if (txt.indexOf("/start ay_") === 0) return ayolStart(f, txt.slice(10).trim());
  if (C.get("aq" + f.id) && txt && txt[0] !== "/") return ayolText(f, txt);

  if (txt.indexOf("/start login_") === 0) {
    const code = txt.slice(13).trim(), raw = C.get("L" + code);
    if (!raw) return send(f.id, "⌛ Havola eskirgan. Saytda qaytadan bosing.");
    const L = JSON.parse(raw);
    return send(f.id, "🔐 <b>Saytga kirishni tasdiqlang</b>\n\nHozir <b>xusniddintech.uz</b> saytida \"Telegram orqali kirish\" bosildi.\nQurilma: " + esc(L.ua || "noma'lum") + "\nVaqt: " + fmtD(NOW()) + "\n\n✅ Bu siz bo'lsangiz — <b>«Ha, bu men»</b>.\n⚠️ Siz bo'lmasangiz — <b>«Bekor qilish»</b>. Bu havolani hech kimga bermang.", { reply_markup: { inline_keyboard: [[{ text: "✅ Ha, bu men", callback_data: "ok:" + code }], [{ text: "❌ Bekor qilish", callback_data: "no:" + code }]] } });
  }

  if (m.photo || (m.document && /image|pdf/.test(m.document.mime_type || ""))) {
    const [tarif, pk] = String(C.get("pay" + f.id) || "").split("|");
    if (!tarif) return send(f.id, "Avval tarifni tanlang: «💳 To'lov qilish».", { reply_markup: MENU });
    const fid = m.photo ? m.photo[m.photo.length - 1].file_id : m.document.file_id;
    const u = upsertUser(f), t = TARIFLAR.find(x => x.id === tarif), pr = pk ? promo(pk) : null, H = hisob(f.id, t, pr);
    const p = add("Tolovlar", { id: uid("p"), sana: NOW(), tg_id: f.id, ism: u.ism || f.first_name, tarif: tarif, summa: H.sum, chek: fid, holat: "Kutilmoqda", izoh: H.tag });
    C.remove("pay" + f.id);
    const cap = "💰 <b>Yangi to'lov</b>\n👤 " + esc(p.ism) + (f.username ? " @" + esc(f.username) : "") + "\n📦 " + esc(t.nom) + "\n💵 " + som(p.summa) + (H.tag ? " (" + esc(H.tag) + ")" : "");
    ADMINS().forEach(a => tg(m.photo ? "sendPhoto" : "sendDocument", Object.assign({ chat_id: a, caption: cap, parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "✅ Tasdiqlash", callback_data: "pa:" + p.id }, { text: "❌ Rad etish", callback_data: "pr:" + p.id }]] } }, m.photo ? { photo: fid } : { document: fid })));
    return send(f.id, "🧾 Chek qabul qilindi. Admin tekshirgach (odatda 1 soat ichida) xabar keladi.", { reply_markup: MENU });
  }

  if (txt.indexOf("/start promo_") === 0) return promoApply(f, txt.slice(13));
  if (C.get("ap" + f.id) && txt && txt[0] !== "/" && ["🎓 Kabinet", "💳 To'lov qilish", "📋 Obunam", "💬 Savol berish"].indexOf(txt) < 0) { C.remove("ap" + f.id); return promoApply(f, txt); }
  if (txt === "💳 To'lov qilish" || txt === "/tolov" || txt === "/start tolov") {
    return send(f.id, "Qaysi tarifni tanlaysiz?", { reply_markup: tarifKb(promo(C.get("promo" + f.id)), f.id) });
  }
  if (txt === "🎓 Kabinet" || txt === "/kabinet") {
    return send(f.id, "Kabinetga kirish uchun saytda «Telegram orqali kirish» ni bosing:", { reply_markup: { inline_keyboard: [[{ text: "🎓 Kabinetni ochish", url: (prop("SAYT") || "https://xusniddintech.uz") + "/kabinet/" }]] } });
  }
  if (txt === "📋 Obunam" || txt === "/obuna") {
    const acc = access(f.id);
    const kurs = acc.kurslar.filter(k => k !== "*");
    return send(f.id, acc.klub ? "✅ AI Klub faol: <b>" + acc.tugash + "</b> gacha" : kurs.length ? "✅ Ochiq kurslar: " + esc(kurs.join(", ")) : "Hozircha faol obuna yo'q. «💳 To'lov qilish» orqali ulaning.", { reply_markup: MENU });
  }
  if (txt === "💬 Savol berish") return send(f.id, "Savolingizni shu yerga yozing — adminga yetkazaman. Yoki to'g'ridan-to'g'ri: @mot_075");

  if (txt === "/start efir" || txt === "/efir") {
    upsertUser(f);
    const ef = rows("Efirlar").filter(e => e.sana && new Date(e.sana) > NOW()).sort((a, b) => new Date(a.sana) - new Date(b.sana))[0];
    if (!ef) return send(f.id, "📅 Keyingi efir sanasi tez orada e'lon qilinadi — shu botda xabar beraman.", { reply_markup: MENU });
    if (!rows("EfirRoyxat").some(r => r.efir_id === ef.id && String(r.tg_id) === String(f.id))) add("EfirRoyxat", { efir_id: ef.id, tg_id: f.id, ism: [f.first_name, f.last_name].filter(Boolean).join(" "), sana: NOW() });
    return send(f.id, "✅ <b>Siz efirga ro'yxatdan o'tdingiz!</b>\n\n🔴 " + esc(ef.nom) + "\n🗓 " + fmtD(ef.sana) + "\n\nEfirdan 1 soat oldin havolani shu yerga yuboraman.", { reply_markup: MENU });
  }
  if (txt.indexOf("/start ref_") === 0) {
    const rid = txt.slice(11).replace(/\D/g, ""), isNew = !rows("Foydalanuvchilar").some(x => String(x.id) === String(f.id));
    const r = rows("Foydalanuvchilar").find(x => String(x.id) === rid);
    upsertUser(f, "", isNew && r && rid !== String(f.id) ? rid : "");
    if (isNew && r && rid !== String(f.id)) {
      send(rid, "🤝 <b>" + esc(f.first_name) + "</b> sizning havolangiz orqali qo'shildi! U to'lov qilganda sizga bonus tushadi.");
      return send(f.id, "Assalomu alaykum, <b>" + esc(f.first_name) + "</b>! 👋\n\nSizni <b>" + esc(r.ism) + "</b> taklif qildi — birinchi to'lovingizga <b>10% chegirma</b> avtomatik qo'llanadi 🎁", { reply_markup: MENU });
    }
  }
  if (txt.indexOf("/start") === 0) {
    upsertUser(f);
    return send(f.id, "Assalomu alaykum, <b>" + esc(f.first_name) + "</b>! 👋\n\nBu <b>Xusniddin Tech</b> platformasi boti.\n🎓 Kabinetga kirish\n💳 Kurs va AI Klub uchun to'lov\n🔔 Dars va efir eslatmalari", { reply_markup: MENU });
  }

  if (txt && !isAdmin(f.id)) {
    upsertUser(f);
    toAdmins("💬 <b>Savol</b> — " + esc([f.first_name, f.last_name].filter(Boolean).join(" ")) + (f.username ? " @" + esc(f.username) : "") + " (<code>" + f.id + "</code>)\n\n" + esc(txt.slice(0, 1500)) + "\n\n<i>Javob berish: shu xabarga reply qiling.</i>");
    return send(f.id, "✅ Savolingiz yuborildi, tez orada javob beramiz.");
  }
  if (txt && isAdmin(f.id) && m.reply_to_message && m.reply_to_message.text) {
    const mm = m.reply_to_message.text.match(/\((\d{5,})\)/);
    if (mm) { send(mm[1], "💬 <b>Javob:</b>\n" + esc(txt)); return send(f.id, "✅ Yuborildi"); }
  }
}

/* ---------------- O'RNATISH ---------------- */
function setup() {
  Object.keys(S).forEach(sh);
  if (rows("Kurslar").length) return;
  const K = [
    ["on-vibe", "Vibe coding", "Kod yozmasdan, AI bilan sayt, Telegram bot va ilovalar qurasiz.", 1, ["Vibe coding nima?", "Birinchi sayt", "Dizayn", "Internetga chiqarish", "Telegram bot", "Ma'lumotlar: Google Sheets", "Mini App va formalar", "Yakuniy loyiha"]],
    ["on-prompt", "Prompt injiniring", "AI'ga to'g'ri vazifa berish: matn, hujjat, rasm va ish jarayonlari.", 2, ["AI nima?", "Yaxshi prompt tuzilishi", "Matn yozish", "Hujjat va jadval", "Rasm va dizayn", "Ovoz va video", "Ishni avtomatlashtirish", "Yakuniy loyiha"]],
    ["on-ks", "Kompyuter savodxonligi", "Kompyuterdan noldan ishonchli foydalanishgacha.", 3, ["Kompyuter asoslari", "Tez yozish", "Word", "Excel", "PowerPoint", "Internet va pochta", "Xavfsizlik", "AI bilan birinchi qadam"]]
  ];
  K.forEach(([id, nom, tav, t, ds]) => {
    add("Kurslar", { id: id, nom: nom, tavsif: tav, tartib: t, faol: true });
    ds.forEach((n, i) => add("Darslar", { id: id + "-" + (i + 1), kurs_id: id, tartib: i + 1, nom: n, youtube: "", daqiqa: "", vazifa: "Darsda ko'rsatilganini o'zingiz bajaring va natija havolasini yuboring.", bepul: i === 0 }));
  });
}
function setWebhook() {
  const url = prop("WORKER_URL") || prop("WEBAPP_URL");
  const r = tg("setWebhook", Object.assign({ url: url, allowed_updates: ["message", "callback_query"], drop_pending_updates: true }, prop("WH_SECRET") ? { secret_token: prop("WH_SECRET") } : {}));
  tg("setMyCommands", { commands: [{ command: "start", description: "Boshlash" }, { command: "kabinet", description: "Kabinet" }, { command: "tolov", description: "To'lov qilish" }, { command: "obuna", description: "Obunam" }] });
  console.log(JSON.stringify(r));
}
/* Har kuni ertalab (avtoUlash qo'yadi): obunasi 3 kunda tugaydiganlar va 7 kundan beri faolmaslar */
function remind() {
  try { nudgeExpiring(3); } catch (x) { console.error(x); }
  try { nudgeInactive(false); } catch (x) { console.error(x); }
}
