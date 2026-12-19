// SakuKu API — server perantara foto struk AI.
// Kunci Gemini disimpan sebagai secret Cloudflare (GEMINI_API_KEY),
// tidak pernah dikirim ke browser pengguna.

const ALLOWED_ORIGINS = [
  "https://ahmadrzky.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB base64 kira-kira
const DAILY_LIMIT_PER_IP = 20;

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

// Batas sederhana per IP per hari pakai Cache API (gratis, tanpa database).
async function checkRateLimit(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const key = new Request(`https://sakuku-rate-limit/${day}/${ip}`);
  const cache = caches.default;
  const hit = await cache.match(key);
  const count = hit ? Number(await hit.text()) || 0 : 0;
  if (count >= DAILY_LIMIT_PER_IP) return false;
  await cache.put(
    key,
    new Response(String(count + 1), {
      headers: { "Cache-Control": "max-age=86400" },
    }),
  );
  return true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(origin) });
    }
    const url = new URL(request.url);
    if (url.pathname === "/") {
      return json({ ok: true, service: "sakuku-api" }, 200, origin);
    }
    if (url.pathname !== "/struk" || request.method !== "POST") {
      return json({ error: "tidak ditemukan" }, 404, origin);
    }
    // Browser selalu mengirim Origin pada POST fetch; tolak asal lain.
    // (Kalau nanti SakuKu pindah domain sendiri, tambahkan domainnya ke
    // ALLOWED_ORIGINS di atas.)
    if (!ALLOWED_ORIGINS.includes(origin)) {
      return json({ error: "asal tidak diizinkan" }, 403, origin);
    }
    if (!env.GEMINI_API_KEY) {
      return json({ error: "kunci API belum dipasang di server" }, 500, origin);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "data tidak terbaca" }, 400, origin);
    }
    const { image, mime } = body || {};
    if (!image || typeof image !== "string") {
      return json({ error: "foto struk kosong" }, 400, origin);
    }
    if (image.length > MAX_IMAGE_BYTES * 1.4) {
      return json({ error: "foto terlalu besar, maksimal 4 MB" }, 413, origin);
    }
    // Batas harian dihitung hanya untuk foto valid yang benar-benar
    // diteruskan ke AI, bukan untuk permintaan kosong/rusak.
    if (!(await checkRateLimit(request))) {
      return json(
        { error: "Batas baca struk hari ini habis, coba lagi besok." },
        429,
        origin,
      );
    }

    const prompt =
      "Baca struk belanja ini. Balas HANYA JSON tanpa markdown: " +
      '{"total": angka total bayar dalam rupiah tanpa titik, ' +
      '"toko": "nama toko atau kosong", ' +
      '"kategori": "salah satu dari Makan, Transport, Belanja, Tagihan, Hiburan, Kesehatan, Lain-lain"}';

    const resp = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mime || "image/jpeg", data: image } },
              ],
            },
          ],
        }),
      },
    );
    if (!resp.ok) {
      return json({ error: "AI lagi sibuk, coba lagi sebentar" }, 502, origin);
    }
    const data = await resp.json();
    const text = (data.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "")
      .join("");
    try {
      const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
      return json(
        {
          total: Number(parsed.total) || 0,
          toko: String(parsed.toko || ""),
          kategori: String(parsed.kategori || "Belanja"),
        },
        200,
        origin,
      );
    } catch {
      return json({ error: "struk tidak terbaca, foto yang lebih jelas ya" }, 422, origin);
    }
  },
};
