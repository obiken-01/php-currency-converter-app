import { afterEach, describe, expect, it, vi } from "vitest";
import { itemText, loadShoppingList } from "./shoppingList";

afterEach(() => vi.unstubAllGlobals());

describe("shopping list", () => {
  it.each([
    [{ name: "Rice", quantity: 5, unit: "kg" }, "Rice, 5 kg"],
    [{ name: "Eggs", quantity: 2, unit: null }, "Eggs, 2"],
    [{ name: " Coffee ", quantity: 1, unit: null }, "Coffee"],
  ])("reads %o", (item, text) => expect(itemText(item)).toBe(text));

  it.each(["{oops", "null", '{"a":1}'])("survives stored %s", (stored) => {
    vi.stubGlobal("localStorage", { getItem: () => stored });
    expect(loadShoppingList()).toEqual([]);
  });
});
