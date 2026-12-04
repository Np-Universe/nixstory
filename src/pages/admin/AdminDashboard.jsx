import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Ban } from "lucide-react";
import { makeApi } from "../../lib/nixApi";
import { useQuery } from "../../lib/useQuery";
import { ADMIN_CARD, AdminBadge, AdminPageTitle, AdminStat } from "../../components/AdminShell";
import { fmtDate } from "../../lib/ui";

export default function AdminDashboard({ session }) {
  const api = useMemo(() => makeApi(session), [session]);
  const users = useQuery(() => api.adminUsers(), [api]);
  const stories = useQuery(() => api.stories({ scope: "all", limit: 1000 }), [api]);
  const runs = useQuery(() => api.adminRuns(), [api]);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const userList = users.data ?? [];
  const storyList = useMemo(() => stories.data ?? [], [stories.data]);
  const runList = runs.data ?? [];
  const running = runList.filter((r) => r.status === "running");
  const titleOf = useMemo(() => Object.fromEntries(storyList.map((s) => [s.id, s.title])), [storyList]);

  const publicCount = storyList.filter((s) => s.is_public && !s.is_hidden).length;
  const privateCount = storyList.filter((s) => !s.is_public).length;
  const adultCount = storyList.filter((s) => s.is_adult).length;
  const adminCount = userList.filter((u) => u.role === "admin").length;

  async function cancel(runId) {
    setBusyId(runId);
    setError("");
    try {
      await api.cancelRun(runId);
      runs.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const loading = users.loading || stories.loading || runs.loading;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <AdminPageTitle sub="Ringkasan seluruh NixStory.">RINGKASAN</AdminPageTitle>

      {error && (
        <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
          {error}
        </p>
      )}

      {loading ? (
        <p className="font-comic-ui text-sm font-bold opacity-70">Memuat data...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <AdminStat label="Pengguna" value={userList.length} />
            <AdminStat label="Admin" value={adminCount} tone="text-comic-red dark:text-dark-red" />
            <AdminStat label="Cerita" value={storyList.length} />
            <AdminStat label="Publik" value={publicCount} tone="text-emerald-600 dark:text-emerald-400" />
            <AdminStat label="Privat" value={privateCount} />
            <AdminStat label="18+" value={adultCount} tone="text-comic-red dark:text-dark-red" />
            <AdminStat label="Tersembunyi" value={storyList.filter((s) => s.is_hidden).length} />
            <AdminStat label="Generasi Aktif" value={running.length} tone="text-comic-cyan" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className={`${ADMIN_CARD} space-y-2`}>
              <div className="flex items-center justify-between">
                <h3 className="font-comic-title text-lg tracking-wider">PENGGUNA TERBARU</h3>
                <Link to="/admin/users" className="font-comic-ui text-xs font-bold underline">
                  Semua
                </Link>
              </div>
              {userList.slice(0, 6).map((u) => (
                <Link
                  key={u.id}
                  to={`/admin/users/${u.id}`}
                  className="flex items-center justify-between gap-2 border-b-2 border-dashed border-current/10 py-1.5 last:border-0"
                >
                  <span className="truncate font-comic-ui text-sm font-bold">@{u.username}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    {u.role === "admin" && <AdminBadge tone="bg-comic-red text-white">ADMIN</AdminBadge>}
                    <span className="font-comic-ui text-[10px] opacity-60">{fmtDate(u.created_at)}</span>
                  </span>
                </Link>
              ))}
              {userList.length === 0 && <p className="font-comic-ui text-xs opacity-70">Belum ada pengguna.</p>}
            </section>

            <section className={`${ADMIN_CARD} space-y-2`}>
              <div className="flex items-center justify-between">
                <h3 className="font-comic-title text-lg tracking-wider">CERITA TERBARU</h3>
                <Link to="/admin/stories" className="font-comic-ui text-xs font-bold underline">
                  Semua
                </Link>
              </div>
              {storyList.slice(0, 6).map((s) => (
                <Link
                  key={s.id}
                  to={`/stories/${s.id}`}
                  className="flex items-center justify-between gap-2 border-b-2 border-dashed border-current/10 py-1.5 last:border-0"
                >
                  <span className="truncate font-comic-ui text-sm font-bold">{s.title}</span>
                  <span className="flex shrink-0 gap-1">
                    {!s.is_public && <AdminBadge tone="bg-slate-300 text-comic-ink">PRIVAT</AdminBadge>}
                    {s.is_adult && <AdminBadge tone="bg-comic-red text-white">18+</AdminBadge>}
                  </span>
                </Link>
              ))}
              {storyList.length === 0 && <p className="font-comic-ui text-xs opacity-70">Belum ada cerita.</p>}
            </section>
          </div>

          <section className={`${ADMIN_CARD} space-y-2`}>
            <h3 className="font-comic-title text-lg tracking-wider">GENERASI BERJALAN ({running.length})</h3>
            {running.length === 0 && <p className="font-comic-ui text-xs opacity-70">Tidak ada generasi yang berjalan.</p>}
            {running.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 border-b-2 border-dashed border-current/10 py-2 last:border-0">
                <div className="min-w-0">
                  <p className="truncate font-comic-ui text-sm font-bold">{titleOf[r.story_id] ?? r.story_id}</p>
                  <p className="font-comic-ui text-[10px] opacity-60">
                    Halaman {r.current_page ?? "-"} · {r.progress ?? 0}% · {fmtDate(r.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => cancel(r.id)}
                  className="comic-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-comic-red px-2.5 py-1 font-comic-title text-xs tracking-wider text-white disabled:opacity-60"
                >
                  <Ban className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  <span>BATALKAN</span>
                </button>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}