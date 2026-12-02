import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Loader2, Pencil, Sparkles, Type, Wand2, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { makeApi } from "../lib/nixApi";
import { useQuery } from "../lib/useQuery";
import { ComicButton } from "../components/comic";
import BookView from "../components/BookView";

const POLL_MS = 2000;
const READ_KEY = "nix_read_prefs";
const PAPER = {
  cream: { bg: "#FFF8E7", fg: "#1A1A1A", label: "Krem" },
  white: { bg: "#FFFFFF", fg: "#111111", label: "Putih" },
  dark: { bg: "#14151B", fg: "#E5E7EB", label: "Malam" },
};
const FONTS = {
  serif: { family: '"Merriweather", Georgia, serif', label: "Novel Klasik" },
  sans: { family: '"Fredoka", sans-serif', label: "Modern" },
};
const DEFAULT_PREFS = { size: 18, font: "serif", paper: null };

function loadPrefs() {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(READ_KEY) || "{}") };
  } catch {
    return DEFAULT_PREFS;
  }
}

// Pembaca: satu bab per layar. Route /stories/:id/baca/:no.
export default function ReaderScreen({ session }) {
  const { id, no } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const api = useMemo(() => makeApi(session), [session]);
  const babNo = Number(no) || 1;

  const story = useQuery(() => api.storyById(id), [api, id]);
  const pages = useQuery(() => api.pagesOf(id), [api, id]);

  const [runId, setRunId] = useState(location.state?.runId ?? null);
  const [run, setRun] = useState(null);
  const [actionError, setActionError] = useState(location.state?.startError ?? "");
  const [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [showSettings, setShowSettings] = useState(false);
  const [direction, setDirection] = useState("");
  const [revising, setRevising] = useState(null);
  const { reload: reloadPages } = pages;

  const isDark = document.documentElement.classList.contains("dark-theme");
  const paperKey = prefs.paper ?? (isDark ? "dark" : "cream");
  const paper = PAPER[paperKey];
  const fontFamily = FONTS[prefs.font].family;

  const updatePrefs = (patch) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      localStorage.setItem(READ_KEY, JSON.stringify(next));
      return next;
    });

  // Polling status run. Berhenti saat done/error atau saat layar ditinggalkan.
  useEffect(() => {
    if (!runId) return undefined;
    let alive = true;
    const tick = async () => {
      try {
        const r = await api.runStatus(runId);
        if (!alive || !r) return;
        setRun(r);
        if (r.status === "done") {
          setRunId(null);
          reloadPages();
        } else if (r.status === "error") {
          setRunId(null);
          setActionError(r.error || "Generasi gagal.");
          reloadPages();
        }
      } catch (e) {
        if (alive) setActionError(e.message);
      }
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [api, runId, reloadPages]);

  const s = story.data;
  const list = pages.data ?? [];
  const isOwner = s && s.user_id === session.user.id;
  const generating = Boolean(runId);
  const lastBab = list.length ? list[list.length - 1].page_no : 0;
  const current = list.find((p) => p.page_no === babNo) ?? null;

  // Mode: "next" (bab berikutnya), "revise" (tulis ulang bab terakhir), arahan opsional.
  async function startWrite({ mode, dir = null }) {
    setBusy(true);
    setActionError("");
    const uuid = crypto.randomUUID();
    try {
      await api.startRun(s, { uuid, mode, pageNo: mode === "revise" ? lastBab : null, direction: dir });
      setRun(null);
      setRunId(uuid);
      setDirection("");
      setRevising(null);
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function directNext() {
    const d = direction.trim();
    if (!d) {
      setActionError("Tulis arahan cerita dulu.");
      return;
    }
    startWrite({ mode: "next", dir: d });
  }

  // Pindah bab: route baru, BookView di-remount (key babNo). "prev" = mendarat di layar terakhir.
  function goBab(n, from) {
    navigate(`/stories/${id}/baca/${n}`, from ? { state: { from } } : undefined);
  }

  if (story.loading || pages.loading) {
    return <p className="p-6 text-center font-comic-ui text-sm font-bold opacity-70">Memuat cerita...</p>;
  }

  if (story.error || !s) {
    return (
      <div className="space-y-3 p-6 text-center">
        <p role="alert" className="bg-comic-red p-3 font-comic-ui text-sm font-bold text-white comic-border-2">
          {story.error || "Cerita tidak ditemukan atau sudah disembunyikan."}
        </p>
        <Link to="/" className="inline-block font-comic-title text-sm underline">KEMBALI KE BERANDA</Link>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-74px)] flex-col" style={{ background: paper.bg, color: paper.fg, fontFamily }}>
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-comic-ink bg-white px-3 py-2.5 font-comic-ui text-comic-ink dark:border-dark-fg dark:bg-dark-card dark:text-dark-fg">
        <Link
          to={`/stories/${id}`}
          aria-label="Kembali ke detail cerita"
          className="comic-btn inline-flex shrink-0 items-center gap-1 rounded-lg bg-comic-yellow px-2.5 py-1 font-comic-title text-xs text-comic-ink"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          <span>DETAIL</span>
        </Link>
        <div className="min-w-0 flex-1 text-center">
          <span className="block truncate text-[10px] font-bold opacity-70">{s.title}</span>
          <span className="block truncate font-comic-title text-sm tracking-wider">
            BAB {babNo}
            {current?.chapter_title ? `: ${current.chapter_title}` : ""}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          aria-expanded={showSettings}
          aria-label="Pengaturan baca"
          className="comic-btn inline-flex shrink-0 items-center gap-1 rounded-lg bg-comic-cyan px-2.5 py-1 font-comic-title text-xs text-comic-ink"
        >
          <Type className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          <span>Aa</span>
        </button>
      </div>

      {showSettings && (
        <div
          role="dialog"
          aria-label="Pengaturan baca"
          className="fixed inset-x-3 top-[64px] z-40 mx-auto max-w-prose space-y-3 rounded-2xl border-[3px] border-comic-ink bg-white p-4 font-comic-ui text-comic-ink shadow-[4px_4px_0_#111111] dark:border-dark-fg dark:bg-dark-card dark:text-dark-fg dark:shadow-[4px_4px_0_#38bdf8]"
        >
          <div className="flex items-center justify-between">
            <span className="font-comic-title text-sm tracking-wider">PENGATURAN BACA</span>
            <button
              type="button"
              aria-label="Tutup pengaturan"
              onClick={() => setShowSettings(false)}
              className="comic-btn inline-flex h-8 w-8 items-center justify-center rounded-lg bg-comic-red text-white"
            >
              <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-comic-title text-sm tracking-wider">UKURAN HURUF</span>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Perkecil huruf" disabled={prefs.size <= 14} onClick={() => updatePrefs({ size: Math.max(14, prefs.size - 1) })} className="comic-btn h-8 w-8 rounded-lg bg-white font-bold text-comic-ink disabled:opacity-40">A-</button>
              <span className="w-12 text-center text-xs font-bold">{prefs.size}px</span>
              <button type="button" aria-label="Perbesar huruf" disabled={prefs.size >= 26} onClick={() => updatePrefs({ size: Math.min(26, prefs.size + 1) })} className="comic-btn h-8 w-8 rounded-lg bg-white font-bold text-comic-ink disabled:opacity-40">A+</button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-comic-title text-sm tracking-wider">GAYA HURUF</span>
            <div className="flex gap-2">
              {Object.entries(FONTS).map(([key, f]) => (
                <button key={key} type="button" aria-pressed={prefs.font === key} onClick={() => updatePrefs({ font: key })} className={`comic-btn rounded-lg px-3 py-1 text-xs font-bold text-comic-ink ${prefs.font === key ? "bg-comic-yellow" : "bg-white"}`}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-comic-title text-sm tracking-wider">WARNA KERTAS</span>
            <div className="flex gap-2">
              {Object.entries(PAPER).map(([key, p]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={paperKey === key}
                  onClick={() => updatePrefs({ paper: key })}
                  style={{ background: p.bg, color: p.fg }}
                  className={`comic-btn rounded-lg px-2.5 py-1 text-xs font-bold ${paperKey === key ? "ring-2 ring-comic-red" : ""}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto flex min-h-0 w-full max-w-prose flex-1 flex-col px-5 pb-2 pt-4" style={{ fontSize: prefs.size }}>
        {!current && !generating && (
          <p className="font-comic-ui text-sm font-bold opacity-70">
            Bab {babNo} belum ada. Kembali ke detail untuk melihat daftar bab.
          </p>
        )}

        {generating && (
          <div className="mb-3 flex items-start gap-3 rounded-2xl border-[3px] border-comic-ink bg-white p-3 font-comic-ui text-comic-ink dark:bg-dark-card dark:text-dark-fg">
            <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-comic-title text-sm tracking-wider">AI SEDANG MENULIS...</p>
              <p className="text-[11px] opacity-70">
                {run?.current_page ? `Menulis bab ${run.current_page}` : "Menyiapkan bab"}
              </p>
            </div>
          </div>
        )}

        {actionError && (
          <p role="alert" className="mb-3 bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
            {actionError}
          </p>
        )}

        {current && (
          <BookView
            key={babNo}
            contentKey={`${current.page_no}-${current.content.length}`}
            label={`BAB ${babNo} DARI ${lastBab}`}
            startAt={location.state?.from === "prev" ? "end" : "start"}
            onPrev={babNo > 1 ? () => goBab(babNo - 1, "prev") : undefined}
            onEnd={babNo < lastBab ? () => goBab(babNo + 1) : undefined}
          >
            <article className="markdown-body">
              <section data-bab={babNo} className="prose-story">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{current.content}</ReactMarkdown>
              </section>
            </article>
          </BookView>
        )}
      </div>

      {isOwner && (
        <div className="shrink-0 border-t-[3px] border-comic-ink bg-white p-3 font-comic-ui text-comic-ink dark:bg-dark-card dark:text-dark-fg">
          {revising === null ? (
            <div className="mx-auto grid max-w-prose grid-cols-3 gap-2">
              <ComicButton
                onClick={() => setRevising("revise")}
                disabled={busy || generating || lastBab === 0}
                icon={Pencil}
                className="rounded-xl bg-comic-cyan py-2.5 font-comic-title text-xs tracking-wider text-comic-ink"
              >
                REVISI
              </ComicButton>
              <ComicButton
                onClick={() => setRevising("direct")}
                disabled={busy || generating}
                icon={Wand2}
                className="rounded-xl bg-comic-yellow py-2.5 font-comic-title text-xs tracking-wider text-comic-ink"
              >
                ARAHKAN
              </ComicButton>
              <ComicButton
                onClick={() => startWrite({ mode: "next" })}
                disabled={busy || generating}
                icon={generating ? Loader2 : Sparkles}
                className="rounded-xl bg-comic-red py-2.5 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
              >
                {generating ? "PROSES..." : `TULIS ${lastBab + 1}`}
              </ComicButton>
            </div>
          ) : (
            <div className="mx-auto max-w-prose space-y-2">
              <label htmlFor="story-direction" className="block font-comic-title text-xs tracking-wider">
                {revising === "revise" ? `REVISI BAB ${lastBab} (OPSIONAL)` : "ARAHAN UNTUK BAB BERIKUT"}
              </label>
              <textarea
                id="story-direction"
                rows={2}
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
                placeholder={
                  revising === "revise"
                    ? "Contoh: buat lebih tegang, tokohnya jangan mati"
                    : "Contoh: tokoh utama bertemu kapten kapal di pelabuhan"
                }
                className="w-full resize-none rounded-xl border-2 border-comic-ink bg-comic-cream p-2 text-xs text-comic-ink focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <ComicButton
                  onClick={() => {
                    setRevising(null);
                    setDirection("");
                  }}
                  className="rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-card dark:text-dark-fg"
                >
                  BATAL
                </ComicButton>
                <ComicButton
                  onClick={revising === "revise" ? () => startWrite({ mode: "revise", dir: direction.trim() || null }) : directNext}
                  disabled={busy || generating}
                  icon={revising === "revise" ? Pencil : Wand2}
                  className="rounded-xl bg-comic-red py-2 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
                >
                  {revising === "revise" ? "TULIS ULANG" : "LANJUTKAN"}
                </ComicButton>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
