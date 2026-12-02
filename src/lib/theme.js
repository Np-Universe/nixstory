import { useEffect, useState } from "react";

const KEY = "nix_dark";

// Mode gelap: class `dark-theme` di <html>, dipakai variant `dark:` (index.css).
export function useDark() {
  const [dark, setDark] = useState(() => localStorage.getItem(KEY) === "1");

  useEffect(() => {
    document.documentElement.classList.toggle("dark-theme", dark);
    localStorage.setItem(KEY, dark ? "1" : "0");
  }, [dark]);

  return [dark, () => setDark((d) => !d)];
}
