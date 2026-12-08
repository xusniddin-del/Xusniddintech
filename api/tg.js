/**
 * Vercel Edge Function — Telegram ↔ Google Apps Script ko'prigi (Cloudflare Worker o'rniga).
 * Manzil: https://<loyiha>.vercel.app/api/tg
 * Vercel → Settings → Environment Variables: GAS_URL (Apps Script /exec), SECRET (WH_SECRET bilan bir xil, Sensitive).
 */
export const config = { runtime: "edge" };

export default async function handler(req) {
  if (req.method !== "POST") return new Response("XT bot proxy ishlayapti");
  if (req.headers.get("x-telegram-bot-api-secret-token") !== process.env.SECRET) return new Response("forbidden", { status: 403 });
  const body = await req.text();
  try {
    await fetch(process.env.GAS_URL + "?k=" + encodeURIComponent(process.env.SECRET), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      redirect: "manual"
    });
  } catch (e) {}
  return new Response("ok");
}
