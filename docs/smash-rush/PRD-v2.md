# Smash Rush — Ultimate Edition

**PRD v2.0 · 28 Desember 2026 · Usulan pembaruan untuk ditinjau**

[Aturan dasar Smash Rush](PRD.md) · [Duo Arcade dan room bersama](../platform/PRD.md) · [Kontrol HP dan koneksi](../online-mobile/PRD.md)

> Skor 6–6. Naya sudah dua kali menang dengan smash ke belakang. Kali ini Raka mundur lebih awal. Naya melompat dengan persiapan yang sama, lalu menjatuhkan kok dekat net. Raka masih bisa menyelamatkannya dengan diving. Sekarang Naya harus memilih antara menyerang lagi dengan sisa stamina atau mengulur waktu dengan Lob.

**Tujuan utama** adalah membuat pemain bisa membaca kebiasaan lawan, mengubah strategi di tengah gim, dan memahami kenapa satu reli berakhir. Dua teman tetap bisa langsung main di satu HP atau masuk room dari dua perangkat. Pemain baru cukup menekan Pukul untuk mulai.

Nama Ultimate Edition dan seluruh angka baru di dokumen ini merupakan usulan untuk uji main. Aturan v1 tetap berlaku kecuali ada perubahan eksplisit di bawah. Tahap pertama bisa dirilis dan dimainkan sendiri.

## 1. Kondisi awal dan urutan rilis

Versi sekarang punya empat pukulan, Perfect, lompat, diving, stamina, dua pilihan tampilan atlet, tiga format pertandingan, empat latihan dan statistik hasil. Simulasi memilih kedalaman pukulan berdasarkan jenis pukulan dan kualitas kontak. Cincin raket sudah ada, tetapi juga muncul saat jarak horizontal masih di luar jangkauan. Umpan balik kedua pemain berbagi satu pesan sehingga alasan kegagalan bisa cepat tertimpa.

| Rilis | Pertanyaan pemain | Hasil yang bisa dimainkan |
|---|---|---|
| **2.0 · Duel** | Bagaimana mengecoh lawan yang sudah hafal pukulanku? | Bidikan dekat dan jauh, balasan smash, isyarat kontak, latihan taktik dan tiga tingkat bot |
| **2.1 · Arcade Madness** | Bisa main dengan jurus dan lapangan unik? | Chaos, enam Ultimate, enam arena termasuk stadion awal, dan latihan jurus |
| **2.2 · Grand Championship** | Ada tantangan yang bisa ditamatkan? | Tur solo lima lawan bot, medali dan kosmetik lokal |
| **2.3 · Main Berdua** | Bisa kerja sama atau bikin tantangan lucu? | Reli Kompak, tantangan pilihan bersama, emote, kartu hasil dan rekor pertemuan sesi |

**Batas cakupan.** Tetap satu atlet di setiap sisi, satu kok aktif dan satu kamera tampak samping. Tidak ada akun wajib, peringkat global, ganda, transaksi, pencarian acak atau server baru. Replay video, karakter dengan statistik berbeda dan turnamen banyak room ditunda. Progres tur hanya berlaku di perangkat yang dipakai.

## 2. Alur dari katalog ke pertandingan

1. Pilih **Smash Rush → Main Lokal / Main Online / Latihan** seperti sekarang. Saat 2.2 tersedia, tambahkan **Kejuaraan** di halaman Smash Rush. Katalog Duo Arcade tetap berisi satu kartu Smash Rush.
2. Di lobi, tampilkan ringkasan satu baris, misalnya **Duel · Best of 3 · Indoor Stadium**. Default sesi baru tetap **Classic · Satu gim · Indoor Stadium**. Sembunyikan pilihan yang belum dirilis. Tampilkan aturan pembeda dalam satu kalimat saat mode dipilih.
3. P1 memilih aturan bersama. Kedua pemain melihat perubahan dan status Siap kembali kosong saat aturan berubah. Preferensi kontrol, tangan dominan, suara dan pengurangan efek bersifat pribadi. Pemain dapat mencoba kontrol tanpa mengirim aksi ke pertandingan.
4. Saat kedua pemain siap, hitung mundur tiga detik. Tampilkan nama pemegang servis dan pilihan Pukul atau Lob. Setelah poin, sorot titik jatuh dan satu alasan selama 1,2 detik. Pertahankan posisi P1 di kiri dan P2 di kanan sepanjang sesi.
5. Hasil menawarkan **Main lagi**, **Ubah aturan** dan **Katalog**. Online juga menyediakan **Ganti game**. Main lagi membutuhkan dua suara, mempertahankan aturan dan menukar servis awal. Ubah aturan mengembalikan keduanya ke lobi setelah disetujui, dengan kode room dan kursi tetap.

