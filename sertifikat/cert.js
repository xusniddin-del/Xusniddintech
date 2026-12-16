/* Sertifikatni brauzerda A4 albom PDF qilib yig'adi: window.XTCert.download({id, ism, kurs, sana}) */
(function () {
  const W = 2480, H = 1754, BASE = (document.currentScript && document.currentScript.src || "").replace(/sertifikat\/cert\.js.*$/, "");
  const img = src => new Promise(res => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  function wrap(ctx, text, maxW) { const w = text.split(" "), lines = []; let l = ""; w.forEach(x => { const t = l ? l + " " + x : x; if (ctx.measureText(t).width > maxW && l) { lines.push(l); l = x; } else l = t; }); if (l) lines.push(l); return lines; }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  let fontsOk = null;
  function loadFonts() {
    if (fontsOk) return fontsOk;
    const R = { latin: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" };
    const jobs = []; ["400", "500", "700", "800"].forEach(w => Object.keys(R).forEach(sub => { const f = new FontFace("XTOnest", "url(" + BASE + "fonts/onest-" + sub + "-" + w + "-normal.woff2) format('woff2')", { weight: w, unicodeRange: R[sub] }); jobs.push(f.load().then(x => document.fonts.add(x)).catch(() => {})); }));
    return fontsOk = Promise.all(jobs);
  }
  async function render(c) {
    await loadFonts();
    const [bg, s1, s2, st] = await Promise.all([img(BASE + "img/sert-a4-bg.jpg"), img(BASE + "img/imzo-xusniddin.png"), img(BASE + "img/imzo-salomat.png"), img(BASE + "img/pechat.png")]);
    if (!bg) throw new Error("fon");
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d");
    x.drawImage(bg, 0, 0, W, H); x.textBaseline = "top";
    /* Ism */
    let size = 100; x.font = "800 " + size + "px XTOnest, Onest, Arial, sans-serif"; while (x.measureText(c.ism).width > 1500 && size > 50) { size -= 4; x.font = "800 " + size + "px XTOnest, Onest, Arial, sans-serif"; }
    x.fillStyle = "#151515"; x.fillText(c.ism, 116, 736);
    /* Kurs jumlasi: kurs nomi qalin, "Xusniddin Tech" to'q sariq */
    const A = c.kurs, B = " kursini muvaffaqiyatli tamomlagani uchun ", C = "Xusniddin Tech", D = " sertifikatni topshirdi.";
    const parts = []; const push = (t, f, col) => (t.match(/\S+\s*/g) || []).forEach(w => parts.push({ t: w, f, col }));
    push(A + " ", "800", "#151515"); push(B.trim() + " ", "400", "#3b3935"); push(C + " ", "800", "#e2480f"); push(D.trim(), "400", "#3b3935");
    let px = 121, py = 905; const lh = 66, maxX = 1560;
    parts.forEach(p => { x.font = p.f + " 46px XTOnest, Onest, Arial, sans-serif"; const w = x.measureText(p.t).width; if (px + w > maxX + 20 && px > 121) { px = 121; py += lh; } x.fillStyle = p.col; x.fillText(p.t, px, py); px += w; });
    /* Imzolar */
    const fit = (im, w, left, bottom) => { if (!im) return; const h = w * im.height / im.width; x.drawImage(im, left, bottom - h, w, h); };
    fit(s1, 300, 150, 1472); fit(s2, 330, 1128, 1472);
    x.fillStyle = "#151515"; x.font = "700 33px XTOnest, Onest, Arial, sans-serif"; x.fillText("Xusniddin Sharofiddinov", 121, 1504); x.fillText("Salomatxon Toshmurotova", 1100, 1504);
    x.fillStyle = "#6b6964"; x.font = "400 29px XTOnest, Onest, Arial, sans-serif"; x.fillText("Asoschi, bosh mentor", 121, 1552); x.fillText("Mentor", 1100, 1552);
    /* Muhr: ikki imzo o'rtasida, ~4 sm */
    if (st) { const s = 334; x.save(); x.translate(845, 1370); x.rotate(-8 * Math.PI / 180); x.globalAlpha = .9; x.drawImage(st, -s / 2, -s / 2 * st.height / st.width, s, s * st.height / st.width); x.restore(); }
    /* O'ng panel */
    x.fillStyle = "#fff"; rr(x, 1790, 48, 268, 66, 33); x.fill(); x.lineWidth = 3; x.strokeStyle = "#151515"; x.stroke();
    x.fillStyle = "#151515"; x.font = "500 33px XTOnest, Onest, Arial, sans-serif"; x.textAlign = "center"; x.fillText(c.sana, 1790 + 134, 48 + 14); x.textAlign = "left";
    x.fillStyle = "#fff"; x.font = "700 28px XTOnest, Onest, Arial, sans-serif";
    const url = location.origin + "/sertifikat/?id=" + encodeURIComponent(c.id);
    let ty = 142; wrap(x, "Haqiqiyligini QR kod orqali tekshirish mumkin", 440).concat(wrap(x, "Tasdiqlash kodi: " + c.id, 440)).forEach(l => { x.fillText(l, 1790, ty); ty += 38; });
    x.fillStyle = "#fff"; rr(x, 2256, 48, 176, 176, 22); x.fill();
    const q = qrcode(0, "M"); q.addData(url); q.make(); const n = q.getModuleCount(), cell = 148 / n;
    x.fillStyle = "#151515"; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(2256 + 14 + k * cell, 48 + 14 + r * cell, cell + .6, cell + .6);
    return cv;
  }
  async function download(c) {
    const cv = await render(c), { jsPDF } = window.jspdf, pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    pdf.addImage(cv.toDataURL("image/jpeg", .92), "JPEG", 0, 0, 297, 210, undefined, "FAST");
    pdf.save("Sertifikat-" + c.id + ".pdf");
  }
  window.XTCert = { download, render };
})();
