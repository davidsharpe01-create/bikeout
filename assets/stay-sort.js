const sort = document.querySelector("#stay-sort");
const sorted = document.querySelector("#stay-sorted");
const groups = [...document.querySelectorAll(".stay-section")].map(section => {
  const list = section.querySelector(".stay-cards");
  return { section, list, rows: [...list.children] };
});
const rows = groups.flatMap(group => group.rows);

function value(row, field) {
  return Number(row.dataset[field] ?? Infinity);
}

function showOrder() {
  const field = sort.value;
  const byArea = field === "area";
  if (byArea) {
    for (const group of groups) group.list.replaceChildren(...group.rows);
  } else {
    const ordered = [...rows].sort((a, b) => value(a, field) - value(b, field));
    sorted.replaceChildren(...ordered);
  }
  for (const group of groups) group.section.hidden = !byArea;
  sorted.hidden = byArea;
}

sort.closest(".stay-sort").hidden = false;
sort.addEventListener("change", showOrder);
document.querySelector(".stay-intro nav").addEventListener("click", event => {
  if (!event.target.closest("a") || sort.value === "area") return;
  sort.value = "area";
  showOrder();
});
showOrder();
