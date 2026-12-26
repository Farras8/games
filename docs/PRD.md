# Dapur Kapal Oleng

**PRD dan panduan desain game · v0.1 · Usulan MVP**

[Lihat mockup arena](arena.html) · [Arsitektur dan kontrak simulasi](ARSITEKTUR.md) · [Tahapan pengerjaan dan pengujian](IMPLEMENTASI.md)

[PRD tambahan v0.2 · Mode online dua HP dan kontrol sentuh](online-mobile/PRD.md)

[PRD ekspansi · Gameplay, interaksi pemain, enam map dan lima mode](expansion/PRD.md)

> Dua koki, satu kompor, kapal yang terus oleng. Dalam dua menit, siapa yang paling jago membaca ombak dan mengantar pesanan ke kapten?

## 1. Pengalaman yang dituju

Game arcade 2D tampak atas untuk dua orang yang ingin langsung tanding di satu laptop. Keduanya punya kemampuan yang sama. Pemain baru bisa mencetak poin dengan mengikuti tiga ikon di layar. Pemain berpengalaman bisa menang lewat pilihan rute, waktu memasak, dan keberanian meninggalkan kompor untuk mengejar makanan yang meluncur.

**Momen yang ingin kita lihat saat uji main** — salah satu pemain berteriak “ambil aja kompornya!” karena melihat arah ombak lebih dulu. Ia mencegat sate matang yang meluncur, tetapi lawannya sudah dekat loket dengan sate yang sama. Sekarang ia harus memilih antara balapan ke loket atau menyimpan sate sambil menunggu tiket berikutnya.

| Keputusan awal | Usulan |
|---|---|
| Pemain | Tepat 2 orang, lokal, satu keyboard dan satu layar |
| Format | Versus serentak, skor individual, satu ronde mandiri |
| Durasi | Hitung mundur 3 detik, pertandingan 120 detik, hasil sampai pemain memilih lagi |
| Platform | Browser desktop/laptop, orientasi mendatar, antarmuka Indonesia |
| Isi MVP | 1 arena simetris, 3 resep, 1 jenis ombak, 6 kali oleng, rematch |
| Presentasi | Koki mungil dengan penanda bentuk dan nomor, dek kayu, laut biru, tiket kertas |
| Penyimpanan | Skor hanya selama sesi. Muat ulang halaman kembali ke layar awal |

Pilihan perangkat, jumlah resep, waktu, jarak, dan skor di dokumen ini adalah asumsi desain untuk prototipe. Angka dapat berubah setelah uji main. Jika target utamanya dua HP terpisah, putuskan sebelum memulai implementasi input dan sinkronisasi.

### Batas rilis pertama

Pemain memilih siap, bertanding, melihat hasil, lalu bisa langsung tanding ulang. Multiplayer internet, layar sentuh, bot, login, toko, level, mode cerita, dan sistem progres disimpan untuk pengembangan berikutnya. Setiap resep memakai satu bahan agar pemain bisa menghafal alurnya hanya dengan melihat tiket.

## 2. Satu ronde dari sudut pandang pemain

1. **Siap.** Koki berdiri di arena. Panel kiri dan kanan menampilkan kontrol masing-masing. Tekan tombol interaksi untuk menyalakan tanda siap. Pemain boleh mencoba tombol arah lewat indikator di panel.
2. **Mulai.** Setelah keduanya siap, tampilkan 3, 2, 1. Koki, tiket, dan jam aktif bersama saat “Masak!” muncul.
3. **Pilih tiket.** Ketiga menu terlihat sepanjang ronde. Ambil satu bahan dari rak terdekat, proses sesuai ikon, lalu antar ke loket atas. Tiket tetap terbuka untuk kedua pemain sampai seseorang berhasil menyajikan.
4. **Baca ombak.** Saat panah muncul, lihat arah geser dan menu bonus. Pemain bisa mengejar bonus, menunggu di ujung jalur, atau memanfaatkan kompor yang ditinggal lawan.
5. **Tutup ronde.** Angka jam membesar saat tersisa 10 detik. Di 00:00, bekukan arena, hitung hasil, lalu tampilkan skor, rincian per menu, dan tombol tanding ulang.

### Contoh pembukaan

| Waktu berlalu | Koki 1 | Koki 2 | Dampak |
|---|---|---|---|
| 0–4 dtk | Ambil timun kiri, potong, antar | Ambil ikan kanan, masukkan ke kompor | Koki 1 unggul 60–0 |
| 4–8 dtk | Mulai menyiapkan udang | Ambil ikan matang, antar | Koki 2 berbalik unggul 110–60 |
| 8–12 dtk | Masak udang, lihat peringatan ke kanan | Menuju jalur bonus kanan | Sate milik Koki 1 hampir siap saat ombak datang |
| 12–16 dtk | Ambil sate dan lari ke loket | Cegat sate gratis dan kejar tiket yang sama | Penyaji pertama mendapat 150. Pemain kedua tetap memegang sate |

