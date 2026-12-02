import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Globe, Lock, LogOut, Plus, Sparkles, Trash2 } from "lucide-react";
import { makeApi } from "../lib/nixApi";
import { useQuery } from "../lib/useQuery";
import { useDark } from "../lib/theme";
import { ComicButton, DarkToggle, StoryCover } from "../components/comic";
import { CARD, FORMAT_LABEL, fmtDate } from "../lib/ui";

export default function ProfileScreen({ session, onLogout }) {
  const api = useMemo(() => makeApi(session), [session]);
  const isAdmin = session.user.role === "admin";
  const [dark, toggleDark] = useDark();
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");

  const mine = useQuery(() => api.stories({ scope: "mine", uid: session.user.id }), [api, session.user.id]);
  const list = mine.data ?? [];
  const publicCount = list.filter((s) => s.is_public).length;
  const privateCount = list.length - publicCount;
  const initials = session.user.username.slice(0, 2).toUpperCase();

  async function run(id, fn) {
    setBusyId(id);
    setActionError("");
    try {
      await fn();
      mine.reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const togglePublic = (s) => run(s.id, () => api.updateStory(s.id, { is_public: !s.is_public }));
  const removeStory = (s) => {
    if (!window.confirm(`Hapus "${s.title}"? Tidak bisa dibatalkan.`)) return;
    run(s.id, () => api.deleteStory(s.id));
  };

  return (
    <div className="halftone-subtle min-h-full space-y-5 p-4 pb-6 text-comic-ink dark:text-dark-fg">
      <section className="halftone-red relative rounded-2xl p-4 text-white comic-border comic-shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 -rotate-3 items-center justify-center rounded-2xl bg-comic-yellow font-comic-title text-2xl text-comic-ink comic-border comic-shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <span className="inline-block rounded bg-comic-ink px-2 py-0.5 font-comic-title text-[10px] tracking-wider text-comic-cyan">
                {isAdmin ? "ADMIN" : "AI STORY CREATOR"}
              </span>
              <h2 className="mt-1 truncate font-comic-title text-xl tracking-wide drop-shadow-[2px_2px_0px_#111]">
                {session.user.username}
              </h2>
              <p className="truncate font-comic-ui text-[11px] opacity-90">@{session.user.username}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <DarkToggle dark={dark} onToggle={toggleDark} />
            <button
              type="button"
              onClick={onLogout}
              aria-label="Keluar akun"
              title="Keluar akun"
              className="comic-btn rounded-xl bg-white p-2 text-comic-ink"
            >
              <LogOut className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 font-comic-title text-lg tracking-wider">
            <span className="inline-block h-2.5 w-2.5 bg-comic-yellow comic-border-2" aria-hidden="true" />
            STATISTIK CERITA
          </h3>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <Stat label="CERITA" value={list.length} className="text-comic-ink dark:text-dark-fg" />
          <Stat label="PUBLIK" value={publicCount} className="text-emerald-600 dark:text-emerald-400" />
          <Stat label="PRIVAT" value={privateCount} className="text-comic-red dark:text-dark-red" />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 font-comic-title text-lg tracking-wider">
            <span className="inline-block h-2.5 w-2.5 bg-comic-cyan comic-border-2" aria-hidden="true" />
            KELOLA CERITA BIKINANMU ({list.length})
          </h3>
          <Link to="/create" className="comic-btn inline-flex items-center gap-1 rounded-lg bg-comic-yellow px-2.5 py-1 font-comic-title text-xs tracking-wider text-comic-ink">
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            <span>BUAT BARU</span>
          </Link>
        </div>

        {mine.loading && <p className="font-comic-ui text-sm font-bold opacity-70">Memuat cerita...</p>}
        {mine.error && (
          <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
            {mine.error}
          </p>
        )}
        {actionError && (
          <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
            {actionError}
          </p>
        )}

        {!mine.loading && !mine.error && list.length === 0 && (
          <div className={`${CARD} space-y-3 p-6 text-center`}>
            <span className="comic-border-2 bg-comic-cyan px-3 py-1 font-comic-title text-sm text-comic-ink">STUDIO KOSONG</span>
            <p className="font-comic-ui text-sm font-bold">Kamu belum membuat cerita AI apa pun.</p>
            <Link to="/create" className="comic-btn inline-block rounded-xl bg-comic-red px-4 py-2 font-comic-title text-sm tracking-wider text-white">
              GENERATE CERITA PERTAMA
            </Link>
          </div>
        )}

        {list.map((s) => {
          const busy = busyId === s.id;
          return (
            <div key={s.id} className={`${CARD} space-y-3 p-3.5`}>
              <div className="flex items-start gap-3">
                <Link to={`/stories/${s.id}`} className="shrink-0">
                  <StoryCover title={s.title} format={s.format} coverUrl={s.cover_url} isAdult={s.is_adult} className="h-22 w-16 rounded-xl comic-border-2" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-comic-title text-[10px] tracking-wider text-comic-ink comic-border-2 ${
                        s.is_public ? "bg-emerald-400" : "bg-slate-300"
                      }`}
                    >
                      {s.is_public ? <Globe className="h-3 w-3" aria-hidden="true" /> : <Lock className="h-3 w-3" aria-hidden="true" />}
                      {s.is_public ? "PUBLIC" : "PRIVATE"}
                    </span>
                    <span className="font-comic-ui text-[10px] font-bold opacity-65">{FORMAT_LABEL[s.format]}</span>
                  </div>
                  <Link to={`/stories/${s.id}`} className="block truncate font-comic-title text-base leading-tight hover:underline">
                    {s.title}
                  </Link>
                  <p className="mt-1 font-comic-ui text-[10px] font-bold opacity-65">Dibuat {fmtDate(s.created_at)}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t-2 border-dashed border-current/15 pt-2">
                <ComicButton
                  onClick={() => togglePublic(s)}
                  disabled={busy}
                  icon={s.is_public ? Lock : Globe}
                  className={`rounded-xl px-2 py-1.5 font-comic-title text-xs tracking-wider text-comic-ink ${
                    s.is_public ? "bg-white dark:bg-dark-bg dark:text-dark-fg" : "bg-comic-yellow"
                  }`}
                >
                  {s.is_public ? "PRIVATE" : "PUBLISH"}
                </ComicButton>
                <Link
                  to={`/stories/${s.id}`}
                  className="comic-btn inline-flex items-center justify-center gap-1 rounded-xl bg-comic-cyan px-2 py-1.5 font-comic-title text-xs tracking-wider text-comic-ink"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>BUKA</span>
                </Link>
                <ComicButton
                  onClick={() => removeStory(s)}
                  disabled={busy}
                  icon={Trash2}
                  className="rounded-xl bg-comic-red px-2 py-1.5 font-comic-title text-xs tracking-wider text-white"
                >
                  HAPUS
                </ComicButton>
              </div>
            </div>
          );
        })}
      </section>

      {isAdmin && <AdminPanel api={api} />}
    </div>
  );
}

function Stat({ label, value, className }) {
  return (
    <div className={`${CARD} p-2.5 text-center`}>
      <div className="font-comic-ui text-xs font-bold opacity-70">{label}</div>
      <span className={`mt-0.5 block font-comic-title text-2xl ${className}`}>{value}</span>
    </div>
  );
}

// Prompt cerita user lain. Dimuat saat dibuka (klik), bukan semua sekaligus.
function AdminPrompt({ api, storyId }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(null);
  const [err, setErr] = useState("");
  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && text === null) {
      try {
        setText((await api.storyPrompt(storyId)) ?? "");
      } catch (e) {
        setErr(e.message);
      }
    }
  }
  return (
    <div className="mt-1 space-y-1">
      <button type="button" onClick={toggle} className="font-comic-ui text-[10px] font-bold underline">
        {open ? "SEMBUNYIKAN PROMPT" : "LIHAT PROMPT"}
      </button>
      {open && (err ? <p className="text-[10px] text-comic-red">{err}</p> : <p className="whitespace-pre-line text-[10px] leading-snug">{text}</p>)}
    </div>
  );
}

// Hanya dirender untuk role admin. Backend juga membatasi lewat RLS (stories_select, prompt_logs_admin_select).
function AdminPanel({ api }) {
  const [showLogs, setShowLogs] = useState(true);
  const stories = useQuery(() => api.stories({ scope: "all" }), [api]);
  const logs = useQuery(
    async () => {
      const [rows, names] = await Promise.all([api.adminPrompts(), api.profileNames()]);
      return rows.map((r) => ({ ...r, username: names[r.user_id] ?? "?" }));
    },
    [api],
  );
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function run(id, fn) {
    setBusyId(id);
    setActionError("");
    try {
      await fn();
      stories.reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const toggleHidden = (s) => run(s.id, () => api.updateStory(s.id, { is_hidden: !s.is_hidden }));
  const removeStory = (s) => {
    if (!window.confirm(`Hapus "${s.title}" (admin)? Tidak bisa dibatalkan.`)) return;
    run(s.id, () => api.deleteStory(s.id));
  };

  return (
    <section className="space-y-3 pt-2">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 font-comic-title text-lg tracking-wider">
          <span className="inline-block h-2.5 w-2.5 bg-comic-red comic-border-2" aria-hidden="true" />
          PANEL ADMIN
        </h3>
        <button
          type="button"
          onClick={() => setShowLogs((v) => !v)}
          aria-pressed={showLogs}
          className="comic-btn inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-comic-title text-xs tracking-wider text-comic-ink dark:bg-dark-card dark:text-dark-fg"
        >
          {showLogs ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{showLogs ? "SEMBUNYIKAN LOG" : "TAMPILKAN LOG"}</span>
        </button>
      </div>

      {actionError && (
        <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
          {actionError}
        </p>
      )}

      <h4 className="font-comic-title text-sm tracking-wider">SEMUA CERITA ({stories.data?.length ?? 0})</h4>
      {stories.error && <p className="font-comic-ui text-xs font-bold text-comic-red">{stories.error}</p>}
      {(stories.data ?? []).map((s) => {
        const busy = busyId === s.id;
        return (
          <div key={s.id} className={`${CARD} flex items-center gap-3 p-3`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-1">
                {!s.is_public && <Tag className="bg-slate-300">PRIVAT</Tag>}
                {s.is_hidden && <Tag className="bg-comic-red text-white">DISEMBUNYIKAN</Tag>}
              </div>
              <p className="mt-1 truncate font-comic-title text-sm">{s.title}</p>
              <p className="truncate font-comic-ui text-[10px] opacity-70">{FORMAT_LABEL[s.format]} · {fmtDate(s.created_at)}</p>
              <AdminPrompt api={api} storyId={s.id} />
            </div>
            <div className="flex shrink-0 flex-col gap-1.5">
              <ComicButton
                onClick={() => toggleHidden(s)}
                disabled={busy}
                className="rounded-lg bg-white px-2 py-1 font-comic-ui text-[10px] font-bold text-comic-ink dark:bg-dark-bg dark:text-dark-fg"
              >
                {s.is_hidden ? "TAMPILKAN" : "SEMBUNYIKAN"}
              </ComicButton>
              <ComicButton
                onClick={() => removeStory(s)}
                disabled={busy}
                icon={Trash2}
                className="rounded-lg bg-comic-red px-2 py-1 font-comic-ui text-[10px] font-bold text-white"
              >
                HAPUS
              </ComicButton>
            </div>
          </div>
        );
      })}

      {showLogs && (
        <>
          <h4 className="pt-2 font-comic-title text-sm tracking-wider">LOG GENERASI ({logs.data?.length ?? 0})</h4>
          {logs.error && <p className="font-comic-ui text-xs font-bold text-comic-red">{logs.error}</p>}
          <div className="space-y-2">
            {(logs.data ?? []).map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 font-comic-ui text-[11px] font-bold comic-border-2 dark:bg-dark-card">
                <span className="truncate">@{l.username}</span>
                <span className="shrink-0 opacity-70">
                  Hal {l.page_no ?? "-"} · {fmtDate(l.created_at)}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Tag({ children, className }) {
  return (
    <span className={`rounded px-1.5 py-0.5 font-comic-title text-[9px] tracking-wider text-comic-ink comic-border-2 ${className}`}>
      {children}
    </span>
  );
}
