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
    tops: [{ id: "t1", sana: d(-1), tg_id: "1", ism: "Aziz Karimov", dars_id: "on-vibe-1", javob: "https://aziz.github.io/birinchi-sayt", holat: "Baholandi", baho: "9", izoh: "Zo'r! Rangni yanada kontrastli qiling." }],
    efirlar: [{ id: "e1", nom: "AI bilan ishlash va vibe coding: birinchi qadam", sana: d(6), havola: "", youtube: "", tavsif: "Bepul ochiq dars" }, { id: "e2", nom: "Telegram bot 30 daqiqada", sana: d(-10), havola: "", youtube: "dQw4w9WgXcQ", tavsif: "" }],
    users: [{ id: "1", ism: "Aziz Karimov", username: "aziz_k", telefon: "+998901112233", sana: d(-12) }, { id: "2", ism: "Madina Xasanova", username: "madina", telefon: "", sana: d(-3) }, { id: "3", ism: "Sardor Aliyev", username: "", telefon: "+998935556677", sana: d(-1) }],
    obunalar: [{ id: "o1", tg_id: "1", tur: "klub", kurs_id: "", boshlanish: d(-12), tugash: d(18), summa: 99000, izoh: "" }],
    tolovlar: [{ id: "p1", sana: d(-0.1), tg_id: "2", ism: "Madina Xasanova", tarif: "klub3", summa: 267000, chek: "x", holat: "Kutilmoqda", izoh: "" }, { id: "p0", sana: d(-12), tg_id: "1", ism: "Aziz Karimov", tarif: "klub1", summa: 99000, chek: "x", holat: "Tasdiqlandi", izoh: "" }],
    arizalar: [{ id: "a1", sana: d(-0.2), ism: "Javohir Abdullayev", telefon: "+998977778899", yosh: 22, format: "onlayn", kurs: "AI Klub · 12 oy", vaqt: "", ota_ona: "", holat: "Yangi" }, { id: "a2", sana: d(-1), ism: "Mohira T.", telefon: "+998901234567", yosh: 14, format: "oflayn", kurs: "Kids program", vaqt: "10:00–12:00", ota_ona: "+998901112200", holat: "Bog'lanildi" }]
  };
  const user = { id: "1", ism: "Aziz Karimov", username: "aziz_k", telefon: "+998901112233", admin: true };
  const wait = v => new Promise(r => setTimeout(() => r(v), 250));
  let polls = 0;
  window.XT_DEMO = (a, p) => {
    if (a === "loginStart") return wait({ ok: true, code: "demo", link: "#" });
    if (a === "loginCheck") return wait(++polls > 1 ? { ok: true, st: "ok", token: "demo" } : { ok: true, st: "wait" });
    if (a === "me") return wait({ ok: true, user, access: { klub: true, tugash: new Date(d(18)).toLocaleDateString("ru-RU") + " 09:00", kurslar: ["*"] }, tariflar: T, bot: "xusniddintech_kabinet_bot", karta: "8600 •••• •••• 9012 · Xusniddin S.",
      kurslar: S.kurslar.map(k => ({ id: k.id, nom: k.nom, tavsif: k.tavsif, ochiq: true, darslar: S.darslar.filter(x => x.kurs_id === k.id).map(x => ({ id: x.id, nom: x.nom, daqiqa: x.daqiqa, bepul: x.bepul, ochiq: true, youtube: x.youtube, vazifa: x.vazifa, tugadi: S.progress.includes(x.id) })) })),
      topshiriqlar: S.tops, efirlar: S.efirlar });
    if (a === "done") { S.progress.push(p.dars); return wait({ ok: true }); }
    if (a === "submit") { const t = { id: "t" + Date.now(), sana: new Date().toISOString(), tg_id: "1", ism: user.ism, dars_id: p.dars, javob: p.javob, holat: "Tekshirilmoqda", baho: "", izoh: "" }; S.tops.push(t); return wait({ ok: true, t }); }
    if (a === "adm") return wait({ ok: true, arizalar: S.arizalar, users: S.users, obunalar: S.obunalar, tolovlar: S.tolovlar, kurslar: S.kurslar, darslar: S.darslar, topshiriqlar: S.tops, efirlar: S.efirlar, tariflar: T });
    if (a === "payDecide") { const x = S.tolovlar.find(t => t.id === p.id); if (x) x.holat = p.ok ? "Tasdiqlandi" : "Rad etildi"; return wait({ ok: true }); }
    if (a === "chek") return wait({ ok: false });
    if (a === "grade") { const x = S.tops.find(t => t.id === p.id); Object.assign(x, { holat: "Baholandi", baho: p.baho, izoh: p.izoh }); return wait({ ok: true }); }
    if (a === "broadcast") return wait({ ok: true, n: 3 });
    return wait({ ok: true });
  };
})();
