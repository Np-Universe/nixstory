import { createElement, useLayoutEffect, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChevronLeft, ChevronRight } from "lucide-react";

const SWIPE_PX = 50;
const SENTENCE_END = /[.!?…"”)*]$/;
// Penanda markdown (*, _) harus berpasangan dalam satu potongan, supaya italic/bold tidak bocor.
const balanced = (s) => (s.match(/\*/g) || []).length % 2 === 0 && (s.match(/(^|\s)_/g) || []).length % 2 === 0;

// Pecah teks jadi halaman yang muat utuh di satu layar. fits(list) = daftar potongan
// markdown muat di layar. Paragraf utuh dulu; kalau tidak muat, cari jumlah kata terbanyak
// yang muat (binary search), lalu mundur ke akhir kalimat supaya tidak memotong kalimat.
function paginate(text, fits) {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const pages = [];
  let cur = [];
  for (const para of paras) {
    let rest = para;
    while (rest) {
      if (fits([...cur, rest])) {
        cur.push(rest);
        break;
      }
      const words = rest.split(/\s+/);
      let lo = 0;
      let hi = words.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const cand = words.slice(0, mid).join(" ");
        if (balanced(cand) && fits([...cur, cand])) lo = mid;
        else hi = mid - 1;
      }
      let k = lo;
      if (k > 0) {
        for (let i = k - 1; i >= Math.ceil(k / 2); i -= 1) {
          if (SENTENCE_END.test(words[i]) && balanced(words.slice(0, i + 1).join(" "))) {
            k = i + 1;
            break;
          }
        }
        cur.push(words.slice(0, k).join(" "));
        rest = words.slice(k).join(" ");
      } else if (cur.length === 0) {
        // Satu kata pun tidak muat di halaman kosong: paksa maju supaya tidak loop.
        cur.push(words[0]);
        rest = words.slice(1).join(" ");
      }
      if (rest) {
        pages.push(cur);
        cur = [];
      }
    }
  }
  if (cur.length) pages.push(cur);
  return pages;
}

// Tampilan buku: satu halaman = satu layar penuh. Teks dipaginate lewat pengukuran DOM,
// jadi setiap halaman utuh dan tidak ada bagian yang nyasar ke layar lain.
// startAt "end": mulai dari halaman terakhir. onPrev / onEnd: pindah ke bab sebelum / sesudah.
export default function BookView({ content = "", label = "BAB", startAt = "start", onPrev, onEnd, fontSize, fontFamily }) {
  const vpRef = useRef(null);
  const measureRef = useRef(null);
  const measureBodyRef = useRef(null);
  const touchX = useRef(null);
  const pendingEnd = useRef(startAt === "end");
  const [screen, setScreen] = useState(0);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [fontsTick, setFontsTick] = useState(0);
  const [pages, setPages] = useState([[]]);

  // Ukur viewport. Dijalankan ulang saat ukuran layar berubah.
  useLayoutEffect(() => {
    const vp = vpRef.current;
    if (!vp) return undefined;
    // Lebar berubah = pagination ulang. Tinggi hanya boleh naik: keyboard (Android) memperkecil
    // viewport saat user mengetik di sheet, dan itu tidak boleh mengubah jumlah halaman.
    const update = () =>
      setBox((b) => {
        const w = vp.clientWidth;
        const h = vp.clientHeight;
        if (w !== b.w) return { w, h };
        return h > b.h ? { w, h } : b;
      });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(vp);
    document.fonts?.ready.then(() => setFontsTick((n) => n + 1));
    return () => ro.disconnect();
  }, []);

  // Bagi teks jadi halaman. Ukuran fontnya harus sama dengan halaman asli (style sama).
  useLayoutEffect(() => {
    const measure = measureRef.current;
    const body = measureBodyRef.current;
    if (!measure || !body || !box.w || !box.h) return;
    // Render markdown tiap kandidat ke HTML, lalu ukur tinggi layar ukur sungguhan.
    const html = (md) => renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, md));
    const fits = (list) => {
      body.innerHTML = list.map(html).join("");
      return measure.offsetHeight <= box.h;
    };
    const next = paginate(content, fits);
    body.innerHTML = "";
    setPages(next.length ? next : [[]]);
    if (pendingEnd.current) {
      pendingEnd.current = false;
      setScreen(Math.max(0, next.length - 1));
    }
  }, [content, fontSize, fontFamily, box.w, box.h, fontsTick]);

  const count = pages.length;
  const current = Math.min(screen, count - 1);

  const go = (n) => setScreen(Math.min(Math.max(n, 0), count - 1));
  // BERIKUT di halaman terakhir: pindah ke bab berikutnya (kalau ada).
  const next = () => {
    if (current >= count - 1) onEnd?.();
    else go(current + 1);
  };
  // SEBELUM di halaman pertama: pindah ke bab sebelumnya (kalau ada).
  const prev = () => {
    if (current <= 0) onPrev?.();
    else go(current - 1);
  };

  const style = { fontSize, fontFamily };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={vpRef}
        className="min-h-0 flex-1 overflow-hidden"
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          touchX.current = null;
          if (start == null) return;
          const dx = e.changedTouches[0].clientX - start;
          if (Math.abs(dx) >= SWIPE_PX) {
            if (dx < 0) next();
            else prev();
          }
        }}
      >
        <div className="page-box">
          <article className="markdown-body" style={style}>
            <section className="prose-story">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{(pages[current] ?? []).join("\n\n")}</ReactMarkdown>
            </section>
          </article>
        </div>
      </div>

      {/* Layar ukur tersembunyi: lebar sama dengan viewport, dipakai untuk menghitung halaman. */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="page-box invisible pointer-events-none absolute left-0 top-0"
        style={{ width: box.w }}
      >
        <article className="markdown-body" style={style}>
          <section ref={measureBodyRef} className="prose-story" />
        </article>
      </div>

      <nav className="flex shrink-0 items-center justify-between gap-2 pt-2 font-comic-ui">
        <button
          type="button"
          onClick={prev}
          disabled={current === 0 && !onPrev}
          className="comic-btn inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-40 dark:bg-dark-card dark:text-dark-fg"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          <span>SEBELUM</span>
        </button>
        <span className="text-center font-comic-title text-xs leading-tight tracking-wider" aria-live="polite">
          {label}
          <span className="block text-[10px] opacity-70">
            Halaman {current + 1} / {count}
          </span>
        </span>
        <button
          type="button"
          onClick={next}
          disabled={current >= count - 1 && !onEnd}
          className="comic-btn inline-flex items-center gap-1 rounded-xl bg-comic-yellow px-3 py-1.5 font-comic-title text-xs tracking-wider text-comic-ink disabled:opacity-40"
        >
          <span>BERIKUT</span>
          <ChevronRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
