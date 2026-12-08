/* Xusniddin Tech — umumiy skript */
const CONFIG = {
  // Google Apps Script "Web app" manzili (apps-script/Code.gs ni joylagandan keyin shu yerga qo'ying)
  APPS_SCRIPT_URL: "",
  BOT: "Xusniddintech_bot"
};

const COURSES = {
  oflayn: [
    { id: "ks", t: "Kompyuter savodxonligi — 350 000 so'm/oy" },
    { id: "kids", t: "Kids program (bolalar) — 400 000 so'm/oy" },
    { id: "pv-katta", t: "Prompt injiniring va Vibe coding (kattalar) — 600 000 so'm/oy" },
    { id: "pv-kichik", t: "Prompt injiniring va Vibe coding (12–15 yosh) — 400 000 so'm/oy" }
  ],
  onlayn: [
    { id: "klub", t: "Klub — barcha kurslar + efirlar (99 000 so'm/oy)" },
    { id: "on-ks", t: "Kompyuter savodxonligi — 699 000 so'm" },
    { id: "on-prompt", t: "Prompt injiniring — 699 000 so'm" },
    { id: "on-vibe", t: "Vibe coding — 699 000 so'm" }
  ]
};
const SLOTS = ["08:00–10:00", "10:00–12:00", "13:00–15:00", "15:00–17:00"];

