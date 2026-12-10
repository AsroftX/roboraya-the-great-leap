# Changelog

Semua perubahan penting pada proyek **RoboRaya: The Great Leap** dicatat di dokumen ini.

## [0.1.1] - 2026-12-10
### Diperbaiki
- Memperbaiki error `camera.target.lerpToRef is not a function` pada `ArcRotateCamera` di `game.js` dengan menggunakan `BABYLON.Vector3.LerpToRef` dan `camera.setTarget(...)`.
- Menambahkan `<link rel="icon" href="data:,">` di `index.html` untuk mencegah error 404 `favicon.ico`.

## [0.1.0] - 2026-12-10
### Ditambahkan
- Struktur dasar proyek menggunakan HTML, CSS, JavaScript, dan Babylon.js (`@babylonjs/core` & loaders via CDN).
- Integrasi karakter utama `/assets/quaternius_cc0-robot-1296.glb` dengan dukungan animasi dasar (`idle`, `run`, `jump`) bila tersedia pada model.
- Kontrol pergerakan third-person (`WASD` / `Arrow Keys`, `Space` untuk melompat, `R` untuk respawn ke checkpoint) dan kamera `ArcRotateCamera` yang mengikuti karakter.
- Desain level bertahap dengan platform melayang, platform bergerak, rintangan, checkpoint, koin yang dapat dikumpulkan, dan garis finish.
- Antarmuka HUD (jumlah koin, checkpoint aktif, timer, dan notifikasi) serta modal kemenangan dengan opsi main ulang.