### Kombinasi aturan yang sah

| Mode | Format | Bidikan dan balasan | Ultimate dan arena | Akses |
|---|---|---|---|---|
| Classic | Satu gim, Best of 3, Satu Poin | Otomatis seperti v1 | Tanpa jurus, arena hanya visual | Lokal dan online |
| Duel | Satu gim, Best of 3, Satu Poin | Aktif, arah netral tetap otomatis | Tanpa jurus, arena hanya visual | Lokal dan online |
| Chaos | Satu gim atau Best of 3 | Seperti Duel | Satu jurus per atlet, maksimal satu efek arena | Lokal dan online |
| Reli Kompak | Tantangan 60 detik | Bidikan aktif, umpan kooperatif | Tanpa jurus atau efek arena | Lokal dan online |
| Kejuaraan | Satu gim per lawan | Seperti Duel | Arena hanya visual | Solo, tanpa server |

Skor kompetitif tetap satu poin per reli. Menang mulai 7 dengan selisih dua, batas mutlak 10. Pada 9–9, poin selanjutnya menang. Best of 3 berakhir saat satu pemain menang dua gim. Satu Poin selesai setelah satu reli. Tidak ada bonus skor dari Perfect, jurus, medali atau rentetan kemenangan.

## 3. Rilis 2.0 — Duel

### 3.1 Bidikan dengan gerakan yang sudah dikenal

Saat menekan tombol pukulan, arah gerak **menuju net** memilih target dekat, **menjauhi net** memilih jauh, dan **netral** memakai lintasan biasa. Contohnya P1 menekan D + E untuk Pukul dekat, P2 menekan panah kiri + K untuk hasil cermin. Di HP, dorong joystick ke tengah lapangan dan ketuk Pukul. Pemain masih bisa berlari sambil membidik.

- Ambil arah horizontal pada saat menekan pukulan. Kunci sampai kontak atau antrean kedaluwarsa. Melepas joystick, mendarat atau membalik arah setelah menekan tidak mengubah niat awal. Gunakan ambang joystick dan prioritas tombol yang sama dengan v1.
- Beri pilihan pribadi **Bidikan otomatis** agar pemain bisa berlari tanpa mengubah target. Ketika aktif, semua pukulan mengirim arah bidik netral. Tampilkan contoh tiga sasaran di Coba kontrol. Dalam pertandingan, tampilkan petunjuk arah kecil di dekat panel pemukul, tanpa menandai titik jatuh sebelum kontak.
- Servis, diving, pukulan pengganti akibat syarat gagal, serta balasan khusus di bawah selalu memakai sasaran masing-masing. Arah tidak dapat mengubahnya.

| Pukulan | Dekat | Netral | Jauh | Risiko dan jawaban lawan |
|---|---:|---:|---:|---|
| Pukul | 2,40 | 3,40 | 4,40 | Aman untuk menggeser lawan. Lawan bisa menunggu di tengah |
| Lob | 4,65 | 5,45 | 5,70 | Memberi waktu pulih, tetapi membuka kesempatan smash |
| Drop | 0,70 | 0,95 | 1,45 | Memancing diving. Lawan yang maju lebih awal dapat menyerang balik |
| Smash | 2,60 | 3,80 | 5,00 | Sasaran dekat butuh sudut lebih tinggi. Lawan dapat menahan dengan Pukul |

Semua angka adalah jarak dari net dalam unit dunia, menuju sisi lawan. Garis belakang berada di 6. **Perfect** menambah 0,30 pada Lob hingga maksimum 5,90 dan mengurangi 0,25 pada Drop hingga minimum 0,55. Pukul dan Smash Perfect tetap memangkas durasi 10%. Lob Good pada jangkauan horizontal di atas 0,85 tetap menuju 6,20 dan bisa dibiarkan keluar.

**Urutan keputusan.** Periksa giliran kontak, posisi, tinggi, pemulihan dan antrean. Tentukan sasaran, lalu uji sudut terhadap net dan biaya stamina. Smash dengan sudut tidak aman, kok di bawah 1,95 atau stamina di bawah 30 menjadi Pukul netral tanpa Perfect dan tanpa biaya Smash. Drop di bawah 1,15 juga menjadi Pukul netral. Setelah kontak, lintasan terkunci. Net dan lantai tetap lebih dahulu bila bersamaan dengan raket. Batas minimum waktu terbang 24 tick berlaku setelah seluruh pengubah kecepatan.

### 3.2 Balasan smash

Saat menghadapi Smash, pemain yang menekan **Pukul** tepat pada kontak Perfect menghasilkan **Blok**. Kok dipantulkan pendek ke 1,25 unit dengan waktu terbang awal 0,72 detik dan busur yang melewati net. Penyerang yang terlalu jauh di belakang harus segera maju. Pemain bertahan masih bisa memilih Lob untuk memulihkan posisi.

