# Dapur Kapal Oleng · Main online dari dua HP

**PRD tambahan v0.2 · Usulan untuk pengembangan · 26 Desember 2026**

[PRD game lokal](../PRD.md) · [Arsitektur simulasi](../ARSITEKTUR.md) · [Skenario uji lokal](../IMPLEMENTASI.md)

[PRD ekspansi](../expansion/PRD.md) merinci pilihan mode dan map di lobi, kendali dash dan emote, serta sinkronisasi bonus, seri pertandingan, dan hasil.

**Tujuan rilis** — dua orang di tempat berbeda bisa membuka satu link undangan, mengendalikan koki masing-masing di browser, menyelesaikan ronde dua menit, lalu tanding ulang di room yang sama. Keduanya bisa bermain dengan jempol sambil melihat seluruh dek.

Dokumen ini menetapkan perilaku produk untuk versi berikutnya. Versi yang sudah berjalan memakai satu keyboard dan satu simulasi di browser. Angka terkait jaringan, ukuran sentuh, dan batas waktu pemulihan di bawah adalah usulan awal yang perlu diuji pada perangkat fisik.

## 1. Keputusan produk

| Area | Keputusan v0.2 |
|---|---|
| Pilihan di beranda | **Main Online** dan **Main Lokal**. Buka undangan langsung ke layar gabung |
| Perangkat utama | Dua HP, masing-masing membuka satu sesi browser. Satu pemain mengontrol satu koki |
| Kombinasi lain | HP dan laptop, atau dua laptop. Mode lokal untuk satu laptop dengan dua pemain tetap tersedia |
| Masuk | Room privat berisi dua kursi, lewat link atau kode enam karakter. Identitas otomatis Koki 1 dan Koki 2 |
| Orientasi | Lobi dan panduan bisa dibuka tegak. Pertandingan sentuh menggunakan layar mendatar |
| Kontrol HP | Joystick delapan arah di kiri, tombol aksi sesuai konteks dan Taruh di kanan |
| Aturan pertandingan | Server menentukan waktu, posisi, kepemilikan barang, klaim tiket, dan hasil |
| Hosting yang diusulkan | Phaser dan Vite di Vercel. Satu proses Node.js dan Socket.IO di Railway, room disimpan di memori |
| Batas sesi | Bermain sebagai tamu. Hasil tersedia selama sesi room. Restart server mengakhiri sesi aktif |

**Prioritas rilis.** P0 mencakup semua alur utama dan pemulihan di bagian 2–9. P1 mencakup QR undangan, tata letak untuk pemain kidal, dan pengaturan ukuran joystick. Dua set kontrol di satu HP, lobi publik, akun, peringkat, chat, serta riwayat lintas sesi berada di luar lingkup v0.2.

### Cara menilai keberhasilan

| Target awal | Cara mengukur |
|---|---|
| Setidaknya 4 dari 5 pasangan baru mencapai hitung mundur dalam 60 detik | Ukur dari saat penerima membuka link sampai hitungan pertama muncul. Biarkan mereka membaca UI sendiri |
| Setidaknya 8 dari 10 pemain menyajikan makanan dalam 30 detik aktif pertama | Catat waktu penyajian pertama per koki pada ronde pertama |
| Kedua layar selalu sepakat soal hasil | Bandingkan nomor ronde, skor, rincian sajian dan pemenang dalam 20 ronde, termasuk seri dan pemulihan koneksi |
| Kedua pemain bisa mengulang pertandingan dengan cepat | Ukur dari saat persetujuan kedua diterima server sampai hitung mundur dimulai. Target maksimal 1 detik pada koneksi normal |

## 2. Perjalanan pemain

### Contoh satu sesi

1. Dita membuka game di HP, memilih **Main Online → Buat Room**, lalu mengetuk **Bagikan**. Ia mendapat kursi **● P1**. Contoh link yang dibagikan adalah `https://<domain-game>/?room=K7M4TX`.
2. Rio membuka link di HP lain melalui jaringan seluler. Layar menampilkan kode dan tombol **Gabung**. Setelah Rio mengetuknya, server memberikan kursi **◆ P2**. Masing-masing layar menandai koki sendiri dengan tulisan **Kamu**.
3. Keduanya memutar HP ke posisi mendatar dan menekan **Siap**. Server memulai hitung mundur 3 detik setelah kedua perangkat selesai memuat arena dan siap bermain.
4. Dita mengambil timun sambil terus mengarahkan joystick. Di talenan, tombol kanan berubah menjadi **Potong**. Setelah selesai, ia menuju loket atas dan mengetuk **Saji +60**. Kedua layar memperlihatkan skor 60–0 dan tiket acar yang sedang menunggu.
5. Rio beralih dari data seluler ke Wi-Fi. Server menjeda ronde saat kehilangan koneksi terdeteksi. Rio kembali ke kursi yang sama. Setelah kedua pemain menekan **Lanjut**, pertandingan berlanjut dari posisi terakhir yang disahkan server.
6. Pada 00:00, keduanya melihat hasil yang sama. Mereka memilih **Tanding Ulang**. Koki bertukar sisi, identitas dan kontrol masing-masing mengikuti pemain.

