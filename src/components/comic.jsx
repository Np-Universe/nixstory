import { Moon, Sun } from "lucide-react";

// Tombol komik. Ikon dan label dipisah jadi dua elemen (AGENTS.md: jangan dobel simbol).
export function ComicButton({ icon: Icon, spin = false, children, className = "", type = "button", ...props }) {
  return (
    <button type={type} className={`comic-btn inline-flex items-center justify-center gap-2 ${className}`} {...props}>
      {Icon ? <Icon className={`h-4 w-4 shrink-0 ${spin ? "animate-spin" : ""}`} strokeWidth={2.5} aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
}

// Stiker menonjol di pojok kartu, seperti "PILIHAN EDITOR!" di prototype.
export function ComicSticker({ children, className = "bg-comic-yellow", position = "-top-3.5 right-3" }) {
  return (
    <div
      className={`absolute ${position} z-10 rotate-3 comic-border-2 comic-shadow-sm px-3 py-0.5 font-comic-title text-xs text-comic-ink ${className}`}
    >
      {children}
    </div>
  );
}

export function DarkToggle({ dark, onToggle }) {
  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Ubah mode gelap atau terang"
      title="Ubah mode gelap / terang"
      className={`comic-btn rounded-xl p-2 ${dark ? "bg-dark-yellow text-comic-ink" : "bg-dark-card text-comic-yellow"}`}
    >
      <Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
}

// Sampul: gambar AI (coverUrl) kalau ada, kalau belum ada pakai desain judul + warna format.
export function StoryCover({ title, format, coverUrl, isAdult = false, className = "" }) {
  const isLight = format === "light_novel";
  const adultBadge = isAdult ? (
    <span className="absolute right-1 top-1 bg-red-600 px-1 font-comic-ui text-[9px] font-bold text-white">18+</span>
  ) : null;
  if (coverUrl) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img src={coverUrl} alt={`Sampul ${title}`} loading="lazy" className="h-full w-full object-cover" />
        <span className="absolute left-1 top-1 bg-comic-ink px-1 font-comic-ui text-[9px] font-bold text-white">
          {isLight ? "LIGHT NOVEL" : "NOVEL"}
        </span>
        {adultBadge}
      </div>
    );
  }
  return (
    <div
      className={`relative flex items-end justify-center overflow-hidden ${isLight ? "halftone-cyan" : "halftone-yellow"} ${className}`}
    >
      <span className="absolute left-1 top-1 bg-comic-ink px-1 font-comic-ui text-[9px] font-bold text-white">
        {isLight ? "LIGHT NOVEL" : "NOVEL"}
      </span>
      {adultBadge}
      <span className="line-clamp-3 px-2 pb-2 text-center font-comic-title text-lg leading-tight tracking-wide text-comic-ink">
        {title}
      </span>
    </div>
  );
}