{
  const root = document.documentElement;
  try { const s = localStorage.getItem("xt-theme"); if (s) root.dataset.theme = s; } catch (e) {}
  const tBtn = document.getElementById("theme");
  if (tBtn) tBtn.addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try { localStorage.setItem("xt-theme", next); } catch (e) {}
  });

  const burger = document.getElementById("burger");
  const menu = document.getElementById("menu");
  if (burger && menu) {
    burger.addEventListener("click", () => {
      const o = menu.classList.toggle("open");
      burger.setAttribute("aria-expanded", o);
    });
    menu.addEventListener("click", e => { if (e.target.tagName === "A") menu.classList.remove("open"); });
  }

  /* gorizontal galereya tugmalari */
  for (const g of document.querySelectorAll("[data-rail]")) {
    const rail = g.querySelector(".rail");
    const step = d => rail.scrollBy({ left: d * rail.clientWidth * 0.8, behavior: "smooth" });
    g.querySelector("[data-prev]")?.addEventListener("click", () => step(-1));
    g.querySelector("[data-next]")?.addEventListener("click", () => step(1));
    rail.addEventListener("keydown", e => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });
  }

  /* kurs tablari */
  for (const t of document.querySelectorAll("[data-tabs]")) {
    const btns = t.querySelectorAll("[data-tab]");
    btns.forEach(b => b.addEventListener("click", () => {
      btns.forEach(x => x.setAttribute("aria-pressed", x === b));
      for (const p of t.querySelectorAll("[data-panel]")) p.hidden = p.dataset.panel !== b.dataset.tab;
    }));
  }


  /* 2 daqiqalik test: qaysi kurs mos? */
  const openers = document.querySelectorAll("[data-quiz]");
  if (openers.length) {
    const Q = [
      { q: "Maqsadingiz nima?", k: "goal", o: [["ks", "Kompyuterni ishonchli ishlatish"], ["prompt", "AI bilan ishni tezlashtirish"], ["vibe", "Sayt, bot yoki ilova qurish"], ["all", "Hammasini o'rganmoqchiman"]] },
      { q: "Qayerda o'qimoqchisiz?", k: "fmt", o: [["oflayn", "Marg'ilonda, markazda"], ["onlayn", "Onlayn, o'z vaqtimda"]] },
      { q: "Yoshingiz?", k: "age", o: [["kid", "15 yoshgacha"], ["adult", "15 va undan katta"]] }
    ];
    const R = {
      ks: ["Kompyuter savodxonligi", "Noldan boshlash uchun eng to'g'ri qadam."],
      kids: ["Kids program", "Bolalar uchun Marg'ilondagi markazimizda."],
      "pv-katta": ["Prompt injiniring va Vibe coding", "Markazda jonli darslar, haftada 3 kun."],
      "pv-kichik": ["Prompt injiniring va Vibe coding (12–15 yosh)", "Bolalar guruhi, markazda jonli darslar."],
      "on-ks": ["Kompyuter savodxonligi — onlayn", "Video darslar, o'z vaqtingizda."],
      "on-prompt": ["Prompt injiniring — onlayn", "AI'ga to'g'ri vazifa berishni o'rganasiz."],
      "on-vibe": ["Vibe coding — onlayn", "Kod yozmasdan sayt va bot qurasiz."],
      klub: ["AI Klub", "Barcha onlayn kurslar va oyiga 4 ta efir — 99 000 so'm/oy."]
    };
    const pick = a => {
      if (a.fmt === "onlayn" && a.age === "kid") return { id: a.goal === "ks" ? "ks" : "pv-kichik", note: "Onlayn kurslar 15 yoshdan. Sizga markazdagi kursni tavsiya qilamiz." };
      if (a.fmt === "oflayn") {
        if (a.goal === "ks") return { id: "ks" };
        if (a.age === "kid") return { id: a.goal === "all" ? "kids" : "pv-kichik" };
        return { id: "pv-katta" };
      }
      return { id: { ks: "on-ks", prompt: "on-prompt", vibe: "on-vibe", all: "klub" }[a.goal] };
    };
    const m = document.createElement("div");
    m.className = "modal"; m.hidden = true; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
    m.innerHTML = '<div class="box"><div class="top"><span class="mono" id="qn"></span><button class="ic" data-x aria-label="Yopish">×</button></div><div class="bar"><i id="qb"></i></div><div id="qc"></div></div>';
    document.body.append(m);
    const qc = m.querySelector("#qc");
    let st = 0, ans = {};
    const close = () => { m.hidden = true; };
    const render = () => {
      m.querySelector("#qb").style.width = ((st) / Q.length * 100) + "%";
      if (st < Q.length) {
        const c = Q[st];
        m.querySelector("#qn").textContent = `SAVOL ${st + 1} / ${Q.length}`;
        qc.innerHTML = `<h3 style="font-size:24px;margin-bottom:16px">${c.q}</h3><div class="opts">${c.o.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join("")}</div>`;
      } else {
        const r = pick(ans), [t, d] = R[r.id];
        m.querySelector("#qn").textContent = "NATIJA";
        qc.innerHTML = `<p class="mut">Sizga mos kurs:</p><h3 style="font-size:28px;margin:6px 0 8px">${t}</h3><p class="mut">${d}</p>${r.note ? `<p class="warn" style="margin-top:12px">${r.note}</p>` : ""}<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px"><a class="btn p" href="?kurs=${r.id}#royxat">Shu kursga yozilish →</a><button class="btn g" data-again>Qaytadan</button></div>`;
      }
    };
    qc.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.again != null) { st = 0; ans = {}; return render(); }
      if (b.dataset.v) { ans[Q[st].k] = b.dataset.v; st++; render(); }
    });
    m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-x]")) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    openers.forEach(o => o.addEventListener("click", e => { e.preventDefault(); st = 0; ans = {}; render(); m.hidden = false; m.querySelector("button").focus(); }));
  }

  /* ro'yxatdan o'tish formasi */
  const f = document.getElementById("reg");
  if (f) {
    const fmtBtns = f.querySelectorAll("[data-fmt]");
    const kurs = f.querySelector("#kurs");
    const vaqtBox = f.querySelector("#vaqtBox");
    const vaqt = f.querySelector("#vaqt");
    const yosh = f.querySelector("#yosh");
    const otaBox = f.querySelector("#otaBox");
    const ageWarn = f.querySelector("#ageWarn");
    const err = f.querySelector("#err");
    let fmt = f.dataset.default || "oflayn";
    const wantK = new URLSearchParams(location.search).get("kurs");
    if (wantK && COURSES.onlayn.some(c => c.id === wantK)) fmt = "onlayn";
    if (wantK && COURSES.oflayn.some(c => c.id === wantK)) fmt = "oflayn";

    vaqt.innerHTML = '<option value="">Tanlang</option>' + SLOTS.map(s => `<option>${s}</option>`).join("");

    const fill = () => {
      fmtBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.fmt === fmt));
      const want = new URLSearchParams(location.search).get("kurs");
      kurs.innerHTML = '<option value="">Kursni tanlang</option>' +
        COURSES[fmt].map(c => `<option value="${c.id}"${c.id === want ? " selected" : ""}>${c.t}</option>`).join("");
      vaqtBox.hidden = fmt !== "oflayn";
      check();
    };
    const check = () => {
      const a = parseInt(yosh.value, 10);
      otaBox.hidden = !(a > 0 && a < 16);
      ageWarn.hidden = !(fmt === "onlayn" && a > 0 && a < 15);
    };
    fmtBtns.forEach(b => b.addEventListener("click", () => { fmt = b.dataset.fmt; fill(); }));
    yosh.addEventListener("input", check);

    for (const p of f.querySelectorAll("input[type=tel]")) {
      p.addEventListener("input", () => {
        let d = p.value.replace(/\D/g, "");
        if (d.startsWith("998")) d = d.slice(3);
        d = d.slice(0, 9);
        const m = d.match(/^(\d{0,2})(\d{0,3})(\d{0,2})(\d{0,2})$/);
        p.value = m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join(" ") : d;
      });
    }

    f.addEventListener("submit", async e => {
      e.preventDefault();
      err.hidden = true;
      const v = id => f.querySelector("#" + id).value.trim();
      const phone = v("tel").replace(/\D/g, "");
      const a = parseInt(v("yosh"), 10);
      let msg = "";
      if (v("ism").length < 2) msg = "Ismingizni yozing.";
      else if (phone.length !== 9) msg = "Telefon raqamni to'liq yozing: 90 123 45 67.";
      else if (!(a >= 6 && a <= 90)) msg = "Yoshingizni yozing.";
      else if (!kurs.value) msg = "Kursni tanlang.";
      else if (fmt === "oflayn" && !vaqt.value) msg = "Dars vaqtini tanlang.";
      else if (fmt === "onlayn" && a < 15) msg = "Onlayn kurslar 15 yoshdan katta o'quvchilar uchun.";
      else if (a < 16 && v("ota").replace(/\D/g, "").length !== 9) msg = "Ota-onangizning telefon raqamini yozing.";
      if (msg) { err.textContent = msg; err.hidden = false; return; }

      const data = {
        ism: v("ism"), telefon: "+998" + phone, yosh: a, format: fmt,
        kurs: kurs.options[kurs.selectedIndex].text + (new URLSearchParams(location.search).get("muddat") && kurs.value === "klub" ? " · " + new URLSearchParams(location.search).get("muddat") + " oy" : ""),
        vaqt: fmt === "oflayn" ? vaqt.value : "",
        ota_ona: a < 16 ? "+998" + v("ota").replace(/\D/g, "") : "",
        sahifa: location.pathname, vaqt_yuborildi: new Date().toLocaleString("uz-UZ")
      };
      const btn = f.querySelector("button[type=submit]");
      btn.disabled = true; btn.textContent = "Yuborilmoqda…";
      let sent = false;
      if (CONFIG.APPS_SCRIPT_URL) {
        try {
          await fetch(CONFIG.APPS_SCRIPT_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(data) });
          sent = true;
        } catch (x) {}
      }
      f.querySelector(".fields").hidden = true;
      const done = f.querySelector(".done");
      done.hidden = false;
      done.querySelector("[data-name]").textContent = data.ism;
      done.querySelector("[data-off]").hidden = sent;
      done.querySelector("a").href = `https://t.me/${CONFIG.BOT}?start=${fmt === "onlayn" ? "onlayn" : "oflayn"}`;
    });
    fill();
  }
}
