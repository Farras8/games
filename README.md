# Duo Arcade

Situs game arcade untuk dua pemain. Beranda Duo Arcade memuat katalog, panduan dan akses masuk room. Game dan aset arenanya dimuat ketika dipilih.

## Game dan rancangan

- **Dapur Kapal Oleng** tersedia di katalog. Selama 120 detik, dua koki berebut satu kompor, mencocokkan masakan dengan tiket, dan mencegat sajian bonus yang meluncur saat kapal oleng.
- [PRD Duo Arcade](docs/platform/PRD.md) menjelaskan katalog, room lintas game, kontrol HP dan migrasi Dapur Kapal Oleng. Tombol Ganti game muncul setelah ada tujuan yang dirilis.
- **Smash Rush** tersedia di katalog. Pilih Classic, Best of 3 atau Satu Poin, lalu main lokal, online, atau latihan dengan bot. [Aturan dan rancangan Smash Rush](docs/smash-rush/PRD.md)

## Main di browser

Jalankan dari folder proyek dengan Node.js 22.12+ dan npm.

```powershell
npm ci
npm run dev
```

Buka alamat lokal yang dicetak Vite, lalu pilih **Dapur Kapal Oleng → Mainkan → Main Lokal**. Di laptop, dua koki berbagi satu keyboard. Di HP mendatar, masing-masing koki memakai joystick dan tombol di sisinya. Ketuk **Siap** di kedua sisi untuk mulai.

| Aksi | Koki 1 | Koki 2 |
| --- | --- | --- |
| Gerak | W A S D | ↑ ← ↓ → |
| Siap, ambil, potong, masak, saji | E | K |
| Taruh barang di dek | Q | L |
| Jeda / lanjut | Esc | Esc |

Lihat urutan di tiket sebelum mengambil bahan. Timun langsung bisa disajikan setelah dipotong. Ikan dan udang harus diangkat dari kompor saat matang, sebelum hangus. Tekan aksi di loket atas ketika tiketnya aktif. Ombak menggeser barang lepas dan kadang membawa sajian matang yang bisa dipungut kedua pemain.

## Ekspansi pertandingan

Buka **Aturan & Koki** untuk memilih map, mode, format, nama, karakter, pakaian, dan tantangan. Classic Versus memakai satu ronde di Pirate Ship secara bawaan. Aktifkan **Paket Arcade** untuk dash, combo, power-up, dan pesanan kapten. Mode Chaos dan Co-op Survival mengaktifkan paket ini secara otomatis.

| Aksi tambahan | Koki 1 lokal | Koki 2 lokal | HP |
| --- | --- | --- | --- |
| Dash | Shift kiri | Shift kanan | Tombol kilat sambil mengarahkan joystick |
| Emote cepat | Ketuk R | Ketuk O | Tombol wajah |
| Pilih emote | Tahan R, pilih arah, lepas | Tahan O, pilih arah, lepas | Ketuk pilihan ekspresi |

**Latihan** dapat dibuka dari beranda dan saat menunggu lawan di lobi. Menu jeda menyediakan pilihan map, resep, dan pemicu efek latihan. Setelah pertandingan selesai, tombol **Lihat Kartu** membuka pratinjau hasil yang bisa diunduh sebagai PNG. Pilih **Samarkan nama** untuk memakai label Koki 1 dan Koki 2.

## Grand Voyage

Pilih pengalaman baru melalui **Aturan & Koki → Mode** di Main Lokal atau di lobi online.

| Mode | Cara main |
| --- | --- |
| Dapur Duet · Selat Kembar | Sajikan enam hidangan bersama. Oper bahan ketika dek terbelah dan kejar bonus Fever Time. |
| Kitchen Rivals · Duel Dek | Adu skor dengan pilihan sabotase, Ultimate, dan Best of 3. |
| Grand Voyage | Tuntaskan level dari Pirate Bay hingga Royal Kitchen. Bintang membuka level berikutnya dan disimpan di browser perangkat. |
| Party Chaos | Pilih salah satu dari sepuluh mini game atau mainkan Best of 5 acak. Blind Cooking memiliki tujuan tim. |

