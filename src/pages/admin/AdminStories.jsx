import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Search, Trash2 } from "lucide-react";
import { makeApi } from "../../lib/nixApi";
import { useQuery } from "../../lib/useQuery";
import { ADMIN_CARD_BASE, AdminBadge, AdminPageTitle } from "../../components/AdminShell";
import { ADMIN_INPUT } from "./AdminUsers";
import { FORMAT_LABEL, fmtDate } from "../../lib/ui";

const FILTERS = [
  { key: "all", label: "SEMUA" },
  { key: "public", label: "PUBLIK" },
  { key: "private", label: "PRIVAT" },
  { key: "adult", label: "18+" },
  { key: "hidden", label: "TERSEMBUNYI" },
];

export default function AdminStories({ session }) {
  const api = useMemo(() => makeApi(session), [session]);
  const stories = useQuery(() => api.stories({ scope: "all", limit: 1000 }), [api]);
  const users = useQuery(() => api.adminUsers(), [api]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const names = useMemo(() => Object.fromEntries((users.data ?? []).map((u) => [u.id, u.username])), [users.data]);

  const list = (stories.data ?? []).filter((s) => {
    if (q.trim() && !`${s.title} ${names[s.user_id] ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (filter === "public") return s.is_public && !s.is_hidden;
    if (filter === "private") return !s.is_public;
    if (filter === "adult") return s.is_adult;
    if (filter === "hidden") return s.is_hidden;
    return true;
  });

  async function run(id, fn) {
    setBusyId(id);
    setError("");
    try {
      await fn();
      stories.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const toggleHidden = (s) => run(s.id, () => api.updateStory(s.id, { is_hidden: !s.is_hidden }));
  const remove = (s) => {
    if (!window.confirm(`Hapus "${s.title}" milik @${names[s.user_id] ?? "?"}? Tidak bisa dibatalkan.`)) return;
    run(s.id, () => api.deleteStory(s.id));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminPageTitle sub="Semua cerita, termasuk privat dan tersembunyi.">CERITA</AdminPageTitle>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul atau pemilik..."
            aria-label="Cari cerita"
            className={ADMIN_INPUT}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`comic-btn rounded-lg px-2.5 py-1 font-comic-title text-xs tracking-wider text-comic-ink ${
                filter === f.key ? "bg-comic-yellow" : "bg-white dark:bg-dark-card dark:text-dark-fg"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
          {error}
        </p>
      )}
      {stories.loading && <p className="font-comic-ui text-sm font-bold opacity-70">Memuat cerita...</p>}

      {!stories.loading && (
        <div className={`${ADMIN_CARD_BASE} overflow-x-auto`}>
          <table className="w-full min-w-[760px] text-left font-comic-ui text-sm">
            <thead>
              <tr className="border-b-[3px] border-comic-ink bg-comic-yellow/40 dark:border-dark-fg">
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">JUDUL</th>
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">PEMILIK</th>
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">STATUS</th>
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">DIBUAT</th>
                <th className="px-3 py-2 text-right font-comic-title text-xs tracking-wider">AKSI</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className="border-b-2 border-current/10 last:border-0 hover:bg-comic-yellow/15">
                  <td className="px-3 py-2">
                    <Link to={`/stories/${s.id}`} className="block max-w-[280px] truncate font-bold underline" title={s.title}>
                      {s.title}
                    </Link>
                    <span className="font-comic-ui text-[10px] opacity-60">{FORMAT_LABEL[s.format]}</span>
                  </td>
                  <td className="px-3 py-2">
                    <Link to={`/admin/users/${s.user_id}`} className="underline">
                      @{names[s.user_id] ?? "?"}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      <AdminBadge tone={s.is_public ? "bg-emerald-400 text-comic-ink" : "bg-slate-300 text-comic-ink"}>{s.is_public ? "PUBLIK" : "PRIVAT"}</AdminBadge>
                      {s.is_adult && <AdminBadge tone="bg-comic-red text-white">18+</AdminBadge>}
                      {s.is_hidden && <AdminBadge tone="bg-comic-red text-white">HIDDEN</AdminBadge>}
                    </div>
                  </td>
                  <td className="px-3 py-2 opacity-70">{fmtDate(s.created_at)}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => toggleHidden(s)}
                        aria-label={s.is_hidden ? "Tampilkan cerita" : "Sembunyikan cerita"}
                        title={s.is_hidden ? "Tampilkan" : "Sembunyikan"}
                        className="comic-btn rounded-lg bg-white p-1.5 text-comic-ink disabled:opacity-60 dark:bg-dark-bg dark:text-dark-fg"
                      >
                        {s.is_hidden ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => remove(s)}
                        aria-label="Hapus cerita"
                        title="Hapus cerita"
                        className="comic-btn rounded-lg bg-comic-red p-1.5 text-white disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center font-comic-ui text-sm opacity-70">
                    Tidak ada cerita yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}