| Kondisi saat menerima Smash | Keputusan |
|---|---|
| Pukul dalam jangkauan pada awal tick tekan, selisih horizontal ≤ 0,30, tanpa pemulihan | Blok, biaya 0, satu Perfect dan satu Blok, pemulihan 11 tick |
| Pukul masuk lewat antrean atau jarak lebih besar tetapi masih sah | Pukul biasa sesuai arah, tanpa Blok |
| Lob, Drop, Smash atau diving | Aturan teknik tersebut tetap berlaku. Pukulan pengganti tidak memicu Blok |
| Ayunan gagal atau terlambat | Tidak ada penyelamatan otomatis. Beri alasan dan lanjutkan penilaian reli |

Blok adalah pengembalian sah, tidak mendapat pengurangan durasi Perfect lagi dan tidak dapat memicu Blok berikutnya. Pada Classic, Pukul Perfect tetap mengikuti aturan v1.

### 3.3 Cara membaca kontak, poin dan tenaga

- **Cincin putus-putus** berarti kok mendekat dalam jarak horizontal 1,20. **Cincin utuh** berarti sudah dalam jangkauan 0,95 dan tinggi relatif 0,30–2,15. **Tanda bintang** muncul saat peluang Perfect terbuka. Hilangkan tanda siap saat giliran lawan, diving atau pemulihan. Matikan cincin lewat pengaturan tanpa mengubah simulasi.
- Masing-masing atlet mendapat satu pesan singkat selama 36 tick, misalnya **Terlalu awal**, **Di luar jangkauan**, **Sudut terlalu rendah**, **Stamina kurang** atau **Blok!**. Saat poin terkunci, tampilkan penerima poin dan penyebab utama. Jangan menutupi kok atau net.
- Tampilkan jejak berbeda untuk Lob, Drop dan Smash sesudah kontak. Cocokkan ayunan raket, bunyi dan jejak dengan jenis pukulan yang benar-benar terjadi. Saat pengurangan gerak aktif, gunakan garis pendek statis. Jangan menghentikan simulasi untuk efek dramatis.
- Stamina tetap 100. Lompat memakai 10, Smash sah 30, diving 35. Tunjukkan ambang tindakan yang tersedia. Pada hasil, tampilkan Blok berhasil, Smash yang menghasilkan poin dibanding total Smash, Perfect, diving dan reli terpanjang. Bila tidak ada Smash, tampilkan **0 dari 0**.

### 3.4 Latihan taktik dan bot

Pertahankan Belajar servis, Jaga reli, Lompat dan smash, serta Main bebas. Tambahkan dua latihan singkat dengan tombol **Ulangi** dan **Lihat contoh**. Contoh memakai simulasi lokal yang bisa dihentikan. Umpan gagal dari pelontar diulang tanpa mengurangi percobaan.

| Latihan | Skenario | Target |
|---|---|---|
| Buka ruang | Bot memberi enam umpan sedang. Target bergantian dekat 1,8–2,9 dan jauh 4,0–5,1. Bot membiarkan kok jatuh | Pukul masuk zona minimal 4 dari 6. Tampilkan arah yang terbaca dan titik jatuh sebenarnya |
| Tahan smash | Lima smash sah ke jarak 3,4 / 3,1 / 3,7 / 2,8 / 4,0 dari net. Tunjukkan contoh Blok sebelum mulai | Minimal tiga pengembalian sah melewati net, termasuk satu Blok. Hitung maksimal satu keberhasilan per umpan |

| Bot Main bebas | Jeda reaksi setelah kontak | Kecepatan maksimum | Pola dasar |
|---|---:|---:|---|
| Santai | 21 tick | 70% | Mengutamakan Pukul tengah dan Lob |
| Normal | 15 tick | 80% | Menyerang ruang kosong dengan Drop atau Lob, Smash jika sudut aman |
| Sulit | 9 tick | 100% | Mengubah kedalaman, mempertahankan stamina untuk diving dan mencoba Blok |

Bot menerima observasi tertunda, tunduk pada batas gerak, jangkauan, stamina dan pemulihan manusia. Bot tidak membaca input yang belum menjadi aksi. Gunakan urutan keputusan yang dapat diulang saat pengujian. Latihan dari room tidak mengirim aksi ke pertandingan dan tetap menawarkan **Kembali ke lobi** saat teman masuk.

## 4. Rilis 2.1 — Arcade Madness

### 4.1 Chaos dan enam Ultimate

Setiap pemain memilih satu jurus di lobi. Keduanya boleh memilih jurus yang sama. Tampilkan ikon, syarat dan satu cara menghadapinya sebelum Siap. Sediakan **Coba jurus** di Latihan dengan meter penuh setiap umpan. Karakter dan kostum tetap kosmetik.

