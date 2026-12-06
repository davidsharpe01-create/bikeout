export const budgetPence = 35000;
const DAY = 86400000;
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const priceFormat = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

export function checkIsCurrent(checked, now = new Date()) {
  if (!checked) return false;
  const today = Date.parse(now.toISOString().slice(0, 10));
  const age = today - Date.parse(checked);
  return age >= 0 && age <= 7 * DAY;
}

export function displayDate(checked) {
  return dateFormat.format(new Date(checked));
}

export function displayPrice(pence) {
  return priceFormat.format(pence / 100);
}

export const stayAreas = ["peak-district", "sheffield", "chesterfield"];

export function bookingUrl(value) {
  if (typeof value !== "string" || value.length > 1000) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
