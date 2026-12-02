# NixStory

Aplikasi baca novel dan pembuat cerita dengan AI. Dibuat dengan React + Vite + Tailwind v4, dibungkus Capacitor untuk Android (`com.nixoverse.nixstory`).

## Fitur

- **Login username + password** (tanpa email).
- **Beranda**: cerita unggulan dan daftar cerita publik.
- **Bikin**: buat cerita dari premis. Judul kosong dibuat AI. Bab pertama langsung ditulis AI.
- **Rak Buku**: daftar cerita, termasuk kategori light novel.
- **Profil**: cerita milik sendiri dan logout.
- **Detail cerita**: sampul, sinopsis (diperbarui AI tiap bab), daftar bab, publish/private, dan tulis bab baru.
- **Reader**: satu bab per layar, tombol SEBELUM/BERIKUT tetap di tempat, lanjut otomatis ke bab berikutnya/sebelumnya. Panel Aa untuk ukuran, font, dan warna kertas (tersimpan). Dark mode.
- **Sampul AI**: dibuat otomatis saat cerita baru, bisa dibuat ulang dari detail.
- **Admin**: role `admin` melihat semua cerita dan log prompt semua user. User biasa tidak.

## Stack

- Frontend: React 19, Vite 8, Tailwind CSS v4, React Router 7
- Mobile: Capacitor 8 (Android)
- Backend: Supabase (Postgres, Edge Functions, Storage)
- AI: DeepSeek via TokenHarbor (utama), Claude Sonnet 4.6 via AG (cadangan), sampul lewat Pollinations (gratis) atau OpenAI `gpt-image-1` (jika key diisi)

## Struktur

```
src/
  pages/        layar: Home, Create, Library, Profile, StoryDetail, Reader, Auth
  components/   BookView (paging reader), comic (UI kit), ComicShell
  lib/          nixApi.js (klien REST + edge function), theme, useQuery
android/        project Android Capacitor
supabase/
  functions/    larp-chat, larp-image (Edge Functions)
  supabase_larp.sql, SQL_LIVE_MIGRATIONS.sql
```

## Menjalankan lokal

Syarat: Node.js 20+, npm.

```bash
npm install
cp .env.example .env   # isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm run dev
```

Buka http://localhost:5173.

## Build dan Android

```bash
npm run lint           # harus 0 error
npm run build
npx cap sync android   # salin hasil build ke project Android
cd android && ./gradlew assembleDebug
```

APK debug ada di `android/app/build/outputs/apk/debug/app-debug.apk`.

## Environment

File `.env` (tidak ikut git):

| Nama | Isi |
| --- | --- |
| `VITE_SUPABASE_URL` | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | anon key project Supabase |

Secret Edge Function diset lewat `supabase secrets set`, tidak di repo. Yang dipakai: `NIX_JWT_SECRET`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL_CHAIN`, `OLLAMA_MODEL`, dan `OPENAI_API_KEY` (opsional, untuk sampul).

## Catatan

- Backend NixStory (schema `nixstory`, Edge Function `auth` dan `nixstory-ai`) belum ada di repo ini. Saat ini masih di folder terpisah. Folder `supabase/functions/` di sini baru berisi fungsi LARP lama.
- Fitur seperti like, komentar, bookmark, dan progres baca belum ada di backend. Tidak ditampilkan di UI.
- Konten tidak dienkripsi. Tidak ada kuota pemakaian AI.
- Orientasi portrait saja.

## Rilis

Lihat [Releases](https://github.com/Np-Universe/nixstory/releases). `v0.1.0` berisi APK debug, belum ditandatangani untuk rilis.
