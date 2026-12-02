## Button Icon Rule

Jangan pernah menampilkan simbol '+' (atau simbol lain yang sama) dua kali di satu button — sekali dari icon component dan sekali lagi dari teks label. Sebelum bikin/edit button baru:

- Cek dulu apakah sudah ada icon component di button tsb.
- Kalau ada icon, label teks HANYA berisi kata/noun tanpa simbol (contoh: 'Task', bukan '+ Task').
- Icon dan label harus 2 elemen terpisah di JSX, bukan digabung dalam satu string.
- Kalau ragu, cek pattern Button component yang sudah ada di project dan ikuti itu, jangan bikin pattern baru.

## Build & Deploy Rule (Android/Capacitor)

Setiap selesai menyelesaikan pekerjaan (sesi kerja), WAJIB jalankan:

1. `npm run lint` — pastikan 0 error (warning lama yang sudah diketahui di StoryEdit boleh diabaikan)
2. `npm run build` — pastikan build sukses
3. `npx cap sync android` — sinkronisasi web build ke project Android

Jalankan ketiganya berurutan; jangan anggap selesai kalau salah satu gagal. Kalau lint error, perbaiki dulu sebelum build/sync.