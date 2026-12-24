import { SHOPPING_STORAGE_KEY } from "../../lib/domainMove";

/** The shopping list lives in this browser only. */
export function loadShoppingList() {
  try {
    const items = JSON.parse(localStorage.getItem(SHOPPING_STORAGE_KEY));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export const saveShoppingList = (items) =>
  localStorage.setItem(SHOPPING_STORAGE_KEY, JSON.stringify(items));

/** "Rice, 5 kg", "Eggs, 2" or just "Coffee" when it is one of something. */
export function itemText({ name, quantity, unit }) {
  const amount = unit ? `${quantity} ${unit}` : quantity > 1 ? String(quantity) : "";
  return [name.trim(), amount].filter(Boolean).join(", ");
}
