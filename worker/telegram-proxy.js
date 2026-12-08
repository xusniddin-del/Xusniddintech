/**
 * Cloudflare Worker — Telegram ↔ Google Apps Script ko'prigi.
 * Nega kerak: Apps Script Telegram'ga 302 qaytaradi, Telegram buni xato deb biladi va xabarlar tiqilib qoladi.
 * Worker Telegram'ga darhol 200 "ok" qaytaradi va xabarni orqada Apps Script'ga uzatadi.
 *
 * O'RNATISH:
 * 1. dash.cloudflare.com → ro'yxatdan o'ting (bepul) → Workers & Pages → Create → Create Worker
 *    nomi: xt-bot → Deploy → Edit code → shu faylni to'liq qo'ying → Deploy.
 * 2. Worker → Settings → Variables and Secrets → Add:
 *      GAS_URL = Apps Script /exec manzili          (Type: Text)
 *      SECRET  = WH_SECRET bilan bir xil maxfiy so'z (Type: Secret)
 *    → Deploy.
 * 3. Worker manzilini (https://xt-bot.<nom>.workers.dev) Apps Script Script Properties ga WORKER_URL deb,
 *    maxfiy so'zni WH_SECRET deb qo'shing → setWebhook ni Run qiling.
 */
export default {
  async fetch(req, env, ctx) {
    if (req.method !== "POST") return new Response("XT bot proxy ishlayapti");
    if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.SECRET) return new Response("forbidden", { status: 403 });
    const body = await req.text();
    ctx.waitUntil(fetch(env.GAS_URL + "?k=" + encodeURIComponent(env.SECRET), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      redirect: "manual"
    }));
    return new Response("ok");
  }
};
