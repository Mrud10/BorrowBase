export function status(equipment) {
  if (equipment.busy) return "On loan";
  return equipment.condition === "Needs repair" ? "Needs repair" : "Available";
}

function cell(value) {
  // Preserve quotes and prevent spreadsheet apps interpreting a name as a formula.
  const text = /^\s*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function inventoryCsv(items) {
  const rows = items.map((item) => [
    item.assetId,
    item.name,
    item.category,
    item.condition,
    status(item),
  ]);
  rows.unshift(["Asset ID", "Equipment", "Category", "Condition", "Status"]);
  return rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function downloadInventory(items) {
  const file = new Blob(["\uFEFF", inventoryCsv(items)], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "borrowbase-inventory.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