Meter mulai dari 0, bertambah 15 per pengembalian sah termasuk diving, ditambah 5 bila Perfect, maksimum 100. Servis, ayunan kosong dan poin tidak mengisi meter. Meter tersisa dibawa ke reli berikutnya dalam satu gim dan direset saat berganti gim atau rematch. Misalnya empat pengembalian Good dan dua Perfect mengisi tepat 100.

- Hanya selama reli, saat meter penuh, ketuk **Jurus** untuk bersiap. Ketuk lagi untuk membatalkan sebelum terpakai. Tampilkan status siap kepada kedua pemain. Untuk jurus berbasis kontak, aktivasi harus diterima setidaknya satu tick sebelum ayunan. Thunder Dash berlaku langsung.
- Kurangi 100 hanya ketika syarat terpenuhi. Ayunan kosong, Smash pengganti atau aktivasi ditolak tidak menghabiskan meter. Batasi satu pemakaian per atlet per reli. Kontak pemicu tetap mengisi meter setelah biaya dibayar. Akhir reli menghapus persiapan dan efek aktif.
- Satu kok hanya membawa efek dari pukulan terakhir. Selesaikan efek masuk sebelum menerapkan jurus pengembali. Durasi memakai tick simulasi dan berhenti saat jeda. Efek sejenis tidak ditumpuk.

| Jurus | Pemicu dan efek | Cara menghadapi |
|---|---|---|
| Fire Smash | Smash sah berikutnya memangkas durasi terbang 15% setelah Perfect, minimal 24 tick | Lihat ikon api, jaga posisi tengah dan cari Blok |
| Frozen Shot | Pukulan raket sah berikutnya memberi tanda es. Setelah lawan mengembalikan kok itu, kecepatan larinya berkurang 15% selama 48 tick | Kembalikan Lob untuk membeli waktu |
| Thunder Dash | Di tanah, arah horizontal aktif, tanpa pemulihan. Bergerak hingga 1,2 unit selama 9 tick, tanpa pukulan otomatis. Tolak jika terhalang sejak awal | Pancing lawan berlari ke ujung lalu arahkan ke sisi kosong |
| Ghost Shuttle | Pukulan raket sah berikutnya membuat satu bayangan selama 21 tick. Hanya kok asli bergaris tegas, punya bayangan lantai dan bisa disentuh | Ikuti bayangan lantai |
| Tornado Shot | Lob berikutnya mendapat tambahan tinggi 0,45 unit pada bagian turun dan 6 tick waktu terbang. Titik jatuh tetap. Tampilkan busur kedua | Tahan ayunan sampai kok turun |
| Perfect Guard | Satu kontak raket berikutnya mendapat jangkauan horizontal 1,20. Batas Perfect tetap 0,30. Tidak menambah tinggi jangkauan | Paksa lawan berpindah jauh dengan kombinasi Lob dan Drop |

Dash tidak boleh melewati net atau garis batas atlet. Selama Dash, tolak lompat dan diving, tetap izinkan ayunan manual. Efek pukulan raket mengecualikan servis, diving, Blok dan pukulan pengganti. Perfect Guard boleh membantu kontak Pukul biasa di luar jangkauan standar. Jika kontak menghasilkan Blok dalam jangkauan normal, Guard tetap siap.

### 4.2 Arena

| Arena | Ciri visual | Efek khusus Chaos |
|---|---|---|
| Indoor Stadium | Lampu stadion, garis putih | Netral, pilihan awal |
| Sunset Beach | Pantai sore dan bendera | Angin ke kiri atau kanan berganti setiap dua reli. Tambah pergeseran horizontal maksimum 0,25 unit pada Lob biasa, mengikuti arah dunia. Tampilkan panah sebelum servis |
| Frozen Arena | Arena es dan jejak sepatu | Perlambatan saat melepas arah di tanah berkurang 25%. Kecepatan puncak tetap |
| Sakura Garden | Taman dan kelopak di belakang tribun | Netral |
| Neon Rooftop | Gedung malam dan garis bercahaya | Netral |
| Volcano Court | Lantai batu dengan zona bergaris | Satu zona selebar 1 unit per sisi, simetris. Pemulihan stamina di dalamnya berkurang 50%. Zona berganti dekat dan jauh setiap reli |

Gunakan urutan arena yang diketahui kedua klien. Angin tidak memengaruhi servis, diving atau Lob yang sudah ditandai terlalu jauh. Hitung target akhir sebelum membentuk lintasan. Area panas bergantian berpusat pada jarak 1,5 dan 4,5 dari net, terlihat sebelum servis. Tidak ada perubahan arena di tengah reli. Sediakan **Efek arena mati** di lobi Chaos.

