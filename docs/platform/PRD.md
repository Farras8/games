# Duo Arcade — Beranda pilihan game dan lobi bersama

**PRD v1.0 · 28 Desember 2026 · Usulan untuk ditinjau sebelum implementasi**

[Badminton 1v1](../smash-rush/PRD.md) · [Dapur Ombak](../PRD.md) · [Online dan HP](../online-mobile/PRD.md) · [Ekspansi](../expansion/PRD.md) · [Grand Voyage](../grand-voyage/PRD.md)

**Duo Arcade** adalah nama kerja. Dua orang membuka satu alamat, memilih permainan, lalu bisa berganti permainan tanpa kehilangan pasangan. Satu repositori, satu situs Vercel dan satu layanan pertandingan Railway melayani seluruh katalog. Tidak perlu membuat akun.

## 1. Hasil yang ingin dicapai

Naya membuka situs dari HP, memilih **Dapur Ombak → Main Online → Buat Room**, lalu mengirim tautan ke Raka. Raka masuk dari laptop. Setelah menuntaskan Selat Kembar, Raka mengusulkan **Smash Rush**. Naya menyetujui. Nama dan kode room masih sama. Mereka melihat cara servis, menekan **Siap**, lalu mulai bermain. Di perjalanan pulang mereka bisa melakukan hal serupa di satu HP melalui **Main Lokal**.

| Prioritas | Kebutuhan pemain | Ukuran keberhasilan awal |
|---|---|---|
| P0 | Mengerti game yang tersedia dan perangkat yang dibutuhkan | Sedikitnya 4 dari 5 pasangan memilih game dan cara main yang tepat tanpa dibantu dalam 20 detik |
| P0 | Ganti game bersama tanpa membuat room baru | 10 perpindahan beruntun Dapur ↔ Smash dengan dua klien, kode dan kursi tetap, nol input salah game |
| P0 | Tetap bisa main saat layanan online bermasalah | Kedua game bisa memulai Lokal dan Latihan setelah aset tersedia meski server gagal dihubungi |
| P0 | Aman kembali sebagai pemain lama | Undangan lama masih bisa dibuka, progres Grand Voyage, preferensi kontrol dan profil koki tetap terbaca |
| P1 | Punya alasan untuk bermain beberapa game dalam satu sesi | Minimal 3 dari 5 pasangan mencoba game kedua secara sukarela dalam uji 15 menit |

Angka di atas adalah target uji. Rilis katalog dua game mencakup semua P0 di sini dan P0 di PRD Smash Rush. Rilis perantara boleh memuat Dapur saja selama Smash Rush belum siap.

## 2. Beranda dan navigasi

### Tampilan pertama

~~~text
  DUO ARCADE                              Panduan   Suara   Profil

  Mau main apa hari ini?                    [ Gabung pakai kode ]

  ┌───────────────────────────┐    ┌───────────────────────────┐
  │  Dua koki di dek miring   │    │  Dua raket di atas net   │
  │  Dapur Ombak              │    │  Smash Rush               │
  │  Masak bareng atau adu    │    │  Pancing lawan ke depan,  │
  │  cepat di kapal oleng.    │    │  lalu serang garis akhir. │
  │  Co-op · Versus           │    │  Sports · Versus          │
  │  [ Mainkan ] [ Panduan ]  │    │  [ Mainkan ] [ Panduan ]  │
  └───────────────────────────┘    └───────────────────────────┘
            Satu perangkat · Dua perangkat · Latihan sendiri
~~~