### Layar dan perilaku wajib

| Layar | Yang terlihat | Aksi dan hasil |
|---|---|---|
| Beranda | Judul, Main Online, Main Lokal, Panduan, Suara | Main Lokal menuju alur satu keyboard. Main Online membuka pilihan room |
| Online | Buat Room, kolom kode, Gabung, Kembali | Saat menunggu respons, cegah kirim ganda. Setelah 5 detik tanpa jawaban, tawarkan Coba Lagi |
| Undangan | Kode terisi dan tombol Gabung | Membuka URL atau pratinjau link belum mengambil kursi. Pemain mengonfirmasi gabung |
| Lobi | Kode, Bagikan, Salin Link, dua kursi, Kamu, status lawan, Siap dan Keluar | Siap aktif setelah dua kursi terhubung dan perangkat sendiri siap. Boleh membatalkan sebelum hitung mundur |
| Hitung mundur | 3, 2, 1 dan penanda koki sendiri | Input gerak dan aksi dibersihkan saat masuk pertandingan |
| Ronde | Kedua skor, waktu, tiket, kompor, koki, barang bawaan, ombak, kontrol | Setiap perangkat hanya mengirim kendali untuk kursinya |
| Jeda | Alasan, siapa yang menunggu, Lanjut, Panduan, Keluar | Server menunggu persetujuan keduanya. Tampilkan status setelah satu pemain setuju |
| Pemulihan | Pemain yang terputus dan sisa waktu | Coba sambung otomatis. Sediakan Coba Lagi dan Keluar |
| Hasil | Menang, kalah atau seri dari sudut pandang sendiri, skor kedua pemain, jumlah tiap sajian | Tanding Ulang memerlukan dua persetujuan. Keluar mengembalikan pemain ke beranda |

## 3. Room dan undangan