## 5. Rilis 2.2 — Grand Championship

Pemain solo menantang lima rival berurutan. Setiap kemenangan membuka rival berikutnya. Semuanya memakai Duel satu gim, tanpa jurus. Sebelum bermain, perlihatkan kebiasaan rival dan satu latihan yang relevan. Jika kalah, tawarkan **Coba lagi** atau **Latih teknik** lalu kembali ke rival yang sama.

| Tahap | Rival dan arena | Pola yang perlu dibaca | Misi teknik |
|---|---|---|---|
| 1 | Lani · Indoor Stadium | Santai, sering Pukul ke tengah | Menang satu reli dengan ≥ 4 kontak |
| 2 | Bayu · Sunset Beach | Normal, bertahan jauh di belakang | Cetak satu poin langsung dari Drop |
| 3 | Sora · Sakura Garden | Normal, sering maju ke net | Cetak satu poin langsung dari Lob |
| 4 | Arka · Frozen Arena | Sulit, mencari Smash dari umpan tinggi | Kembalikan satu Smash dengan Blok |
| 5 | Kirana · Neon Rooftop | Sulit, mengubah pola setelah kehilangan dua poin berturut-turut | Menangkan poin langsung dengan tiga jenis pukulan berbeda |

**Medali.** Perunggu untuk menang, perak untuk menang dan memenuhi misi teknik, emas untuk keduanya dengan lawan mencetak maksimal empat poin. Nilai seluruh syarat dalam satu gim, simpan hanya medali terbaik. Poin langsung berarti kok masuk setelah pukulan terakhir pemain tanpa dikembalikan, selain servis. Hasil akhir tur membuka jersey juara. Lima emas membuka jejak raket emas. Kosmetik tidak mengubah fisika.

**Penyimpanan.** Simpan tahap terbuka, medali, kosmetik dan versi data memakai kunci terpisah `smash-tour-v1` setelah hasil sah. Saat halaman ditutup di tengah gim, ulang dari awal rival tersebut. Jika penyimpanan gagal, lanjutkan dalam memori dan beri tahu pemain. Data rusak hanya memengaruhi tur. Reset tur perlu konfirmasi dan tidak menyentuh profil, kontrol atau Grand Voyage.

## 6. Rilis 2.3 — Main Berdua

### Reli Kompak

Kedua pemain mengejar **20 pengembalian bersama dalam 60 detik aktif** dengan tiga kesempatan. Timer mulai saat servis pertama dilepas. Servis awal oleh P1, bergantian setelah kegagalan. Pukul, Lob dan Drop tetap tersedia. Ganti tombol Smash dengan **Umpan**, yaitu pukulan tinggi ke tengah sisi lawan selama 1,2 detik, tanpa biaya stamina. Nonaktifkan Blok.

- Tambah satu saat pukulan pengembalian melewati net dengan sah, termasuk diving dan Umpan. Servis tidak dihitung. Hitung satu kali per lintasan. Label penghitung menjelaskan bahwa yang dihitung adalah kok yang berhasil melewati net.
- Saat kena net, keluar atau jatuh, kurangi satu kesempatan dan reset hitungan reli beruntun. Pertahankan total pengembalian. Hentikan timer selama layar keputusan 1,2 detik dan jeda. Setelah servis pertama, waktu tunggu servis berikutnya tetap dihitung agar pemain tidak dapat mengulur permainan.
- Menang segera saat mencapai 20. Gagal saat kesempatan habis atau waktu mencapai nol. Pada tick terakhir, proses lintasan sebelum memeriksa waktu. Tampilkan total, rentetan terbaik dan kontribusi kedua atlet tanpa menetapkan pemain kalah.

### Interaksi dan hasil

- **Tantangan bersama** tersedia sebelum Siap untuk pertandingan kompetitif. Pilih dari daftar tetap, misalnya *Pemenang pilih camilan* atau *Yang kalah pilih arena berikutnya*. Tampilkan hanya setelah kedua pemain menyetujui usulan yang sama. Penolakan, perubahan aturan atau pergantian pasangan membatalkan usulan tanpa penalti. Main lagi memerlukan persetujuan baru untuk tantangan.
- **Emote cepat** menyediakan ❤️, 😂, 😭, 😤 dan 👏. Ketuk ikon wajah milik atlet, lalu pilih ekspresi. Tampilkan di atas pengirim selama 90 tick dengan jeda 120 tick per kursi. Izinkan saat servis dan reli. Tutup pemilih saat poin atau jeda. Lawan bisa membisukan. Pastikan emote P2 tampil di kedua layar meski pembaruan posisi terlewat.
- **Rekor sesi** menghitung satu kemenangan per pertandingan kompetitif selesai, termasuk satu seri Best of 3 sebagai satu kemenangan. Pisahkan per mode dan format. Rematch mempertahankan rekor. Mengganti pasangan, keluar room atau kembali ke katalog mengakhiri sesi. Latihan, tur dan pertandingan dibatalkan tidak dihitung.
- **Kartu hasil PNG** dibuat di perangkat setelah pemain menekan Unduh. Cantumkan nama tampilan atau P1/P2 sesuai pilihan, mode, skor tiap gim, reli terbaik dan satu sorotan. Untuk Reli Kompak gunakan hasil bersama. Jangan sertakan kode room, tautan, token atau isi tantangan. Bagikan hanya lewat tindakan pengguna. Jika berbagi dibatalkan, hasil dan opsi unduh tetap tersedia.