- Gunakan ilustrasi asli yang memperlihatkan momen bermain. Pertahankan hijau laut dan emas untuk Dapur. Gunakan biru lapangan dan aksen kuning untuk Smash. Judul, deskripsi dan tombol tetap berupa teks HTML.
- Pada desktop tampilkan dua kartu sejajar. Di HP potret pakai baris ringkas dengan gambar di kiri dan judul, kategori serta aksi di kanan. Pada 360 × 640 kedua judul dan tombol Mainkan harus terlihat tanpa menggulir pada ukuran teks standar. Pembesaran teks boleh menambah tinggi halaman.
- Tampilkan hanya game siap dimainkan. Ketika cuma satu game tersedia, tampilkan satu kartu penuh dengan pilihan cara main. Jangan mengisi ruang dengan tombol mati. Tambahkan filter kategori setelah tersedia minimal empat game.
- **Mainkan** membuka pilihan cara main untuk game tersebut. Tampilkan tujuan satu kalimat, perkiraan durasi, jumlah pemain dan pratinjau kontrol. **Kembali** mengembalikan fokus serta posisi gulir ke kartu asal.
- **Gabung pakai kode** selalu bisa diakses langsung. Alur pembuatan room dimulai dari game terpilih agar teman yang datang langsung melihat tujuan bermain. **Panduan** di header menjelaskan cara membuat, masuk dan berpindah room. Panduan pada kartu membuka buku game terkait tanpa harus memulai pertandingan.
- Pencet Escape atau tombol kembali perangkat menutup lapisan paling atas dahulu. Selama pertandingan, buka jeda dan konfirmasi keluar. Jangan meninggalkan room diam-diam saat pengguna hanya menutup panduan.

### Alamat dan undangan

| Alamat relatif | Perilaku |
|---|---|
| `/` | Katalog. Bila ada sesi dalam tab yang bisa dilanjutkan, tampilkan **Kembali ke room** |
| `/?game=dapur-ombak` | Pilihan cara main Dapur. Tautan lama `/?game=dapur-kapal-oleng` masih bisa dibuka |
| `/?game=smash-rush` | Pilihan cara main Smash |
| `/?room=K7M4TX` | Isi kolom kode, tampilkan **Gabung**. Sesudah masuk, ikuti game terkini dari server |
| `/?game=smash-rush&room=K7M4TX` | Utamakan room. Jika tuan rumah sudah ganti game, jelaskan game yang sedang dipilih |

Pertahankan format undangan lama `?room=` untuk salin tautan dan QR. Jangan sertakan token pemulihan, nama atau pilihan pribadi. Hapus parameter room setelah keluar. Normalisasi spasi dan huruf kecil, lalu validasi enam karakter dengan `ROOM_CODE` yang sudah ada. Untuk game tidak dikenal atau dinonaktifkan, tampilkan alasan dan **Lihat semua game**. Jangan memuat modul dari URL arbitrer.

Jika undangan berbeda dari sesi tab yang aktif, tawarkan **Tetap di room ini** atau **Keluar dan gabung** dengan konsekuensi yang jelas. Jika kode sama dan token tersedia, coba pulihkan kursi dahulu. Kode saja tidak memberikan hak atas kursi yang sudah ditempati.

## 3. Tiga cara bermain

| Pilihan | Langkah minimum | Kontrol di HP |
|---|---|---|
| **Main Lokal** | Pilih game → Main Lokal → masing-masing Siap → 3, 2, 1 | Dua joystick dan dua kelompok tombol di layar mendatar |
| **Main Online** | Pilih game → Buat Room → bagikan kode, QR atau tautan → dua pemain Siap | Satu joystick untuk kursi sendiri di tiap HP, termasuk P2 |
| **Latihan** | Pilih game → Latihan → arena dengan petunjuk pertama | Satu joystick sejak latihan dimulai, tanpa syarat room |