**Kode.** Server membuat enam karakter acak dari `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, memeriksa keunikan di antara room aktif, lalu mengulangi pembuatan jika terjadi benturan. Saat menerima input manual, hapus spasi tepi, ubah ke huruf kapital, dan validasi panjang serta karakter. Izinkan tempel kode. Tampilkan kesalahan di dekat kolom.

**Berbagi.** Gunakan dialog berbagi perangkat jika tersedia. Sediakan tombol salin dan teks link yang bisa dipilih jika akses clipboard gagal. Membatalkan dialog berbagi mengembalikan pemain ke lobi. Link hanya memuat kode room. Gunakan domain frontend yang sedang dimainkan agar penerima masuk ke lingkungan yang tepat.

**Kursi.** Pembuat room menjadi P1. Tamu pertama yang diterima menjadi P2. Server memesan kursi secara atomik ketika dua tamu bergabung bersamaan. Setelah dua pemain terhubung, koneksi ketiga melihat “Room sudah penuh”. Pemain yang sedang menyambung ulang memiliki hak atas kursinya selama masa pemulihan.

**Identitas sesi.** Setelah berhasil membuat atau bergabung, pemain menerima token pemulihan pribadi dari server. Simpan per tab di `sessionStorage` bersama ID room dan kursi. Saat reload di tab yang sama, coba pulihkan sesi sebelum menawarkan Gabung. Satu kursi hanya memiliki satu koneksi aktif. Tolak duplikat yang mencoba mengambil alih koneksi sehat. Bersihkan token saat keluar atau room berakhir.

| Kondisi | Keputusan server dan tampilan |
|---|---|
| Kode salah / room sudah berakhir | “Room tidak ditemukan atau sudah berakhir.” Tawarkan Periksa Kode dan Buat Room |
| P2 keluar saat menunggu | Kosongkan kursi P2 dan status siap. P1 bisa membagikan ulang undangan |
| P1 keluar sengaja saat menunggu | Tutup room dan beri tahu P2. Sediakan Buat Room Baru |
| Lobi pasif selama 10 menit | Tutup room. Hitung dari perubahan anggota atau status siap terakhir. Sinyal koneksi rutin tidak memperpanjang masa lobi |
| Keluar saat hitung mundur, ronde, atau jeda | Minta konfirmasi “Keluar akan mengakhiri ronde untuk kalian berdua.” Setelah disetujui, batalkan ronde tanpa pemenang dan tutup room |
| Salah satu keluar setelah hasil | Pemain lain masih bisa membaca hasil terakhir. Nonaktifkan tanding ulang dan tawarkan Kembali ke Awal |
| Hasil terbuka selama 5 menit tanpa rematch | Tutup room. Pertahankan ringkasan terakhir di layar sampai pemain kembali ke beranda |
| Kedua kursi kosong karena keluar sengaja | Hapus room dan hentikan semua timer miliknya |

Pembuat room hanya berperan sebagai pengundang. Keduanya memiliki hak yang sama untuk bermain, menjeda, dan menyetujui ronde berikutnya.

## 4. Tampilan HP dan kontrol sentuh

### Tata letak mendatar

```text
┌──────────────────────────────────────────────────────────────────┐
│ ● P1 · Kamu  60        01:24       110  ◆ P2       [Ⅱ Jeda]      │
│       Acar +60         Ikan 2 dtk        Sate +150               │
│            ┌──────────────────────────────────────┐              │
│            │              LOKET SAJI              │              │
│            │ Timun                          Timun │   Bawaan     │
│            │        P1                  P2        │   Udang      │
│   ╭───╮    │ Ikan   Talenan  Kompor  Talenan Ikan │              │
│   │ ● │    │            Bonus → → →               │  [Potong]    │
│   ╰───╯    │ Udang           TONG           Udang │  [Taruh]     │
│            └──────────────────────────────────────┘              │
└──────────────────────────────────────────────────────────────────┘
```

Sketsa menunjukkan urutan informasi. Gunakan kanvas logis **1092 × 660** dari [presentation.ts](../../src/game/presentation.ts). Dek berukuran 15 × 9 petak. Sesuaikan skala secara proporsional dan tempatkan kontrol di sisi arena. Jaga rak di kolom terluar, loket atas, tong bawah, serta lintasan bonus tetap terlihat ketika kedua jempol menyentuh layar.

- **Ruang minimum usulan** setelah memperhitungkan bilah browser dan area aman adalah 568 × 280 piksel CSS. Pada ukuran minimum, sediakan 2 baris atas dengan total 68 piksel, zona kiri dan kanan masing-masing 100 piksel, serta ruang tengah 368 × 212. Kanvas muat pada sekitar 351 × 212. Gunakan label HTML untuk informasi kecil yang sulit dibaca saat kanvas menyusut.
- **Mode ringkas.** Tampilkan ikon dan nilai atau sisa tunggu ketiga tiket sekaligus. Tempatkan identitas, barang bawaan, pemilik kompor, status matang, dan prioritas seri dengan teks singkat. Geser petunjuk aksi pemain sendiri ke tombol kanan. Akses Panduan dan Suara lewat menu Jeda. Beri teks dan bentuk selain warna.
- **Orientasi tegak atau ruang terlalu kecil.** Izinkan membuat dan membagikan room. Sebelum siap, tampilkan “Putar HP agar seluruh dek terlihat” atau “Perbesar area permainan”. Jika terjadi saat bermain, bersihkan input, minta jeda, dan tampilkan petunjuk. Hitung ulang tata letak saat ukuran berubah. Hindari memicu jeda hanya karena bilah browser bergeser sesaat.
- **Area sentuh.** Sisakan area aman untuk poni kamera dan gestur sistem. Sasaran sentuh minimal 44 × 44 piksel CSS, jarak antartombol minimal 8 piksel. Terapkan `touch-action: none` pada kendali permainan. Panduan panjang bisa digulir seperti versi sekarang.

### Joystick kiri

| Parameter | Perilaku |
|---|---|
| Ukuran | Diameter 96–120 piksel CSS, kenop 40–48 piksel. Posisi tetap di kiri bawah |
| Arah | Bagi lingkaran menjadi delapan sektor sama besar. Keluarkan `horizontal` dan `vertical` masing-masing −1, 0, atau 1 sesuai [model input](../../src/sim/model.ts) |
| Zona netral | Jarak jempol hingga 18% radius menghasilkan arah nol. Di luar batas itu koki bergerak dengan kecepatan penuh 4 petak/detik |
| Diagonal | Pakai normalisasi dari [movement.ts](../../src/sim/movement.ts) agar lintasan diagonal dan lurus sama cepat |
| Beberapa jari | Ikat joystick ke `pointerId` pertama dengan pointer capture. Jari kedua bisa menekan aksi atau taruh. Melepas jari kedua tetap mempertahankan gerakan |
| Pelepasan | Saat `pointerup`, `pointercancel`, atau `lostpointercapture` untuk joystick, pusatkan kenop dan segera kirim arah nol. Bersihkan seluruh pointer saat jeda, rotasi, kehilangan fokus, koneksi putus, atau pergantian ronde |

Joystick terasa seperti analog virtual. Versi ini menyamakan delapan arah dan kecepatan dengan keyboard sehingga aturan tabrakan serta jangkauan interaksi bisa dipakai bersama.

### Tombol kanan

Tombol utama berukuran setidaknya 76 × 56 piksel CSS. Tombol **Taruh** berada di bawahnya. Pemain bisa tetap mengarahkan joystick saat mengetuk. Kirim satu aksi saat sentuhan dimulai, abaikan pengulangan selama ditahan, dan cegah satu sentuhan memicu kejadian klik kedua.

| Kondisi | Tombol utama | Dampak ketika ditekan |
|---|---|---|
| Tangan kosong dekat rak | Ambil | Ambil timun, ikan, atau udang yang disorot |
| Tangan kosong dekat barang lepas | Pungut | Ambil satu barang termasuk bonus ombak |
| Timun atau udang di talenan bebas | Potong | Koki terkunci 0,8 detik. Tangan berisi acar atau tusuk udang |
| Ikan mentah atau tusuk udang di kompor kosong | Masak | Pindahkan bahan ke kompor selama 3 detik |
| Pemasak bertangan kosong dekat masakan matang | Angkat | Ambil hasil dalam 3 detik sebelum hangus |
| Sajian cocok di loket atas | Saji +60, +110, atau +150 | Klaim tiket aktif. Tiket menu itu menunggu 4 detik |
| Membawa barang di tong | Buang | Buang barang dari tangan |
| Target belum siap atau di luar jangkauan | Aksi atau Tunggu | Tampilkan petunjuk seperti “Dekati rak”, “Kompor dipakai P2”, atau “Potong udang dulu” |

**Taruh** meletakkan barang di lantai kosong pada petak pemain. Barang bisa dipungut lawan, bergeser oleh ombak, dan hilang setelah 8 detik. Bila kedua tombol aktif pada langkah simulasi yang sama, dahulukan aksi utama. Saat tangan kosong, redupkan Taruh. Selama memotong, tampilkan progres dan abaikan aksi baru.

**Petunjuk dan validasi.** Gunakan [chooseTarget](../../src/sim/interaction.ts) untuk label dan sorotan. Server mengevaluasi target kembali saat memproses input. Bila target atau jenis aksi yang disorot sudah berubah, tolak tindakan yang sudah kedaluwarsa dan perbarui petunjuk. Contohnya, ketukan **Saji** yang terlambat tidak boleh berubah menjadi **Buang**.

**Keyboard online.** Di laptop, setiap pemain memakai WASD, E, Q atau panah, K, L untuk kokinya sendiri. Jika dua sumber aktif, gunakan arah dari sumber terakhir yang bergerak dan satu aksi per tekanan. Dalam mode lokal, gunakan pembagian tombol asli. Buku panduan menampilkan kontrol sesuai mode, cara berbagi room, dan prosedur melanjutkan ronde.

## 5. Sinkronisasi dan keadilan

Server menjalankan satu [createMatch](../../src/sim/match.ts) per ronde, memanggil `stepMatch` dengan input dua kursi, dan menghitung hasil lewat `result`. Mode lokal tetap menjalankan simulasi di browser. Keduanya menggunakan [rules.ts](../../src/sim/rules.ts) untuk nilai, waktu, dan jadwal enam ombak.

| Keputusan | Spesifikasi awal |
|---|---|
| Waktu resmi | 60 langkah simulasi per detik. Hitung mundur 3 detik terpisah dari 7.200 langkah aktif. Jam tampil berdasarkan tick server |
| Gerakan | Kirim segera saat arah berubah dan ulangi arah aktif setiap 100 ms. Server menetralkan gerak bila 300 ms berlalu tanpa pembaruan arah |
| Respons lokal | Kenop dan tombol bereaksi langsung. Prediksi hanya gerak koki sendiri memakai tabrakan yang sama. Koreksi posisi ketika keadaan resmi tiba |
| Pembaruan dunia | Target awal 20 snapshot penuh/detik, satu tiap 3 tick. Kirim juga saat pergantian fase, pemulihan sesi, serta akhir permainan. Interpolasi posisi lawan di antara pembaruan |
| Aksi | Server menilai permintaan valid pada tick berikut setelah diterima. Urutkan per kursi. Satu tekan menghasilkan paling banyak satu efek. Waktu perangkat pemain tidak menentukan pemenang |
| Keputusan bersama | Saat kedua aksi valid masuk tick yang sama, gunakan aturan prioritas dari simulasi. Pergantian prioritas hanya saat benar-benar berebut objek eksklusif |
| Konfirmasi | Server mengesahkan semua perubahan barang, kematangan, tiket, skor dan hasil. Klien menampilkan alasan jika aksi ditolak. Bunyi dan animasi poin diputar sekali per kejadian |
| Batas ronde | Sajian sah di tick 7199 dihitung. Mulai tick 7200 hentikan input dan kirim hasil final. Jika dua skor sama, tampilkan Seri |

**Contoh benturan.** P1 dan P2 membawa sate udang. Kedua aksi mencapai server pada tick 2400 dengan prioritas P2. Server memberi 150 ke P2, mempertahankan sate di tangan P1, mengubah prioritas ke P1 dan membuka tiket lagi pada 2640. Jika dua menu berbeda disajikan pada tick yang sama, keduanya bisa berhasil. Jika permintaan masuk pada tick berbeda, yang lebih dulu sah mendapat tiket. Ukur dampak selisih latensi sebelum mempertimbangkan kompensasi tambahan.

### Kontrak pesan minimum

Gunakan tipe TypeScript bersama dan validasi payload saat masuk. Koneksi yang sudah dikaitkan ke kursi menentukan identitas pengirim. Semua pesan setelah bergabung merujuk ID sesi room yang unik. Kode enam karakter hanya dipakai untuk menemukan room.

| Arah | Pesan | Data dan hasil |
|---|---|---|
| Klien → server | `room:create`, `room:join` | ID permintaan, versi protokol dan kode untuk gabung. Balasan pribadi berisi ID sesi, kursi dan token pemulihan, atau alasan gagal |
| Klien → server | `room:resume` | ID sesi, token dan versi protokol. Balasan mengembalikan kursi serta keadaan terbaru |
| Klien → server | `room:ready`, `match:continue`, `match:rematch` | ID permintaan, ronde, fase, dan pilihan benar/salah. Mengulang pesan identik mempertahankan pilihan yang sama |
| Klien → server | `input:move` | Ronde, generasi input, nomor urut dan dua sumbu. Ambil arah terbaru yang valid |
| Klien → server | `input:action` | Ronde, generasi input, ID aksi, jenis interaksi atau taruh, serta target yang dilihat pemain bila relevan |
| Klien → server | `match:pause`, `room:leave` | ID permintaan dan alasan. Server mengonfirmasi fase baru atau penutupan |
| Server → klien | `room:state` | Revisi, fase, kedua kursi, kesiapan, persetujuan, dan tenggat jika ada. Token pribadi hanya dikirim ke pemilik |
| Server → klien | `match:snapshot` | Revisi, ronde, tick, generasi input, fase, arah terakhir yang diproses per pemain beserta nomor urut, dan [MatchState](../../src/sim/model.ts) |
| Server → klien | `action:result`, `match:event` | ID aksi atau kejadian, tick dan hasil. Contoh kejadian meliputi hangus, siap angkat, bonus muncul dan sajian berhasil |
| Server → klien | `match:result`, `room:closed`, `room:error` | Skor dan jumlah sajian final, atau kode alasan disertai pilihan pemulihan yang sesuai |

- Pakai nomor revisi server yang meningkat walau game dijeda. Abaikan pembaruan lama, termasuk paket dari ronde sebelumnya. Ganti generasi input setiap kali memasuki permainan aktif setelah mulai atau jeda. Kosongkan arah dan antrean lama di kedua sisi.
- Gabungkan dua input sebelum menjalankan simulasi. Petakan tindakan ke `interactPressed` atau `dropPressed`. Terapkan pemeriksaan target setelah gerak dan sebelum menyelesaikan perebutan, pada state yang sama dengan pemilih target.
- Untuk buat room, gabung, dan persetujuan yang dicoba ulang, gunakan ID permintaan yang sama dan balas dengan hasil sebelumnya selama sesi valid. Untuk aksi, simpan hasil per kursi dan ID selama ronde. Tampilkan status menunggu jika konfirmasi terlambat. Setelah putus, muat snapshot terbaru dan buang aksi lama.
- Gunakan snapshot untuk memulihkan dunia meskipun beberapa efek visual terlewat. Rancangan pengiriman ini memperhitungkan kemungkinan pesan hilang saat koneksi terputus. [Jaminan pengiriman Socket.IO](https://socket.io/docs/v4/delivery-guarantees/)

## 6. Jeda, koneksi putus, dan rematch

| Kejadian | Pengalaman kedua pemain |
|---|---|
| Pemain menekan Jeda atau membuka Panduan saat aktif | Kirim arah nol dan permintaan jeda. Tampilkan “Menunggu jeda…” sampai server mengonfirmasi. Pemain lain melihat siapa yang menjeda |
| Panduan ditutup | Kembali ke layar jeda. Kedua pemain perlu menyetujui Lanjut. Persetujuan pemain yang membuka panduan dibatalkan jika sebelumnya sudah setuju |
| Tab tersembunyi, layar terkunci, atau HP diputar tegak | Kosongkan kendali dan minta jeda. Jika perangkat kehilangan koneksi sebelum pesan terkirim, gunakan aturan putus sambungan |
| Terputus saat pertandingan | Bekukan tampilan terakhir pada perangkat terputus. Server menetralkan arah sesuai batas 300 ms, lalu membekukan pertandingan saat mendeteksi putus. Lawan melihat “Menunggu Koki 2 kembali · 30 dtk” sesuai identitas |
| Sambung kembali tepat waktu | Terima snapshot penuh, kosongkan input, tampilkan “Tersambung kembali”. Keduanya tekan Lanjut. Mulai hitung mundur 3 detik sebelum melanjutkan tick yang dibekukan |
| Terputus ketika masih di lobi | Batalkan kesiapan dan cadangkan kursi. Saat waktu habis, perlakukan seperti keluar dari lobi |
| Terputus saat hasil terbuka | Pertahankan hasil terakhir. Batalkan persetujuan ulang dan izinkan pemulihan kursi sebelum tenggat. Saat habis, terapkan aturan keluar setelah hasil |
| Waktu pemulihan habis saat hitung mundur atau ronde | Akhiri room dengan “Koneksi terputus terlalu lama. Ronde dibatalkan.” Sediakan Buat Room Baru. Skor sementara tidak menjadi hasil resmi |
| Server restart atau sesi hilang | Tampilkan “Sesi sudah berakhir. Buat room baru untuk bermain lagi.” Hapus token usang dan hentikan percobaan ulang |

**Aturan waktu.** Gunakan deteksi koneksi aktif dengan target maksimal 5 detik pada pengujian putus jaringan. Tenggat pemulihan 30 detik dihitung dari deteksi server menggunakan waktu nyata. Koneksi yang gagal berulang selama pemulihan mengikuti tenggat semula. Jika kedua pemain terputus, cadangkan kedua kursi. Tenggat terawal yang habis sebelum pemiliknya kembali mengakhiri ronde.

**Jeda bersama.** Selama jeda, hentikan jam, ombak, progres memotong, kompor, umur barang, dan waktu tunggu tiket. Pemain yang terputus atau belum kembali ke layar mendatar belum bisa menyetujui Lanjut. Bila putus ketika sudah dijeda, batalkan persetujuan lama. Jeda tanpa aktivitas selama 5 menit mengakhiri sesi. Saat hitung mundur terinterupsi, ulangi hitungan dari 3 setelah kedua pemain setuju. Hasil yang sudah disahkan mendahului permintaan jeda yang terlambat.

**Rematch.** Pilihan pertama menampilkan “Menunggu persetujuan lawan” serta Batal. Persetujuan kedua membuat tepat satu ronde baru. Pertahankan kursi dan kode, tukar sisi awal, kembalikan prioritas ke koki di kiri, dan balik arah ombak sesuai nomor ronde. Reset kedua skor, isi tangan, kompor, tiket, barang, dan seluruh input.

## 7. Rencana teknis dan deployment

```mermaid
flowchart LR
  V[Vercel · Vite dan Phaser] -->|HTTPS| A[Browser P1]
  V -->|HTTPS| B[Browser P2]
  A <-->|Socket.IO| S[Railway · Node.js]
  B <-->|Socket.IO| S
  S --> R[Room dua kursi]
  R --> M[Simulasi src/sim]
  M --> R
