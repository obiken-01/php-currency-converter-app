import { useState } from "react";
import { Typography } from "@mui/material";
import { SHOPPING_STORAGE_KEY } from "../../lib/domainMove";
import { itemText, loadShoppingList, saveShoppingList } from "../shopping/shoppingList";
import HomeTile from "./HomeTile";
import TickList from "./TickList";
import { pickRows } from "./home";
import useStored from "./useStored";

const toRows = (items) =>
  items.filter((i) => i.name?.trim()).map((i) => ({ id: i.id, text: itemText(i), done: Boolean(i.checked) }));

export default function ShoppingTile() {
  const [items, setItems] = useStored(SHOPPING_STORAGE_KEY, loadShoppingList);
  const rows = toRows(items);
  const [picked] = useState(() => pickRows(rows));
  const shown = rows.filter((r) => picked.includes(r.id));
  const left = rows.filter((r) => !r.done).length;

  const toggle = (id) => {
    const next = loadShoppingList().map((i) => (i.id === id ? { ...i, checked: !i.checked, edited: true } : i));
    saveShoppingList(next);
    setItems(next);
  };

  return (
    <HomeTile title="Shopping" to="/shopping">
      <Typography fontSize="1.125rem" fontWeight={700}>
        {left ? `${left} left to buy` : rows.length ? "All bought" : "Nothing to buy"}
      </Typography>
      <TickList rows={shown} onToggle={toggle} />
      {rows.length > shown.length && (
        <Typography variant="caption" color="text.secondary">and {rows.length - shown.length} more on the list</Typography>
      )}
    </HomeTile>
  );
}
