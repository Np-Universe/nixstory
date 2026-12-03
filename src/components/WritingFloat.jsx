import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { useRun } from "../lib/runContext";

function elapsedText(iso, now) {
  if (!iso) return "0:00";
  const sec = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

// Indikator mengambang "AI sedang menulis". Selalu fixed (tidak memakan ruang layout), jadi
// teks cerita tidak pernah bergeser. Di layar baca cerita yang sedang ditulis, posisinya
// pindah ke atas supaya tidak menutupi tombol aksi di bawah.
export default function WritingFloat() {
  const { active, run, notice, cancel, dismissNotice } = useRun();
  const location = useLocation();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

  // Notifikasi selesai/gagal hilang sendiri.
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(dismissNotice, notice.kind === "done" ? 8000 : 10000);
    return () => clearTimeout(t);
  }, [notice, dismissNotice]);

  const onReaderOfActive = Boolean(active) && location.pathname.startsWith(`/stories/${active.storyId}/baca/`);
  const pos = onReaderOfActive
    ? "top-[calc(env(safe-area-inset-top)+68px)]"
    : "bottom-[calc(74px+env(safe-area-inset-bottom))]";

  if (!active) {
    return <Notice pos={pos} notice={notice} onDismiss={dismissNotice} onOpen={(n) => navigate(`/stories/${n.storyId}/baca/${n.pageNo || 1}`)} />;
  }

  const progress = Math.min(100, Math.max(0, Number(run?.progress) || 0));
  const openReader = () => navigate(`/stories/${active.storyId}/baca/${active.pageNo || 1}`);

  async function onCancel() {
    setCancelling(true);
    try {
      await cancel();
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className={`pointer-events-none fixed inset-x-0 z-40 px-3 ${pos}`}>
      <div className="pointer-events-auto mx-auto flex max-w-prose items-center gap-3 rounded-2xl border-[3px] border-comic-ink bg-white p-2.5 font-comic-ui text-comic-ink comic-shadow dark:border-dark-fg dark:bg-dark-card dark:text-dark-fg">
        <button type="button" onClick={openReader} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-comic-title text-xs tracking-wider">
              AI MENULIS {run?.current_page ? `BAB ${run.current_page}` : active.title || "CERITA"}
            </span>
            <span className="mt-0.5 block text-[10px] font-bold opacity-70">
              {elapsedText(run?.created_at, now)} · {progress}%
            </span>
          </span>
        </button>
        <div
          role="progressbar"
          aria-label="Progres menulis"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="h-2 w-16 shrink-0 overflow-hidden rounded-full border-2 border-comic-ink bg-comic-cream dark:bg-dark-bg"
        >
          <div className="h-full bg-comic-red transition-[width] duration-500" style={{ width: `${progress}%` }} />
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={cancelling}
          aria-label="Batalkan menulis"
          className="comic-btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-comic-red text-white disabled:opacity-60"
        >
          <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

// Toast hasil generasi (selesai / gagal).
function Notice({ pos, notice, onDismiss, onOpen }) {
  if (!notice) return null;
  const done = notice.kind === "done";
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-40 px-3 ${pos}`}>
      <div className="pointer-events-auto mx-auto flex max-w-prose items-center gap-2.5 rounded-2xl border-[3px] border-comic-ink bg-white p-2.5 font-comic-ui text-comic-ink comic-shadow dark:border-dark-fg dark:bg-dark-card dark:text-dark-fg">
        {done ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" aria-hidden="true" />
        ) : (
          <X className="h-5 w-5 shrink-0 text-comic-red" aria-hidden="true" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-comic-title text-xs tracking-wider">
            {done ? `BAB ${notice.pageNo ?? ""} SELESAI` : "GENERASI GAGAL"}
          </span>
          <span className="mt-0.5 block truncate text-[10px] font-bold opacity-70">{done ? notice.title : notice.message}</span>
        </span>
        {done && (
          <button
            type="button"
            onClick={() => onOpen(notice)}
            className="comic-btn shrink-0 rounded-lg bg-comic-yellow px-2.5 py-1.5 font-comic-title text-xs tracking-wider text-comic-ink"
          >
            BACA
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="comic-btn inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-comic-ink dark:bg-dark-bg dark:text-dark-fg"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
