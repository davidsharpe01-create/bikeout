import { budgetPence, checkIsCurrent, displayDate, displayPrice } from "../../lib/stay-rates.js";

export async function onRequestGet({ next, env }) {
  const response = await next();
  if (!response.ok || !response.headers.get("Content-Type")?.includes("text/html") || !env.STAY_RATES) {
    return response;
  }

  try {
    const { results } = await env.STAY_RATES.prepare(
      "SELECT name, status, price_pence, checked FROM stays WHERE status <> 'unknown'",
    ).all();
    const current = new Map(results.filter(({ checked }) => checkIsCurrent(checked)).map(row => [row.name, row]));
    const rewriter = new HTMLRewriter();
    rewriter.on("[data-stay]", {
      element(row) {
        const rate = current.get(row.getAttribute("data-stay"));
        if (!rate) return;
        if (rate.status === "sold_out" || rate.price_pence > budgetPence) {
          row.remove();
          return;
        }
        if (rate.price_pence != null) {
          row.setAttribute("data-priced", "");
        }
      },
    });
    rewriter.on("[data-stay-status]", {
      element(status) {
        const rate = current.get(status.getAttribute("data-stay-status"));
        if (rate?.status === "available" && rate.price_pence != null) {
          status.setInnerContent(`${displayPrice(rate.price_pence)} total · Checked ${displayDate(rate.checked)}`);
        }
      },
    });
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
