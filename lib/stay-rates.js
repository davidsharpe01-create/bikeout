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

export function inferAccommodationType(name) {
  if (/\b(hostel|bunkhouse)\b/i.test(name)) return "Hostel";
  if (/\b(campsite|campground|camping)\b/i.test(name)) return "Campsite";
  if (/\b(hotel|premier inn|holiday inn|travelodge|ibis)\b/i.test(name)) return "Hotel";
  if (/\b(inn|innkeeper|pub)\b/i.test(name)) return "Inn";
  if (/\b(apartments?|cottages?|self-catering)\b/i.test(name)) return "Self-catering";
  if (/\b(guesthouse|guest house|bed and breakfast|b&b)\b/i.test(name)) return "Guesthouse / B&B";
  return "Other accommodation";
}
