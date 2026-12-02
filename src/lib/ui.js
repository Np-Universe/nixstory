// Kelas surface bersama. Prototype: kartu putih / #1E2130 saat gelap.
export const SURFACE = "bg-white text-comic-ink dark:bg-dark-card dark:text-dark-fg";
export const CARD = `rounded-2xl comic-border comic-shadow ${SURFACE}`;

export const FORMAT_LABEL = { novel: "NOVEL", light_novel: "LIGHT NOVEL" };

export function fmtDate(iso) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
