// Gabung className tanpa dependensi tambahan.
export function cn(...parts) {
  return parts.filter(Boolean).join(" ");
}
