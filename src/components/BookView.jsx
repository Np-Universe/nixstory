import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const SWIPE_PX = 50;

// Tampilan buku: isi dipecah jadi kolom CSS, 1 kolom = 1 layar. Layar digeser pakai
// transform (bukan scrollLeft) supaya kolom sebelah tidak pernah ikut terlihat.
// Lebar kolom = lebar viewport dan column-gap = lebar viewport, jadi tiap layar pas
// satu kolom. Navigasi (SEBELUM/BERIKUT) berada di luar viewport.
// startAt "end": mulai dari layar terakhir. onPrev / onEnd: pindah ke bab sebelum / sesudah.
export default function BookView({ children, contentKey, label = "BAB", startAt = "start", onPrev, onEnd }) {
  const vpRef = useRef(null);
  const colRef = useRef(null);
  const touchX = useRef(null);
  const pendingEnd = useRef(startAt === "end");
  const [screen, setScreen] = useState(0);
  const [count, setCount] = useState(1);
  const [vpW, setVpW] = useState(0);

  // Ukur lebar viewport dan jumlah layar dari tinggi konten yang dibagi kolom.
  const measure = useCallback(() => {
    const vp = vpRef.current;
    const col = colRef.current;
    if (!vp || !col) return;
    const w = vp.clientWidth;
    if (!w) return;
    // Setiap kolom = satu layar penuh (lebar viewport + gap sama dengan w).
    // scrollWidth = jumlah kolom * (w + gap). Hitung dengan pembagi yang sama.
    const n = Math.max(1, Math.ceil((col.scrollWidth + w) / (w * 2)));
    setVpW(w);
    setCount(n);
    if (pendingEnd.current) {
      pendingEnd.current = false;
      setScreen(n - 1);
    }
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, contentKey, vpW]);

  useEffect(() => {
    const vp = vpRef.current;
    if (!vp) return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const current = Math.min(screen, count - 1);

  const go = (n) => setScreen(Math.min(Math.max(n, 0), count - 1));
  // BERIKUT di layar terakhir: pindah ke bab berikutnya (kalau ada).
  const next = () => {
    if (current >= count - 1) onEnd?.();
    else go(current + 1);
  };
  // SEBELUM di layar pertama: pindah ke bab sebelumnya (kalau ada).
  const prev = () => {
    if (current <= 0) onPrev?.();
    else go(current - 1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
        <div
          ref={colRef}
          className="book-flow h-full"
          style={{
            width: "100%",
            columnWidth: vpW || undefined,
            columnGap: vpW ? `${vpW}px` : undefined,
            columnFill: "auto",
            transform: `translateX(-${current * vpW}px)`,
            transition: "none",
            opacity: vpW ? 1 : 0,
          }}
        >
          {children}
        </div>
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
