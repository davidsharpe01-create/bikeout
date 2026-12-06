const unlock = document.querySelector("#unlock");
const edit = document.querySelector("#edit");
const keyField = document.querySelector("#key");
const listing = document.querySelector("#listing");
const availability = document.querySelector("#availability");
const price = document.querySelector("#price");
const checked = document.querySelector("#checked");
const feedback = document.querySelector("#feedback");
const today = new Date().toISOString().slice(0, 10);
let key;
let records;

checked.max = today;

async function request(method, body) {
  const response = await fetch("/stay/rates.json", {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function updateFields() {
  price.disabled = availability.value !== "available";
  checked.disabled = availability.value === "unknown";
  checked.required = !checked.disabled;
}

function showListing() {
  const row = records.get(listing.value);
  availability.value = row.status;
  price.value = row.price_pence == null ? "" : (row.price_pence / 100).toFixed(2);
  checked.value = row.checked || today;
  updateFields();
}

unlock.addEventListener("submit", async event => {
  event.preventDefault();
  const button = unlock.querySelector("button");
  button.disabled = true;
  key = keyField.value.trim();
  try {
    const rows = await request("GET");
    records = new Map(rows.map(row => [row.name, row]));
    listing.replaceChildren(...rows.map(row => new Option(row.name, row.name)));
    showListing();
    keyField.value = "";
    unlock.hidden = true;
    edit.hidden = false;
    listing.focus();
    feedback.textContent = "";
  } catch (error) {
    key = undefined;
    feedback.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

listing.addEventListener("change", showListing);
availability.addEventListener("change", updateFields);
edit.addEventListener("submit", async event => {
  event.preventDefault();
  const button = edit.querySelector("button");
  const data = {
    name: listing.value,
    status: availability.value,
    price_pence: !price.disabled && price.value ? Math.round(price.valueAsNumber * 100) : null,
    checked: checked.disabled ? null : checked.value,
  };
  button.disabled = true;
  try {
    await request("POST", data);
    records.set(data.name, data);
    feedback.textContent = `Saved ${data.name}.`;
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
