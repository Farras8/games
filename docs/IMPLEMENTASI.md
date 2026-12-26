# Panduan implementasi dan uji main

[PRD](PRD.md) · [Arsitektur](ARSITEKTUR.md) · [Mockup arena](arena.html)

**Tujuan prototipe pertama** — dua orang bisa berebut mengantar acar di satu laptop dan tahu persis siapa yang mendapat poin. Uji itu dulu sebelum menggambar dapur lengkap. Jika interaksinya sudah terasa enak, tambahkan kompor dan ombak satu per satu.

## 1. Persiapan proyek

Saat mulai menulis game, siapkan Node.js yang kompatibel dengan Vite dan npm. Dari root proyek, pasang dependensi lokal. Folder docs yang berisi spesifikasi tetap ada di root.

```powershell
npm init -y
npm install phaser@3
npm install -D typescript vite vitest
npm pkg set type=module
npm pkg set "scripts.dev=vite" "scripts.test=vitest run" "scripts.build=tsc --noEmit && vite build" "scripts.preview=vite preview"
```

Buat index.html yang memuat /src/main.ts sebagai modul dan memiliki satu elemen pemasangan game. Konfigurasi tsconfig.json dengan strict, target ES2022, module ESNext, moduleResolution Bundler, lib ES2022 dan DOM, noEmit, serta include src dan tests. Gunakan impor eksplisit dari vitest. Simpan package-lock.json dan abaikan node_modules serta dist pada kontrol versi.

| Perintah setelah kerangka tersedia | Hasil yang dicari |
|---|---|
| npm run dev | Halaman game lokal, skala benar, konsol bersih |
| npm test | Skenario logika berjalan tanpa membuka kanvas |
| npm run build | Pemeriksaan tipe dan pembuatan dist berhasil |
| npm run preview | Dua pemain dapat menuntaskan satu ronde dari build produksi |

## 2. Urutan pengembangan

Setiap tahap berakhir dengan sesuatu yang bisa dimainkan. Kolom terakhir menjadi syarat sebelum menambah fitur berikutnya.

| Tahap | Pekerjaan | Cara membuktikan selesai |
|---|---|---|
| M1 · Dek | Inisialisasi, layout 15 × 9, dua koki, input simultan, dinding, skala, indikator tombol | P1 dan P2 bisa keliling arena tanpa tembus meja. Lakukan uji keyboard fisik |
| M2 · Adu acar | Tambah rak timun, dua talenan, loket, satu tiket, jumlah sajian, prioritas benturan, waktu ronde dan hasil sederhana | Dua pemain bisa mengejar tiket yang sama, melihat siapa mendapat 60, lalu mencoba lagi 4 detik kemudian |
| M3 · Kompor | Tambah ikan dan udang, proses dua tahap, status pemilik, masak, angkat, hangus, tong, tiga tiket | Satu koki bisa menang lewat acar saat pemain lain menunggu kompor. Uji tiga resep dari kedua sisi |
| M4 · Oleng | Tambah taruh dan pungut, umur barang, bonus, peringatan, enam ombak, tabrakan | Melihat peringatan cukup untuk mencegat porsi. Barang tidak menembus kompor atau menumpuk |
| M5 · Sesi penuh | Siap, hitung mundur, jeda, hilang fokus, hasil rinci, rematch, pertukaran sisi | Mainkan 10 rematch. Semua jam kembali benar dan satu tombol hanya memicu satu aksi |
| M6 · Penyajian | Sprite final, animasi, suara, sorotan, keterbacaan, pengukuran performa, uji pasangan | P01–P10 lolos. Build produksi bisa dibuka ulang dan dimainkan dengan suara mati |

Jika waktu sempit, pertahankan bentuk sederhana dan label selama M1–M5. Mekanik perebutan tiket, kompor tunggal, dan ombak perlu hadir bersama untuk menilai keseruan konsep.

## 3. Prompt bertahap untuk vibe coding

Jalankan satu blok per tahap pada proyek yang sama. Prompt mengacu pada dokumen di folder ini. Setelah setiap tahap, minta ringkasan file yang berubah, hasil uji aktual, dan bagian yang masih perlu dicek di perangkat.

### M1 · Dua pemain bisa bergerak

