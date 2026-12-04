import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { makeApi } from "../../lib/nixApi";
import { useQuery } from "../../lib/useQuery";
import { ADMIN_CARD_BASE, AdminBadge, AdminPageTitle } from "../../components/AdminShell";
import { fmtDate } from "../../lib/ui";

export const ADMIN_INPUT =
  "w-full rounded-xl border-2 border-comic-ink bg-comic-cream px-9 py-2 font-comic-ui text-sm font-semibold text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg";

export default function AdminUsers({ session }) {
  const api = useMemo(() => makeApi(session), [session]);
  const users = useQuery(() => api.adminUsers(), [api]);
  const stories = useQuery(() => api.stories({ scope: "all", limit: 1000 }), [api]);
  const [q, setQ] = useState("");

  const storyCount = useMemo(() => {
    const map = {};
    for (const s of stories.data ?? []) map[s.user_id] = (map[s.user_id] ?? 0) + 1;
    return map;
  }, [stories.data]);

  const list = (users.data ?? []).filter((u) => u.username.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <AdminPageTitle sub="Klik pengguna untuk melihat koleksi novel dan mengelola akun.">PENGGUNA</AdminPageTitle>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari username..."
          aria-label="Cari username"
          className={ADMIN_INPUT}
        />
      </div>

      {users.error && (
        <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
          {users.error}
        </p>
      )}
      {users.loading && <p className="font-comic-ui text-sm font-bold opacity-70">Memuat pengguna...</p>}

      {!users.loading && !users.error && (
        <div className={`${ADMIN_CARD_BASE} overflow-x-auto`}>
          <table className="w-full min-w-[640px] text-left font-comic-ui text-sm">
            <thead>
              <tr className="border-b-[3px] border-comic-ink bg-comic-yellow/40 dark:border-dark-fg">
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">PENGGUNA</th>
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">ROLE</th>
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">CERITA</th>
                <th className="px-3 py-2 font-comic-title text-xs tracking-wider">DIBUAT</th>
                <th className="px-3 py-2 text-right font-comic-title text-xs tracking-wider">AKSI</th>
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id} className="border-b-2 border-current/10 last:border-0 hover:bg-comic-yellow/15">
                  <td className="px-3 py-2">
                    <Link to={`/admin/users/${u.id}`} className="font-bold underline">
                      @{u.username}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    {u.role === "admin" ? <AdminBadge tone="bg-comic-red text-white">ADMIN</AdminBadge> : <AdminBadge tone="bg-slate-300 text-comic-ink">USER</AdminBadge>}
                  </td>
                  <td className="px-3 py-2">{storyCount[u.id] ?? 0}</td>
                  <td className="px-3 py-2 opacity-70">{fmtDate(u.created_at)}</td>
                  <td className="px-3 py-2 text-right">
                    <Link
                      to={`/admin/users/${u.id}`}
                      className="comic-btn inline-block rounded-lg bg-comic-cyan px-2.5 py-1 font-comic-title text-xs tracking-wider text-comic-ink"
                    >
                      DETAIL
                    </Link>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center font-comic-ui text-sm opacity-70">
                    Tidak ada pengguna yang cocok.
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