Tekan **Aksi** saat indikator potong berada di zona hijau. Ketuk **Taruh** seperti biasa, atau tahan sambil mengarahkan joystick lalu lepas untuk melempar. Koki yang tangannya kosong bisa menekan **Tangkap** saat bahan mendekat. Ultimate memakai tombol bintang di HP dan F atau J pada keyboard sesuai koki. Coba mekanik ini di **Latihan → Jeda → Alat Latihan → Latihan Selat Kembar**.

Rancangan dan sasaran pengujian ada di [PRD Grand Voyage](docs/grand-voyage/PRD.md).

## Main Online

Jalankan server pertandingan di terminal terpisah dari Vite.

```powershell
npm run dev:server
```

Buka game di dua sesi browser, pilih **Main Online → Buat Room**, lalu bagikan link, kode, atau QR. Pemain kedua memilih **Gabung**. Kedua koki menekan **Siap**. Di HP, putar layar mendatar untuk memakai joystick, Aksi dan Taruh. Posisi serta ukuran joystick bisa diatur dari lobi. Di laptop, WASD · E · Q atau panah · K · L sama-sama mengendalikan kursi sendiri.

Untuk HP pada Wi-Fi yang sama, jalankan Vite dengan `npm run dev -- --host 0.0.0.0`. Buka alamat LAN laptop pada kedua perangkat. Tambahkan origin LAN tersebut ke `CLIENT_ORIGINS` saat memulai server, misalnya `$env:CLIENT_ORIGINS = 'http://192.168.1.10:5173,http://localhost:5173'`. Ganti alamat contoh dengan IP laptop.

### Deploy Vercel dan Railway

1. Hubungkan repositori ke Railway. Di pengaturan layanan, gunakan `npm run build:server` untuk Build Command, `npm run start:server` untuk Start Command, satu replika, dan `/health` untuk Healthcheck Path. Buat domain publik dan cek `GET /health`. Railway memberikan `PORT`. [Pengaturan layanan Railway](https://docs.railway.com/services)
2. Tambahkan `CLIENT_ORIGINS` di Railway dengan origin frontend yang disetujui, misalnya `https://nama-game.vercel.app`. Pisahkan beberapa origin dengan koma dan gunakan origin preview yang spesifik jika diperlukan.
3. Di Vercel, pilih preset Vite, build `npm run build` dan output `dist`. Atur `VITE_GAME_SERVER_URL` ke domain HTTPS Railway sebelum build.
4. Buka URL Vercel di dua perangkat, buat room, klik link undangan dari perangkat kedua, lalu uji ronde dan rematch. Room disimpan di memori satu server. Restart atau redeploy server mengakhiri room aktif.

Deploy frontend dan server dari revisi yang sama. Smash Rush menggunakan protokol room versi 5. Undangan tetap memakai parameter `?room=`.

## Tes dan build

```powershell
npm test
npm run build
npm run preview
```

Game memakai Phaser 3 untuk arena, TypeScript untuk simulasi, Vite untuk build, dan Vitest untuk aturan pertandingan. Hasil build ada di `dist/` dan bisa disajikan melalui hosting statis.

- Rancangan gameplay dan kriteria penerimaan ada di [PRD](docs/PRD.md).
- Alur online, kontrol HP, dan skenario pengujian ada di [PRD online dan mobile](docs/online-mobile/PRD.md).
- Detail lima mode, enam map, bonus, dan seri ada di [PRD ekspansi](docs/expansion/PRD.md).
- Model domain, jam simulasi, dan arbitrase aksi ada di [rancangan arsitektur](docs/ARSITEKTUR.md).
- Tahapan dan skenario QA ada di [panduan implementasi](docs/IMPLEMENTASI.md).