## 7. Kontrol, tampilan dan panduan

| Aksi | Keyboard P1 | Keyboard P2 | Sentuh |
|---|---|---|---|
| Gerak, lompat, diving | A/D, W, S | ←/→, ↑, ↓ | Joystick horizontal, atas, bawah |
| Pukul, Lob, Drop, Smash | E, Q, R, F | K, L, O, J | Empat tombol lama. Umpan menggantikan Smash di Reli Kompak |
| Jurus Chaos | G | I | Tombol Jurus di samping empat pukulan. Ketuk sebelum ayunan |
| Emote | T | P | Ikon wajah di sisi atlet pada papan skor. Pilih ekspresi dengan sentuhan atau tombol navigasi |

**Satu HP** tetap memiliki dua joystick dan dua panel independen. **Online, latihan dan tur** memiliki satu joystick yang bisa dipindahkan ke kanan. Kedua kelompok keyboard menggerakkan kursi sendiri saat satu pemain per perangkat. P2 online tetap berada di kanan lapangan. Jangan menukar arah layar ketika joystick berpindah.

~~~text
 Naya  ☺  stamina   4    Reli 8    5   stamina  ☺  Raka   Ⅱ
          Jurus 80%                   Jurus siap

            P1            │              P2
 ━━━━━━━━━━━━━━━━━━━━━━━━━┷━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        Lob   Smash                    Smash   Lob
 ( ◉ )  Drop  Pukul  Jurus      Jurus  Pukul  Drop  ( ◉ )
~~~

Diagram menunjukkan Chaos lokal. Ukuran sasaran sentuh minimal 44 × 44 piksel CSS, jarak 4 piksel. Di layar kecil ringkas nama dan pindahkan meter ke tombol Jurus. Pertahankan garis belakang, kok, skor dan stamina. Empat sentuhan serentak cukup untuk dua pemain bergerak dan memukul. Gunakan kepemilikan pointer sampai dilepas. Kosongkan input saat rotasi, kehilangan fokus, pembatalan sentuh, jeda dan pindah game.

**Buku panduan** diperbarui di setiap rilis. Tambahkan contoh bidikan dari kedua sisi, perbandingan Blok dengan diving, kartu jurus beserta cara melawan, efek arena, medali dan tujuan bersama sesuai fitur aktif. Buka langsung topik mode dari lobi. Membuka panduan di pertandingan menjeda kedua pihak. Menutupnya tidak melepaskan pukulan atau melanjutkan otomatis. Beri label teks selain warna, dukung keyboard, dan ikuti setelan suara serta pengurangan gerak.

## 8. Arsitektur dan aturan online

Pertahankan TypeScript, Canvas 2D dan Socket.IO yang dipakai sekarang. Gunakan simulasi yang sama untuk lokal, latihan, tur dan server. Tidak ada kebutuhan database atau perubahan hosting untuk cakupan ini.

| Lokasi | Perubahan yang diusulkan |
|---|---|
| `src/games/smash-rush/sim.ts` | Pisahkan mode dari format. Simpan bidikan pada ayunan tertunda, hasil kontak per pemain dan penghitung Blok. Pertahankan simulasi 60 Hz tanpa DOM |
| `src/games/smash-rush/` | Ekstrak keputusan bot, tabel aturan arena dan jurus, serta progres tur ke modul terpisah saat tahapnya dikerjakan. Pisahkan penyimpanan perangkat dari simulasi |
| `controls.ts`, `index.ts`, `court.ts`, `style.css`, `guide.ts` di folder game | Tangkap arah saat tombol ditekan, pisahkan panel per kursi, sajikan aturan lobi, render animasi dan buka panduan sesuai mode |
| `src/shared/protocol.ts` dan `src/online/client.ts` | Kirim konfigurasi yang sah, arah bidik bersama aksi raket dan ID aksi unik. Bedakan aksi jurus dan emote dari ayunan |
| `server/game-server.ts` dan `server/room.ts` | Validasi nilai dan fase, tentukan kursi dari sesi, jalankan simulasi dan kirim keadaan resmi. Pertahankan pemisahan aksi Dapur dan Smash |
| `tests/smash-rush.test.ts` dan `tests/online.test.ts` | Tambahkan kasus batas simulasi, permainan ulang dengan input identik serta pengujian dua klien |