> Baca docs/PRD.md bagian 3–4 dan docs/ARSITEKTUR.md. Buat kerangka Vite, TypeScript strict, Phaser 3 dan Vitest mengikuti docs/IMPLEMENTASI.md. Implementasikan M1 dengan kotak berlabel, dua koki bernomor, peta persis seperti PRD, dan gerak fixed step. Pastikan diagonal dinormalisasi, tabrakan meja benar, dan dua pemain bisa saling lewat. Tampilkan tombol yang sedang ditekan untuk uji keyboard. Uji posisi spawn dan tumbukan, jalankan tes dan build.

### M2 · Ronde pertama

> Lanjut dari M1. Implementasikan hanya alur acar lengkap dari rak sampai skor dengan timer 120 detik dan layar hasil sederhana. Pakai satu fungsi untuk menentukan sorotan dan aksi. Evaluasi kedua input pada state yang sama. Uji kasus P03, P05, dan P07 untuk acar termasuk seri pada tick yang sama dan pembukaan kembali tiket. Jalankan tes serta build.

### M3 · Masak sambil bersaing

> Tambahkan seluruh transisi bahan dan kompor di docs/ARSITEKTUR.md bagian 4–5. Tampilkan nomor pemasak, progress, sisa waktu sebelum hangus, ketiga tiket, dan alasan penolakan. Tambahkan tong. Uji aksi angkat di tiga batas waktu, penyajian dua menu bersamaan, dan penolakan bagi lawan. Jalankan tes serta build.

### M4 · Ombak mengubah strategi

> Implementasikan barang lantai dan enam ombak dari PRD bagian 6 dengan urutan simulasi di arsitektur. Gunakan docs/arena.html sebagai acuan visual. Uji kiri, kanan, penghalang, dua barang berurutan, spawn penuh, perebutan bonus, dan umur barang. Pastikan jam berhenti memunculkan bonus setelah ronde berakhir. Jalankan tes serta build.

### M5 · Tanding ulang

> Sambungkan semua layar dari siap sampai hasil. Tangani keyboard tertahan, blur, tab tersembunyi, dan rematch tanpa listener ganda. Uji reset state, pertukaran sisi, perubahan arah ronde genap, seri, dan aksi tick 7199 serta 7200. Jalankan tes dan build. Catat cara menguji rematch manual.

### M6 · Uji kelayakan

> Periksa P01–P10 dan daftar di docs/IMPLEMENTASI.md. Lengkapi tampilan dan feedback yang belum terbaca, termasuk saat suara mati. Uji build produksi di dua ukuran layar, periksa performa dan laporkan hasil yang benar-benar terukur. Pisahkan hal yang perlu pasangan manusia dari hasil tes otomatis.

## 4. Skenario pengujian logika

Gunakan createMatch(1) sebagai awal setiap kasus, kecuali bila ditentukan lain. Posisikan pemain dekat stasiun yang diuji. Untuk kasus tick, masukkan angka langsung ke state uji atau langkahkannya dengan input kosong. Periksa isi kedua tangan, dunia, waktu tiket, skor, prioritas, dan daftar peristiwa sesudah aksi.

