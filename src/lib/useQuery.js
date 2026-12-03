import { useCallback, useEffect, useState } from "react";

// Ambil data async. `fetcher` dijalankan ulang saat `deps` berubah atau `reload()` dipanggil.
export function useQuery(fetcher, deps) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ data: null, error: "", loading: true });

  useEffect(() => {
    let alive = true;
    fetcher()
      .then((data) => {
        if (alive) setState({ data, error: "", loading: false });
      })
      .catch((e) => {
        if (alive) setState({ data: null, error: e.message || "Gagal memuat data.", loading: false });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
