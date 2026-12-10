import api from "../../services/API/Api/api";

/**
 * Merge DB-stored customers/suppliers into a base hardcoded list ({ v, l, type? }).
 * Keeps "Others" / "Other" pinned at the bottom and deduplicates case-insensitively.
 */
export function mergeDropdownList(baseList = [], dbItems = [], typeFilter = null) {
  const seen = new Set();
  const regular = [];
  const others = [];

  const pushItem = (item) => {
    const label = String(item?.l || item?.name || item?.v || "").trim();
    if (!label) return;
    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const entry = { v: label, l: label, type: item?.type || typeFilter || "customer" };
    if (key === "others" || key === "other") others.push(entry);
    else regular.push(entry);
  };

  for (const item of baseList) pushItem(item);
  for (const item of dbItems) {
    if (typeFilter && item.type && item.type !== typeFilter) continue;
    pushItem(item);
  }

  regular.sort((a, b) => a.l.localeCompare(b.l));
  return [...regular, ...others];
}

export async function fetchCustomCustomers() {
  try {
    const { data } = await api.get("/customers");
    return data?.customers || [];
  } catch {
    return [];
  }
}