| ID · PRD | Keadaan dan tindakan | Hasil yang diharapkan |
|---|---|---|
| T01 · P02 | Gerakkan lurus dan diagonal 30 tick di jalur kosong | Jarak keduanya 2 petak. Dua arah berlawanan saling meniadakan |
| T02 · P02 | Arahkan koki ke meja, lalu gerakkan sejajar tepi | Hitbox tertahan pada sisi meja dan bisa bergerak sepanjang tepi |
| T03 · P03 | Potong timun saat tick 0, coba taruh pada 47 | Masih terkunci di 47. Acar di tangan pada 48. Talenan bebas |
| T04 · P03 | Udang mentah di kompor, ikan di talenan, bahan mentah di loket | Ditolak dengan alasan sesuai. Barang tetap di tangan, skor tetap |
| T05 · P04 | Masukkan ikan pada 100. Ulangi dari awal untuk angkat pada 279, 280, 459, 460 | Ditolak, berhasil, berhasil, hangus. Satu peristiwa hangus pada 460 untuk kasus terakhir |
| T06 · P04 | P2 mencoba angkat hasil P1. Lalu P1 datang sambil membawa timun | Keduanya gagal mengambil. Pemasak dan tenggat tidak berubah |
| T07 · P05 | Antar sate pada 100. Coba sate berikut pada 339 lalu 340 | Skor 150, tetap 150, lalu 300. Sate kedua dipertahankan sampai berhasil |
| T08 · P05 | P1 antar acar dan P2 antar ikan di tick sama | Skor 60–110, kedua tiket redup. Prioritas tetap |
| T09 · P07 | Dua koki mengantar sate pada 100, prioritas P1. Siapkan dua sate lagi pada 340 dan ulangi | Pertama P1 menang dan P2 tetap pegang sate. Kedua P2 menang. Skor 150–150 |
| T10 · P07 | Dua koki mengisi kompor kosong bersamaan. Ulangi dengan satu bahan tidak sah | Seri sah memakai prioritas. Pada kasus kedua, hanya bahan sah diproses tanpa mengubah prioritas |
| T11 · P06 | Jalankan ronde pertama dengan input kosong | Ada 6 peringatan dan 6 bonus. Peringatan pertama pada 600, bonus pertama pada 720. Pergeseran pertama berakhir sebelum langkah 840 |
| T12 · P06 | Jalur kosong selama 120 tick geser. Ulangi ronde kedua | Bonus pertama berhenti di kolom 14 lalu kolom 2. Baris selalu 7 |
| T13 · P06 | Dua barang di baris 5, pusat x = 5,5 dan 4,5, geser kanan penuh | Berhenti di x = 6,7 dan 6,1. Urutan barang terjaga |
| T14 · P06 | Isi titik bonus, lalu pada percobaan lain isi seluruh baris 7 | Saat ke kanan, titik pengganti pertama di kolom 9. Baris penuh melewati spawn. Ombak tetap berjalan |
| T15 · P07 | Dua pemain mengambil item sama. Ulangi pada tick kedaluwarsa item | Satu pemilik dan item dihapus. Pada kedaluwarsa, keduanya gagal mengambil dan prioritas tetap |
| T16 · P08 | Jeda saat kompor hampir hangus dan peringatan aktif. Tunggu 10 detik nyata | Tick, posisi, dan sisa waktu sama saat lanjut. Input lama tidak dijalankan |
| T17 · P01/P09 | Antar acar saat 7199, lalu coba beraksi lagi setelah 7200 | 60 poin masuk. finished terbit sekali. Semua panggilan berikutnya mengembalikan daftar kosong |
| T18 · P09 | Akhiri ronde 0–0, pilih tanding ulang | Hasil seri. P2 di kiri memegang prioritas, P1 di kanan. Kedua tangan kosong, semua tiket aktif, skor 0 |
| T19 · P02/P07 | Tekan interaksi dan taruh bersamaan di loket sambil membawa ikan matang | Ikan disajikan sekali. Lantai kosong |
| T20 · P06 | Taruh barang di area bebas tepat setengah fase geser setelah gerak barang tick itu | Bergerak hanya selama langkah geser yang tersisa. expiresAt tetap berpatokan pada saat ditaruh |

### Invarian untuk menangkap regresi

- Setiap keberhasilan antar mengonsumsi satu barang dan menambah tepat satu hitungan menu. Jumlah served selalu sama dengan jumlah peristiwa served yang diterima sepanjang ronde.
- Kompor berisi maksimal satu masakan. Satu talenan hanya bisa mengunci satu koki. Setiap barang lepas punya ID unik dan tidak masuk ke stasiun.
- Untuk urutan input per tick dan nomor ronde yang sama, state akhir serta peristiwa skor selalu sama. Uji dengan pengelompokan langkah render yang berbeda.
- Jeda dan layar hasil membekukan seluruh data simulasi. Sebuah rematch tidak mengubah objek hasil ronde sebelumnya yang disimpan oleh pengujian.

## 5. Uji perangkat dan alur nyata