Contoh ini menggambarkan pilihan pemain. Hanya jadwal ombak dan aturan tiket yang ditentukan oleh game.

## 3. Peta dan navigasi

Peta berukuran 15 × 9 petak. Kolom dihitung dari kiri dan baris dari atas, mulai dari 1. Koki bergerak bebas di antara petak. Seluruh arena selalu terlihat.

```text
        01 02 03 04 05 06 07 08 09 10 11 12 13 14 15
   01    ·  ·  ·  ·  ·  ·  S  S  S  ·  ·  ·  ·  ·  ·
   02    T  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  T
   03    ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
   04    ·  ·  ·  ·  1  ·  ·  ·  ·  ·  2  ·  ·  ·  ·
   05    I  ·  ·  B  ·  ·  ·  K  ·  ·  ·  B  ·  ·  I
   06    ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
   07    ·  ·  ·  ·  ·  ·  ←  ★  →  ·  ·  ·  ·  ·  ·
   08    U  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  U
   09    ·  ·  ·  ·  ·  ·  X  X  X  ·  ·  ·  ·  ·  ·
```

| Simbol | Fungsi |
|---|---|
| 1, 2 | Posisi awal koki. Sisi bertukar setiap tanding ulang |
| T, I, U | Rak timun, ikan, udang. Stok tak terbatas di kedua sisi |
| B | Talenan bersama. Kedua koki bebas memilih sisi |
| K | Satu kompor di tengah, kapasitas satu masakan |
| S | Satu loket saji selebar tiga petak. Dua menu berbeda bisa disajikan bersamaan |
| X | Tempat sampah selebar tiga petak. Tekan interaksi sambil membawa barang untuk membuangnya |
| ★ dan panah | Titik muncul dan lintasan bonus. Lantai ini bebas dilewati sepanjang ronde |

Rak, talenan, kompor, loket, dan sampah menghalangi gerak. Kedua koki bisa saling melewati agar lawan tidak bisa memblokir loket. Saat bertumpuk, geser label P1/P2 secara visual agar kedua barang bawaan masih terbaca.

## 4. Kontrol dan interaksi

| Aksi | P1 · lingkaran biru | P2 · wajik jingga |
|---|---|---|
| Jalan | W A S D | Tombol panah |
| Siap, ambil, proses, antar, buang di tong | E | K |
| Taruh di lantai | Q | L |
| Jeda / lanjut | Esc | Esc |
| Navigasi hasil / jeda | Panah atas-bawah dan Enter, atau klik | Sama |

- Kecepatan dasar 4 petak/detik. Gerak diagonal sama cepat dengan gerak lurus. Pemain membawa maksimal satu barang dan tetap bergerak dengan kecepatan penuh.
- Tombol aksi bekerja sekali per tekanan. Jika interaksi dan taruh ditekan bersamaan, interaksi menang. Saat memotong, perintah gerak dan aksi dilewati sampai potongan selesai.
- Dekati objek hingga jarak 1,15 petak dari pusat koki ke pusat petak target. Sorotan dan teks pendek, misalnya **E · Potong**, menunjukkan target yang akan dipakai. Untuk loket dan tong, gunakan petak terdekat.
- Tangan kosong memilih barang lantai terjangkau lebih dahulu, lalu hasil sendiri di kompor, lalu rak. Tangan terisi memilih stasiun yang sesuai dengan barangnya. Pilih yang terdekat dalam prioritas yang sama. Selalu pakai pilihan yang ditunjukkan sorotan.
- Jika aksi gagal, barang tetap di tempat. Beri alasan singkat di dekat koki selama 0,8 detik, misalnya “Kompor dipakai P2”, “Potong dulu”, “Tunggu 2 dtk”, atau “Lantai penuh”. Hindari bunyi gagal berulang saat tombol ditahan.

## 5. Menu, antrean, dan skor

| Tiket | Bahan | Urutan interaksi setelah ambil | Waktu alat | Poin |
|---|---|---|---|---:|
| Acar kilat | Timun | Talenan → loket | 0,8 dtk | 60 |
| Ikan bakar | Ikan | Kompor → ambil hasil → loket | 3 dtk | 110 |
| Sate udang | Udang | Talenan → kompor → ambil hasil → loket | 0,8 + 3 dtk | 150 |