```

### Bagian proyek yang terkena perubahan

| Komponen | Tanggung jawab implementasi |
|---|---|
| [GameScene.ts](../../src/game/GameScene.ts) | Pilih mode. Lokal memakai loop saat ini. Online mengirim input, membaca fase dari server dan menggambar snapshot. Perlambatan render satu perangkat tidak menetapkan hasil atau menjeda kedua pemain sendiri |
| [keyboard.ts](../../src/game/keyboard.ts) dan usulan `src/game/touch.ts` | Ubah tombol atau pointer menjadi input untuk kursi sendiri. Lepas kontrol pada semua pergantian layar dan saat modal aktif |
| [hud.ts](../../src/game/hud.ts), [index.html](../../index.html), [style.css](../../src/style.css) | Lobi, kode, status koneksi, layout mendatar, kontrol sentuh, panduan sesuai perangkat dan hasil dua pemain |
| [presentation.ts](../../src/game/presentation.ts) | Sorot koki sendiri, tampilkan status lawan, pindahkan petunjuk keyboard ke tombol sentuh pada HP |
| [src/sim](../../src/sim/) | Satu sumber aturan dapur dan penyelesaian konflik untuk kedua mode. Gunakan fungsi simulasi tanpa Phaser pada server |
| Usulan `src/online/client.ts` dan `src/shared/protocol.ts` | Kelola koneksi, tipe pesan, nomor urut, persetujuan dan pemulihan snapshot |
| Usulan `server/` | Server HTTP dan Socket.IO, daftar room, validasi input, jam pertandingan, pengiriman snapshot, pembersihan sesi dan endpoint kesehatan |

### Konfigurasi target

| Komponen | Konfigurasi yang diperlukan |
|---|---|
| Frontend Vercel | Preset Vite, build `npm run build`, output `dist`. Variabel publik `VITE_GAME_SERVER_URL` menunjuk ke URL HTTPS server pertandingan |
| Server Railway | Satu replika yang melayani Socket.IO dan `GET /health`. Dengarkan di `0.0.0.0` pada port dari `PORT`. Gunakan domain HTTPS publik dan dukung koneksi WebSocket aman |
| Konfigurasi server | `CLIENT_ORIGINS` memuat daftar origin frontend yang disetujui. Validasi origin saat membuka koneksi. Batasi percobaan membuat dan masuk room, validasi ukuran serta bentuk pesan |
| Pengembangan lokal | Contoh frontend `http://localhost:5173` dan server `http://localhost:3001`. Gunakan URL server yang bisa dijangkau perangkat ketika mencoba dari HP fisik |
| Kegagalan konfigurasi | Jika URL server kosong atau layanan tidak terjangkau, tampilkan “Mode online belum tersedia” dengan Coba Lagi dan Main Lokal |

