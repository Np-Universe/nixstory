import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { makeApi } from "../lib/nixApi";
import { useQuery } from "../lib/useQuery";
import { StoryCover } from "../components/comic";
import { CARD, FORMAT_LABEL, fmtDate } from "../lib/ui";

// Halaman admin: seluruh isi satu cerita (premis, arahan tiap bab, isi bab, log prompt).
// Hanya admin. RPC admin_story_full menolak non-admin di database.
export default function AdminStoryScreen({ session }) {
  const { id } = useParams();
  const api = useMemo(() => makeApi(session), [session]);
  const isAdmin = session.user.role === "admin";
  const data = useQuery(() => api.adminStoryFull(id), [api, id]);

  if (!isAdmin) {
    return <p className="p-6 text-center font-comic-ui text-sm font-bold">Khusus admin.</p>;
  }
  if (data.loading) {
    return <p className="p-6 text-center font-comic-ui text-sm font-bold opacity-70">Memuat cerita...</p>;
  }
  if (data.error || !data.data?.story) {
    return (
      <div className="space-y-3 p-6 text-center font-comic-ui">
        <p role="alert" className="bg-comic-red p-3 text-sm font-bold text-white comic-border-2">
          {data.error || "Cerita tidak ditemukan."}
        </p>
        <Link to="/profile" className="inline-block font-comic-title text-sm underline">KEMBALI KE PROFIL</Link>
      </div>
    );
  }

  const { story: s, pages = [], prompt_logs: logs = [], blacklist = [] } = data.data;

  return (
    <div className="space-y-5 px-4 pb-6 pt-4 font-comic-ui text-comic-ink dark:text-dark-fg">
      <Link
        to="/profile"
        aria-label="Kembali"
        className="comic-btn inline-flex items-center gap-1 rounded-lg bg-comic-yellow px-2.5 py-1 font-comic-title text-xs text-comic-ink"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        <span>KEMBALI</span>
      </Link>

      <div className="flex items-start gap-3">
        <StoryCover title={s.title} format={s.format} coverUrl={s.cover_url} isAdult={s.is_adult} className="h-28 w-20 shrink-0 rounded-xl comic-border-2" />
        <div className="min-w-0 space-y-1.5">
          <span className="inline-block bg-comic-red px-2 py-0.5 text-[10px] font-bold text-white comic-border-2">MODE ADMIN</span>
          <h1 className="font-comic-title text-2xl leading-tight tracking-wide">{s.title}</h1>
          <p className="text-[11px] opacity-70">
            {FORMAT_LABEL[s.format]} · {s.is_public ? "Publik" : "Privat"} · {s.is_hidden ? "Disembunyikan" : "Tampil"} · {s.is_adult ? "18+" : "Non-18+"} · {fmtDate(s.created_at)}
          </p>
        </div>
      </div>

      <Section title="PREMIS (PROMPT AWAL)">
        <p className="whitespace-pre-line text-sm leading-relaxed">{s.premise || "(kosong)"}</p>
      </Section>

      <Section title="SINOPSIS (AI)">
        <p className="whitespace-pre-line text-sm leading-relaxed">{s.summary || "(belum ada)"}</p>
      </Section>

      {s.legacy_summary && (
        <Section title="RINGKASAN SEBELUMNYA">
          <p className="whitespace-pre-line text-sm leading-relaxed">{s.legacy_summary}</p>
        </Section>
      )}

      {blacklist.length > 0 && (
        <Section title="BLACKLIST KATA">
          <p className="text-sm">{blacklist.join(", ")}</p>
        </Section>
      )}

      <Section title={`ISI CERITA (${pages.length} BAB)`}>
        {pages.length === 0 && <p className="text-sm opacity-70">Belum ada bab.</p>}
        <div className="space-y-4">
          {pages.map((p) => (
            <article key={p.page_no} className="space-y-2 border-t-2 border-dashed border-current/20 pt-3">
              <h3 className="font-comic-title text-sm tracking-wider">
                BAB {p.page_no}{p.chapter_title ? `: ${p.chapter_title}` : ""}
              </h3>
              {p.direction && (
                <div className="bg-comic-cream p-2 text-xs comic-border-2 dark:bg-dark-bg">
                  <span className="font-bold">Arahan bab:</span> {p.direction}
                </div>
              )}
              <p className="whitespace-pre-line text-sm leading-relaxed">{p.content}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section title={`LOG PROMPT (${logs.length})`}>
        {logs.length === 0 && <p className="text-sm opacity-70">Belum ada log.</p>}
        <ul className="space-y-2">
          {logs.map((l) => (
            <li key={l.id} className="bg-comic-cream p-2 text-xs comic-border-2 dark:bg-dark-bg">
              <div className="mb-1 font-bold">
                {l.action}{l.page_no ? ` · Bab ${l.page_no}` : ""} · {fmtDate(l.created_at)}
              </div>
              <p className="whitespace-pre-line leading-snug">{l.prompt_text}</p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className={`${CARD} space-y-2 p-4`}>
      <h2 className="font-comic-title text-sm tracking-wider">{title}</h2>
      {children}
    </section>
  );
}