**Talenan.** Tekan sekali untuk mulai. Koki dan talenan terkunci selama 0,8 detik. Timun berubah menjadi acar siap saji, udang berubah menjadi tusuk udang mentah. Barang tetap di tangan. Setelah selesai, pemain bisa langsung berjalan.

**Kompor.** Masukkan ikan mentah atau tusuk udang. Tangan langsung kosong. Kompor menampilkan nomor pemasak dan progress. Setelah 3 detik, hanya pemasak yang bisa mengambil hasil dengan tangan kosong. Tersedia 3 detik lagi untuk mengambilnya. Jika terlewat, makanan hangus, menghilang, dan kompor langsung bebas. Tidak ada penalti skor. Peringatan visual berkedip perlahan pada detik terakhir sebelum hangus.

**Tiket bersama.** Tiga tiket aktif saat mulai, satu per menu. Pemain pertama yang mengantar makanan yang cocok mendapat poin penuh. Tiket itu meredup selama 4 detik, kemudian menu yang sama terbuka lagi. Dua tiket lain berjalan sendiri. Memasak lebih dahulu diperbolehkan. Tampilkan angka sisa tunggu di tiket. Menekan antar saat tiket redup tidak menghabiskan barang.

**Barang lepas.** Taruh di pusat petak lantai yang sedang diinjak jika kosong. Barang lepas bisa diambil siapa pun. Status bahan atau kematangan tetap sama. Barang lenyap setelah 8 detik di lantai, dengan tanda pudar pada detik terakhir. Mengambil lalu menaruh ulang memulai umur lantai baru. Tong membuang barang seketika.

**Benturan aksi.** Aksi yang menyasar dua objek berbeda dapat berhasil bersamaan. Jika dua aksi valid memperebutkan objek eksklusif yang sama pada langkah simulasi yang sama, prioritas pertama milik koki yang mulai di kiri. Hak itu berpindah setiap kali terjadi perebutan seri. Tampilkan nomor pemilik prioritas di HUD. Pemain yang kalah tetap memegang barangnya jika tadi membawa sesuatu.

**Hasil.** Jumlahkan poin pesanan yang berhasil diantar. Contoh 3 acar + 2 ikan + 1 sate menghasilkan 550 poin. Skor sama berarti seri. Tampilkan jumlah masing-masing menu agar pemain bisa membandingkan strategi. Tanding ulang mereset arena dan menukar sisi, sementara tombol dan identitas P1/P2 tetap.

## 6. Kapal oleng

Ini alasan pemain mengalihkan perhatian dari dapur. Setiap ombak membawa satu porsi matang gratis dari palka. Menu bonus ditampilkan dua detik sebelumnya. Pemain yang unggul juga harus memutuskan apakah aman meninggalkan kompor.

| Ombak | Peringatan pada detik | Mulai geser | Arah ronde pertama | Bonus |
|---|---:|---:|---|---|
| 1 | 10 | 12 | Kanan | Sate udang |
| 2 | 28 | 30 | Kiri | Ikan bakar |
| 3 | 46 | 48 | Kanan | Ikan bakar |
| 4 | 64 | 66 | Kiri | Sate udang |
| 5 | 82 | 84 | Kanan | Sate udang |
| 6 | 100 | 102 | Kiri | Sate udang |

Waktu dihitung sejak “Masak!”. Masing-masing arah mendapat dua sate dan satu ikan. Pada ronde genap, balik semua arah. Penempatan koki dan arah awal dapat diuji terpisah saat menilai bias peta.

1. **Waspada selama 2 detik.** Tampilkan panah di atas jalur baris 7, nama bonus, dan bunyi lonceng. Dek masih datar.
2. **Oleng selama 2 detik.** Munculkan barang di (8,7). Semua barang lepas bergerak horizontal 3 petak/detik mengikuti panah. Jika jalur kosong, bonus akan berhenti di (14,7) atau (2,7). Barang yang ditaruh di tengah ombak ikut bergeser selama sisa waktu.
3. **Reda.** Barang berhenti dan tetap dapat dipungut sampai batas umur lantai. Kendali koki, barang bawaan, peralatan, dan masakan di kompor tetap stabil sepanjang ombak. Gunakan gerak latar laut dan jejak buih untuk memberi kesan oleng. HUD tetap datar.

Saat titik muncul ditempati barang lain, cari petak kosong terdekat di baris yang sama, dahulukan arah ombak saat jaraknya sama. Jika seluruh baris penuh, lewati bonus kali itu dan tetap geser barang. Barang berhenti di depan dinding, stasiun, atau barang lain. Bonus mengikuti aturan tiket biasa, termasuk waktu tunggu dan jumlah poin.

## 7. Antarmuka dan aset minimum

