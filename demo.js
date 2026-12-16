/* Faqat ?demo rejimi uchun — sinov ma'lumotlari (haqiqiy emas) */
(() => {
  const now = Date.now(), d = n => new Date(now + n * 864e5).toISOString();
  const T = [
    { id: "klub1", nom: "AI Klub · 1 oy", summa: 99000, oy: 1 }, { id: "klub3", nom: "AI Klub · 3 oy", summa: 267000, oy: 3 },
    { id: "klub6", nom: "AI Klub · 6 oy", summa: 504000, oy: 6 }, { id: "klub12", nom: "AI Klub · 12 oy", summa: 948000, oy: 12 },
    { id: "k:on-vibe", nom: "Vibe coding kursi", summa: 699000, kurs: "on-vibe" }, { id: "k:on-prompt", nom: "Prompt injiniring kursi", summa: 699000, kurs: "on-prompt" }, { id: "k:on-ks", nom: "Kompyuter savodxonligi kursi", summa: 699000, kurs: "on-ks" }
  ];
  const K = [["on-vibe", "Vibe coding", "Kod yozmasdan, AI bilan sayt, Telegram bot va ilovalar qurasiz.", ["Vibe coding nima?", "Birinchi sayt", "Dizayn", "Internetga chiqarish", "Telegram bot", "Ma'lumotlar: Google Sheets", "Mini App va formalar", "Yakuniy loyiha"]],
    ["on-prompt", "Prompt injiniring", "AI'ga to'g'ri vazifa berish.", ["AI nima?", "Yaxshi prompt tuzilishi", "Matn yozish", "Hujjat va jadval", "Rasm va dizayn", "Ovoz va video", "Ishni avtomatlashtirish", "Yakuniy loyiha"]],
    ["on-ks", "Kompyuter savodxonligi", "Kompyuterdan ishonchli foydalanish.", ["Kompyuter asoslari", "Tez yozish", "Word", "Excel", "PowerPoint", "Internet va pochta", "Xavfsizlik", "AI bilan birinchi qadam"]]];
  const S = {
    kurslar: K.map(([id, nom, tavsif], i) => ({ id, nom, tavsif, tartib: i + 1, faol: true })),
    darslar: K.flatMap(([id, , , ds]) => ds.map((n, i) => ({ id: id + "-" + (i + 1), kurs_id: id, tartib: i + 1, nom: n, youtube: i < 2 ? "dQw4w9WgXcQ" : "", daqiqa: 12 + i * 3, vazifa: "Darsda ko'rsatilganini o'zingiz bajaring va natija havolasini yuboring.", bepul: i === 0 }))),
    progress: ["on-vibe-1"],
    prog: [{ tg_id: "1", dars_id: "on-vibe-1", sana: d(-2) }, { tg_id: "3", dars_id: "on-vibe-1", sana: d(-11) }],
    promo: [{ id: "pr1", kod: "EFIR15", foiz: 15, limit: 50, ishlatildi: 3, tugash: d(20), faol: true, izoh: "15-dekabr efiri uchun" }],
    tops: [{ id: "t1", sana: d(-1), tg_id: "1", ism: "Aziz Karimov", dars_id: "on-vibe-1", javob: "https://aziz.github.io/birinchi-sayt", holat: "Baholandi", baho: "9", izoh: "Zo'r! Rangni yanada kontrastli qiling." }],
    efirlar: [{ id: "e1", nom: "AI bilan ishlash va vibe coding: birinchi qadam", sana: d(6), havola: "", youtube: "", tavsif: "Bepul ochiq dars" }, { id: "e2", nom: "Telegram bot 30 daqiqada", sana: d(-10), havola: "", youtube: "dQw4w9WgXcQ", tavsif: "" }],
    users: [{ id: "1", ism: "Aziz Karimov", username: "aziz_k", telefon: "+998901112233", sana: d(-12), oxirgi: d(-1) }, { id: "2", ism: "Madina Xasanova", username: "madina", telefon: "", sana: d(-3), oxirgi: d(-3) }, { id: "3", ism: "Sardor Aliyev", username: "", telefon: "+998977778899", sana: d(-40), oxirgi: d(-11), ref: "1", bonus: 0 }],
    obunalar: [{ id: "o1", tg_id: "1", tur: "klub", kurs_id: "", boshlanish: d(-12), tugash: d(18), summa: 99000, izoh: "" }, { id: "o2", tg_id: "3", tur: "klub", kurs_id: "", boshlanish: d(-40), tugash: d(4), summa: 99000, izoh: "" }],
    tolovlar: [{ id: "p1", sana: d(-0.1), tg_id: "2", ism: "Madina Xasanova", tarif: "klub3", summa: 267000, chek: "x", holat: "Kutilmoqda", izoh: "" }, { id: "p0", sana: d(-12), tg_id: "1", ism: "Aziz Karimov", tarif: "klub1", summa: 99000, chek: "tc:1", holat: "Tasdiqlandi", izoh: "promo:EFIR15 by TezCheck" },
      { id: "p2", sana: d(-40), tg_id: "3", ism: "Sardor Aliyev", tarif: "klub1", summa: 99000, chek: "x", holat: "Tasdiqlandi", izoh: "" }, { id: "p3", sana: d(-70), tg_id: "3", ism: "Sardor Aliyev", tarif: "k:on-vibe", summa: 699000, chek: "x", holat: "Tasdiqlandi", izoh: "" }, { id: "p4", sana: d(-100), tg_id: "9", ism: "Laylo N.", tarif: "klub3", summa: 267000, chek: "x", holat: "Tasdiqlandi", izoh: "" }],
    arizalar: [{ id: "a1", sana: d(-0.2), ism: "Javohir Abdullayev", telefon: "+998977778899", yosh: 22, format: "onlayn", kurs: "AI Klub · 12 oy", vaqt: "", ota_ona: "", holat: "Yangi" }, { id: "a2", sana: d(-1), ism: "Mohira T.", telefon: "+998901234567", yosh: 14, format: "oflayn", kurs: "Kids program", vaqt: "10:00–12:00", ota_ona: "+998901112200", holat: "Bog'lanildi" }]
  };
  const user = { id: "1", ism: "Aziz Karimov", username: "aziz_k", telefon: "+998901112233", admin: true };
  const AD = [{ id: "a1", tg_id: "700100200", ism: "Dilnoza (mentor)", rol: "mentor" }];
  const wait = v => new Promise(r => setTimeout(() => r(v), 250));
  let polls = 0;
  const LV = /[?&]live\b/.test(location.search), E = { holat: LV ? "jonli" : "", jonli: LV ? "dQw4w9WgXcQ" : "", chat: [{ i: "m0", n: "Salomatxon", t: "Salom, hammaga xush kelibsiz!", a: 1, ts: Date.now() - 60000 }, { i: "m1", n: "Gulnora", t: "Assalomu alaykum, eshitilyapti", a: 0, ts: Date.now() - 30000 }], bel: {} };
  window.XT_DEMO = (a, p) => {
    if (a === "efirKir" || a === "efirPing") {
      const e = S.efirlar.find(x => x.id === p.id) || S.efirlar[0];
      return wait({ ok: true, e: { id: e.id, nom: e.nom, sana: e.sana, tavsif: e.tavsif, holat: E.holat, jonli: E.jonli, yozuv: "" }, soni: E.holat === "jonli" ? 17 + (polls++ % 5) : 0, chat: E.chat.filter(m => m.ts > (p.since || 0)) });
    }
    if (a === "efirYoz") { E.chat.push({ i: "m" + Date.now(), n: user.ism, t: p.matn, a: user.admin ? 1 : 0, ts: Date.now() }); return wait({ ok: true }); }
    if (a === "efirAdm") return wait({ ok: true, holat: E.holat, jonli: E.jonli, soni: E.holat === "jonli" ? 17 : 0, chat: E.chat, savollar: E.chat.filter(m => !m.a).map(m => ({ id: m.i, ism: m.n, matn: m.t, javob: !!E.bel[m.i], sana: new Date(m.ts).toISOString() })), davomat: E.holat === "tugadi" ? [{ ism: "Dilnoza", tg_id: "1" }, { ism: "Gulnora", tg_id: "2" }] : [], royxat: 20 });
    if (a === "efirHolat") { E.holat = p.holat; if (p.holat === "jonli") E.jonli = "dQw4w9WgXcQ"; return wait({ ok: true, xabar: p.xabar ? 12 : 0, davomat: 2 }); }
    if (a === "efirBelgi") { E.bel[p.id] = p.javob; return wait({ ok: true }); }
    if (a === "loginStart") return wait({ ok: true, code: "demo", link: "#" });
    if (a === "loginCheck") return wait(++polls > 1 ? { ok: true, st: "ok", token: "demo" } : { ok: true, st: "wait" });
    if (a === "me") return wait({ ok: true, user, access: { klub: true, tugash: new Date(d(18)).toLocaleDateString("ru-RU") + " 09:00", kurslar: ["*"] }, tariflar: T, bot: "xusniddintech_kabinet_bot", karta: "", tezcheck: true,
      kurslar: S.kurslar.map(k => ({ id: k.id, nom: k.nom, tavsif: k.tavsif, ochiq: true, darslar: S.darslar.filter(x => x.kurs_id === k.id).map(x => ({ id: x.id, nom: x.nom, daqiqa: x.daqiqa, bepul: x.bepul, ochiq: true, youtube: x.youtube, vazifa: x.vazifa, tugadi: S.progress.includes(x.id) })) })),
      topshiriqlar: S.tops, efirlar: S.efirlar.map(e => Object.assign({}, e, { ruxsat: true, holat: E.holat, jonli: E.jonli })), ref: { link: "https://t.me/xusniddintech_kabinet_bot?start=ref_1", bonus: 10000, dost: 1, tolagan: 1 }, sertifikatlar: [{ id: "XT-2612-A1B2", sana: d(-1), tg_id: "1", ism: "Aziz Karimov", kurs_id: "on-ks", kurs: "Kompyuter savodxonligi" }] });
    if (a === "done") { S.progress.push(p.dars); return wait({ ok: true }); }
    if (a === "submit") { const t = { id: "t" + Date.now(), sana: new Date().toISOString(), tg_id: "1", ism: user.ism, dars_id: p.dars, javob: p.javob, holat: "Tekshirilmoqda", baho: "", izoh: "" }; S.tops.push(t); return wait({ ok: true, t }); }
    if (a === "adm") return wait({ ok: true, arizalar: S.arizalar, users: S.users, obunalar: S.obunalar, tolovlar: S.tolovlar, kurslar: S.kurslar, darslar: S.darslar, topshiriqlar: S.tops, efirlar: S.efirlar, progress: S.prog, promokodlar: S.promo, tezcheck: true, tariflar: T, ver: "12.19-0", bot: "xusniddintech_kabinet_bot", masterklass: [{ id: "m1", slug: "ai-sayt", nom: "AI bilan 30 daqiqada sayt", sana: d(6), sarlavha: "AI bilan 30 daqiqada sayt", tavsif: "Kod yozmasdan real loyiha", havola: "https://t.me/+AbCdEf123", faol: true }], mkRoyxat: [{ id: "r1", sana: d(-0.2), mk_id: "m1", ism: "Aziz", telefon: "+998901234567", manba: "instagram" }, { id: "r2", sana: d(-1), mk_id: "m1", ism: "Dilnoza", telefon: "+998931112233", manba: "telegram" }, { id: "r3", sana: d(-2), mk_id: "m1", ism: "Jasur", telefon: "+998991234567", manba: "instagram" }], sertifikatlar: [{ id: "XT-2612-A1B2", sana: d(-1), tg_id: "1", ism: "Aziz Karimov", kurs_id: "on-ks", kurs: "Kompyuter savodxonligi" }], ayolMax: 20, rol: "owner", roller: { admin: "To'liq admin", mentor: "Mentor (vazifa va darslar)" }, adminlar: [...AD, { id: "_s", tg_id: "5842398564", ism: "Salomatxon", rol: "admin", doimiy: true }], ayollar: [{ id: "ay1", sana: d(-0.3), ism: "Gulnora Rahimova", telefon: "+998901234567", shahar: "Marg'ilon", kasb: "Shifokor", kompyuter: "Ha", daraja: "Umuman bilmaydi", holat: "Qabul" }, { id: "ay2", sana: d(-1), ism: "Madina Karimova", telefon: "+998931112233", shahar: "Farg'ona", kasb: "O'qituvchi", kompyuter: "Yo'q", daraja: "Telefonda ishlaydi", holat: "Kompyuter yo'q" }, { id: "ay3", sana: d(-1.5), ism: "Zilola", telefon: "+998991234567", holat: "Botda kutmoqda" }], avto: { promo: "START10", n1: 4, n2: 2, yoqilgan: true } });
    if (a === "adminQosh") { AD.push({ id: "a" + Date.now(), tg_id: p.tg_id, ism: p.ism, rol: p.rol }); return wait({ ok: true, botda: true }); }
    if (a === "adminOchir") { const i = AD.findIndex(x => x.id === p.id); if (i >= 0) AD.splice(i, 1); return wait({ ok: true }); }
    if (a === "payDecide") { const x = S.tolovlar.find(t => t.id === p.id); if (x) x.holat = p.ok ? "Tasdiqlandi" : "Rad etildi"; return wait({ ok: true }); }
    if (a === "chek") return wait({ ok: false });
    if (a === "kanalOvozUlash") return wait({ ok: true });
    if (a === "kanalNow") return wait({ ok: true, res: [{ k: "@xusniddintech", ok: true, xato: "" }, { k: "@Yuksak_taalim", ok: true, xato: "" }] });
    if (a === "kanalUpload") return wait({ ok: true, rasm: p.data });
    if (a === "kanal") return wait({ ok: true, vars: { SAYT: "https://xusniddintech.uz", KLUB: "https://xusniddintech.uz/klub/", BOT: "https://t.me/xusniddintechbot", EFIR_LINK: "https://t.me/xusniddintechbot?start=efir", EFIR: "15-dekabr, soat 20:00" }, kanallar: ["@xusniddintech", "@yuksaktalim"], bot: true, trigger: true, postlar: [
      { id: "k1", vaqt: d(0.4), kanal: "@xusniddintech", tur: "post", rasm: "https://xusniddin-del.github.io/Xusniddintech/img/postlar/03.jpg", tugmalar: "✅ Joy band qilish | {EFIR_LINK}", matn: "👋 <b>Assalomu alaykum! Keling, tanishamiz.</b> Men — Xusniddin Sharofiddinov, Marg'ilondanman. 2018-yildan beri IT sohasida...", variantlar: "", holat: "Tasdiqlangan", natija: "" },
      { id: "k2", vaqt: d(1.4), kanal: "@xusniddintech", tur: "poll", matn: "AI bilan qanchalik tanishsiz? 🤖", variantlar: "Umuman ishlatmaganman\nChatGPT'ga savol berib ko'rganman", holat: "Qoralama", natija: "" },
      { id: "k3", vaqt: d(3.4), kanal: "@xusniddintech,@yuksaktalim", tur: "post", matn: "🔴 <b>{EFIR} — BEPUL jonli efir!</b> Efirda men bilan birga noldan, kod yozmasdan real loyiha yasaymiz...", variantlar: "", holat: "Qoralama", natija: "" }] });
    if (a === "sertCfg") return wait({ ok: true, s: [{ n: 1, ism: "Xusniddin Sharofiddinov", rol: "Asoschi, bosh mentor", img: "" }, { n: 2, ism: "Salomatxon Toshmurotova", rol: "Mentor", img: "" }] });
    if (a === "grade") { const x = S.tops.find(t => t.id === p.id); Object.assign(x, { holat: "Baholandi", baho: p.baho, izoh: p.izoh }); return wait({ ok: true }); }
    if (a === "smsHolat") return wait({ ok: true, qurilma: /[?&]nosms\b/.test(location.search) ? null : { model: "Xiaomi Redmi Note 12", sim: "Beeline", appVer: "1.0", onlayn: true, oxirgi: new Date(now - 40e3).toISOString() }, bugun: 12, limit: 100, soni: { kutmoqda: 3, yuborilmoqda: 1, yetkazildi: 10, xato: 1 },
      navbat: [{ id: "s1", sana: d(0), telefon: "+998901112233", ism: "Ali Valiyev", matn: "Assalomu alaykum, Ali! Bugun soat 19:00 da bepul jonli efir.", holat: "kutmoqda" }, { id: "s2", sana: d(0), telefon: "+998904445566", ism: "Gulnora", matn: "Assalomu alaykum, Gulnora! Bugun soat 19:00 da bepul jonli efir.", holat: "yetkazildi" }, { id: "s3", sana: d(0), telefon: "+998937778899", ism: "", matn: "Sinov xabar", holat: "xato", xato: "Operator rad etdi — balansni tekshiring" }] });
    if (a === "smsKod") return wait({ ok: true, kod: "482913" });
    if (a === "smsQosh") return wait({ ok: true, n: 2, tashlandi: 1, ulangan: true });
    if (a === "admStatus") return wait({ ok: true, parolBor: true, ochiq: !/[?&]qulf\b/.test(location.search) });
    if (a === "broadcast" || a === "nudge") return wait({ ok: true, n: 1 });
    return wait({ ok: true });
  };
})();
