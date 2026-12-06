import { bookingUrl, checkIsCurrent, displayDate, displayPrice, inferAccommodationType, stayAreas } from "../../lib/stay-rates.js";

function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
}

function hasPrice(rate) {
  return rate?.status === "available" && rate.price_pence != null;
}

function listingStatus(rate) {
  if (rate?.status === "sold_out") return `Full · Checked ${displayDate(rate.checked)}`;
  if (!hasPrice(rate)) return "Check price and availability";
  return `${displayPrice(rate.price_pence)} total · Checked ${displayDate(rate.checked)}`;
}

function contributedRow(row, rate) {
  const link = bookingUrl(row.booking_url);
  if (!link) return "";
  const name = escapeHtml(row.name);
  const fullAttribute = rate?.status === "sold_out" ? " data-full" : "";
  const priceAttribute = hasPrice(rate) ? ` data-price="${rate.price_pence}"` : "";
  const distance = row.distance_miles;
  const distanceAttribute = distance == null ? "" : ` data-distance="${distance}"`;
  const type = escapeHtml(row.accommodation_type?.trim() || inferAccommodationType(row.name));
  const detail = distance == null ? type : `${type} · ${distance.toFixed(1)} mi`;
  return `<li class="stay-card"${fullAttribute}${priceAttribute}${distanceAttribute}>
    <div><h3>${name}</h3><p class="stay-meta">${detail}</p></div>
    <div><p class="stay-status">${listingStatus(rate)}</p></div>
    <a class="stay-book" href="${escapeHtml(link)}" rel="ugc noreferrer" aria-label="Book ${name}">Book</a>
  </li>`;
}

export async function onRequestGet({ next, env }) {
  const response = await next();
  if (!response.ok || !response.headers.get("Content-Type")?.includes("text/html") || !env.STAY_RATES) {
    return response;
  }

  try {
    const { results } = await env.STAY_RATES.prepare(
      "SELECT name, status, price_pence, checked, area, booking_url, distance_miles, accommodation_type FROM stays ORDER BY name",
    ).all();
    const current = new Map(results.filter(({ checked }) => checkIsCurrent(checked)).map(row => [row.name, row]));
    // HTMLRewriter exposes the escaped attribute values written by the Python renderer.
    const staticRows = new Map(results.map(row => [escapeHtml(row.name), row]));
    const staticRates = new Map([...current].map(([name, row]) => [escapeHtml(name), row]));
    const rewriter = new HTMLRewriter();
    rewriter.on("[data-stay-type]", {
      element(label) {
        const type = staticRows.get(label.getAttribute("data-stay-type"))?.accommodation_type?.trim();
        if (type) label.setInnerContent(type);
      },
    });
    rewriter.on("[data-stay-distance]", {
      element(label) {
        const stay = staticRows.get(label.getAttribute("data-stay-distance"));
        if (!stay) return;
        const distance = stay.distance_miles;
        label.setInnerContent(distance == null ? "" : ` · ${distance.toFixed(1)} mi`);
      },
    });
    rewriter.on("[data-stay]", {
      element(row) {
        const key = row.getAttribute("data-stay");
        const stay = staticRows.get(key);
        if (stay?.distance_miles != null) row.setAttribute("data-distance", String(stay.distance_miles));
        else if (stay) row.removeAttribute("data-distance");
        const rate = staticRates.get(key);
        if (!rate) return;
        if (rate.status === "sold_out") {
          row.setAttribute("data-full", "");
          row.removeAttribute("data-price");
        }
        if (hasPrice(rate)) {
          row.setAttribute("data-price", String(rate.price_pence));
        }
      },
    });
    rewriter.on("[data-stay-status]", {
      element(status) {
        const rate = staticRates.get(status.getAttribute("data-stay-status"));
        if (rate) status.setInnerContent(listingStatus(rate));
      },
    });
    for (const area of stayAreas) {
      const rows = results.filter(row => row.area === area)
        .map(row => contributedRow(row, current.get(row.name))).join("");
      if (rows) {
        rewriter.on(`#${area} .stay-cards`, {
          element(list) {
            list.append(rows, { html: true });
          },
        });
      }
    }
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");
    headers.delete("ETag");
    headers.delete("Content-Length");
    return rewriter.transform(new Response(response.body, { status: response.status, headers }));
  } catch (error) {
    console.error("BikeOut rate lookup failed", error);
    return response;
  }
}
