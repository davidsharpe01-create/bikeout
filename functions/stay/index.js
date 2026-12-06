import { bookingUrl, budgetPence, checkIsCurrent, displayDate, displayPrice, stayAreas } from "../../lib/stay-rates.js";

function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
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
  if (!link || rate?.price_pence > budgetPence) return "";
  const name = escapeHtml(row.name);
  const fullAttribute = rate?.status === "sold_out" ? " data-full" : "";
  const priceAttribute = hasPrice(rate) ? ` data-price="${rate.price_pence}"` : "";
  const distance = row.distance_miles;
  const distanceAttribute = distance == null ? "" : ` data-distance="${distance}"`;
  const detail = distance == null ? "Added by a visitor" : `${distance.toFixed(1)} mi · Added by a visitor`;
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
      "SELECT name, status, price_pence, checked, area, booking_url, distance_miles FROM stays ORDER BY name",
    ).all();
    const current = new Map(results.filter(({ checked }) => checkIsCurrent(checked)).map(row => [row.name, row]));
    const rewriter = new HTMLRewriter();
    rewriter.on("[data-stay]", {
      element(row) {
        const rate = current.get(row.getAttribute("data-stay"));
        if (!rate) return;
        if (rate.price_pence > budgetPence) {
          row.remove();
          return;
        }
        if (rate.status === "sold_out") {
          row.setAttribute("data-full", "");
          row.removeAttribute("data-price");
        }
        if (hasPrice(rate)) {
          row.setAttribute("data-priced", "");
          row.setAttribute("data-price", String(rate.price_pence));
        }
      },
    });
    rewriter.on("[data-stay-status]", {
      element(status) {
        const rate = current.get(status.getAttribute("data-stay-status"));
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
