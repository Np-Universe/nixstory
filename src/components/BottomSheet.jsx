import { useEffect } from "react";
import { X } from "lucide-react";

// Panel bawah (bottom sheet). Overlay gelap + panel naik dari bawah.
// Tutup lewat tombol, tap overlay, atau tombol Escape.
export default function BottomSheet({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button type="button" aria-label="Tutup panel" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-prose rounded-t-2xl border-t-[3px] border-comic-ink bg-white p-4 pb-[calc(env(safe-area-inset-bottom)+16px)] font-comic-ui text-comic-ink comic-shadow-lg dark:border-dark-fg dark:bg-dark-card dark:text-dark-fg"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="font-comic-title text-sm tracking-wider">{title}</span>
          <button
            type="button"
            aria-label="Tutup panel"
            onClick={onClose}
            className="comic-btn inline-flex h-8 w-8 items-center justify-center rounded-lg bg-comic-red text-white"
          >
            <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