### Kontrak yang perlu dipertahankan

1. **Konfigurasi.** Pertahankan nilai format `classic`, `series`, `point` untuk satu gim, Best of 3 dan Satu Poin. Tambahkan mode terpisah, arena, sakelar efek dan pilihan jurus per kursi. Reli Kompak memakai tujuan dan timer sendiri tanpa pemeriksaan skor kompetitif. Server menolak kombinasi di luar tabel bagian 2. Hanya pemilik kursi boleh mengubah jurusnya.
2. **Input.** Sertakan arah bidik layar −1, 0 atau +1 di aksi raket. Konversikan ke dekat atau jauh memakai sisi resmi. Jangan menebak arah dari paket gerak terakhir karena paket itu bisa terlambat. Pertahankan antrean 6 tick, prioritas Smash → Drop → Lob → Pukul → diving, dan lompat terpisah. Abaikan aksi dengan ID duplikat, room, game, generasi, ronde atau reli yang sudah berubah.
3. **Sinkronisasi.** Server menghitung kontak, poin, stamina, efek, meter dan statistik. Snapshot gerak 20 Hz boleh terlewat. Kirim perubahan fase, poin, penggunaan jurus, emote dan hasil secara andal. Simpan identitas kejadian dan batas tick aktif agar snapshot ulang tidak menggandakan suara, animasi, medali atau kemenangan sesi. Jangan kirim pilihan bidikan lawan yang masih menunggu kontak.
4. **Pemulihan.** Hentikan gerak setelah 300 ms tanpa pembaruan. Saat putus, jeda dan tahan kursi selama 30 detik. Bersihkan tombol dan ayunan tertunda. Pulihkan lintasan, timer, skor, meter, status jurus serta durasi efek dari server. Kedua pihak menyetujui lanjut, lalu hitung mundur tiga detik. Jika kedaluwarsa, tutup tanpa kemenangan tambahan.
5. **Pergantian versi dan game.** Kontrak awal memakai protokol 5. Naikkan versi bersama saat perubahan tidak kompatibel. Klien lama mendapat petunjuk muat ulang dan tetap dapat membuka lokal. Rilis frontend dan server yang cocok. Saat Dapur → Smash → Dapur, bersihkan input, timer, efek dan pendengar event milik game lama. Pertahankan room, kursi, nama dan progres Dapur.

## 9. Kriteria penerimaan

Setiap baris diuji saat rilis terkait. Jalankan kembali skenario tahap sebelumnya untuk setiap pembaruan.

