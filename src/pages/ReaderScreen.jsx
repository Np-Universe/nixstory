import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Highlighter, PenLine, Pencil, Sparkles, Trash2, Type, Wand2, X } from "lucide-react";
import { makeApi } from "../lib/nixApi";
import { useQuery } from "../lib/useQuery";
import { useDraft } from "../lib/draft";
import { useRun } from "../lib/runContext";
import { ComicButton } from "../components/comic";
import BookView from "../components/BookView";
import SelectableStory from "../components/SelectableStory";
import BottomSheet from "../components/BottomSheet";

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
// Generasi berjalan lewat RunProvider (floating indicator), jadi pindah halaman aman.
export default function ReaderScreen({ session }) {
  const { id, no } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const api = useMemo(() => makeApi(session), [session]);
  const babNo = Number(no) || 1;

  const story = useQuery(() => api.storyById(id), [api, id]);
  const pages = useQuery(() => api.pagesOf(id), [api, id]);
  const { active, doneTick, start, cancel } = useRun();
  const { reload: reloadPages } = pages;

  const [actionError, setActionError] = useState(location.state?.startError ?? "");
  const [sheetError, setSheetError] = useState("");
  const [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [showSettings, setShowSettings] = useState(false);
  const [sheet, setSheet] = useState(null); // "revise" | "direct" | "delete" | "span" | "edit" | null
  const [selectMode, setSelectMode] = useState(false);
  const [selection, setSelection] = useState(null); // { start, end, quote }
  const [editText, setEditText] = useState("");
  const [dirNext, setDirNext, clearDirNext] = useDraft(`dir-next:${id}`, "");
  const [dirRevise, setDirRevise, clearDirRevise] = useDraft(`dir-revise:${id}`, "");
  const [dirSpan, setDirSpan, clearDirSpan] = useDraft(`dir-span:${id}`, "");
  const generating = Boolean(active && active.storyId === id);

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

  // Bab baru selesai (dari provider): muat ulang daftar bab.
  const seenDone = useRef(doneTick);
  useEffect(() => {
    if (doneTick !== seenDone.current) {
      seenDone.current = doneTick;
      reloadPages();
    }
  }, [doneTick, reloadPages]);

  const s = story.data;
  const list = pages.data ?? [];
  const isOwner = s && s.user_id === session.user.id;
  const lastBab = list.length ? list[list.length - 1].page_no : 0;
  const current = list.find((p) => p.page_no === babNo) ?? null;

  function openSheet(name) {
    setSheetError("");
    if (name === "edit") setEditText(current?.content ?? "");
    setSheet(name);
  }

  function closeSheet() {
    setSheetError("");
    if (sheet === "span") setSelection(null);
    setSheet(null);
  }

  // mode: "next" | "revise" | "revise_span" | "manual". Revisi menyasar bab yang dibuka.
  async function startWrite({ mode, dir = null, pageNo = null, sel = null, text = null }) {
    setBusy(true);
    setActionError("");
    setSheetError("");
    try {
      await start(s, { mode, pageNo, direction: dir, selection: sel, content: text });
      if (dir) {
        if (mode === "revise") clearDirRevise();
        else if (mode === "revise_span") clearDirSpan();
        else clearDirNext();
      }
      setSelection(null);
      setSheet(null);
    } catch (e) {
      if (sheet) setSheetError(e.message);
      else setActionError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelWrite() {
    setBusy(true);
    try {
      await cancel();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Hapus bab terakhir. Tidak bisa dibatalkan, jadi lewat sheet konfirmasi.
  async function deleteLastPage() {
    setBusy(true);
    setSheetError("");
    try {
      await api.deleteLastPage(id);
      const target = Math.max(1, lastBab - 1);
      reloadPages();
      resetForNav();
      if (babNo > target) navigate(`/stories/${id}/baca/${target}`, { replace: true });
    } catch (e) {
      setSheetError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function submitDirect() {
    const d = dirNext.trim();
    if (!d) {
      setSheetError("Tulis arahan cerita dulu.");
      return;
    }
    startWrite({ mode: "next", dir: d });
  }

  function submitRevise() {
    startWrite({ mode: "revise", dir: dirRevise.trim() || null, pageNo: babNo });
  }

  function submitSpan() {
    if (!selection) {
      setSheetError("Sorot dulu bagian teks yang mau direvisi.");
      return;
    }
    const d = dirSpan.trim();
    if (!d) {
      setSheetError("Tulis arahan revisinya dulu.");
      return;
    }
    startWrite({ mode: "revise_span", dir: d, pageNo: babNo, sel: selection });
  }

  function submitManual() {
    const t = editText.trim();
    if (!t) {
      setSheetError("Isi bab tidak boleh kosong.");
      return;
    }
    startWrite({ mode: "manual", pageNo: babNo, text: t });
  }

  // Pindah bab: bersihkan seleksi & sheet supaya tidak salah sasaran.
  // (Tidak pakai effect: pindah bab selalu lewat goBab/delete, jadi reset di aksi.)
  function resetForNav() {
    setSelectMode(false);
    setSelection(null);
    setSheet(null);
  }

  // Pindah bab: route baru, BookView di-remount (key babNo). "prev" = mendarat di layar terakhir.
  function goBab(n, from) {
    resetForNav();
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

  const sheetTitle = {
    revise: `REVISI BAB ${babNo}`,
    span: `REVISI SEBAGIAN · BAB ${babNo}`,
    edit: `EDIT BAB ${babNo}`,
    direct: "ARAHAN UNTUK BAB BERIKUT",
    delete: `HAPUS BAB ${lastBab}`,
  };

  const canEdit = Boolean(current);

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

      {actionError && (
        <p
          role="alert"
          className="pointer-events-auto fixed inset-x-3 top-[calc(env(safe-area-inset-top)+68px)] z-40 mx-auto max-w-prose bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2"
        >
          {actionError}
        </p>
      )}

      <div className="mx-auto flex min-h-0 w-full max-w-prose flex-1 flex-col px-5 pb-2 pt-4" style={{ fontSize: prefs.size }}>
        {!current && !generating && (
          <p className="font-comic-ui text-sm font-bold opacity-70">
            Bab {babNo} belum ada. Kembali ke detail untuk melihat daftar bab.
          </p>
        )}

        {current && selectMode && (
          <SelectableStory
            content={current.content}
            selection={selection}
            onSelect={(sel) => {
              setSelection(sel);
              openSheet("span");
            }}
            fontSize={prefs.size}
            fontFamily={fontFamily}
          />
        )}

        {current && !selectMode && (
          <BookView
            key={babNo}
            content={current.content}
            label={`BAB ${babNo} DARI ${lastBab}`}
            startAt={location.state?.from === "prev" ? "end" : "start"}
            onPrev={babNo > 1 ? () => goBab(babNo - 1, "prev") : undefined}
            onEnd={babNo < lastBab ? () => goBab(babNo + 1) : undefined}
            fontSize={prefs.size}
            fontFamily={fontFamily}
          />
        )}
      </div>

      {isOwner && (
        <div className="shrink-0 border-t-[3px] border-comic-ink bg-white p-3 font-comic-ui text-comic-ink dark:bg-dark-card dark:text-dark-fg">
          <div className="mx-auto max-w-prose">
            {selectMode ? (
              <div className="space-y-2">
                <p className="rounded-xl bg-comic-yellow px-3 py-2 text-xs font-bold text-comic-ink comic-border-2">
                  Sorot bagian teks yang mau direvisi, lalu tulis arahannya.
                </p>
                <ComicButton
                  onClick={() => {
                    setSelectMode(false);
                    setSelection(null);
                  }}
                  icon={X}
                  className="w-full rounded-xl bg-white py-2.5 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-card dark:text-dark-fg"
                >
                  SELESAI SELEKSI
                </ComicButton>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <ComicButton
                  onClick={() => setSelectMode(true)}
                  disabled={busy || generating || !canEdit}
                  icon={Highlighter}
                  className="rounded-xl bg-comic-cyan py-2.5 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-60"
                >
                  SELEKSI
                </ComicButton>
                <ComicButton
                  onClick={() => openSheet("edit")}
                  disabled={busy || generating || !canEdit}
                  icon={PenLine}
                  className="rounded-xl bg-comic-cyan py-2.5 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-60"
                >
                  EDIT
                </ComicButton>
                <ComicButton
                  onClick={() => openSheet("revise")}
                  disabled={busy || generating || !canEdit}
                  icon={Pencil}
                  className="rounded-xl bg-comic-yellow py-2.5 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-60"
                >
                  REVISI BAB
                </ComicButton>
                <ComicButton
                  onClick={() => openSheet("direct")}
                  disabled={busy || generating}
                  icon={Wand2}
                  className="rounded-xl bg-comic-yellow py-2.5 font-comic-title text-xs tracking-wider text-comic-ink"
                >
                  ARAHKAN
                </ComicButton>
                {generating ? (
                  <ComicButton
                    onClick={cancelWrite}
                    disabled={busy}
                    icon={X}
                    className="rounded-xl bg-white py-2.5 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-card dark:text-dark-fg"
                  >
                    BATAL
                  </ComicButton>
                ) : (
                  <ComicButton
                    onClick={() => startWrite({ mode: "next" })}
                    disabled={busy}
                    icon={Sparkles}
                    className="rounded-xl bg-comic-red py-2.5 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
                  >
                    {`TULIS ${lastBab + 1}`}
                  </ComicButton>
                )}
                <ComicButton
                  onClick={() => openSheet("delete")}
                  disabled={busy || generating || lastBab === 0}
                  icon={Trash2}
                  className="rounded-xl bg-white py-2.5 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-60 dark:bg-dark-card dark:text-dark-fg"
                >
                  HAPUS
                </ComicButton>
              </div>
            )}
          </div>
        </div>
      )}

      <BottomSheet open={sheet === "span"} title={sheetTitle.span} onClose={closeSheet}>
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-xs font-bold opacity-80">Bagian yang dipilih</p>
            <p className="max-h-24 overflow-y-auto whitespace-pre-wrap rounded-xl border-2 border-comic-ink bg-comic-yellow/50 p-2 text-xs font-semibold text-comic-ink dark:border-dark-fg">
              {selection?.quote || "Belum ada teks yang disorot."}
            </p>
          </div>
          <label htmlFor="sheet-span" className="block text-xs font-bold opacity-80">
            Arahan untuk bagian ini (wajib). Isi tersimpan otomatis sampai dikirim.
          </label>
          <textarea
            id="sheet-span"
            rows={3}
            value={dirSpan}
            onChange={(e) => setDirSpan(e.target.value)}
            placeholder="Contoh: ganti jadi dia menolak dengan tegas"
            className="w-full resize-none rounded-xl border-2 border-comic-ink bg-comic-cream p-2 text-xs text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg"
          />
          {sheetError && <p role="alert" className="bg-comic-red px-3 py-2 text-xs font-bold text-white">{sheetError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <ComicButton onClick={closeSheet} className="rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
              BATAL
            </ComicButton>
            <ComicButton
              onClick={submitSpan}
              disabled={busy}
              icon={Highlighter}
              className="rounded-xl bg-comic-red py-2 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
            >
              REVISI BAGIAN
            </ComicButton>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "edit"} title={sheetTitle.edit} onClose={closeSheet}>
        <div className="space-y-3">
          <label htmlFor="sheet-edit" className="block text-xs font-bold opacity-80">
            Tulis/perbaiki isi bab langsung. Ringkasan cerita ikut diperbarui setelah disimpan.
          </label>
          <textarea
            id="sheet-edit"
            rows={12}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full resize-y rounded-xl border-2 border-comic-ink bg-comic-cream p-2 text-sm leading-relaxed text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg"
          />
          {sheetError && <p role="alert" className="bg-comic-red px-3 py-2 text-xs font-bold text-white">{sheetError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <ComicButton onClick={closeSheet} className="rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
              BATAL
            </ComicButton>
            <ComicButton
              onClick={submitManual}
              disabled={busy}
              icon={PenLine}
              className="rounded-xl bg-comic-red py-2 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
            >
              SIMPAN
            </ComicButton>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "revise"} title={sheetTitle.revise} onClose={closeSheet}>
        <div className="space-y-3">
          <label htmlFor="sheet-revise" className="block text-xs font-bold opacity-80">
            Arahan perubahan (opsional). Isi tersimpan otomatis sampai dikirim.
          </label>
          <textarea
            id="sheet-revise"
            rows={3}
            value={dirRevise}
            onChange={(e) => setDirRevise(e.target.value)}
            placeholder="Contoh: buat lebih tegang, tokohnya jangan mati"
            className="w-full resize-none rounded-xl border-2 border-comic-ink bg-comic-cream p-2 text-xs text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg"
          />
          {sheetError && <p role="alert" className="bg-comic-red px-3 py-2 text-xs font-bold text-white">{sheetError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <ComicButton onClick={closeSheet} className="rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
              BATAL
            </ComicButton>
            <ComicButton
              onClick={submitRevise}
              disabled={busy}
              icon={Pencil}
              className="rounded-xl bg-comic-red py-2 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
            >
              TULIS ULANG
            </ComicButton>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "direct"} title={sheetTitle.direct} onClose={closeSheet}>
        <div className="space-y-3">
          <label htmlFor="sheet-direct" className="block text-xs font-bold opacity-80">
            Arahan untuk bab {lastBab + 1}. Isi tersimpan otomatis sampai dikirim.
          </label>
          <textarea
            id="sheet-direct"
            rows={3}
            value={dirNext}
            onChange={(e) => setDirNext(e.target.value)}
            placeholder="Contoh: tokoh utama bertemu kapten kapal di pelabuhan"
            className="w-full resize-none rounded-xl border-2 border-comic-ink bg-comic-cream p-2 text-xs text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg"
          />
          {sheetError && <p role="alert" className="bg-comic-red px-3 py-2 text-xs font-bold text-white">{sheetError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <ComicButton onClick={closeSheet} className="rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
              BATAL
            </ComicButton>
            <ComicButton
              onClick={submitDirect}
              disabled={busy}
              icon={Wand2}
              className="rounded-xl bg-comic-red py-2 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
            >
              LANJUTKAN
            </ComicButton>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "delete"} title={sheetTitle.delete} onClose={closeSheet}>
        <div className="space-y-3">
          <p className="text-xs font-bold">Isi bab ini hilang dan tidak bisa dikembalikan. Ringkasan cerita ikut kembali ke bab sebelumnya.</p>
          {sheetError && <p role="alert" className="bg-comic-red px-3 py-2 text-xs font-bold text-white">{sheetError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <ComicButton onClick={closeSheet} className="rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
              BATAL
            </ComicButton>
            <ComicButton
              onClick={deleteLastPage}
              disabled={busy}
              icon={Trash2}
              className="rounded-xl bg-comic-red py-2 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
            >
              HAPUS
            </ComicButton>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
