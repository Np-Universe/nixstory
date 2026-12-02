import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, X, Zap } from "lucide-react";
import { makeApi } from "../lib/nixApi";
import { useQuery } from "../lib/useQuery";
import { useDark } from "../lib/theme";
import { ComicButton, ComicSticker, DarkToggle, StoryCover } from "../components/comic";
import { CARD, FORMAT_LABEL, fmtDate } from "../lib/ui";

export default function HomeScreen({ session }) {
  const api = useMemo(() => makeApi(session), [session]);
  const { data, error, loading, reload } = useQuery(() => api.stories({ scope: "public" }), [api]);
  const [dark, toggleDark] = useDark();
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");

  const list = data ?? [];
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? list.filter((s) => s.title.toLowerCase().includes(needle) || (s.summary || "").toLowerCase().includes(needle))
    : list;
  const featured = list[0];

  function toggleSearch() {
    setSearchOpen((o) => !o);
    setQ("");
  }

  return (
    <div className="halftone-subtle min-h-full space-y-5 p-4 pb-6 text-comic-ink dark:text-dark-fg">
      <header className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <div className="-rotate-2 bg-comic-red px-3 py-1 comic-border comic-shadow-sm">
            <span className="font-comic-title text-2xl tracking-wider text-comic-yellow drop-shadow-[1.5px_1.5px_0px_#111]">
              NIXSTORY
            </span>
          </div>
          <span className="rotate-2 bg-comic-cyan px-1.5 py-0.5 font-comic-ui text-[10px] font-bold text-comic-ink comic-border-2">
            AI NOVEL
          </span>
        </div>
        <div className="flex items-center gap-2">
          <DarkToggle dark={dark} onToggle={toggleDark} />
          <button
            type="button"
            onClick={toggleSearch}
            aria-label="Cari novel"
            className={`comic-btn rounded-xl p-2 ${
              searchOpen ? "bg-comic-yellow text-comic-ink" : "bg-white text-comic-ink dark:bg-dark-card dark:text-dark-fg"
            }`}
          >
            {searchOpen ? <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> : <Search className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className={`${CARD} flex items-center gap-2 p-2`}>
          <Search className="ml-1 h-4 w-4 opacity-60" aria-hidden="true" />
          <input
            type="search"
            aria-label="Cari judul novel"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul atau premis cerita..."
            className="w-full bg-transparent font-comic-ui text-xs font-semibold focus:outline-none"
          />
        </div>
      )}

      {loading && <p className="text-center font-comic-ui text-sm font-bold opacity-70">Memuat cerita...</p>}

      {error && (
        <div role="alert" className="space-y-2 bg-comic-red p-3 text-white comic-border-2">
          <p className="font-comic-ui text-sm font-bold">{error}</p>
          <ComicButton onClick={reload} className="rounded-lg bg-white px-3 py-1 font-comic-title text-xs text-comic-ink">
            COBA LAGI
          </ComicButton>
        </div>
      )}

      {!loading && !error && list.length === 0 && (
        <div className={`${CARD} space-y-2 p-6 text-center`}>
          <span className="comic-border-2 bg-comic-cyan px-3 py-1 font-comic-title text-sm text-comic-ink">BELUM ADA</span>
          <p className="font-comic-ui text-sm font-bold">Belum ada cerita publik. Jadi yang pertama lewat tab BIKIN.</p>
        </div>
      )}

      {featured && !needle && (
        <Link to={`/stories/${featured.id}`} className="relative mt-3 block">
          <ComicSticker>LATEST RELEASE</ComicSticker>
          <div className="halftone-yellow space-y-0 rounded-2xl p-3.5 text-comic-ink comic-border comic-shadow-lg">
            <div className="flex items-center gap-3.5">
              <StoryCover
                title={featured.title}
                format={featured.format}
                coverUrl={featured.cover_url}
                isAdult={featured.is_adult}
                className="h-32 w-24 shrink-0 rounded-xl comic-border comic-shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <span className="mb-1 inline-block bg-comic-red px-2 py-0.5 font-comic-ui text-[10px] font-bold text-white comic-border-2">
                  {FORMAT_LABEL[featured.format]}
                </span>
                <h2 className="line-clamp-2 font-comic-title text-xl leading-tight tracking-wide">{featured.title}</h2>
                <p className="mt-1 line-clamp-2 text-[11px] text-comic-ink/85">{featured.summary}</p>
                <span className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-comic-ink px-3 py-1 font-comic-title text-xs tracking-wider text-comic-yellow">
                  <span>BACA SEKARANG</span>
                  <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
                </span>
              </div>
            </div>
          </div>
        </Link>
      )}

      {list.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 font-comic-title text-lg tracking-wider">
              <span className="inline-block h-2.5 w-2.5 bg-comic-red comic-border-2" aria-hidden="true" />
              {needle ? "HASIL PENCARIAN" : "CERITA AI TERBARU"}
            </h3>
            <span className="font-comic-ui text-xs font-bold opacity-70">{shown.length} Cerita</span>
          </div>

          {shown.length === 0 ? (
            <div className={`${CARD} space-y-2 p-6 text-center`}>
              <span className="comic-border-2 bg-comic-red px-3 py-0.5 font-comic-title text-sm text-white">ZONK!</span>
              <p className="font-comic-ui text-sm font-bold">Cerita tidak ditemukan untuk kata kunci itu.</p>
              <ComicButton onClick={() => setQ("")} className="mt-2 rounded-xl bg-comic-yellow px-4 py-1.5 font-comic-title text-sm text-comic-ink">
                TAMPILKAN SEMUA
              </ComicButton>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5">
              {shown.map((s) => (
                <Link
                  key={s.id}
                  to={`/stories/${s.id}`}
                  className={`${CARD} flex flex-col p-2.5 transition-transform hover:-translate-y-0.5`}
                >
                  <StoryCover title={s.title} format={s.format} coverUrl={s.cover_url} isAdult={s.is_adult} className="mb-2 aspect-[3/4] w-full rounded-xl comic-border-2" />
                  <div className="mb-1 flex items-center justify-between font-comic-ui text-[10px] font-bold">
                    <span className="bg-comic-yellow px-1.5 py-0.5 text-comic-ink comic-border-2">{FORMAT_LABEL[s.format]}</span>
                    <span className="opacity-70">{fmtDate(s.created_at)}</span>
                  </div>
                  <h4 className="line-clamp-2 font-comic-title text-base leading-tight tracking-wide">{s.title}</h4>
                  <p className="mt-0.5 line-clamp-2 text-[11px] opacity-75">{s.summary}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