| ID | Skenario | Hasil wajib |
|---|---|---|
| D01 | Mainkan rekaman input Classic dari v1, termasuk deuce, Best of 3 dan Satu Poin | Urutan kontak, skor, biaya stamina dan pemenang tetap sama |
| D02 | P1 menekan kanan + Pukul, P2 menekan kiri + Pukul pada posisi cermin. Balik arah sebelum kontak | Keduanya membidik 2,40. Bidikan otomatis menghasilkan 3,40 |
| D03 | Uji Lob jauh Perfect, Lob Good pada jarak 0,86 dan Drop dekat Perfect | Target berurutan 5,90, 6,20 dan 0,55. Wasit tetap menilai jatuh sebenarnya |
| D04 | Terima Smash dengan Pukul pada jarak 0,30, 0,31 dan lewat antrean | Hanya kasus pertama menghasilkan Blok. Masing-masing menghasilkan satu kontak bila syarat lain terpenuhi |
| D05 | Coba Smash dekat dengan sudut gagal dan ulangi dengan stamina 29 | Keduanya menjadi Pukul netral, tanpa biaya Smash atau Perfect. Penjelasan sesuai penyebab |
| D06 | Dua pemain menekan tombol saat lawan juga mendapat umpan balik | Pesan tetap milik atlet yang benar. Cincin tidak menandakan siap selama pemulihan |
| D07 | Ulangi latihan dari menu utama dan dari room sambil menunggu P2 | Penghitung direset, bot mengikuti jeda reaksi, kursi asal dan skor room tidak berubah |
| D08 | Bermain dengan empat jari di satu HP, rotasi ketika menahan joystick, lalu lanjut | Tidak ada input silang, karakter diam sampai disentuh lagi. Panel P2 selalu terlihat di lokal |
| D09 | P2 online membidik saat paket gerak terlambat, lalu aksi dikirim ulang | Sasaran mengikuti arah saat tekan. Satu ayunan saja diproses |
| A01 | Isi meter dari empat Good dan dua Perfect, aktifkan Fire Smash, lalu pukulan gagal dan berhasil | Meter penuh tetap tersedia setelah gagal. Hanya Smash sah memakainya. Durasi tidak di bawah 24 tick |
| A02 | Uji setiap jurus di kedua sisi, efek berlawanan, jeda dan pergantian gim | Tidak ada kok palsu yang bisa dipukul, Dash menembus net, efek ganda atau meter tersisa di gim baru |
| A03 | Ulangi input identik di seluruh arena pada Classic, lalu aktifkan Chaos | Seluruh hasil Classic identik. Chaos hanya menerapkan pengubah yang dipilih dan diumumkan |
| G01 | Menang dengan misi dan skor 7–4, ulangi tanpa misi, lalu muat ulang | Medali emas tersimpan, rival berikutnya terbuka, hasil lebih rendah tidak menimpa emas |
| G02 | Blokir penyimpanan, tutup di tengah gim, atau reset tur | Pemain mendapat penjelasan yang sesuai. Progres dan kontrol game lain tetap utuh |
| B01 | Pengembalian ke-20 melewati net tepat di tick terakhir. Ulangi dengan kegagalan ketiga | Percobaan pertama menang, kedua gagal. Tidak ada poin kompetitif atau hasil ganda |
| B02 | P2 mengirim emote dari HP, satu snapshot gerak hilang, P1 mencoba bisukan | Kedua layar menampilkan emote di atlet yang benar jika tidak dibisukan. Pilihan bisu hanya memengaruhi penerima |
| B03 | Tolak tantangan, selesaikan seri 2–1, terima ulang hasil dan batalkan Bagikan | Tantangan hilang, rekor bertambah satu, kartu dapat diunduh tanpa data room |
| X01 | Putus saat reli, pulihkan sebelum 30 detik, lalu uji setelah kedaluwarsa | Fase dan durasi efek konsisten saat pulih. Tidak ada kemenangan karena kedaluwarsa |
| X02 | Pindah Dapur → Smash → Dapur sepuluh kali dengan dua klien | Kode dan kursi tetap sama, tidak ada aksi lintas game atau kehilangan progres |

## 10. Uji main dan keputusan rilis

**Prototipe pertama** cukup satu gim Duel di Indoor Stadium, dari lobi sampai rematch. Pakai pukulan dekat, netral, jauh dan Blok. Bandingkan dengan Classic sebelum membangun jurus. Jika pemain sering salah membidik saat mengejar kok, uji Bidikan otomatis sebagai bawaan dan ulangi pengukuran.

| Tujuan | Cara mengukur | Target awal |
|---|---|---|
| Mudah dipelajari | Lima pasangan baru memainkan Classic dan Duel dengan urutan bergantian | ≥ 4 pasangan mencapai reli empat kontak dalam satu menit dan bisa menjelaskan cara membidik setelah dua gim |
| Keputusan taktis terlihat | Amati sepuluh pemain dan tanyakan alasan pilihan setelah gim kedua | ≥ 7 pemain sengaja mengubah kedalaman untuk memancing lawan. ≥ 6 berhasil melakukan Blok di latihan |
| Seimbang | Mainkan minimal 40 gim Duel dengan pemain bertukar sisi dan servis awal seimbang | Tiap sisi menang 40–60%. Tinjau pola pukulan dominan sebelum mengubah stamina atau kecepatan |
| Ingin main lagi | Setelah sesi bebas 15 menit, catat pilihan tanpa menyuruh rematch | ≥ 3 dari 5 pasangan memilih bermain ulang secara sukarela |
| Nyaman di HP | Chrome Android dan Safari iOS, satu HP dan dua perangkat, ukuran 568 × 280, 667 × 375 dan 844 × 390 | ≥ 30 fps selama 95% waktu aktif. Semua tombol terbaca, tidak ada sentuhan tertukar |
| Online konsisten | HP melawan laptop 1366 × 768, 100 aksi per sisi pada RTT 100 ms. Ulangi pada 200 ms dan kehilangan paket 2% | Pada 100 ms, konfirmasi persentil ke-95 ≤ 250 ms. Di kedua kondisi, nol perbedaan pemenang atau poin ganda |

Catat hasil uji dalam lembar sesi tanpa menyimpan nama, token atau kode room. Seluruh target di atas belum diukur. Sebelum tiap rilis jalankan `npm test`, `npm run build` dan `npm run build:server`, periksa panduan dan uji perangkat fisik. Tahan rilis bila ada skor berbeda, kontrol hilang, jurus aktif di Classic, kegagalan pemulihan atau progres game lain berubah.
