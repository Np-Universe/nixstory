import { useCallback, useEffect, useMemo, useState } from "react";
import { makeApi } from "./nixApi";
import { RunContext } from "./runContext";

const ACTIVE_KEY = "nix_active_run";
const POLL_MS = 2000;

// Satu generasi berjalan per akun. runId disimpan di localStorage supaya progress tetap
// terlacak walau app ditutup atau HP mati, dan indikator bisa muncul di halaman mana pun.
function loadActive() {
  try {
    return JSON.parse(localStorage.getItem(ACTIVE_KEY) || "null");
  } catch {
    return null;
  }
}

function saveActive(v) {
  try {
    if (v) localStorage.setItem(ACTIVE_KEY, JSON.stringify(v));
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // Opsional.
  }
}

export function RunProvider({ session, children }) {
  const api = useMemo(() => makeApi(session), [session]);
  const [active, setActive] = useState(loadActive);
  const [run, setRun] = useState(null);
  const [doneTick, setDoneTick] = useState(0);
  const [notice, setNotice] = useState(null);

  const setActiveRun = useCallback((v) => {
    setActive(v);
    saveActive(v);
  }, []);

  // Mulai generasi bab. Caller menangani error (dilempar).
  const start = useCallback(
    async (story, { mode = "next", pageNo = null, direction = null, landAt = null, selection = null, content = null } = {}) => {
      // Satu generasi per akun: status hanya punya satu slot.
      if (active) throw new Error("Tunggu bab yang sedang ditulis selesai dulu.");
      const runId = crypto.randomUUID();
      await api.startRun(story, { uuid: runId, mode, pageNo, direction, selection, content });
      setRun(null);
      setNotice(null);
      setActiveRun({ runId, storyId: story.id, title: story.title, pageNo: landAt ?? pageNo ?? 1 });
      return runId;
    },
    [api, active, setActiveRun],
  );

  const cancel = useCallback(async () => {
    if (!active) return;
    await api.cancelRun(active.runId);
    setActiveRun(null);
    setRun(null);
  }, [api, active, setActiveRun]);

  // Polling status. Jalan terus walau user pindah-pindah halaman.
  useEffect(() => {
    if (!active?.runId) return undefined;
    let alive = true;
    const tick = async () => {
      let r;
      try {
        r = await api.runStatus(active.runId);
      } catch {
        return; // Jaringan putus sebentar: coba lagi di tick berikutnya.
      }
      if (!alive || !r) return;
      setRun(r);
      if (r.status === "done") {
        setActiveRun(null);
        setDoneTick((n) => n + 1);
        setNotice({ kind: "done", storyId: active.storyId, title: active.title, pageNo: r.current_page ?? active.pageNo });
      } else if (r.status === "error") {
        setActiveRun(null);
        setNotice({ kind: "error", storyId: active.storyId, title: active.title, message: r.error || "Generasi gagal." });
      }
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [api, active, setActiveRun]);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const value = useMemo(
    () => ({ active, run, notice, doneTick, start, cancel, dismissNotice }),
    [active, run, notice, doneTick, start, cancel, dismissNotice],
  );

  return <RunContext.Provider value={value}>{children}</RunContext.Provider>;
}
