# Keluyuran

Pustaka tempat di Gading Serpong & BSD. Aplikasi web (baca-saja) + aplikasi Android (Capacitor). Seluruh UI berbahasa Indonesia, font Open Sans (self-hosted).

- `src/theme/` — semua warna, font, ukuran (placeholder; diganti pemilik). Layar hanya membaca variabel dari sini.
- `src/i18n/id.json` — semua teks.
- `src/data/places.json` — tempat CONTOH. `src/data/geo.ts` — bangunan/jalan gambar-tangan (placeholder, bukan data OSM).
- Pratinjau fitur Android di browser: tambahkan `?android=1`. Pratinjau waktu: `?jam=16` (WIB).

`npm i && npm run dev` · `npm run build` · APK dibangun oleh GitHub Actions (artifact `keluyuran-debug-apk`).