[Mockup arena interaktif](arena.html) memperlihatkan tata letak dan fase ombak. Gunakan ini sebagai acuan posisi. Angka skor di mockup merupakan contoh.

| Layar | Informasi wajib | Aksi utama |
|---|---|---|
| Siap | Judul, tujuan satu kalimat, peta, kontrol dua sisi, status siap | E dan K |
| Bertanding | Skor di sisi pemilik, jam di tengah, tiga tiket dengan urutan ikon, prioritas seri, status kompor dan bawaan | Bergerak dan interaksi |
| Jeda | “Dijeda”, kontrol, Lanjut, Kembali ke awal | Lanjut menjadi pilihan awal. Minta konfirmasi saat meninggalkan ronde |
| Hasil | Pemenang atau seri, dua skor, jumlah per menu | Tanding ulang sebagai pilihan awal, Kembali ke awal |

**Keterbacaan.** Nomor, bentuk, ikon, dan teks menyertai warna. Selalu tampilkan siapa pemilik kompor, arah oleng, dan sisa waktu tiket. Gunakan rasio 16:9, desain pada 1280 × 720, lalu cek di 1024 × 576 dan 1366 × 768. Saat jendela lebih kecil, pertahankan rasio dan tampilkan saran layar penuh sebelum mulai.

**Daftar aset.** Dua varian koki dengan pose diam, jalan, dan potong. Satu tileset dek dan laut, enam jenis objek dapur termasuk palka, tiga ikon bahan, satu ikon tusuk mentah, tiga ikon sajian, panah ombak, indikator asap dan uap. Efek suara singkat untuk ambil, potong, matang, hangus, ombak, skor, dan akhir ronde. Sediakan tombol suara di layar awal dan jeda. Semua sinyal gameplay juga terlihat saat suara mati.

**Interupsi.** Kehilangan fokus atau tab tersembunyi saat hitung mundur atau pertandingan memicu jeda otomatis. Lanjutkan hanya dengan pilihan pemain. Bersihkan tombol tertahan. Saat kembali ke menu dari hasil, keduanya perlu siap lagi.

## 8. Kriteria penerimaan

| ID | Perilaku yang harus terlihat |
|---|---|
| P01 | Satu pemain siap belum memulai hitungan. Setelah keduanya siap ada hitungan 3 detik dan tepat 120 detik permainan aktif |
| P02 | Dua koki bisa bergerak bersamaan, termasuk diagonal, saling melintas, dan berinteraksi sekali per tekanan |
| P03 | Semua resep bisa diselesaikan dari kedua sisi. Urutan yang salah menjaga barang dan memberi alasan |
| P04 | Hanya satu masakan di kompor, pemilik dikenali, bisa ditinggal, hasil bisa hangus, lalu kompor bebas |
| P05 | Setiap tiket memberi poin tepat sekali per periode aktif. Dua tiket berbeda bisa memberi poin bersamaan |
| P06 | Enam ombak sesuai jadwal. Arah dan bonus diketahui 2 detik sebelumnya. Barang lepas berhenti di penghalang |
| P07 | Saat aksi serentak, prioritas bergilir hanya untuk perebutan sah. Tidak ada barang ganda atau poin ganda |
| P08 | Jeda membekukan semua waktu. Kembali ke tab tidak menggerakkan koki sendiri |
| P09 | Layar akhir mendukung seri dan kemenangan. Tanding ulang menukar sisi dan mereset seluruh data ronde |
| P10 | Pemain dapat membaca tiket, arah ombak, barang, dan pemilik kompor tanpa suara atau mengandalkan warna |

## 9. Cara menentukan apakah game ini seru

Target awal untuk uji lokal dengan setidaknya tiga pasangan baru. Catat manual, lalu uji ulang setelah mengubah satu parameter. Ini sasaran desain, belum ada hasil uji pemain.

- **Mudah dipelajari.** Minimal 5 dari 6 pemain menyajikan menu pertama dalam 30 detik tanpa bantuan pembuat.
- **Ada pilihan.** Setiap pasangan memakai minimal dua resep dalam ronde pertama. Cari tahu apakah mereka pernah sengaja melewatkan kompor untuk mengambil ombak.
- **Ada perebutan.** Minimal dua dari enam bonus dipungut per ronde. Jika semuanya diabaikan, cek dulu apakah peringatannya terbaca.
- **Ingin mengulang.** Minimal dua dari tiga pasangan memilih tanding ulang tanpa diminta. Setelah ronde kedua, tanyakan momen yang paling bikin mereka tertawa atau kesal.

Catatan uji, urutan pengerjaan, dan aturan penyesuaian ada di [panduan implementasi](IMPLEMENTASI.md).
