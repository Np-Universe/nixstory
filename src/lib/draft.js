import { useCallback, useState } from "react";

function readDraft(storageKey, initial) {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw == null ? initial : JSON.parse(raw);
  } catch {
    return initial;
  }
}

// Draft input user: disimpan ke localStorage supaya tidak hilang kalau app ditutup
// atau HP mati. `clear` dipakai setelah submit sukses. Kunci boleh berubah (pindah
// cerita): draft langsung dimuat ulang sesuai kunci baru.
export function useDraft(key, initial) {
  const storageKey = `nix_draft:${key}`;
  const [state, setState] = useState(() => ({ key: storageKey, value: readDraft(storageKey, initial) }));

  if (state.key !== storageKey) {
    setState({ key: storageKey, value: readDraft(storageKey, initial) });
  }

  const set = useCallback(
    (v) => {
      setState((prev) => {
        const next = typeof v === "function" ? v(prev.value) : v;
        try {
          if (next === "" || next == null) localStorage.removeItem(storageKey);
          else localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Kuota penuh atau localStorage dimatikan: draft opsional, input tetap jalan.
        }
        return { key: storageKey, value: next };
      });
    },
    [storageKey],
  );

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Opsional.
    }
    setState({ key: storageKey, value: initial });
  }, [storageKey, initial]);

  return [state.value, set, clear];
}