Lokal dan latihan mandiri tidak membuka koneksi ke server. Setelan bawaan mengikuti perangkat, dengan pilihan **Otomatis / Sentuh / Keyboard** yang selalu dapat diganti. Di perangkat hibrida, input sentuh pertama tidak boleh hilang ketika mouse terdeteksi. Pertahankan kontrol keyboard Dapur. Pemetaan Smash dijelaskan di [PRD badminton](../smash-rush/PRD.md#kontrol).

**Lobi bersama** menampilkan kode, tombol bagikan, dua kursi, nama, status perangkat, game, mode, ringkasan aturan, panduan dan Siap. P1 mengubah aturan pertandingan. Masing-masing mengubah profilnya. Mengubah aturan atau karakter yang memengaruhi permainan membatalkan kedua status Siap. Perubahan volume atau tata letak pribadi tidak membatalkan Siap.

**Latihan sambil menunggu** hanya tersedia di fase lobi. Kursi tetap terhubung dengan status `practice`. Semua input diarahkan ke latihan lokal. Ketika teman masuk, tampilkan **Teman sudah masuk · Kembali ke lobi**. Hentikan latihan sebelum siap atau menyetujui perpindahan. Latihan tidak memberi bintang, kemenangan atau hasil online.

## 4. Berpindah permainan tanpa kehilangan room

### Keputusan bersama

1. Dari lobi atau hasil akhir, salah satu pemain memilih **Ganti game**. Tampilkan katalog ringkas di atas lobi dengan game sekarang ditandai. Membuka katalog saja belum mengubah room.
2. Setelah memilih tujuan, tampilkan **Raka ingin main Smash Rush** dengan pilihan **Setuju** dan **Tetap di sini** pada pasangan. Pengusul dapat membatalkan. Di satu perangkat, gunakan konfirmasi pada sisi pemain kedua yang belum menyetujui. P1 sendirian di lobi dapat langsung memilih game.
3. Server menyimpan maksimal satu usulan aktif selama 20 detik. Bekukan perubahan aturan, mulai, lanjut seri dan rematch selama keputusan berlangsung. Tolakan, batal, kedaluwarsa atau putus sambungan menutup usulan, mempertahankan hasil dan mengosongkan suara siap/ulang. Usulan kedua yang bersamaan menerima keadaan terbaru.
4. Sesudah setuju, kedua perangkat memuat modul dan aset minimum tujuan. Tampilkan status tiap kursi. Selama memuat, game asal tetap bisa dipulihkan. Jika gagal atau melewati 15 detik, batalkan perpindahan untuk keduanya. Tawarkan **Coba lagi** dan **Tetap di sini**. Abaikan konfirmasi yang datang terlambat.
5. Setelah kedua perangkat mengonfirmasi siap muat, server menetapkan game baru satu kali. Bersihkan simulasi, input, timer, suara dan status siap lama. Pertahankan identitas room, kode, kursi, nama dan koneksi. Tampilkan lobi tujuan dengan aturan awal game itu. Tunggu **Siap** dari kedua pemain sebelum hitung mundur.

| Situasi | Keputusan |
|---|---|
| Sedang bermain, hitung mundur atau jeda | Ganti game terkunci. Sediakan **Akhiri pertandingan** dengan persetujuan bersama untuk kembali ke lobi tanpa pemenang |
| Hasil satu babak dari seri aktif | Tawarkan lanjut atau akhiri seri dahulu. Jelaskan bahwa skor seri belum selesai akan dihapus |
| Hasil kampanye | Simpan hasil level yang sudah sah sebelum berpindah. Jangan menghapus buku bintang atau membuka level yang belum dimenangkan |
| Pemain berlatih di lobi | Beri tahu ada usulan. Persetujuan mengakhiri latihan, penolakan mempertahankannya |
| Salah satu perangkat kehilangan koneksi setelah game berganti | Pulihkan ke game dari server, meski layar terakhir masih menampilkan game lama |
| Keluar dari room | Bedakan **Keluar dari room** dari **Ganti game**. Jelaskan dampak ke pasangan sebelum konfirmasi. Jangan beri kemenangan otomatis |

Setelah hasil akhir, aksi utama **Main lagi** membutuhkan dua suara. **Ganti game** tetap memakai room. **Ke beranda** menutup sesi lokal atau meminta konfirmasi keluar online. Tampilkan satu ringkasan hasil terakhir selama perpindahan. Riwayat permanen lintas game ditunda.

## 5. Kontrol, aksesibilitas dan panduan

- Beranda dan lobi bisa dipakai dalam potret. Sebelum arena lokal dua pemain, minta layar mendatar dan tampilkan contoh letak tangan. Jika arena tidak muat, tunjukkan langkah yang diperlukan. Jangan menjalankan waktu pertandingan di balik pesan rotasi.
- Area sentuh minimal 44 × 44 piksel CSS. Hormati area aman layar, pisahkan jari tiap kursi melalui identitas pointer, dan netralkan input pada rotasi, kehilangan fokus, `pointercancel` atau ganti game. Cegah scroll hanya pada permukaan kontrol saat bermain.
- Navigasi menu dengan Tab, Enter dan Escape. Jaga fokus di dialog dan kembalikan ke pemicu saat ditutup. Status terhubung, siap dan menang memakai teks serta ikon. Sediakan pengurangan animasi dan suara yang bisa dimatikan.
- Buku panduan memakai kerangka dialog yang sama dengan isi dari game aktif. Saat dibuka di arena, jeda simulasi lokal atau kirim status `guide` online. Kedua pemain harus siap lanjut. Satu ketukan untuk menutup dialog tidak boleh menjadi pukulan atau aksi dapur.
- Jika koneksi belum dikonfigurasi, tampilkan **Online belum tersedia. Kamu bisa main lokal atau latihan.** Jika koneksi terputus, tampilkan sisa waktu pemulihan 30 detik dan **Coba lagi**. Bedakan room penuh, kode salah, versi berbeda, dan sesi berakhir.

## 6. Rancangan implementasi dalam satu proyek

### Kondisi awal dan batas modul

Saat ini `src/main.ts` langsung membuat Phaser dengan `GameScene`. Markup Dapur berada di `index.html`. `src/shared/protocol.ts`, `server/room.ts` dan validasi aksi di `server/game-server.ts` mengenali data koki. Memindahkan kartu ke beranda saja belum memungkinkan dua game berbagi room.

~~~text
src/
  main.ts                       titik masuk katalog
  platform/                     navigasi, katalog, lobi, profil, dialog
  games/
    dapur-kapal-oleng/          penghubung ke modul Dapur yang sudah ada
    smash-rush/                 tampilan, kontrol, simulasi, bot, panduan
  shared/                       kontrak room, waktu dan tipe lintas game
  online/                       satu koneksi per tab dan pemulihan sesi
server/
  game-server.ts                koneksi, validasi umum, kesehatan layanan
  room.ts                       kursi, fase, persetujuan, pemulihan
  games/                        penghubung simulasi masing-masing game
tests/                          regresi Dapur, platform dan badminton
~~~

1. Daftar game menyimpan ID stabil, judul, gambar, kategori, cara main yang didukung, status rilis dan fungsi impor dinamis. Beranda tidak mengimpor Phaser atau membuat arena. Muat panduan terpisah dari mesin pertandingan.
2. Setiap modul menyediakan persiapan aset, pemasangan tampilan, penerimaan status resmi, pengosongan input dan pelepasan sumber daya. Hanya satu arena aktif. Persiapan game berikutnya tidak memasang listener atau membuat kanvas kedua. Batalkan permintaan lama saat pengguna menekan Kembali.
3. Bungkus Dapur dahulu tanpa menulis ulang simulasi. Pasang markup Dapur sebelum kode mencari elemen DOM. Batasi CSS per akar game. Saat berpindah, lepaskan listener, pengamat ukuran, audio, pointer dan instans Phaser. Koneksi room dimiliki platform sehingga pelepasan arena tidak memanggil keluar room.
4. Pertahankan TypeScript, Vite, Phaser 3, Socket.IO, Node dan Vitest. Setiap game mendefinisikan aturan awal, validasi konfigurasi dan input, langkah simulasi, tampilan per kursi, hasil serta syarat akhir seri. Pertahankan penyembunyian informasi per pemain di Blind Cooking.

### Kontrak online yang diusulkan

| Data atau peristiwa | Tanggung jawab |
|---|---|
| `gameId` dan `gameEpoch` | Identifikasi game dan nomor pergantian yang selalu naik, termasuk saat kembali ke game yang pernah dimainkan |
| `room:create` | Menerima game awal yang tersedia. Server memvalidasi sebelum membuat room |
| `room:propose-game` | Memuat tujuan, ID permintaan, identitas room, game aktif dan versi fase |
| `room:respond-game` | Menyetujui, menolak atau membatalkan ID usulan aktif. Server menentukan kursi dari sesi |
| `room:game-loaded` | Mengonfirmasi persiapan atau kegagalan per kursi dan ID usulan. Sukses muat berbeda dari suara Siap |
| Status room dan snapshot | Memuat identitas game, fase, usulan, batas waktu server, status muat serta data bertipe sesuai game. Perpindahan final dikirim andal |
| Input, hasil aksi dan peristiwa | Cocokkan game, nomor pergantian, ronde dan generasi. Tolak aksi lama atau salah tipe sebelum masuk simulasi |

Gunakan tipe gabungan dengan pembeda `gameId` agar data resep tidak wajib ada pada badminton. Pertahankan `phaseEpoch` untuk keputusan fase dan `generation` untuk input setelah jeda. Permintaan berulang dengan ID sama tidak memulai pergantian kedua. Jika pesan final terlewat, snapshot terbaru menentukan tampilan. Saat koneksi pulih, bersihkan antrean aksi lokal dulu.

Naikkan versi protokol bersama dari versi dasar 3 ketika format berubah. Tolak klien berbeda versi dengan ajakan muat ulang. Pertahankan batas dua kursi, pemeriksaan asal, validasi input dan pengendalian laju. Server memutuskan skor. Simulasi lokal menjalankan aturan yang sama tanpa jaringan.

### Data dan rilis

- Simpan nama tampilan dan preferensi umum per perangkat. Bila belum ada profil platform, baca nama dari `dapur-profile-1` dan `dapur-profile-2` bila valid. Pertahankan karakter, kostum dan kemampuan per game. Jangan menimpa data Dapur saat profil badminton berubah.
- Pertahankan `dapur-voyage-book-v1`, `dapur-input` dan setelan joystick yang ada. Pisahkan penyimpanan Smash. Saat penyimpanan ditolak atau penuh, tetap izinkan bermain dan jelaskan bahwa perubahan hanya berlaku untuk sesi ini.
- Sesi pemulihan tetap per tab. Tangani data `dapur-kapal-oleng-room` lama dengan validasi server. Bersihkan hanya sesi kedaluwarsa, tanpa menghapus progres. Tidak ada akun, basis data baru atau pengiriman riwayat pribadi untuk P0.
- Gunakan konfigurasi proyek yang ada, `VITE_GAME_SERVER_URL` di frontend, `CLIENT_ORIGINS` di server, satu replika dan `GET /health`. Room masih di memori. Pergantian game menjaga koneksi, sedangkan restart server mengakhiri room. Umumkan pemeliharaan sebelum rilis yang memutus sesi.
- Rilis frontend dan server dari revisi yang cocok. Buka Smash hanya setelah keduanya mendukungnya. Jika bermasalah, hentikan sesi Smash baru dan biarkan sesi aktif selesai jika aman. Pertahankan Dapur dan mode lokal. Rollback perubahan format harus memasangkan kedua build.

## 7. Tahapan dan pengujian

| Tahap | Hasil yang harus tersedia sebelum lanjut |
|---|---|
| A · Katalog | Beranda, detail, panduan dan pemuatan Dapur sesuai kebutuhan. Uji ulang Lokal, Latihan, undangan dan progres lama |
| B · Lobi | Lepas ketergantungan room pada Dapur. Uji pergantian memakai modul uji ringan, termasuk batal dan putus. Prototipe Smash lokal bisa berjalan paralel |
| C · Dua game | Integrasikan Smash setelah simulasi, bot dan kontrol lokal lulus. Uji online dengan dua perangkat serta pergantian dua arah |
| D · Sesudah validasi | P1 meliputi pemilih acak, profil dengan avatar bersama dan rekap per sesi. P2 meliputi statistik rival lintas sesi dan Arcade Championship setelah tersedia cukup game kompetitif |

### Kriteria penerimaan P0

| ID | Uji | Hasil wajib |
|---|---|---|
| DA01 | Buka beranda dengan cache kosong dan lihat permintaan jaringan | Kartu dapat dipakai tanpa mengunduh Phaser dan aset pertandingan. Target JS beranda ≤ 150 KB gzip, gambar dihitung terpisah |
| DA02 | Buka alamat game langsung, game asing, tautan lama dan QR dengan game usang | Halaman tepat, kesalahan dapat dipulihkan, game server menang atas petunjuk URL |
| DA03 | Matikan server, mulai Lokal dan Latihan di kedua game | Arena berjalan, jumlah joystick dua dan satu. Online memberi alasan dan pilihan alternatif |
| DA04 | Selesaikan Dapur Duet → Smash → Dapur melalui dua klien | Kode, nama dan kursi sama. Kedua layar sepakat dan membutuhkan Siap baru |
| DA05 | P2 mengusulkan game, P1 menolak. Ulangi dengan usulan bersamaan dan timeout | Satu usulan, tidak berpindah sepihak, kedua perangkat bisa memilih lagi |
| DA06 | Gagalkan unduhan pada satu HP, kirim sukses terlambat, lalu coba lagi | Keduanya kembali ke asal, sukses lama diabaikan, percobaan baru berhasil |
| DA07 | Putus saat memuat dan sesudah perpindahan final. Sambung sebelum dan setelah 30 detik | Sebelum penetapan kembali ke asal, sesudahnya ke tujuan. Kursi kedaluwarsa tidak bisa diambil dengan token lama |
| DA08 | Kirim input Dapur lama saat Smash aktif lalu saat Dapur dibuka kembali | Tidak ada gerakan, aksi ganda atau perubahan skor dari paket lama |
| DA09 | Latihan saat menunggu, buka panduan, rotasi, kembali, lalu siap | Tidak ada input latihan masuk room. Waktu berhenti ketika wajib jeda. P2 tetap P2 |
| DA10 | Ulangi perpindahan 10 kali sambil memantau DOM dan koneksi | Maksimal satu kanvas pertandingan, satu koneksi per tab, satu bunyi dan satu aksi per ketukan |
| DA11 | Impor profil lama, selesaikan level, pindah game dan muat ulang. Ulangi dengan penyimpanan penuh | Bintang terbaik tetap ada jika tersimpan. Kegagalan simpan terlihat dan tidak menghentikan sesi |
| DA12 | Uji ulang Classic, Co-op, Duel Dek, kampanye, Party, Blind Cooking, kartu hasil dan seri | Aturan dan privasi informasi Dapur tetap berlaku. Seri aktif tidak hilang tanpa persetujuan |
| DA13 | Uji keyboard saja, Android, iOS, satu HP dan HP + laptop, termasuk layar 568 × 280 mendatar | Tombol terjangkau, fokus jelas, tidak ada scroll arena, empat sentuhan lokal bekerja independen |
| DA14 | Buka klien lama dan server versi baru, lalu lakukan rilis balik | Pesan muat ulang dapat dipahami. Kedua game yang diaktifkan dapat dibuka dengan versi yang sesuai |

Sebelum rilis jalankan `npm test`, `npm run build`, `npm run build:server`, lalu uji dua klien pada hasil build. Rekam perangkat, versi, waktu muat, keberhasilan pindah dan kasus gagal. Kehilangan progres, kontrol tertutup, skor berbeda atau room terpisah menahan rilis. Gunakan lembar observasi selama uji awal tanpa merekam kode room atau token.
