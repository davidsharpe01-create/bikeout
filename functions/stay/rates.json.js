import { bookingUrl, inferAccommodationType, stayAreas } from "../../lib/stay-rates.js";

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function onRequest({ request, env }) {
  if (!env.STAY_RATES) return json({ error: "Accommodation updates are temporarily unavailable." }, 503);
  try {
    if (request.method === "GET") {
      const { results } = await env.STAY_RATES.prepare(
        "SELECT name, status, price_pence, checked, accommodation_type, distance_miles FROM stays ORDER BY name",
      ).all();
      return json(results);
    }
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const origin = request.headers.get("Origin");
    if (origin && origin !== new URL(request.url).origin) return json({ error: "Use the BikeOut form." }, 403);
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") {
      return json({ error: "Use the BikeOut form." }, 415);
    }
    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "Enter a valid listing." }, 400);
    }
    const name = typeof data?.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
    if (!name || name.length > 120) return json({ error: "Enter a property name of up to 120 characters." }, 400);

    const type = typeof data.accommodation_type === "string" ? data.accommodation_type.trim() : "";
    if (type.length > 50) return json({ error: "Enter an accommodation type of up to 50 characters." }, 400);

    const distance = data.distance ?? null;
    if (distance !== null && (!Number.isFinite(distance) || distance < 0 || distance > 30)) {
      return json({ error: "Enter a distance from 0 to 30 miles, or leave it blank." }, 400);
    }

    if (data.action === "add") {
      const link = bookingUrl(data.booking_url);
      if (!stayAreas.includes(data.area) || !link) {
        return json({ error: "Choose an area and enter a valid HTTPS booking link." }, 400);
      }
      const added = await env.STAY_RATES.prepare(
        `INSERT INTO stays (name, area, booking_url, distance_miles, accommodation_type)
         SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM stays WHERE name = ? COLLATE NOCASE)
         RETURNING name, status, price_pence, checked, accommodation_type, distance_miles`,
      ).bind(name, data.area, link, distance, type || inferAccommodationType(name), name).first();
      if (!added) return json({ error: "That accommodation is already listed. Use the update form below." }, 409);
      return json(added, 201);
    }

    const { status, price_pence: price, checked } = data;
    const date = new Date(typeof checked === "string" ? checked : "");
    const today = new Date().toISOString().slice(0, 10);
    const validDate = Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === checked && checked <= today;
    if (
      data.action !== "update" ||
      !["unknown", "available", "sold_out"].includes(status) ||
      (status !== "unknown" && !validDate) ||
      (price !== null && (status !== "available" || !Number.isSafeInteger(price) || price < 1 || price > 10000000))
    ) {
      return json({ error: "Check the listing, availability, price and date." }, 400);
    }
    const saved = await env.STAY_RATES.prepare(
      `UPDATE stays SET status = ?, price_pence = ?, checked = ?,
       distance_miles = CASE WHEN ? THEN ? ELSE distance_miles END,
       accommodation_type = COALESCE(?, NULLIF(TRIM(accommodation_type), ''), ?)
       WHERE name = ? RETURNING name, status, price_pence, checked, accommodation_type, distance_miles`,
    ).bind(status, price, status === "unknown" ? null : checked,
      Object.hasOwn(data, "distance") ? 1 : 0, distance, type || null, inferAccommodationType(name), name).first();
    if (!saved) return json({ error: "Listing not found." }, 404);
    return json(saved);
  } catch (error) {
    console.error("BikeOut accommodation update failed", error);
    return json({ error: "Accommodation updates are temporarily unavailable." }, 503);
  }
}
