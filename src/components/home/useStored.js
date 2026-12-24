import { useEffect, useState } from "react";

/** Something kept in localStorage, read again when another tab changes it. */
export default function useStored(key, load) {
  const [value, setValue] = useState(load);
  useEffect(() => {
    const refresh = (e) => e.key === key && setValue(load());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [key, load]);
  return [value, setValue];
}
