/**
 * Xusniddin Tech — saytdagi arizalarni qabul qiladi:
 * 1) Google Sheets'ga yozadi ("Arizalar" varag'i)
 * 2) @Xusniddintech_bot orqali adminlarga Telegram xabar yuboradi
 *
 * O'RNATISH (bir marta, 5 daqiqa):
 * 1. sheets.new — yangi jadval oching. Kengaytmalar → Apps Script.
 * 2. Shu faylni to'liq nusxalab qo'ying va saqlang.
 * 3. Loyiha sozlamalari (⚙) → Script Properties → quyidagilarni qo'shing:
 *      BOT_TOKEN   = BotFather bergan token
 *      ADMIN_IDS   = arizalar boradigan Telegram ID'lar, vergul bilan (masalan: 123456789,987654321)
 *    ID'ni bilish uchun @userinfobot ga /start yozing. Har bir admin avval botga /start bosgan bo'lishi kerak.
 * 4. Deploy → New deployment → turi: Web app
 *      Execute as: Me   |   Who has access: Anyone
 * 5. Berilgan "Web app URL" ni sayt fayli app.js ichidagi CONFIG.APPS_SCRIPT_URL ga qo'ying.
 *
 * Token faqat shu yerda saqlanadi — saytda ko'rinmaydi.
 */

const SHEET_NAME = "Arizalar";
const COLUMNS = ["Sana", "Ism", "Telefon", "Yosh", "Format", "Kurs", "Vaqt", "Ota-ona telefoni", "Sahifa", "Holat"];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents || "{}");
    const clean = v => String(v == null ? "" : v).replace(/[<>]/g, "").slice(0, 200);

    // oddiy tekshiruv: bo'sh yoki soxta so'rovlarni o'tkazmaymiz
    const phone = clean(d.telefon).replace(/[^\d+]/g, "");
    if (clean(d.ism).length < 2 || !/^\+998\d{9}$/.test(phone)) return out({ ok: false });

    const row = [
      new Date(), clean(d.ism), phone, clean(d.yosh), clean(d.format),
      clean(d.kurs), clean(d.vaqt), clean(d.ota_ona), clean(d.sahifa), "Yangi"
    ];
    sheet().appendRow(row);
    notify(row);
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false });
  }
}

function sheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(COLUMNS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLUMNS.length).setFontWeight("bold");
  }
  return sh;
}

function notify(r) {
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty("BOT_TOKEN");
  const ids = (p.getProperty("ADMIN_IDS") || "").split(",").map(s => s.trim()).filter(String);
  if (!token || !ids.length) return;

  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = [
    "🆕 <b>Yangi ariza</b>",
    "",
    "👤 " + esc(r[1]) + " (" + esc(r[3]) + " yosh)",
    "📞 " + esc(r[2]),
    "🎓 " + esc(r[5]),
    "📍 " + (r[4] === "onlayn" ? "Onlayn" : "Oflayn · Marg'ilon") + (r[6] ? " · " + esc(r[6]) : ""),
    r[7] ? "👨‍👩‍👦 Ota-ona: " + esc(r[7]) : ""
  ].filter(Boolean).join("\n");

  ids.forEach(id => {
    UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "post",
      contentType: "application/json",
      muteHttpExceptions: true,
      payload: JSON.stringify({ chat_id: id, text: lines, parse_mode: "HTML" })
    });
  });
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Sinov: Apps Script muharririda shu funksiyani ishga tushiring — jadvalga qator va botga xabar kelishi kerak. */
function test() {
  doPost({ postData: { contents: JSON.stringify({ ism: "Sinov Sinovov", telefon: "+998901234567", yosh: 20, format: "onlayn", kurs: "Klub", sahifa: "/test" }) } });
}
