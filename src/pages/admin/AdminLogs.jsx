import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { makeApi } from "../../lib/nixApi";
import { useQuery } from "../../lib/useQuery";
import { ADMIN_CARD, ADMIN_CARD_BASE, AdminBadge, AdminPageTitle } from "../../components/AdminShell";
import { ADMIN_INPUT } from "./AdminUsers";

function fmtDateTime(iso) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminLogs({ session }) {
  const api = useMemo(() => makeApi(session), [session]);
  const logs = useQuery(() => api.adminPrompts(), [api]);
  const stories = useQuery(() => api.stories({ scope: "all", limit: 1000 }), [api]);
  const users = useQuery(() => api.adminUsers(), [api]);
  const [q, setQ] = useState("");

  const names = useMemo(() => Object.fromEntries((users.data ?? []).map((u) => [u.id, u.username])), [users.data]);
  const titles = useMemo(() => Object.fromEntries((stories.data ?? []).map((s) => [s.id, s.title])), [stories.data]);

  const list = (logs.data ?? []).filter((l) => {
    if (!q.trim()) return true;
    const hay = `${names[l.user_id] ?? ""} ${titles[l.story_id] ?? ""} ${l.action} ${l.prompt_text}`.toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <AdminPageTitle sub="Semua prompt user. Hanya admin yang bisa melihat.">LOG PROMPT</AdminPageTitle>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari user, cerita, atau isi prompt..."
          aria-label="Cari log"
          className={ADMIN_INPUT}
        />
      </div>

      {logs.error && (
        <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
          {logs.error}
        </p>
      )}
      {logs.loading && <p className="font-comic-ui text-sm font-bold opacity-70">Memuat log...</p>}

      {!logs.loading && !logs.error && (
        <div className="space-y-2">
          {list.map((l) => (
            <details key={l.id} className={`${ADMIN_CARD_BASE} px-4 py-3`}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 font-comic-ui text-sm font-bold">
                <span className="truncate">@{names[l.user_id] ?? "?"}</span>
                <AdminBadge tone="bg-comic-cyan text-comic-ink">{String(l.action || "-").toUpperCase()}</AdminBadge>
                {l.page_no != null && <AdminBadge tone="bg-slate-300 text-comic-ink">HAL {l.page_no}</AdminBadge>}
                <span className="min-w-0 flex-1 truncate opacity-70">{titles[l.story_id] ?? "-"}</span>
                <span className="shrink-0 font-comic-ui text-[10px] opacity-60">{fmtDateTime(l.created_at)}</span>
              </summary>
              <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-comic-cream p-3 font-comic-ui text-xs font-semibold text-comic-ink comic-border-2 dark:bg-dark-bg dark:text-dark-fg">
                {l.prompt_text}
              </pre>
            </details>
          ))}
          {list.length === 0 && <p className={`${ADMIN_CARD} font-comic-ui text-sm opacity-70`}>Tidak ada log yang cocok.</p>}
        </div>
      )}
    </div>
  );
}