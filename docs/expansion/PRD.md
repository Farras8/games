# Dapur Kapal Oleng · Ekspansi gameplay dan interaksi

**PRD v0.3–v0.5 · Usulan pengembangan · 26 Desember 2026**

[Game lokal](../PRD.md) · [Online dan kontrol HP](../online-mobile/PRD.md) · [Arsitektur awal](../ARSITEKTUR.md)

Dua pemain bisa memilih antara adu cepat, mengejar skor, atau menyelamatkan dapur bersama. Satu pemain juga bisa berlatih sambil menunggu temannya masuk. Mode menentukan tujuan, map menentukan gangguan di dapur, dan format pertandingan menentukan berapa ronde yang harus dimenangkan.

**Status.** Mode, map, aturan ekspansi, lobi, profil, latihan, dan kartu hasil tersedia di implementasi. Classic Versus tetap menjadi pilihan awal. Semua durasi, kekuatan efek, jumlah pelanggan, dan ambang performa baru merupakan nilai awal untuk uji main. Dukungan dua HP mengikuti fondasi dalam PRD online v0.2.

| Yang ingin ditentukan | Bagian |
|---|---|
| Apa yang dipilih pemain sebelum mulai? | [Lobi dan mode](#lobi) |
| Siapa menang jika kedua koki finis bersamaan? | [Hasil dan seri](#hasil) |
| Berapa nilai pesanan saat bonus bertumpuk? | [Skor dan pesanan kapten](#skor) |
| Apa efek item, dash, dan kejadian acak? | [Kemampuan dan kejadian](#kemampuan) |
| Apa yang berbeda di setiap arena? | [Enam map](#map) |
| Bagaimana pemain berinteraksi dan berbagi hasil? | [Profil dan interaksi](#sosial) |
| Bagaimana fitur bekerja di HP dan saat koneksi putus? | [Kontrol dan sinkronisasi](#teknis) |
| Apa yang harus selesai sebelum rilis? | [Tahapan dan pengujian](#uji) |

<a id="lobi"></a>
## 1. Lobi dan pilihan pertandingan

### Alur utama

1. Pilih **Main Lokal**, **Main Online**, atau **Latihan**. Mode lokal memakai satu keyboard. Untuk online, buat room atau masuk lewat link atau kode seperti v0.2.
2. Pilih nama, karakter, dan pakaian di kartu koki masing-masing. Nama dan tampilan bawaan siap pakai agar pemain cukup menekan Siap.
3. P1 mengusulkan mode, map dan format. Pratinjau memperlihatkan cara menang, bahaya map, serta fitur aktif. P2 melihat pilihan yang sama sebelum menyetujui lewat **Siap**. Pada perangkat bersama, tiap pemain mengonfirmasi dengan tombolnya sendiri.
4. Pilihan awal adalah **Classic Versus · Pirate Ship · 1 ronde**. Buka **Aturan tambahan** untuk mengaktifkan paket Arcade, Sudden Death, atau tantangan yang tersedia untuk mode tersebut. Sembunyikan opsi yang tidak relevan.
5. Setiap perubahan mode, map, format, aturan atau tantangan membatalkan kesiapan keduanya. Perubahan profil membatalkan kesiapan pemiliknya. Setelah kedua pemain siap, kunci pengaturan dan mulai hitungan 3 detik.
6. Setelah pertandingan, pilih **Main Lagi** dengan pengaturan yang sama atau **Ubah Aturan** untuk kembali ke lobi. Simpan kedua profil selama sesi. Tantangan sosial memerlukan persetujuan baru untuk pertandingan baru.

**Contoh sesi.** Naya membuat room dan memilih Frozen Kitchen, Chaos Mode, serta Best of 3. Sambil menunggu Farrel, ia berlatih berhenti di depan kompor yang lantainya licin. Saat Farrel bergabung, Naya menerima pemberitahuan dan kembali ke lobi. Mereka memilih tantangan “Yang kalah pilih jajanan buat berdua”, menyetujuinya, lalu menekan Siap. Setelah skor ronde 1–1, ronde ketiga menentukan juara. Kartu hasil memperlihatkan skor setiap ronde dan nama juara.

### Lima mode

| Mode | Tujuan dan batas | Fitur yang aktif |
|---|---|---|
| **Classic Versus** | Skor tertinggi setelah 120 detik | Aturan asli sebagai bawaan. Paket Arcade opsional mengaktifkan dash, combo, power-up dan pesanan kapten sekaligus |
| **Co-op Survival** | Bertahan bersama 120 detik dengan minimal satu dari tiga kesempatan tersisa | Antrean pelanggan, skor tim, dash, combo tim, pesanan kapten, enam power-up dengan adaptasi tim |
| **Chaos Mode** | Skor tertinggi setelah 120 detik | Paket Arcade lengkap dan satu kejadian acak setiap 15 detik |
| **Speed Run** | Pertama menyajikan 10 pesanan sah. Batas 180 detik | Dash dan tiga tiket biasa. Setiap sajian bernilai satu untuk lomba, termasuk bonus dari map |
| **Practice Mode** | Latihan solo sampai pemain keluar atau memilih Restart | Pilih map, resep latihan dan paket Arcade. Panel latihan bisa memicu tiap power-up, pesanan kapten atau kejadian acak |

Semua mode mendukung keenam map. Classic, Chaos dan Speed Run mendukung satu ronde atau Best of 3. Untuk Co-op, sediakan **Coba Lagi** dan catat skor tim terbaik selama sesi. Untuk Latihan, tampilkan waktu berjalan dan jumlah sajian per menu.

### Co-op Mode · Co-op Survival

- Mulai dengan tiga ikon hati dan tiga tiket pelanggan, masing-masing satu menu. Pelanggan pertama menunggu 16 detik untuk acar, 22 detik untuk ikan, dan 26 detik untuk sate. Tampilkan sisa waktu masing-masing. Saat tersisa 5 detik, tampilkan tanda seru dan angka besar.
- Siapa pun boleh menyelesaikan pesanan tim. Kedua koki bisa mengangkat hasil kompor dengan tangan kosong. Jika keduanya mencoba pada tick yang sama, gunakan prioritas yang bergilir. Setiap masakan hanya berpindah ke satu tangan.
- Sajian yang sesuai menambah poin tim dan satu kontribusi untuk penyaji. Jika pelanggan pergi, kurangi satu hati dan putuskan combo tim. Setelah disajikan atau kedaluwarsa, tiket menu tersebut terisi kembali dalam 4 detik.
- Pelanggan baru mulai detik 40 dan 80 mendapat waktu tunggu masing-masing 2 dan 4 detik lebih pendek dari nilai awal. Tiket yang sudah aktif menyelesaikan waktunya sendiri. Pesanan kapten menempel pada salah satu tiket dan memberi bonus opsional.
- Pada tick batas tunggu, proses pelanggan pergi sebelum aksi saji. Bila dua pelanggan pergi bersamaan, dua hati hilang sampai minimum nol. Saat hati ketiga habis, pertandingan berhenti dengan hasil **Dapur kewalahan**. Jika sampai akhir tick 7199 masih ada hati, hasilnya **Dapur selamat**.
- Layar akhir menampilkan skor tim, pelanggan yang dilayani, pelanggan yang pergi, kontribusi kedua koki dan combo terpanjang. Keduanya menerima hasil tim yang sama.

### Latihan sambil menunggu

Latihan tersedia langsung dari beranda dan dari lobi saat menunggu. Simulasi berjalan di perangkat sendiri dengan satu koki. Gunakan resep asli dan tampilkan sasaran berikutnya, misalnya “Potong udang di talenan”. Menu latihan menyediakan **Ulangi**, **Ganti Map**, dan **Kembali ke Lobi** jika room masih aktif.

Selama latihan dari lobi, koneksi room aktif dan status pemain **Sedang latihan**. Ketika pasangan bergabung, tampilkan “Koki 2 sudah datang” dengan tombol **Kembali ke Lobi**. Memulai pertandingan perlu kedua persetujuan baru. Buang semua barang, bonus, waktu dan poin latihan ketika keluar. Jika room kedaluwarsa, latihan boleh dilanjutkan dengan pilihan **Buat Room Baru**.

<a id="hasil"></a>
## 2. Pemenang, Best of 3 dan Sudden Death

| Situasi | Keputusan |
|---|---|
| Classic atau Chaos, waktu habis | Bandingkan total poin. Jika sama, gunakan aturan seri yang dipilih di lobi |
| Speed Run | Selesaikan semua aksi pada tick itu sebelum memeriksa target 10. Jika keduanya mencapai 10 pada tick yang sama, jalankan Sudden Death |
| Speed Run mencapai 180 detik | Jumlah pesanan terbanyak menang. Jika sama, jalankan Sudden Death |
| Satu ronde Classic atau Chaos | Sudden Death opsional dan mati secara bawaan. Skor sama menghasilkan **Seri** saat opsi mati |
| Best of 3 | Pertama meraih dua kemenangan menjadi juara. Akhiri pada 2–0 atau 2–1. Aktifkan Sudden Death untuk setiap ronde seri |
| Ronde dibatalkan akibat koneksi atau keluar | Akhiri sesi sesuai aturan v0.2. Tampilkan kemenangan ronde yang sudah sah. Seri pertandingan yang terputus berstatus **Belum selesai** |

**Antarronde.** Tampilkan skor ronde dan skor seri secara terpisah, misalnya “Ronde 2 · 850–920” dan “Kemenangan · 1–1”. Kedua pemain menekan **Ronde Berikutnya**. Pertahankan map, aturan dan profil. Tukar sisi awal serta prioritas pertama. Reset inventaris, cooldown, skor ronde, antrean dan efek. Mulai seri baru dari 0–0 hanya sesudah konfirmasi keduanya.

**Sudden Death.** Selesaikan tick reguler terakhir, bekukan skor, lalu tampilkan “Pesanan penentu · Acar kilat”. Setelah hitungan 3 detik, kembalikan kedua koki ke posisi awal ronde itu. Kosongkan tangan, lantai dan kompor. Buka hanya tiket acar, hentikan bonus, dash dan seluruh bahaya. Kedua rak timun serta talenan berjarak simetris dari loket. Siapa yang menyajikan acar sah pertama kali menang.

Jika keduanya menekan Saji pada tick sama, gunakan pemilik prioritas seri terakhir yang ditampilkan sebelum hitungan. Catat penyajian penentu terpisah dari skor reguler. Contoh hasil “850–850 · Naya menang lewat pesanan penentu”. Bila selama 30 detik belum ada sajian sah, ulangi fase penentu dengan sisi dan prioritas tertukar. Sediakan juga **Akhiri sebagai Seri** jika keduanya setuju untuk mengakhiri keseluruhan pertandingan. Hasil tersebut menutup seri tanpa juara.

<a id="skor"></a>
## 3. Combo dan pesanan kapten

**Nilai dasar** mengikuti [rules.ts](../../src/sim/rules.ts). Acar kilat bernilai 60, ikan bakar 110, dan sate udang 150. Satu sajian hanya mengklaim satu tiket. Poin tampil sebagai rincian dasar, pengganda, dan bonus combo.

### Combo system

| Urutan sajian dalam rangkaian | Bonus tetap per sajian |
|---|---:|
| Pertama | 0 |
| Kedua | +10 |
| Ketiga | +20 |
| Keempat dan seterusnya | +30 |

Setelah berhasil menyajikan, pemain punya 10 detik aktif untuk menyambung combo. Sajian tepat 600 tick sesudah yang terakhir masih masuk rangkaian. Mulai tick ke-601, rangkaian baru dimulai. Masakan sendiri yang hangus memutus combo. Aksi gagal dan sajian lawan membiarkan combo berjalan sampai tenggat. Tampilkan jumlah dan bar sisa waktu di dekat skor.

Dalam Co-op, kedua pemain menyumbang ke satu rangkaian. Pelanggan pergi atau masakan hangus memutusnya. Jika dua sajian berbeda berhasil pada tick yang sama, hitung keduanya berurutan berdasarkan nomor kursi untuk rincian kontribusi. Total bonus tim mengikuti dua tingkat combo berturut-turut.

### Pesanan kapten

Pada detik 20, 55, dan 90, pilih satu tiket aktif secara acak dan tandai dengan mahkota serta hitungan 12 detik. Dalam Co-op, prioritaskan tiket yang masih punya waktu minimal 12 detik. Jika semua tiket sedang menunggu, ambil tiket pertama yang terbuka dalam 4 detik berikutnya. Jika tidak ada, lewati kesempatan itu. Waktu 12 detik dimulai ketika mahkota muncul.

Penyaji pertama yang sah mendapat **2× nilai dasar**. Tiket lalu masuk waktu tunggu normal. Saat penanda habis, tiket kembali bernilai biasa. Dalam Co-op, jika pelanggan pergi lebih dahulu, mahkota ikut hilang dan tim kehilangan satu hati sesuai aturan pelanggan. Satu sajian bonus dari map juga bisa memenuhi pesanan kapten.

### Perhitungan yang muncul di hasil

Gunakan `poin sajian = nilai dasar × pengganda + bonus combo`. Pengganda maksimum **2×**. Ketika pemilik Double Score memenuhi pesanan kapten, pakai bonus kapten dan simpan Double Score untuk sajian biasa selanjutnya selama ronde tersebut.

| Contoh | Perhitungan | Skor kumulatif |
|---|---|---:|
| Detik 17, acar biasa | 60 × 1 + 0 | 60 |
| Detik 24, sate kapten dengan Double Score tersedia | 150 × 2 + 10 | 370 |
| Detik 32, ikan biasa menghabiskan Double Score | 110 × 2 + 20 | 610 |
| Detik 44, acar setelah combo habis | 60 × 1 + 0 | 670 |

<a id="kemampuan"></a>
## 4. Dash, power-up dan kejadian acak

### Dash

Saat pemain menekan **Dash** sambil bergerak, kunci arah selama 0,15 detik dan bergerak hingga 1,5 petak. Cooldown 5 detik dihitung dari aktivasi. Cek tabrakan setiap langkah dan hentikan dash di tepi penghalang. Pemain boleh membawa barang. Speed Boots tidak menambah jarak dash. Jika arah netral, koki sedang memotong, atau cooldown aktif, abaikan permintaan tanpa menghabiskan kesempatan.

Tampilkan angka mundur di tombol. Bila aksi utama atau Taruh masuk bersamaan dengan Dash, urutan prioritas adalah aksi utama, Taruh, lalu Dash. Selama gerakan dash, abaikan aksi dapur sampai selesai. Jeda membekukan posisi dan sisa durasi.

### Enam power-up

Saat fitur aktif, munculkan satu item pada detik 8, 26, 44, 62, 80, dan 98. Kocok enam jenis tanpa pengulangan sampai semua mendapat kesempatan. Pilih petak lantai kosong di kolom 5–11 dan baris 3–7. Hindari stasiun, palka bonus, koki dan bahaya aktif. Tampilkan kilau peringatan 1 detik sebelum muncul. Jika titik terisi saat waktunya muncul, cari kandidat valid lain atau lewati.

Power-up memiliki ikon dan garis tepi emas. Pemain mengambilnya dengan menginjak petak tersebut, meski sedang membawa bahan. Jika keduanya masuk bersamaan, pakai prioritas seri. Item di lantai hilang setelah 8 detik. Efek berbeda dapat aktif bersama. Untuk efek sejenis yang punya durasi, mulai ulang durasi dari aktivasi terakhir. Efek sekali pakai disimpan maksimal satu per jenis hingga digunakan atau ronde selesai.

| Item | Efek utama | Batas dan interaksi |
|---|---|---|
| **Golden Pan** | Proses masak berikut yang berhasil dimulai pemilik memerlukan 1,5 detik | Waktu angkat 3 detik. Perebutan kompor yang kalah mempertahankan item |
| **Speed Boots** | Gerak biasa menjadi 5,2 petak/detik selama 5 detik | Gunakan normalisasi diagonal. Tampilkan jejak sepatu dan sisa durasi |
| **Ice Cube** | Buat bidang es 3 × 3 petak di sekitar posisi lawan saat aktivasi selama 4 detik | Peringatan 0,75 detik sebelum licin. Hanya lawan terkena. Dalam Co-op dan Latihan, bekukan hitung mundur menuju hangus selama 4 detik untuk masakan matang saat itu atau masakan berikut yang matang |
| **Double Score** | Gandakan nilai dasar sajian biasa berikutnya | Pertahankan saat ditolak atau mendapat bonus kapten. Co-op memberikan bonus ke skor tim saat pemilik menyajikan |
| **Magnet** | Selama 6 detik, tarik satu bahan atau sajian lepas yang bergerak dalam radius 3 petak ke arah koki | Tarik hingga 4 petak/detik, berhenti di penghalang atau dalam jangkauan pungut. Pemain tetap menekan Pungut. Pilih terdekat, lalu ID terkecil |
| **Shield** | Selama 8 detik, blokir gangguan pertama pada koki | Berlaku untuk Ice Cube lawan, lantai licin, panas, sapuan pantai, atau dorongan badai. Beri kekebalan terhadap sumber yang sama sampai keluar dari area atau efek berakhir |

Semua item berlaku sejak berhasil dipungut. Jika dua magnet menarik objek sama, tentukan pemilik tarikan sekali saat keduanya mengincar objek tersebut. Pilih pemilik terdekat dan gunakan prioritas saat jarak sama. Pertahankan keputusan sampai tarikan berakhir atau objek keluar dari radius. Saat di luar jangkauan, barang kembali mengikuti gerak map. Untuk bidang es yang bertumpuk, gunakan satu efek licin paling kuat. Dalam Latihan, panel bisa memicu simulasi serangan es untuk menguji Shield.

### Random event di Chaos Mode

Pilih satu dari tiga kejadian pada detik **15, 30, 45, 60, 75, 90, 105**. Tampilkan nama dan petunjuk 2 detik sebelumnya. Hindari kejadian yang sama dua kali berturut-turut. Durasi maksimal 5 detik. Koki yang sedang memotong menyelesaikan potongannya di tempat.

| Kejadian | Perilaku selama aktif | Pemulihan |
|---|---|---|
| Badai | Angin mendorong koki 0,8 petak/detik ke arah panah selama 4 detik. Pemain bisa melawan arah angin | Hentikan dorongan saat waktu selesai. Tabrakan meja dan dinding tetap berlaku |
| Kapal berputar | Selama 3 detik, putar arah arus barang lepas 90° tiap 0,75 detik dengan kecepatan 2 petak/detik. Tampilkan panah dan gerak laut di tepi arena | Kamera, teks, dan arah joystick stabil. Barang berhenti atau mengikuti arus map yang masih aktif |
| Kompor rusak | Selama 5 detik, tolak masakan baru dan tampilkan waktu perbaikan | Masakan yang sudah masuk bisa matang, diangkat, atau hangus sesuai jadwal. Kompor pulih otomatis |

**Efek berimpitan.** Saat kejadian dimulai bersamaan dengan ombak, tetap munculkan bonus map. Urutan gerak setiap barang adalah Magnet, arus berputar, lalu gerak map. Gunakan hanya sumber pertama yang berlaku per langkah. Batasi satu dorongan eksternal pada koki, pilih sapuan pantai sebelum badai. Pisahkan peringatan map dan kejadian agar keduanya terbaca.

<a id="map"></a>
## 5. Enam map

Semua map memakai kisi 15 × 9 dan titik alat dari [arena.ts](../../src/sim/arena.ts) untuk tahap awal. Pertahankan dua sisi yang sama mudahnya mencapai rak dan alat. Bedakan setiap map lewat tampilan, suara peringatan, serta perubahan gerak atau rute. Pratinjau lobi memperlihatkan nama, satu kalimat aturan, dan tiga detik contoh bahaya.

Gunakan jadwal dasar dari [wave.ts](../../src/sim/wave.ts) dan [rules.ts](../../src/sim/rules.ts). Pada detik 12, 30, 48, 66, 84 dan 102, aktifkan mekanik khas map dan munculkan sajian bonus di (8,7) dengan aturan titik pengganti yang ada. Setiap map memberi peringatan 2 detik lebih dahulu. Pada ronde genap, cerminkan arah dan posisi bahaya. Untuk sesi lebih dari 120 detik, ulangi jadwal dengan selisih 120 detik sampai mode selesai.

| Map | Tampilan dan petunjuk | Mekanik yang memengaruhi pemain | Strategi yang dituju |
|---|---|---|---|
| **Pirate Ship** | Dek kayu, panah horizontal dan buih laut | Barang lepas bergeser 3 petak/detik selama 2 detik. Sajian di tangan aman | Cegat bonus di ujung jalur atau pakai kompor saat lawan pergi |
| **Frozen Kitchen** | Lantai es biru, jejak selip dan tanda pengereman | Dua jalur di baris 3 dan 6 licin sepanjang ronde. Saat peringatan berakhir, seluruh lantai licin selama 4 detik. Bonus meluncur seperti di kapal | Lepas arah lebih awal atau pilih jalan memutar |
| **Volcano Island** | Batu gelap, retakan jingga dan pola silang | Dua area 2 × 2 simetris memanas selama 4 detik. Koki di atasnya melambat 40%. Bonus bergerak seperti di kapal | Bandingkan waktu mengambil jalan pintas dengan menghindari area panas |
| **Ghost Restaurant** | Lentera redup, siluet stasiun dan penanda tujuan | Lampu redup selama 3 detik. Saat mulai, pindahkan barang lepas ke petak cermin kosong di sisi lain jika tersedia. Kemudian luncurkan bonus sesuai arah jadwal | Ingat posisi barang, baca bayangan tujuan dan pilih barang yang dibawa |
| **Space Kitchen** | Dek logam, garis orbit, barang berbayang | Barang lepas melayang 1,5 petak/detik selama 4 detik. Arah bergantian horizontal dan vertikal tiap kejadian. Saat menyentuh dinding, balik arah sekali lalu berhenti pada benturan berikutnya | Perkirakan posisi tangkap setelah memantul |
| **Tropical Beach** | Pasir, garis pasang dan busa di jalur terdampak | Ombak menyapu satu jalur horizontal selebar 3 baris selama 2 detik. Pilih baris 2–4 atau 5–7 bergantian. Dorong koki di jalur 1 petak/detik dan barang 3 petak/detik. Bonus di luar jalur menunggu di palka | Pindah jalur atau manfaatkan dorongan sambil membawa masakan |

**Batas gerak.** Di lantai licin, kecepatan bertahan sejenak saat berganti arah atau melepas kendali, lalu turun secara linier sampai berhenti dalam 0,35 detik. Hentikan momentum pada sumbu yang menabrak dinding. Potong, jeda dan kehilangan kendali menetralkan gerak tersimpan. Dash mengakhiri momentum lama. Panas mengurangi kecepatan jalan, termasuk kecepatan dari Speed Boots.

**Penempatan bahaya.** Untuk Volcano Island, pilih pasangan area kosong yang saling bercermin. Sisakan jalur ke setidaknya satu rak setiap bahan, talenan, kompor, loket dan tong. Untuk Ghost Restaurant, tentukan tujuan dari posisi awal yang sama sebelum memindahkan satu pun barang. Urutkan menurut ID jika tujuan sama. Lewati tujuan terhalang. Nama, skor, outline koki, kompor, arah dan tiket selalu terlihat.

**Interaksi dengan Magnet.** Setiap objek menyimpan posisi dua dimensi selama melayang atau tertarik. Terapkan tabrakan penuh terhadap batas dek, alat dan barang lain. Setelah berhenti, uji jangkauan dari posisi akhirnya. Perluas pengujian penempatan lantai dari satu baris ke dua sumbu, termasuk saat pemain menaruh bahan dekat barang yang sedang bergerak vertikal.

<a id="sosial"></a>
## 6. Profil dan interaksi berdua

### Identitas koki

| Fitur | Pengalaman pemain | Aturan |
|---|---|---|
| **Custom nickname** | Ketik nama panggilan di lobi dan lihat pratinjau di atas karakter | 1–16 karakter tampak setelah spasi tepi dibuang. Nama kosong memakai Koki 1 atau Koki 2. Tampilkan sebagai teks biasa. Nama sama dibedakan dengan nomor dan bentuk |
| **Character selection** | Pilih salah satu dari empat koki orisinal dengan siluet dan ekspresi berbeda | Keduanya boleh memilih karakter yang sama. Ukuran tabrakan, kecepatan dan jangkauan aksi sama untuk semua karakter |
| **Custom outfit** | Pilih satu dari enam warna apron, empat topi dan tiga aksesori, termasuk pilihan polos | Tampilkan kombinasi di lobi, arena dan kartu hasil. Identitas ● P1 dan ◆ P2 selalu terlihat meskipun pakaiannya sama |

Simpan preferensi terakhir di perangkat untuk kunjungan berikutnya. Gunakan slot berbeda bagi dua koki lokal. Jika penyimpanan perangkat gagal, gunakan memori sesi. Paket tampilan dikirim sebagai ID dari katalog yang valid. Bila aset gagal tampil, gunakan kostum dan karakter bawaan.

### Quick emote

Sediakan pilihan ❤️, 😂, 😭, 😡 dan 😜. Emote tampil selama 1,5 detik di atas koki pengirim dan terlihat oleh keduanya. Beri jeda 2 detik antarpengiriman per pemain. Tampilkan respons tombol segera dan batasi satu emote aktif per koki. Saat koki bertumpuk, geser emote ke sisi luar sehingga petunjuk masak masih terbaca. Sediakan nama teks untuk setiap ekspresi dan pilihan sembunyikan emote lawan di perangkat sendiri.

### Random challenge

Di lobi, pemain memilih **Acak Tantangan** dan keduanya melihat satu usulan. Contoh daftar awal meliputi “Yang kalah traktir es krim”, “Pemenang pilih film”, serta “Yang kalah tirukan suara kapten”. Dalam Co-op gunakan sasaran bersama, misalnya “Layani 12 pesanan bersama” atau “Selesaikan ronde tanpa masakan hangus”.

- Masing-masing bisa memilih **Setuju**, **Acak Lagi**, atau **Lewati**. Acak Lagi menghapus persetujuan sebelumnya. Lewati menonaktifkan tantangan dan mengizinkan pertandingan langsung dimulai setelah keduanya siap.
- Tantangan aktif hanya setelah dua suara setuju atas teks yang sama. Dalam Best of 3, gunakan juara seri. Jika seri tanpa juara atau pertandingan terputus, tandai tantangan kompetitif sebagai **Batal**.
- Untuk tantangan berbasis statistik, tampilkan kemajuan dan evaluasi dari catatan resmi. Untuk tantangan sosial, tampilkan pengingat di hasil. Pemain mengatur pelaksanaannya sendiri di luar game.

### Match result card

Kartu tersedia di layar hasil akhir untuk Classic, Chaos, Speed Run dan Co-op. Sertakan judul game, nama atau alias, avatar berkostum, map, mode, pemenang atau status tim, nilai penentu dan rincian ringkas. Tampilkan skor per ronde untuk Best of 3, jumlah pesanan dan waktu finis untuk Speed Run, serta hati tersisa dan pelanggan terlayani untuk Co-op.

1. Tekan **Lihat Kartu** untuk pratinjau. Sediakan pilihan **Samarkan nama** yang mengganti kedua nama dengan Koki 1 dan Koki 2. Cantumkan penentu seri bila dipakai. Kartu hanya berisi informasi permainan dan hasil.
2. Tekan **Unduh PNG** untuk gambar 1080 × 1350 dengan nama berkas `dapur-kapal-oleng-hasil.png`. Gunakan avatar lokal dan teks yang muat sampai batas nama maksimal.
3. Tekan **Bagikan** untuk membuka menu berbagi perangkat bila mendukung berkas. Jika pembagian berkas tidak tersedia, tawarkan Unduh PNG. Menutup menu berbagi mengembalikan pemain ke hasil.
4. Kode room, link undangan, token, dan teks tantangan pribadi dikecualikan dari gambar. Jika pembuatan gambar gagal, pertahankan hasil dan sediakan **Coba Lagi**.

<a id="teknis"></a>
## 7. Kontrol, simulasi dan online

### Kendali tambahan

| Aksi | Koki 1 lokal | Koki 2 lokal | HP online / Latihan |
|---|---|---|---|
| Gerak | WASD | Panah | Joystick kiri |
| Aksi utama / Taruh | E / Q | K / L | Aksi dan Taruh di kanan |
| Dash | Shift kiri | Shift kanan | Tombol kilat di kanan, minimal 44 × 44 piksel CSS. Gunakan arah joystick saat ditekan |
| Emote | R | O | Tombol wajah membuka lima pilihan |
| Jeda | Esc | Esc | Tombol Jeda di bagian atas |

Untuk keyboard, ketuk tombol emote untuk mengirim ekspresi yang dipilih di lobi. Tahan 300 ms untuk membuka pilihan, arahkan ke ekspresi, lalu lepaskan untuk mengirim. Selama memilih, input arah koki itu digunakan oleh menu dan kecepatan koki dinetralkan. Di HP, izinkan jempol kanan mengetuk Dash sambil jempol kiri terus menggerakkan joystick. Tempatkan Dash di sisi kanan bila ruang cukup, dengan Taruh dan Dash berdampingan di bawah Aksi. Saat lebar terbatas, susun ketiganya vertikal dan pindahkan emote ke baris skor. Uji pada ruang efektif 568 × 280 sesuai v0.2.

**Informasi utama di layar.** Dek, dua koki, status kompor dan tiket harus terbaca saat kejadian berlangsung. Tampilkan target 10 untuk Speed Run, hati dan waktu tunggu untuk Co-op, kemenangan ronde untuk Best of 3, serta ikon efek dan durasinya untuk paket Arcade. Tampilkan hanya indikator yang relevan dengan pengaturan aktif. Buku Panduan menampilkan aturan mode, contoh perhitungan skor, kontrol sesuai perangkat dan bahaya map saat ini.

### Perubahan data dan tanggung jawab kode

| Bagian | Arah perubahan |
|---|---|
| [model.ts](../../src/sim/model.ts) | Tambahkan konfigurasi permainan, fase, nomor pertandingan dan ronde, identitas map, cooldown, efek aktif, status pelanggan, serta akumulasi kemenangan |
| [kitchen.ts](../../src/sim/kitchen.ts) | Perhitungan saat ini memakai jumlah sajian × harga. Catat setiap transaksi sah dengan ID unik, tick, pemain, menu, nilai dasar, sumber pengganda, bonus combo dan total. Gunakan transaksi ini sebagai sumber skor serta rincian kartu |
| [interaction.ts](../../src/sim/interaction.ts) | Terapkan hak angkat bersama untuk Co-op, batas pelanggan dan konsumsi item sekali pakai hanya pada transaksi yang berhasil |
| [match.ts](../../src/sim/match.ts) | Gunakan kondisi akhir sesuai mode. Selesaikan aksi kedua pemain sebelum menilai target. Simpan hasil ronde sekali per ID dan kelola seri di luar state ronde |
| [movement.ts](../../src/sim/movement.ts), [wave.ts](../../src/sim/wave.ts), [arena.ts](../../src/sim/arena.ts) | Pisahkan kecepatan, momentum, gerak eksternal, tabrakan dan perilaku map. Gunakan jalur perhitungan yang sama untuk klien lokal dan server |
| [GameScene.ts](../../src/game/GameScene.ts) dan [hud.ts](../../src/game/hud.ts) | Lobi, profil, pemilihan aturan, kesiapan, latihan, jeda, hasil antarronde, unduh kartu dan pengembalian fokus |
| [presentation.ts](../../src/game/presentation.ts) | Lapisan map, petunjuk bahaya, avatar, kostum, penanda item, emote, dan efek yang bisa dipahami saat suara mati |

**Urutan satu tick aktif.** Proses batas waktu dan kedaluwarsa terlebih dahulu, termasuk pelanggan, kompor, combo dan efek. Periksa kekalahan tim. Lanjutkan dengan kejadian terjadwal, gerak barang, gerak koki, perebutan power-up, dan evaluasi kedua aksi dari keadaan yang sama. Catat penyajian sah, perbarui skor atau progres, lalu tentukan akhir ronde. Pengambilan power-up berlaku untuk aksi dapur pada tick itu dan untuk gerak mulai tick berikutnya.

**Hasil acak yang sama.** Simulasi lokal atau server memilih nilai awal acak per ronde. Buat urutan item, kejadian, pesanan kapten dan bahaya dari nilai itu. Pisahkan pengacakan visual dari pengacakan gameplay. Simpan nilai awal dan urutan keputusan untuk reproduksi bug. Pada online, kirim hasil keputusan dan tenggat ke dua klien. Klien yang menyambung kembali memakai snapshot resmi.

### Tambahan kontrak v0.2

| Pesan usulan | Isi dan validasi |
|---|---|
| `profile:set` | Nama dan ID tampilan milik kursi pengirim. Server mengembalikan profil yang diterima |
| `room:settings` | Mode, map, format, paket Arcade, Sudden Death serta revisi. Hanya berlaku di lobi dan divalidasi terhadap matriks mode |
| `challenge:propose`, `challenge:vote` | ID tantangan, revisi, pilihan. Abaikan suara yang mengacu usulan lama |
| `input:dash`, `emote:send` | Nomor ronde, generasi input, ID unik dan arah atau ID emote. Validasi status, batas waktu dan kursi |
| `match:snapshot` | Tambahkan efek, cooldown, item, momentum, bahaya, pelanggan, combo, mahkota, progres lomba, fase penentu dan kemenangan seri |
| `round:result`, `round:next`, `match:result` | Bedakan nilai ronde, persetujuan ronde berikutnya dan hasil akhir. Gunakan ID pertandingan dan ronde untuk mencegah pencatatan ganda |

**Pemulihan.** Terapkan batas pemulihan 30 detik dan aturan jeda bersama dari v0.2. Bekukan semua waktu permainan termasuk cooldown, item, pelanggan, tantangan dan fase penentu. Saat kembali, pulihkan kondisi resmi, bersihkan input lama, dan tunggu kedua pemain menekan Lanjut. Jangan kirim ulang emote, bunyi, atau animasi poin yang telah lewat. Simpan hasil ronde sah ketika pemain terputus di layar antarronde. Jika pemain gagal kembali, akhiri seri dengan status Belum selesai.

<a id="uji"></a>
## 8. Tahapan implementasi dan kriteria rilis

| Tahap usulan | Hasil yang harus bisa dicoba | Ketergantungan |
|---|---|---|
| **v0.3 · Lobi dan interaksi** | Profil, pilihan karakter dan outfit, Quick Emote, Random Challenge, kartu hasil satu ronde, serta Practice Mode | Bisa dimulai lokal. Alur latihan sambil menunggu dan sinkronisasi profil memakai room v0.2 |
| **v0.4 · Pertandingan** | Catatan skor, combo, pesanan kapten, Dash, enam power-up, Best of 3, Sudden Death, Chaos Mode dan Speed Run di Pirate Ship | Model fase, skor dan input baru. Tambahkan hasil seri dan pengujian transaksi |
| **v0.5 · Map dan kerja sama** | Lima map tambahan, Co-op Survival, adaptasi item, tantangan tim, hasil tim, seluruh kombinasi serta panduan | Gerak barang dua dimensi, perilaku map, pemulihan daring dan hasil v0.4 |

### Kasus uji yang wajib lulus

| ID | Kondisi | Hasil yang dapat diperiksa |
|---|---|---|
| EX01 | Mainkan Classic bawaan | P01–P10 dari PRD lokal lulus, termasuk durasi 120 detik, nilai 60/110/150 dan seri biasa |
| EX02 | Ubah map setelah P2 siap, kirim ulang persetujuan lama | Kedua status siap batal. Hanya pengaturan revisi terbaru yang bisa dimulai |
| EX03 | Jalankan contoh perhitungan bagian 3 dan duplikasi ID aksi terakhir | Total 670. Kartu dan HUD sama. Poin hanya bertambah sekali |
| EX04 | Uji jarak antarpenyajian 600 dan 601 tick serta masakan hangus | Combo berlanjut pada 600, direset pada 601 atau setelah hangus |
| EX05 | Gunakan Golden Pan, lalu kalah rebutan kompor sebelum mencoba lagi | Item tersedia sampai berhasil. Matang setelah 90 tick dan jendela angkat 180 tick |
| EX06 | Aktifkan Speed Boots lalu dash diagonal dekat stasiun | Dash maksimal 1,5 petak, berhenti di tepi alat. Dash berikutnya paling cepat setelah 300 tick |
| EX07 | Ice Cube mengenai pemain dengan Shield, lalu muncul bahaya kedua | Gangguan pertama diblokir dan satu Shield habis. Gangguan baru berlaku |
| EX08 | Dua Magnet mengejar item yang sama di dekat kompor | Satu arah tarikan per tick. Barang tidak menembus alat, mengganda, atau langsung masuk tangan |
| EX09 | Double Score aktif pada pesanan kapten dan klaim berikutnya gagal | Skor dasar maksimal 2×. Item habis hanya setelah penyajian biasa berhasil |
| EX10 | Mainkan Chaos penuh dengan kapal berputar bertepatan dengan bonus map | Tujuh kejadian, peringatan terbaca, bonus muncul di petak valid. Arah input stabil |
| EX11 | Kompor rusak saat ada ikan matang dan badai mendekati meja | Ikan tetap bisa diangkat. Masakan baru ditolak selama 5 detik. Koki tertahan di tepi meja |
| EX12 | Mainkan seri dengan hasil 2–0 dan 2–1, kirim ulang hasil ronde | Jumlah kemenangan tepat. Sisi bertukar. Ronde ketiga hanya dimainkan saat 1–1 |
| EX13 | Kedua koki menyajikan penentu pada tick yang sama | Pemilik prioritas menang sekali. Kartu mencantumkan skor reguler dan pemenang penentu |
| EX14 | Dua menu berbeda menjadi sajian ke-10 pada tick sama | Speed Run beralih ke Sudden Death sesudah kedua transaksi tercatat |
| EX15 | Dua pelanggan pergi saat dua hati tersisa, lalu uji batas waktu 120 detik | Tim kalah pada hati nol. Tim menang saat waktu berakhir dengan hati tersisa |
| EX16 | P2 mengangkat hasil P1 di Co-op dan memakai Ice Cube | Hasil bisa berpindah sah, hitung mundur hangus tertunda sesuai efek tim |
| EX17 | Pemain lain bergabung saat Latihan | Pemberitahuan terlihat. Kembali ke lobi tidak membawa skor, inventaris atau efek latihan |
| EX18 | Uji Pirate Ship dan Frozen Kitchen | Arah ombak sesuai ronde. Es memberi jarak pengereman terukur dan koki bisa berhenti di depan alat |
| EX19 | Uji Volcano Island dan Ghost Restaurant dengan lantai padat | Jalur penting bisa dilalui. Barang yang terhalang tetap di tempat. Nama dan petunjuk terbaca saat gelap |
| EX20 | Uji Space Kitchen dan Tropical Beach | Barang bergerak vertikal dan memantul sesuai aturan. Sapuan hanya mengenai jalur aktif |
| EX21 | Pilih nama dan kostum identik, lalu kirim emote berulang | Nomor kursi terlihat, batas 2 detik berlaku, petunjuk masak tetap terbaca |
| EX22 | Tolak, acak ulang atau lewati tantangan | Tantangan hanya berlaku untuk dua persetujuan atas usulan yang sama. Lewati memungkinkan lanjut bermain |
| EX23 | Ekspor kartu dengan nama panjang dan alias, lalu batalkan berbagi | PNG 1080 × 1350 terbaca, informasi room tidak ikut, hasil tetap bisa diakses |
| EX24 | Putus saat dash, pesanan kapten, efek es, antrean Co-op atau fase penentu | Pemulihan mempertahankan sisa waktu dan status. Aksi lama tidak terulang |
| EX25 | Gunakan kontrol tambahan di HP mendatar saat jempol kiri terus bergerak | Seluruh kontrol terjangkau, area sentuh tidak tumpang tindih, kendali arah bebas setelah pointer dilepas |

### Cakupan akhir dan ukuran keberhasilan

- Jalankan **30 kombinasi dasar** dari 5 mode × 6 map. Untuk 4 mode dua pemain, ulangi 24 kombinasi lewat dua klien. Uji enam kombinasi Latihan langsung serta dari lobi. Catat mode, map, nilai awal acak, perangkat, hasil, dan gangguan yang ditemui.
- Jalankan ulang ON01–ON20 dari [PRD online](../online-mobile/PRD.md) dengan konfigurasi Classic bawaan. Tambahkan satu seri Chaos penuh dan satu ronde Co-op dengan HP Android serta iPhone di jaringan berbeda.
- Target uji pemain baru adalah 4 dari 5 pasangan bisa memilih map, memahami cara menang, dan mulai tanpa bantuan. Setelah pertandingan, minta mereka menjelaskan satu perubahan strategi akibat map dan asal skor bonus yang terlihat.
- Ukur kelancaran pada adegan terberat ketika emote, power-up, dua koki, bahaya map dan kejadian acak aktif bersamaan. Gunakan target v0.2, minimal 30 fps selama 95% waktu aktif pada HP sasaran.
- Tinjau keseimbangan dari 20 ronde per mode kompetitif dengan pertukaran sisi. Catat persentase kemenangan sisi kiri dan kanan, porsi poin dari bonus, jumlah sajian dan waktu menyelesaikan ronde. Bila satu sisi meraih lebih dari 65% kemenangan, periksa posisi kemunculan item dan jalur tercepat sebelum mengubah nilai resep.

Seluruh angka keberhasilan di atas adalah target evaluasi untuk implementasi mendatang. Catat hasil aktual per versi saat uji main.
