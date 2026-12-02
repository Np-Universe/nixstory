import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const SWIPE_PX = 50;

// Tampilan buku: isi dipecah jadi kolom CSS, 1 kolom = 1 layar. Pindah layar lewat
// scrollLeft pada viewport horizontal (overflow hidden), tanpa scroll vertikal.
// Navigasi (SEBELUM/BERIKUT) berada di luar viewport, jadi tidak ikut bergeser.
// startAt "end": mulai dari layar terakhir (dipakai saat kembali dari bab berikutnya).
// onPrev / onEnd: pindah ke bab sebelum / sesudah. Parent memberi key per bab supaya
// state layar selalu bersih saat bab berganti.
export default function BookView({ children, contentKey, label = "BAB", startAt = "start", onPrev, onEnd }) {
  const vpRef = useRef(null);
  const colRef = useRef(null);
  const touchX = useRef(null);
  const pendingEnd = useRef(startAt === "end");
  const [screen, setScreen] = useState(0);
  const [count, setCount] = useState(1);
  const [vpW, setVpW] = useState(0);

  // Ukur lebar layar dan jumlah layar. Dijalankan ulang saat konten/ukuran berubah.
  // Layar terakhir hanya dihitung setelah columnWidth terpasang di DOM (pengukuran valid).
  const measure = useCallback(() => {
    const vp = vpRef.current;
    const col = colRef.current;
    if (!vp || !col) return;
    const w = vp.clientWidth;
    if (!w) return;
    const n = Math.max(1, Math.round(col.scrollWidth / w));
    setVpW(w);
    setCount(n);
    if (pendingEnd.current && col.style.columnWidth) {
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

  // Pindah layar langsung (tanpa animasi), supaya navigasi tidak terasa bergeser.
  useLayoutEffect(() => {
    const vp = vpRef.current;
    if (!vp || !vp.clientWidth) return;
    vp.scrollLeft = current * vp.clientWidth;
  }, [current, vpW]);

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
          style={{ width: "100%", columnWidth: vpW || undefined, columnGap: 0, columnFill: "auto", opacity: vpW ? 1 : 0 }}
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
