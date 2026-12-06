const add = document.querySelector("#add");
const edit = document.querySelector("#edit");
const listing = document.querySelector("#listing");
const typeField = document.querySelector("#edit-type");
const editDistance = document.querySelector("#edit-distance");
const availability = document.querySelector("#availability");
const price = document.querySelector("#price");
const checked = document.querySelector("#checked");
const editFeedback = document.querySelector("#edit-feedback");
const today = new Date().toISOString().slice(0, 10);
const records = new Map();

checked.max = today;

async function request(body) {
  const response = await fetch("/stay/rates.json", body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  } : {});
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
  typeField.value = row?.accommodation_type || "";
  editDistance.value = row?.distance_miles ?? "";
  availability.value = row?.status || "unknown";
  price.value = row?.price_pence == null ? "" : (row.price_pence / 100).toFixed(2);
  checked.value = row?.checked || today;
  updateFields();
}

function showOptions(selected) {
  const names = [...records.keys()].sort((a, b) => a.localeCompare(b));
  listing.replaceChildren(...names.map(name => new Option(name, name)));
  if (selected) listing.value = selected;
  listing.disabled = names.length === 0;
  edit.querySelector("button").disabled = listing.disabled;
  showListing();
}

updateFields();
request().then(rows => {
  for (const row of rows) {
    if (!records.has(row.name)) records.set(row.name, row);
  }
  showOptions(listing.value);
}).catch(error => {
  editFeedback.textContent = error.message;
});

add.addEventListener("submit", async event => {
  event.preventDefault();
  const feedback = document.querySelector("#add-feedback");
  const button = add.querySelector("button");
  button.disabled = true;
  try {
    const distance = document.querySelector("#distance");
    const row = await request({
      action: "add",
      name: document.querySelector("#name").value,
      area: document.querySelector("#area").value,
      accommodation_type: document.querySelector("#add-type").value,
      booking_url: document.querySelector("#booking").value,
      distance: distance.value ? distance.valueAsNumber : null,
    });
    records.set(row.name, row);
    add.reset();
    feedback.textContent = `Added ${row.name}. You can record a price or availability below.`;
    showOptions(row.name);
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

listing.addEventListener("change", showListing);
availability.addEventListener("change", () => {
  checked.value = today;
  updateFields();
});
edit.addEventListener("submit", async event => {
  event.preventDefault();
  const button = edit.querySelector("button");
  button.disabled = true;
  listing.disabled = true;
  try {
    const row = await request({
      action: "update",
      name: listing.value,
      status: availability.value,
      accommodation_type: typeField.value,
      distance: editDistance.value ? editDistance.valueAsNumber : null,
      price_pence: !price.disabled && price.value ? Math.round(price.valueAsNumber * 100) : null,
      checked: checked.disabled ? null : checked.value,
    });
    records.set(row.name, row);
    showListing();
    editFeedback.textContent = row.status === "sold_out" ? `Marked ${row.name} as full.` : `Updated ${row.name}.`;
  } catch (error) {
    editFeedback.textContent = error.message;
  } finally {
    button.disabled = false;
    listing.disabled = false;
  }
});
