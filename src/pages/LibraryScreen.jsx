import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { makeApi } from "../lib/nixApi";
import { useQuery } from "../lib/useQuery";
import { useDark } from "../lib/theme";
import { ComicSticker, DarkToggle, StoryCover } from "../components/comic";
import { CARD, FORMAT_LABEL } from "../lib/ui";

const SCOPES = [
  { value: "public", label: "SEMUA CERITA" },
  { value: "mine", label: "CERITA SAYA" },
];

const FORMATS = [
  { value: "", label: "SEMUA" },
  { value: "novel", label: "NOVEL" },
  { value: "light_novel", label: "LIGHT NOVEL" },
];

export default function LibraryScreen({ session }) {
  const api = useMemo(() => makeApi(session), [session]);
  const [dark, toggleDark] = useDark();
  const [scope, setScope] = useState("public");
  const [format, setFormat] = useState("");
  const { data, error, loading, reload } = useQuery(
    () => api.stories({ scope, format, uid: session.user.id }),
    [api, scope, format, session.user.id],
  );
  const list = data ?? [];

  return (
    <div className="halftone-subtle min-h-full space-y-5 p-4 pb-6 text-comic-ink dark:text-dark-fg">
      <header className="flex items-start justify-between pt-1">
        <div>
          <div className="inline-block -rotate-1 bg-comic-yellow px-3 py-1 text-comic-ink comic-border comic-shadow-sm">
            <span className="font-comic-title text-2xl tracking-wider">RAK BUKU SAYA</span>
          </div>
          <p className="mt-1 font-comic-ui text-xs font-semibold opacity-75">Koleksi novel dan light novel AI</p>
        </div>
        <DarkToggle dark={dark} onToggle={toggleDark} />
      </header>

      <div className="grid grid-cols-2 gap-2">
        {SCOPES.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={scope === s.value}
            onClick={() => setScope(s.value)}
            className={`comic-btn rounded-xl px-2.5 py-2 font-comic-title text-xs tracking-wider text-comic-ink ${
              scope === s.value ? "bg-comic-yellow" : "bg-white dark:bg-dark-card dark:text-dark-fg"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FORMATS.map((f) => (
          <button
            key={f.label}
            type="button"
            aria-pressed={format === f.value}
            onClick={() => setFormat(f.value)}
            className={`comic-btn shrink-0 rounded-lg px-3 py-1 font-comic-ui text-xs font-bold text-comic-ink ${
              format === f.value ? "bg-comic-cyan" : "bg-white dark:bg-dark-card dark:text-dark-fg"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <p className="text-center font-comic-ui text-sm font-bold opacity-70">Memuat rak...</p>}

      {error && (
        <div role="alert" className="space-y-2 bg-comic-red p-3 text-white comic-border-2">
          <p className="font-comic-ui text-sm font-bold">{error}</p>
          <button type="button" onClick={reload} className="rounded-lg bg-white px-3 py-1 font-comic-title text-xs text-comic-ink comic-border-2">
            COBA LAGI
          </button>
        </div>
      )}

      {!loading && !error && list.length === 0 && (
        <div className={`${CARD} space-y-3 p-7 text-center`}>
          <h3 className="font-comic-title text-xl">RAK BUKUMU MASIH KOSONG!</h3>
          <p className="font-comic-ui text-xs opacity-75">
            {scope === "mine" ? "Kamu belum membuat cerita. Mulai dari tab BIKIN." : "Belum ada cerita publik untuk filter ini."}
          </p>
          <Link to="/create" className="comic-btn inline-block rounded-xl bg-comic-red px-5 py-2 font-comic-title text-sm tracking-wider text-white">
            BIKIN CERITA
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {list.map((s) => (
          <Link key={s.id} to={`/stories/${s.id}`} className={`${CARD} relative flex items-center gap-3 p-3`}>
            {!s.is_public && (
              <ComicSticker className="bg-comic-cyan" position="-top-2.5 right-3">
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  PRIVAT
                </span>
              </ComicSticker>
            )}
            <StoryCover title={s.title} format={s.format} coverUrl={s.cover_url} isAdult={s.is_adult} className="h-22 w-16 shrink-0 rounded-xl comic-border-2" />
            <div className="min-w-0 flex-1">
              <span className="inline-block bg-comic-yellow px-1.5 py-0.5 font-comic-ui text-[10px] font-bold text-comic-ink comic-border-2">
                {FORMAT_LABEL[s.format]}
              </span>
              <h4 className="mt-1 truncate font-comic-title text-base leading-tight">{s.title}</h4>
              <p className="line-clamp-2 text-[11px] opacity-75">{s.premise}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