| Cek | Langkah | Lulus bila |
|---|---|---|
| Keyboard fisik | Tahan W+D dan ↑+← bersamaan. Tekan E serta K, lalu ulang dengan Q serta L. Coba diagonal sebaliknya | Indikator semua tombol sesuai. Jika ada input hilang, coba pemetaan alternatif di keyboard itu sebelum menetapkan kontrol akhir |
| Input cepat | Ketuk aksi singkat lalu tahan 2 detik, ulang ketika game berjalan lambat | Ketukan terekam satu kali, tombol tertahan tidak mengulang aksi |
| Fokus | Pindah tab saat hitung mundur lalu saat bergerak dan memasak | Kembali ke jeda. Lanjut membutuhkan tindakan dan tidak ada gerak tersangkut |
| Tampilan | Uji 1024 × 576, 1366 × 768, dan layar penuh. Tumpuk dua koki di kompor | Tiket, bawaan, prioritas, timer, dan pemilik kompor tetap terbaca |
| Suara mati | Matikan suara, jalankan satu ronde penuh | Peringatan, matang, hangus, dan skor bisa dikenali dari tampilan |
| Ketahanan | Selesaikan 10 rematch sambil mencatat jumlah listener dan objek di awal ronde | Jumlah stabil, tidak ada bunyi ganda atau input bocor |
| Distribusi | Jalankan build dan preview. Muat ulang saat bermain, lalu mulai ronde baru | Aset termuat, game kembali ke siap, sesi baru dapat selesai |

## 6. Playtest dua orang

Minta pasangan bermain tanpa penjelasan tambahan selain “Siapa paling banyak dapat poin dalam dua menit menang.” Biarkan mereka memilih sendiri apakah ingin mengulang. Catat keputusan, termasuk siapa yang lebih sering mendapat kompor dan apakah pemain lain merasa punya opsi.

| Pasangan / ronde | Sisi P1 | Sajian pertama P1 / P2 (dtk) | Acar / ikan / sate per pemain | Bonus dipungut / 6 | Skor | Pilih ulang? | Bagian yang membingungkan |
|---|---|---|---|---|---|---|---|
| A / 1 | Kiri | | | | | | |
| A / 2 | Kanan | | | | | | |
| B / 1 | Kiri | | | | | | |
| B / 2 | Kanan | | | | | | |
| C / 1 | Kiri | | | | | | |
| C / 2 | Kanan | | | | | | |

### Menafsirkan hasil

| Gejala berulang | Periksa dahulu | Eksperimen berikutnya |
|---|---|---|
| Banyak pemain gagal menyajikan dalam 30 detik | Apakah urutan ikon dan target interaksi terbaca? | Sorot stasiun berikutnya untuk sajian pertama |
| Hampir semua pemain hanya membuat acar | Apakah mereka memahami cara mengangkat masakan? | Jika sudah paham, coba poin acar 50 |
| Pemain menunggu kompor sambil diam | Apakah status masakan terbaca dari jauh? | Coba jendela angkat 4 detik agar sempat mengerjakan hal lain |
| Bonus jarang disentuh | Apakah arah dan nama bonus terlihat oleh kedua sisi? | Uji peringatan 3 detik atau perbesar jejak jalur |
| Pemain yang menunggu di palka terus menang | Catat berapa bonus yang berhasil diantar, termasuk tiket yang sedang redup | Coba kurangi frekuensi bonus menjadi 4 per ronde |
| Satu sisi selalu unggul | Tukar sisi saja, lalu uji ulang dengan arah ombak saja yang dibalik | Cek kombinasi tombol, posisi spawn, dan akses stasiun sebelum mengubah skor |

Ubah satu hal per putaran uji. Catat nilai lama, nilai baru, dan hasil. Setelah aturan dipilih, perbarui PRD, nilai rules, dan ekspektasi tes yang terkait dalam perubahan yang sama.

## 7. Syarat rilis lokal

- [ ] Dua pemain bisa mulai, menyelesaikan ronde, melihat hasil, dan langsung tanding ulang pada keyboard sasaran.
- [ ] P01–P10 terpenuhi, kasus batas waktu dan konflik lolos, hasil uji perangkat tercatat.
- [ ] Tiga pasangan mencoba versi kandidat. Masalah yang membuat pemain terjebak atau kehilangan kendali sudah diperbaiki dan diuji ulang.
- [ ] Build berhasil, seluruh aset bekerja dari preview, dan suara bisa dimatikan.
- [ ] Target pengalaman di PRD bagian 9 dibandingkan dengan catatan nyata. Bila masih meleset, catat keputusan penyesuaian sebelum memperluas fitur.
