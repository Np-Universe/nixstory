import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { BookOpen, ChevronLeft, Globe, Lock, Loader2, Pencil, Sparkles, Trash2 } from "lucide-react";
import { makeApi } from "../lib/nixApi";
import { useQuery } from "../lib/useQuery";
import { useDraft } from "../lib/draft";
import { useRun } from "../lib/runContext";
import { ComicButton, StoryCover } from "../components/comic";
import { CARD, FORMAT_LABEL, fmtDate } from "../lib/ui";

const TITLE_MAX = 120;

// Halaman detail cerita: sinopsis (dinamis dari AI, fallback premis) + daftar Bab.
// Tombol Bab membuka pembaca. Aksi owner (tulis bab, publish, hapus) ada di sini.
export default function StoryDetailScreen({ session }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const api = useMemo(() => makeApi(session), [session]);
  const isAdmin = session.user.role === "admin";

  const story = useQuery(() => api.storyById(id), [api, id]);
  const pages = useQuery(() => api.pagesOf(id), [api, id]);
  const { start, doneTick } = useRun();
  const { reload: reloadPages } = pages;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(location.state?.startError ?? "");
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft, clearTitleDraft] = useDraft(`title:${id}`, "");

  // Bab baru selesai (dari provider): muat ulang daftar bab.
  const seenDone = useRef(doneTick);
  useEffect(() => {
    if (doneTick !== seenDone.current) {
      seenDone.current = doneTick;
      reloadPages();
      story.reload();
    }
  }, [doneTick, reloadPages, story]);

  const s = story.data;
  const list = pages.data ?? [];
  const isOwner = s && s.user_id === session.user.id;
  const canManage = isOwner || isAdmin;
  const lastBab = list.length ? list[list.length - 1].page_no : 0;

  async function writeNext() {
    setBusy(true);
    setError("");
    try {
      await start(s, { mode: "next", landAt: lastBab + 1 });
      navigate(`/stories/${s.id}/baca/${lastBab + 1}`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function regenCover() {
    setBusy(true);
    setError("");
    const url = await api.storyCover(s);
    if (url) story.reload();
    else setError("Sampul AI belum bisa dibuat. Provider gambar belum tersedia.");
    setBusy(false);
  }

  function startEditTitle() {
    // Lanjutkan draft yang belum tersimpan; kalau kosong, mulai dari judul sekarang.
    if (!titleDraft.trim()) setTitleDraft(s.title);
    setEditingTitle(true);
  }

  // Judul baru harus tidak kosong. Penulis dan admin (lewat RLS stories_update) boleh mengubah.
  async function saveTitle() {
    const t = titleDraft.trim();
    if (!t || t === s.title) {
      clearTitleDraft();
      setEditingTitle(false);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.updateStory(s.id, { title: t });
      clearTitleDraft();
      setEditingTitle(false);
      story.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function togglePublic() {
    setBusy(true);
    setError("");
    try {
      await api.updateStory(s.id, { is_public: !s.is_public });
      story.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeStory() {
    if (!window.confirm(`Hapus "${s.title}"? Tidak bisa dibatalkan.`)) return;
    setBusy(true);
    try {
      await api.deleteStory(s.id);
      navigate("/library", { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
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

  // Sinopsis dari AI (summary). Premis tidak ditampilkan ke user lain.
  const synopsis = (s.summary || "").trim();

  return (
    <div className="space-y-5 px-4 pb-6 pt-4 font-comic-ui text-comic-ink dark:text-dark-fg">
      <Link
        to="/"
        aria-label="Kembali"
        className="comic-btn inline-flex items-center gap-1 rounded-lg bg-comic-yellow px-2.5 py-1 font-comic-title text-xs text-comic-ink"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        <span>KEMBALI</span>
      </Link>

      <div className="flex items-start gap-3">
        <StoryCover title={s.title} format={s.format} coverUrl={s.cover_url} isAdult={s.is_adult} className="h-28 w-20 shrink-0 rounded-xl comic-border-2" />
        <div className="min-w-0 space-y-1.5">
          <span className="inline-block bg-comic-yellow px-2 py-0.5 text-[10px] font-bold text-comic-ink comic-border-2">
            {FORMAT_LABEL[s.format]}
          </span>
          {editingTitle ? (
            <div className="space-y-1.5">
              <input
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                maxLength={TITLE_MAX}
                aria-label="Judul cerita"
                className="w-full rounded-lg border-2 border-comic-ink bg-comic-cream p-2 font-comic-title text-lg text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg"
              />
              <div className="flex gap-2">
                <ComicButton
                  onClick={saveTitle}
                  disabled={busy || !titleDraft.trim()}
                  className="rounded-lg bg-comic-yellow px-2.5 py-1 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-60"
                >
                  SIMPAN
                </ComicButton>
                <ComicButton
                  onClick={() => setEditingTitle(false)}
                  disabled={busy}
                  className="rounded-lg bg-white px-2.5 py-1 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-card dark:text-dark-fg"
                >
                  BATAL
                </ComicButton>
              </div>
            </div>
          ) : (
            <h1 className="font-comic-title text-2xl leading-tight tracking-wide">{s.title}</h1>
          )}
          <p className="text-[11px] opacity-70">
            {s.is_public ? "Publik" : "Privat"} · {fmtDate(s.created_at)} · {list.length} Bab
          </p>
        </div>
      </div>

      <section className={`${CARD} space-y-2 p-4`} aria-labelledby="sinopsis-title">
        <h2 id="sinopsis-title" className="font-comic-title text-sm tracking-wider">SINOPSIS</h2>
        <p className="whitespace-pre-line text-sm leading-relaxed">{synopsis}</p>
        {!synopsis && list.length === 0 && (
          <p className="text-[11px] opacity-70">Sinopsis akan terisi otomatis setelah bab pertama ditulis.</p>
        )}
        {canManage && <PromptBox api={api} storyId={s.id} />}
      </section>

      <section aria-labelledby="bab-title" className="space-y-2">
        <h2 id="bab-title" className="font-comic-title text-sm tracking-wider">DAFTAR BAB</h2>
        {list.length === 0 && <p className="text-sm opacity-70">Belum ada bab.</p>}
        <ul className="space-y-2">
          {list.map((p) => (
            <li key={p.page_no}>
              <Link
                to={`/stories/${s.id}/baca/${p.page_no}`}
                className={`${CARD} flex items-center justify-between gap-3 p-3`}
              >
                <span className="flex items-center gap-2">
                  <span className="bg-comic-ink px-2 py-0.5 font-comic-title text-xs tracking-wider text-white">
                    BAB {p.page_no}
                  </span>
                  <span className="text-xs opacity-70">{p.content.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim().slice(0, 40)}…</span>
                </span>
                <BookOpen className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {error && (
        <p role="alert" className="bg-comic-red px-3 py-2 text-xs font-bold text-white comic-border-2">
          {error}
        </p>
      )}

      {canManage && (
        <section className="space-y-2 border-t-2 border-dashed border-current/20 pt-4">
          {isOwner && (
            <ComicButton
              onClick={writeNext}
              disabled={busy}
              icon={busy ? Loader2 : Sparkles}
              spin={busy}
              className="w-full rounded-xl bg-comic-red py-2.5 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
            >
              {busy ? "MEMPROSES..." : `TULIS BAB ${lastBab + 1}`}
            </ComicButton>
          )}
          <ComicButton
            onClick={editingTitle ? saveTitle : startEditTitle}
            disabled={busy || editingTitle}
            icon={Pencil}
            className="w-full rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-60 dark:bg-dark-card dark:text-dark-fg"
          >
            UBAH JUDUL
          </ComicButton>
          <ComicButton
            onClick={regenCover}
            disabled={busy}
            icon={Sparkles}
            className="w-full rounded-xl bg-comic-cyan py-2 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-60"
          >
            {s.cover_url ? "BUAT ULANG SAMPUL" : "BUAT SAMPUL AI"}
          </ComicButton>
          <div className="grid grid-cols-2 gap-2">
            <ComicButton
              onClick={togglePublic}
              disabled={busy}
              icon={s.is_public ? Lock : Globe}
              className="rounded-xl bg-white py-2 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-card dark:text-dark-fg"
            >
              {s.is_public ? "JADIKAN PRIVATE" : "PUBLISH"}
            </ComicButton>
            <ComicButton
              onClick={removeStory}
              disabled={busy}
              icon={Trash2}
              className="rounded-xl bg-comic-red py-2 font-comic-title text-xs tracking-wider text-white"
            >
              HAPUS
            </ComicButton>
          </div>
          {isAdmin && !isOwner && (
            <p className="text-[10px] opacity-70">Mode admin: cerita ini milik user lain.</p>
          )}
        </section>
      )}
    </div>
  );
}

// Prompt asli penulis. Hanya dirender untuk owner/admin; RLS + rpc juga membatasi di DB.
function PromptBox({ api, storyId }) {
  const prompt = useQuery(() => api.storyPrompt(storyId), [api, storyId]);
  if (prompt.loading) return null;
  if (!prompt.data) return null;
  return (
    <div className="space-y-1 bg-comic-cream p-3 comic-border-2 dark:bg-dark-bg">
      <h3 className="font-comic-title text-xs tracking-wider">PROMPT PENULIS</h3>
      <p className="whitespace-pre-line text-xs leading-relaxed">{prompt.data}</p>
    </div>
  );
}
