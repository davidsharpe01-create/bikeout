const encoder = new TextEncoder();

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

async function authorized(request, expected) {
  const header = request.headers.get("Authorization") || "";
  if (!expected || !header.startsWith("Bearer ") || header.length > 200) return false;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(header.slice(7))));
  const actual = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  return crypto.subtle.timingSafeEqual(encoder.encode(actual), encoder.encode(expected));
}

export async function onRequest({ request, env }) {
  if (!env.STAY_RATES || !env.STAY_EDITOR_KEY_HASH) return json({ error: "Editor unavailable." }, 503);
  if (!(await authorized(request, env.STAY_EDITOR_KEY_HASH))) {
    return json({ error: "Enter a valid editor key." }, 401);
  }
  try {
    if (request.method === "GET") {
      const { results } = await env.STAY_RATES.prepare(
        "SELECT name, status, price_pence, checked FROM stays ORDER BY name",
      ).all();
      return json(results);
    }
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "Enter a valid listing update." }, 400);
    }
    const { name, status, price_pence: price, checked } = data ?? {};
    const date = new Date(typeof checked === "string" ? checked : "");
    const today = new Date().toISOString().slice(0, 10);
    const validDate = Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === checked && checked <= today;
    if (
      typeof name !== "string" || name.length > 150 ||
      !["unknown", "available", "sold_out"].includes(status) ||
      (status !== "unknown" && !validDate) ||
      (price !== null && (status !== "available" || !Number.isSafeInteger(price) || price < 1 || price > 10000000))
    ) {
      return json({ error: "Check the listing, availability, price and date." }, 400);
    }
    const saved = await env.STAY_RATES.prepare(
      "UPDATE stays SET status = ?, price_pence = ?, checked = ? WHERE name = ? RETURNING name",
    ).bind(status, price, status === "unknown" ? null : checked, name).first();
    if (!saved) return json({ error: "Listing not found." }, 404);
    return json({ saved: true });
  } catch (error) {
    console.error("BikeOut rate editor failed", error);
    return json({ error: "The database is temporarily unavailable." }, 503);
  }
}
