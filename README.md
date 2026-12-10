# RoboRaya: The Great Leap

Game **3D third-person platformer** sederhana yang dibangun menggunakan **HTML**, **CSS**, **JavaScript**, dan **Babylon.js**, dengan karakter utama model 3D `/assets/quaternius_cc0-robot-1296.glb`.

## Fitur Utama
- **Karakter 3D (`/assets/quaternius_cc0-robot-1296.glb`)**: Dimuat menggunakan Babylon.js GLTF/GLB Loader (dengan fallback mesh kapsul bila file belum tersedia).
- **Kamera Third-Person**: `ArcRotateCamera` yang mengikuti pergerakan RoboRaya dan mendukung rotasi/zoom mouse.
- **Level Platformer**:
  - Platform statis dan platform bergerak horizontal.
  - Rintangan merah (statis & bergerak) yang mengulang posisi ke checkpoint saat tersentuh.
  - Checkpoint aktif untuk menyimpan titik respawn.
  - Koin yang dapat dikumpulkan di sepanjang jalur.
  - Garis finish dengan layar ringkasan waktu dan koin.

## Kontrol
- **W / A / S / D** atau **Arrow Keys**: Bergerak ke depan, belakang, kiri, dan kanan (relatif terhadap arah kamera).
- **Space**: Melompat.
- **R**: Kembali ke checkpoint terakhir.
- **Mouse Drag / Scroll**: Memutar sudut pandang dan mengatur jarak kamera.

## Cara Menjalankan
Karena game memuat aset `.glb` secara lokal, jalankan melalui **local web server** (jangan buka langsung via `file://` agar tidak terblokir CORS/fetch):

```bash
# Menggunakan Python
python -m http.server 8080

# Atau menggunakan Node.js (npx)
npx serve .

```

Lalu buka `http://localhost:8080` di browser.

---

*Built by SroftX*