**Urutan rilis.** Siapkan skrip build dan start server yang menyertakan modul simulasi bersama. Jalankan server lebih dulu, verifikasi kesehatan, lalu bangun frontend dengan URL server yang benar. Uji undangan dari domain preview yang diizinkan, lanjutkan ke domain produksi, lalu ulangi tes masuk dari jaringan berbeda. Pisahkan sesi preview dan produksi. Saat versi protokol tidak cocok, minta pemain memuat ulang sebelum bergabung.

Klien dan server perlu menambahkan dependensi Socket.IO dan skrip server pada tahap implementasi. Mode online memerlukan kedua layanan aktif. Dengan satu proses, restart menghapus isi room. Tunda pembaruan server sampai ronde aktif selesai bila memungkinkan. Jika perlu beberapa replika kelak, tentukan pemilik simulasi tiap room dan penyimpanan bersama sebelum menambah replika.

Panduan platform untuk implementasi tersedia di [Vite di Vercel](https://vercel.com/docs/frameworks/frontend/vite), [variabel build Vite](https://vite.dev/guide/env-and-mode), [layanan Railway](https://docs.railway.com/services), dan [domain publik Railway](https://docs.railway.com/networking/public-networking).

## 8. Urutan pengembangan

| Tahap | Hasil yang bisa dicoba | Syarat pindah tahap |
|---|---|---|
| M1 · Input HP | Uji satu koki dengan joystick di arena pengembangan. Panggil input kedua dari keyboard untuk pengujian | Jempol kiri bisa bergerak saat kanan menekan aksi. Semua resep bisa selesai dan koki berhenti saat jari terangkat |
| M2 · Room | Dua browser bisa membuat, berbagi, gabung dan memilih siap | Kursi ketiga ditolak, undangan bisa dibuka ulang, hitungan hanya dimulai sekali |
| M3 · Pertandingan online | Jalankan aturan game di server dan tampilkan arena di dua klien | Dua klien sepakat soal tiket, skor, kompor, ombak dan hasil selama satu ronde penuh |
| M4 · Pemulihan | Jeda bersama, panduan, putus, pemulihan kursi, dan rematch | Jeda menghentikan semua proses, refresh mengembalikan kursi sah, aksi lama tidak dijalankan lagi |
| M5 · Uji rilis | Frontend preview dan server uji bisa diakses dua perangkat | Semua kriteria P0 lulus, termasuk regresi mode lokal dan tes perangkat fisik |

## 9. Kriteria penerimaan dan QA

**Kontrak implementasi.** Snapshot resmi menyatukan status lobi, posisi, dan hasil akhir dalam satu revisi. Respons gagal untuk perintah lobi dikirim melalui callback Socket.IO. Aksi dapur menerima konfirmasi per ID, dan kejadian visual serta penutupan room dikirim sebagai pesan terpisah.

Semua baris berikut berstatus **P0**. Gunakan dua sesi browser terpisah. Catat perangkat, ukuran viewport, jaringan, ID skenario, hasil aktual, dan bukti kegagalan bila ada.

| ID | Skenario | Kriteria lulus |
|---|---|---|
| ON01 | P1 membuat room dan P2 membuka link dari jaringan lain | Setelah Gabung, keduanya melihat kode yang sama, kursi berbeda dan label Kamu yang benar |
| ON02 | Gabung lewat kode huruf kecil, kode salah, atau undangan lama | Kode sah dinormalisasi. Kasus gagal memberi pesan dan jalan kembali |
| ON03 | Dua tamu mengincar kursi kedua pada saat yang sama | Tepat satu diterima. Tamu lainnya melihat Room sudah penuh |
| ON04 | P1 menekan Siap sendirian. P2 kemudian siap dua kali karena retry | Satu pemain belum memulai ronde. Dua persetujuan sah memulai satu hitungan |
| ON05 | HP P2 masih tegak atau arena belum siap | P2 melihat instruksi. Server menunggu kedua perangkat siap |
| ON06 | Gerak diagonal, tahan joystick dan ketuk aksi, lepas jari kanan dulu | Kecepatan diagonal sama dengan lurus. Satu ketukan satu aksi. Koki masih bergerak |
| ON07 | Lepas joystick di luar lingkaran, batalkan sentuhan, lalu putar HP | Kenop kembali ke tengah. Gerak berhenti. Kembali mendatar memerlukan persetujuan lanjut jika ronde dijeda |
| ON08 | P2 di HP, P1 di laptop. Keduanya menyelesaikan tiga jenis resep | Kontrol hanya menggerakkan koki sendiri. Nilai 60, 110, 150 dan urutan proses sesuai PRD lokal |
| ON09 | Dua pemain berebut kompor, item lantai, atau tiket yang sama pada satu tick | Tepat satu menang. Prioritas berganti sekali, barang yang kalah tetap sesuai kepemilikan sebelumnya |
| ON10 | Klaim dua menu berbeda serentak, lalu kirim kembali ID aksi yang sama | Kedua menu sah dihitung sekali masing-masing. Pengiriman ulang memberi hasil yang sama |
| ON11 | Peringatan ombak muncul, bonus diperebutkan, dan aksi terlambat | Kedua layar melihat arah dan menu yang sama. Satu pemilik bonus. Aksi kedaluwarsa tidak mengubah target |
| ON12 | Buka Panduan ketika ikan hampir hangus, tunggu 10 detik, lalu tutup | Setelah jeda dikonfirmasi, sisa waktu angkat sama. Lanjut memerlukan persetujuan keduanya |
| ON13 | Putuskan koneksi selama 10 detik, lalu muat ulang tab yang sama | Pemain kembali ke kursi serta state resmi. Skor dan kepemilikan kompor konsisten. Arah lama sudah nol |
| ON14 | Biarkan putus hingga 30 detik setelah deteksi, atau restart server | Ronde dibatalkan dengan alasan yang tepat. Kedua pemain dapat membuat sesi baru |
| ON15 | Sajikan tepat pada tick terakhir, lalu kirim aksi setelah selesai | Kedua hasil identik. Aksi sesudah akhir tidak memengaruhi skor. Hasil seri didukung |
| ON16 | Hanya satu pemain meminta rematch, lalu keduanya setuju | Ronde baru menunggu dua suara. Kursi sama, sisi dan arah ombak berganti, arena bersih |
| ON17 | Coba input versi lama, sesi lama, kursi lawan, atau snapshot yang datang terlambat | Perintah diabaikan atau ditolak. Kondisi resmi serta skor konsisten |
| ON18 | Matikan layanan online dan buka Main Lokal | Dua pemain masih bisa bermain hingga hasil, membuka panduan, dan tanding ulang dengan keyboard |
| ON19 | Simulasikan 10 rematch dan tutup room | Jumlah timer dan listener kembali ke keadaan awal. Room yang ditutup melepaskan seluruh sumber daya |
| ON20 | Buka undangan produksi pada Android dan iPhone, salah satunya menggunakan data seluler | Keduanya bisa masuk, mencetak poin, menuntaskan satu ronde dan bermain lagi tanpa memuat ulang |

### Matriks perangkat dan performa

| Kondisi uji | Target awal |
|---|---|
| Chrome Android dan Safari iOS pada dua HP fisik | Coba 568 × 320, 667 × 375, dan 844 × 390 piksel CSS di emulator sebagai pelengkap. Seluruh arena, tiga tiket, dan tombol bisa dipakai tanpa menggulir saat bermain |
| Laptop 1024 × 576 dan 1366 × 768 | Mode lokal dan online dapat diselesaikan. Layar hasil serta panduan bisa diakses dengan keyboard |
| Jaringan normal, waktu bolak-balik sampai 100 ms | Respons visual kendali dalam 1–2 frame. Target waktu dari ketukan hingga konfirmasi server persentil ke-95 maksimal 250 ms dari 100 aksi |
| Jaringan lambat, waktu bolak-balik 200 ms dan kehilangan paket 2% | Posisi kembali mengikuti server. Satu aksi menghasilkan paling banyak satu perubahan. Sisa waktu dan hasil selaras setelah sinkronisasi |
| HP sasaran selama satu ronde penuh | Target 60 fps, setidaknya 30 fps selama 95% waktu aktif. Ukur saat dua koki bergerak dan ombak menggeser beberapa barang |

**Keputusan rilis.** Jalankan tes simulasi yang ada, pengujian integrasi dua klien, lalu uji fisik dari dua jaringan. Catat hasil ON01–ON20 dan pengukuran performa. Rilis ketika semua skenario P0 lulus dan dua orang dapat menyelesaikan alur undangan → main → hasil → tanding ulang tanpa bantuan pengembang.
