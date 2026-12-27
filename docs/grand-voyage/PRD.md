# Dapur Kapal Oleng — The Grand Voyage

**PRD v1.0 · 27 Desember 2026 · Rancangan untuk ditinjau sebelum implementasi**

[Game dasar](../PRD.md) · [Online dan HP](../online-mobile/PRD.md) · [Ekspansi](../expansion/PRD.md) · [Arsitektur](../ARSITEKTUR.md)

> Ombak membelah dek. Satu koki memegang ikan matang, satu lagi sudah menunggu di dekat loket. Tinggal delapan detik. Lempar sekarang, atau tunggu jembatan kembali dan ambil risiko kehilangan pesanan terakhir?

**Keputusan yang disepakati** meliputi tampilan isometrik 2.5D (A2), resep kombinasi dengan tantangan ketepatan waktu (B2), serta pengembangan bertahap untuk seluruh pengalaman bermain (C4). Dokumen ini mengusulkan urutan rilis, angka keseimbangan, nama level dan batas teknis untuk diuji bersama dua pemain.

| Pertanyaan | Bagian |
|---|---|
| Apa yang dilakukan dua koki dalam satu ronde? | [Tujuan dan alur](#alur) |
| Bagaimana rasanya di HP? | [Kamera, arena dan kontrol](#kontrol) |
| Bagaimana mengolah, melempar dan menyajikan bahan? | [Memasak dan skor](#masak) · [Interaksi](#interaksi) |
| Bagaimana cara menjahili lawan dan menghadapi bencana? | [Sabotase dan kemampuan](#skill) · [Dek dinamis](#dek) |
| Apa isi petualangan dan permainan singkatnya? | [35 level dan 7 boss](#voyage) · [10 mini game](#party) |
| Bagaimana menjaga hasil online dan melanjutkan progres? | [Online dan penyimpanan](#online) |
| Apa yang dibuat dan diuji lebih dulu? | [Tahapan rilis](#rilis) · [Kriteria penerimaan](#uji) |

<a id="alur"></a>
## 1. Tujuan dan pengalaman bermain

**Pemain utama** adalah dua orang yang ingin mabar di satu HP dengan dua joystick, lewat dua HP, kombinasi HP dan laptop, atau satu laptop dengan keyboard bersama. Mereka bisa menghabiskan tiga menit untuk adu cepat atau satu malam untuk menamatkan satu wilayah.

Setiap ronde perlu memberi kedua koki alasan untuk memperhatikan satu sama lain. Saat bekerja sama, mereka bisa membagi tugas, bertukar peran dan saling menyelamatkan. Saat bersaing, mereka bisa membaca gerakan lawan, menghindari serangan dan mengejar selisih skor lewat masakan yang lebih baik.

### Empat pilihan di lobi

Beranda memilih **cara terhubung**. Lobi memilih **apa yang dimainkan**. Satu room bisa dipakai untuk berpindah dari kampanye ke pertandingan singkat.

| Pilihan | Isi dan kondisi selesai | Durasi awal |
|---|---|---|
| **Kitchen Rivals** | Classic Versus, Chaos, Speed Run, serta aturan baru **Duel Dek**. Di Duel Dek, skor tertinggi menang. Pilih satu ronde atau Best of 3. | 120 detik per Duel Dek |
| **Together Kitchen** | Co-op Survival dan **Dapur Duet**. Di Dapur Duet, selesaikan enam tiket bersama sebelum waktu habis. | 120 detik |
| **Grand Voyage** | Dua koki menghadapi tujuh wilayah, mengumpulkan bintang dan mengalahkan tujuh boss. | 90–180 detik per level |
| **Party Chaos** | Pilih satu mini game atau mainkan seri kompetitif acak. | 30–60 detik per permainan |

**Latihan** bisa dibuka dari beranda atau saat menunggu teman. Pemain dapat memilih resep, mengulang tantangan timing, membidik sasaran bergerak, atau berlatih menangkap lemparan otomatis. Sediakan petunjuk langkah berikutnya dan tombol ulang instan. Latihan memakai simulasi lokal dan tidak menghasilkan bintang kampanye.

### Alur dari beranda sampai main lagi

1. Di HP, tampilkan **Main Lokal · berdua di satu HP**, **Main Online · dua perangkat** dan **Latihan · sendiri**. Beri pratinjau jumlah dan posisi joystick di setiap pilihan. Di laptop dengan keyboard, gunakan label **Main Lokal · satu keyboard**.
2. Main Lokal langsung membuka lobi dua koki di perangkat yang sama. Main Online memakai kode, tautan atau QR. Untuk kedua mode, P1 memilih pengalaman, aturan dan level. P2 melihat tujuan, bahaya, durasi, resep baru dan status sabotase. Perubahan aturan membatalkan status Siap keduanya.
3. Kedua pemain memilih karakter dan menekan **Siap** di sisi masing-masing. Untuk mekanik baru, tampilkan satu contoh interaktif maksimal 15 detik yang bisa dilewati bersama. Waktu ronde dimulai sesudah hitung mundur tiga detik. Latihan langsung membuka arena untuk satu koki setelah layar mendatar.
4. Tampilkan satu tujuan yang bisa diukur selama bermain, misalnya **4/6 sajian**. Setelah ronde, tampilkan hasil, kontribusi, satu momen bersama dan alasan kegagalan yang bisa ditindaklanjuti.
5. Sediakan **Ulangi**, **Lanjut** jika level berikut terbuka, dan **Ganti Permainan**. Kedua pemain menyetujui tujuan berikutnya. Profil dan room bisa digunakan sepanjang sesi.

Classic Versus dengan Pirate Ship satu ronde tetap menjadi pilihan awal untuk pemain lama. Lima mode, enam map dan konfigurasi lama mengikuti PRD ekspansi. Pasangan yang memilih Duel Dek atau Dapur Duet masuk ke aturan baru di bawah. Latihan menyediakan pilihan aturan lama dan baru.

### Skenario pertama yang harus terasa seru

**Dapur Duet · Selat Kembar.** Naya mengambil selada sementara Raka memanggang daging. Saat Naya mendekati meja susun, dua tanda panah memperingatkan bahwa dek akan terbuka. Raka bisa lari memutar atau menunggu daging mencapai kualitas terbaik lalu melemparnya. Naya meletakkan selada, menangkap daging, menambahkan roti, dan menyajikan burger. Raka sudah mulai menyiapkan tiket berikutnya.

| Waktu berlalu | Kejadian pada sesi perkenalan | Hal yang dipelajari |
|---|---|---|
| 0–20 detik | Tiket acar dan ikan terbuka. Dua ikon menunjukkan alat berikutnya. | Bergerak, menekan Aksi dan membaca indikator |
| 20–45 detik | Burger masuk antrean. Meja susun memperlihatkan tiga slot bahan. | Membagi pekerjaan dan menggabungkan hasil |
| 45–65 detik | Peringatan tiga detik, celah dek terbuka enam detik, lalu menutup. Jalur memutar tersedia. | Melempar dan menangkap untuk memotong jarak |
| 65–100 detik | Tiket biasa dan satu permintaan kapten. Ombak menggeser barang lepas. | Memilih antara mengejar bonus dan memenuhi target |
| 100–120 detik | Fever Time, hitungan sisa sajian dan dash lebih sering tersedia. | Mengejar target bersama |

Jadwal ini berlaku untuk perkenalan pertama. Pada permainan ulang, pilih variasi gelombang dan urutan pesanan dari pola yang telah diuji. Jika enam tiket selesai lebih awal, beri tanda **Target tercapai** dan izinkan tim mengejar skor sampai waktu habis.

**Perbedaan preset.** Selat Kembar di Dapur Duet adalah sesi perkenalan bebas dengan enam tiket, bonus Arcade dan Fever. Level kampanye 1-4 memakai denah yang sama dengan sasaran lima sajian, satu tangkapan wajib dan aturan skor kampanye.

### Denah uji Selat Kembar

Denah memperlihatkan posisi petak sebelum proyeksi isometrik. Satu karakter mewakili satu petak. Kolom tengah menjadi celah selama enam detik. Dua ujung celah membentuk jalur memutar permanen.

```text
......SSS......
R.............R
...1...~...2...
.....M.~.M.....
...T...~...T...
.......~.......
R.....K~......R
...............
......BBB......
```

**S** loket bersama, **R** rak bahan, **1/2** posisi awal, **M** meja susun, **T** talenan, **K** kompor, **B** tong sampah, **~** petak retakan. Tanda titik menunjukkan lantai biasa. Loket dan tong menempati sisi luar dek dengan titik interaksi dari lantai. Untuk menjaga jalur tetap terbuka, saat retak, sisakan baris kedua dan kedelapan sebagai lantai utuh. Uji khusus operan antarmeja dari dua sisi dan perjalanan memutar bagi pemain yang belum bisa menangkap.

<a id="kontrol"></a>
## 2. Dek isometrik 2.5D dan kontrol

### Kamera dan keterbacaan

- Gunakan Phaser dengan lantai berbentuk belah ketupat, sisi meja terlihat, sprite koki berlapis, bayangan kontak, dan objek yang diurutkan menurut posisi kaki. Kamera tetap memperlihatkan kedua koki, loket dan jalur utama.
- Prototipe memakai koordinat dek 15 × 9 dari [arena.ts](../../src/sim/arena.ts). Pisahkan posisi simulasi dari proyeksi layar. Uji rasio lebar dan tinggi ubin 2 banding 1. Arah atas pada joystick menggerakkan koki ke atas layar. Terapkan pemetaan yang sama pada panah bidik, dash dan keyboard. Normalisasi kecepatan diagonal.
- Area interaksi mengikuti kaki koki dan titik kerja alat. Saat meja tinggi atau tentakel menutupi pemain, redupkan bagian depan objek dan tampilkan siluet serta ikon bawaan. Sorot hanya sasaran Aksi yang akan dipakai.
- Pertahankan lingkaran P1, wajik P2 dan penanda **Kamu**. Gunakan bentuk, teks singkat dan warna untuk membedakan siap, berbahaya serta terkunci. Sediakan pilihan kurangi gerak untuk guncangan, partikel dan goyangan latar.
- Tampilkan lintasan lempar dan bayangan titik jatuh terpisah dari tinggi animasi. Penanda bahaya di lantai harus terlihat di bawah kedua koki. Efek visual kapal oleng mengikuti arah dorongan dunia.

### Joystick di setiap mode HP

Kontrol sentuh berlaku untuk semua arena yang tersedia, termasuk mode lama dan mini game. Jumlah joystick mengikuti jumlah pemain yang mengendalikan koki di perangkat itu. Main Lokal dan Latihan dari beranda dapat dimulai tanpa membuat room atau terhubung ke server pertandingan.

| Pilihan | Joystick per HP | Pemilik kontrol |
|---|---:|---|
| Main Lokal | 2 | P1 di sisi kiri dan P2 di sisi kanan pada satu layar mendatar |
| Main Online | 1 | Koki sesuai kursi room pada HP masing-masing, termasuk jika pengguna mendapat P2 |
| Latihan dari beranda | 1 | Koki latihan langsung bisa digerakkan sendiri |
| Latihan sambil menunggu di lobi | 1 | Koki latihan lokal. Saat kembali ke room, pulihkan kursi online dan kosongkan input latihan |

**Main Lokal di satu HP.** Gunakan satu tampilan arena bersama di tengah. Masing-masing sisi memiliki joystick, Aksi, Taruh/Lempar, Dash, Ultimate dan emote sesuai aturan aktif. Tandai panel dengan lingkaran P1 dan wajik P2 beserta warna profil. Label Aksi, barang bawaan, cooldown dan meter mengikuti koki masing-masing. Panel tetap di sisi semula saat kedua koki bertukar posisi di arena.

Pada layar kecil, susun tombol aksi di atas joystick masing-masing dalam dua kolom. Gunakan baris skor untuk emote dan satu tombol Jeda bersama. Kedua koki bisa bergerak dan menekan Aksi bersamaan dengan empat sentuhan. Setiap sentuhan terikat sejak awal pada satu kontrol dan satu koki sampai dilepas atau dibatalkan, termasuk saat jari melewati tengah layar. Melepas satu joystick hanya menghentikan koki tersebut.

**Latihan dan Main Online.** Gunakan tata letak satu joystick di bawah. Latihan menyediakan tombol **Ulangi** dan **Pengaturan Kontrol** di menu jeda. Mengganti resep atau map mempertahankan ukuran dan sisi joystick. Latihan dari beranda bisa dilanjutkan sendiri. Saat berlatih dari lobi, beri tahu pemain ketika temannya masuk dan sediakan **Kembali ke Lobi**.

### Tata letak HP untuk satu pemain per perangkat

| Area | Informasi dan tindakan |
|---|---|
| Baris atas | Skor atau progres tim, waktu, hati bila perlu, Jeda dan emote |
| Baris tiket | Maksimal tiga tiket. Ikon bahan, tanda selesai, nilai dan tenggat. Tiket yang sedang dikerjakan mendapat garis tepi |
| Tengah | Seluruh area yang dapat dilalui, ikon target dan peringatan lantai. Indikator timing melekat pada alat yang dipakai |
| Kiri | Joystick 96–120 piksel CSS. Saat membidik, arah joystick mengatur lemparan |
| Kanan | Aksi paling besar, Taruh/Lempar, Dash dan Ultimate. Tampilkan ikon bawaan dekat Aksi. Slot item memakai Aksi ketika tangan memegang item sabotase |

### Pengaturan dan pemetaan semua mode

Target minimum area bermain efektif 568 × 280 piksel CSS. Tombol minimal 44 × 44, Aksi minimal 76 × 56, jarak 8 piksel. Hormati area aman layar. Di Main Lokal, sesuaikan ukuran dan posisi joystick dalam panel tiap koki. Di Main Online dan Latihan, izinkan menukar sisi joystick dan tombol untuk pemain kidal.

Sediakan pilihan **Otomatis / Sentuh / Keyboard** di kedua lobi, sebelum Latihan dan di menu jeda. Pada HP, Otomatis menampilkan joystick sejak arena terbuka. Pemain dapat memilih Sentuh secara manual jika deteksi perangkat keliru. Simpan preferensi per tata letak satu atau dua joystick di perangkat. Perbarui Buku Panduan dengan contoh kontrol untuk mode yang sedang dimainkan.

Lobi dan panduan bisa dibaca tegak. Saat HP tegak di arena, tampilkan **Putar HP untuk bermain**. Bekukan simulasi lokal atau minta jeda online. Setelah mendatar, pulihkan kontrol dan tunggu persetujuan Lanjut kedua koki untuk pertandingan, atau satu pemain untuk Latihan.

| Tindakan | HP per koki | Keyboard lokal P1 | Keyboard lokal P2 |
|---|---|---|---|
| Gerak atau bidik | Joystick | WASD | Panah |
| Ambil, proses, tangkap, susun, saji, bantu | Aksi sesuai ikon sasaran | E | K |
| Taruh atau lempar | Ketuk atau tahan lalu lepas | Q | L |
| Dash atau dorong | Kilat sambil bergerak | Shift kiri | Shift kanan |
| Ultimate | Ikon karakter saat penuh | F | J |
| Emote | Wajah di baris skor | R | O |
| Jeda | Jeda | Esc | Esc |

Keyboard online menerima salah satu set tombol untuk kursi sendiri. Pembatalan satu sentuhan hanya menetralkan kontrol terkait. Saat jeda, rotasi, kehilangan fokus, membuka panduan atau berganti mode, bersihkan semua sentuhan dan batalkan bidikan tanpa menjatuhkan barang.

<a id="masak"></a>
## 3. Memasak, kualitas, tiket dan skor

### Dari rak ke loket

Di aturan baru, setiap koki membawa satu objek. Setiap sisi dek memiliki rak bahan sesuai menu aktif dan satu meja susun. Talenan dan satu kompor utama menciptakan perebutan ruang. Bahan pokok selalu tersedia. Hidangan matang dari ombak dapat dijual melalui tiket yang sesuai dengan kualitas dasar.

1. Ambil bahan dari rak. Tiket menyorot alat yang relevan. Rak multi-bahan menampilkan pilihan langsung lewat arah dan Aksi, dengan bahan untuk tiket aktif di posisi pertama.
2. Olah bahan bila perlu. Tantangan timing muncul di dekat alat. Pemain lain bisa terus bergerak dan memakai alat lain. Indikator kedua koki memakai simbol kursi masing-masing.
3. Letakkan komponen pertama di meja susun. Jika beberapa resep cocok, tampilkan pilihan ikon sebelum bahan dikonsumsi. Setelah dipilih, tampilkan slot yang kurang dan pemilik rakitan.
4. Masukkan komponen dalam urutan bebas. Tolak bahan salah atau duplikat dengan pesan singkat dan pertahankan barang di tangan. Aksi dengan tangan kosong mengambil hasil lengkap. Untuk rakitan yang belum lengkap, tahan Aksi satu detik untuk mengambil kembali komponen terakhir.
5. Sajikan ke tiket aktif. Hidangan yang kehilangan tiket bisa disimpan, dilempar atau dibuang. Satu hidangan menutup tepat satu tiket. Tidak ada poin untuk proses setengah jadi.

Di Duel Dek, setiap meja terikat pada satu koki. Di Dapur Duet dan kampanye, keduanya bisa menyusun dan mengambil dari meja mana pun. Dua komponen berbeda yang sah bisa masuk pada langkah simulasi yang sama. Untuk slot terakhir yang sama, gunakan prioritas bergilir. Rakitan yang belum lengkap tetap tersedia sampai diambil kembali atau ronde selesai.

### Tantangan timing

| Proses | Tindakan dan penilaian awal |
|---|---|
| Potong | Tekan Aksi untuk memulai sapuan 1,2 detik. Tekan lagi pada 0,45–0,75 detik untuk Perfect. Pada 0,2–0,45 atau 0,75–1,0 detik dapat Good. Di luar zona atau terlambat berarti Miss |
| Masak | Masukkan bahan, lalu bebas meninggalkan kompor. Matang setelah tiga detik. Angkat di detik pertama setelah matang untuk Perfect dan dua detik berikutnya untuk Good. Saat mencapai batas hangus, kosongkan kompor dan putuskan combo |
| Gulung, aduk atau campur | Setelah komponen lengkap, tekan Aksi untuk memulai satu sapuan yang mengikuti aturan Potong. Kualitas hanya dinilai sekali saat proses selesai |
| Susun | Komponen benar mengisi satu slot. Bahan mentah yang perlu diolah menampilkan alat tujuan. Langkah ini bebas timing |

Batas awal setiap zona termasuk, batas akhirnya masuk zona berikutnya. Miss pertama mempertahankan bahan dan memberi satu kesempatan ulang. Setelah Miss kedua, alat menyelesaikan proses dalam 0,8 detik dengan kualitas dasar. Setiap pengulangan membatasi nilai langkah itu paling tinggi Good. Berjalan meninggalkan alat saat sapuan membatalkan proses dan mengembalikan bahan atau rakitan ke tempat semula. Kompor terus memasak saat ditinggal.

Mode **Timing santai** memperlebar zona Perfect potong dan campur menjadi 0,35–0,85 detik serta memperpanjang jendela Perfect kompor menjadi 1,5 detik. Kedua kursi menerima aturan yang sama. Lobi dan hasil menyebutkan pilihan ini. Latihan menyediakan pengulangan tanpa batas.

### Katalog resep

Nilai awal mempertimbangkan jumlah langkah dan waktu pakai kompor. Untuk sesi pertama, gunakan dua resep dasar dan satu resep kombinasi. Batasi menu aktif agar rak, ikon dan antrean terbaca di HP.

| Hidangan | Komponen dan langkah | Dasar |
|---|---|---:|
| Acar kilat | Timun potong | 60 |
| Ikan bakar | Ikan masak | 110 |
| Sate udang | Udang potong lalu masak | 150 |
| Burger | Roti, daging panggang, selada potong → susun | 200 |
| Sushi | Nasi, ikan potong, rumput laut → gulung | 190 |
| Pizza | Adonan, keju, tomat potong → susun → panggang | 230 |
| Nasi goreng | Nasi, telur, ayam potong → campur → goreng | 240 |
| Es buah | Buah potong, susu, es → campur | 170 |
| Seafood platter | Udang potong dan masak, ikan bakar, cumi masak → susun | 360 |

Rak menyediakan nasi matang, adonan dan roti siap pakai. Kompor menerima rakitan pizza dan nasi goreng. Permintaan seafood platter memesan waktu kompor paling panjang. Tampilkan paling banyak satu tiket jenis ini sekaligus dan jangan terbitkan jika waktu tersisa kurang dari 30 detik.

### Kualitas, estafet dan Fever Time

- **Satu bintang** memberi nilai dasar bila ada langkah otomatis setelah dua Miss atau hidangan berasal dari ombak. **Dua bintang** memberi +10 bila semua langkah minimal Good. **Tiga bintang** memberi +25 bila semua langkah Perfect. Satu hidangan menerima satu bonus kualitas. Simpan kualitas komponen saat dipindah, dilempar, ditaruh, dicuri atau digabung.
- **Angkat sempurna** langsung memulihkan dash koki yang mengangkat. Efek ini terjadi sekali saat mengambil masakan dari kompor. Poin kualitas masuk saat disajikan.
- **Estafet** menambah 20 poin tim satu kali jika kedua koki berkontribusi pada langkah berbeda dari hidangan yang sama. Contohnya P1 memasak dan P2 mengangkat, atau masing-masing mengolah satu komponen. Menaruh dan memungut ulang barang yang sama tidak menambah kontribusi.
- **Combo** mengikuti ekspansi. Sajian kedua dalam 10 detik mendapat +10, ketiga +20, selanjutnya +30. Hitung per koki untuk duel dan bersama untuk tim.
- **Fever Time** berlaku pada 20 detik terakhir Duel Dek dan Dapur Duet. Tampilkan label di jam, angka tiket yang diperbarui dan bunyi singkat. Setiap sajian mendapat tambahan 50% nilai dasar. Dash yang dimulai saat Fever memiliki cooldown dua detik. Sisa cooldown lama dibatasi menjadi dua detik ketika Fever mulai.
- **Kapten dan Double Score** masing-masing menggandakan nilai dasar. Pakai paling banyak satu pengganda per transaksi. Pesanan kapten didahulukan dan menyimpan Double Score untuk sajian biasa berikutnya.

**Rumus** — total sajian = nilai dasar × pengganda + kualitas + estafet + combo + Fever. Ambil semua kondisi pada langkah simulasi saat tiket diklaim. Pratinjau di loket dan rincian hasil harus sesuai transaksi akhir.

| Contoh | Rincian | Total |
|---|---|---:|
| Acar Good pertama dalam duel | 60 + 10 | 70 |
| Burger Perfect berdua, combo kedua | 200 + 25 + 20 + 10 | 255 |
| Burger yang sama untuk kapten ketika Fever | 200 × 2 + 25 + 20 + 10 + 100 | 555 |

Di Duel Dek, tiket bersama terbuka lagi empat detik setelah diklaim. Di Dapur Duet, isi kembali slot dengan resep dari menu aktif setelah empat detik. Saat skor duel sama, gunakan pilihan seri atau Sudden Death dari PRD ekspansi. Fase penentu memakai satu acar dengan proses dasar tanpa bonus, gangguan atau ultimate.

<a id="interaksi"></a>
## 4. Interaksi dua koki

| Aksi | Cara melakukan | Hasil dan batas |
|---|---|---|
| Taruh | Lepas tombol sebelum 250 ms | Taruh pada petak sah terdekat. Bila penuh, barang tetap di tangan |
| Lempar | Tahan minimal 250 ms, arahkan, lepas | Tampilkan lintasan hingga empat petak dan titik jatuh. Lemparan bergerak delapan petak per detik. Arah netral saat dilepas membatalkan bidikan |
| Tangkap | Tangan kosong, tekan Aksi saat ikon tangkap muncul | Siapkan tangkapan selama 0,5 detik. Objek pertama yang melintas dalam 0,9 petak berpindah ke tangan. Jika luput, objek mendarat |
| Dorong | Dash mengenai lawan saat sabotase aktif | Dorong maksimal satu petak sampai batas aman. Satu dash hanya mengenai lawan sekali |
| Rebut | Tangan kosong, dekat lawan yang membawa barang, tahan Aksi 0,6 detik saat ikon Rebut muncul | Jarak maksimal satu petak. Lawan bisa menjauh atau melempar. Cooldown 12 detik sejak percobaan dimulai. Bahan dan komponen bisa direbut, hidangan lengkap terlindungi |
| Angkat bersama | Kedua pemain berdiri di pegangan berbeda dan mengonfirmasi Aksi dalam dua detik | Gerak searah membawa beban pada 65% kecepatan. Jika salah satu melepas, turunkan di titik aman terakhir. Tandai arah yang diusulkan masing-masing |
| Selamatkan | Dekati pelampung dan tahan Aksi satu detik | Koki kembali di tepi aman. Setelah lima detik, sistem mengembalikannya otomatis. Barang jatuh di petak sah terakhir dan bisa dipungut |

**Aturan lempar.** Dek berlubang dan meja rendah bisa dilewati. Dinding dan objek tinggi memotong lintasan. Pratinjau memperlihatkan penghalang pertama. Jika titik jatuh terisi saat barang tiba, cari petak kosong terdekat dalam radius satu petak dengan urutan konsisten. Jika semua penuh atau barang jatuh ke laut, hapus barang dan beri umpan balik. Barang lepas bertahan delapan detik. Barang yang dipindah ombak mengikuti aturan map. Setiap satu objek hanya bisa berada di satu tempat.

**Prioritas Aksi.** Saat sudah terikat ke proses, tampilkan tindakan proses itu. Di luar proses, dahulukan penyelamatan, tangkapan yang mendekat, interaksi sah dengan alat atau bahan, kemudian Rebut. Saat beberapa alat sah bersamaan, pilih yang terdekat dan sorot sebelum ditekan. Jika sasaran sudah berubah saat perintah diterima, pertahankan barang dan tampilkan alasan singkat. Aksi yang ditahan untuk Rebut harus diawali dengan ikon Rebut.

**Perlindungan pemain.** Setelah terkena gangguan langsung, beri pelindung tiga detik sejak efek berakhir. Setelah kembali dari laut, beri pelindung dua detik. Tampilkan lingkaran pelindung yang menyusut. Selama terlindungi, efek kontrol dari serangan baru diabaikan. Gangguan beruntun memakai durasi terpanjang yang tersisa. Saat kedua koki jatuh, sistem menyelamatkan masing-masing secara otomatis.

<a id="skill"></a>
## 5. Duel Dek, sabotase dan karakter

### Aturan Duel Dek

Pilih satu dari enam map yang sudah tersedia. Lobi menawarkan **Sabotase** dan **Ultimate** sebagai dua pilihan terpisah. Awalnya Ultimate aktif dan Sabotase perlu persetujuan keduanya. Setelah aturan dikunci, sediakan tombol panduan yang menunjukkan cara menghindari item aktif. Saat sabotase mati, matikan dorongan, perebutan dan efek karakter yang menyerang lawan. Pemenang ditentukan dari nilai sajian.

### Peti dan delapan item

Satu peti muncul di jalur netral setiap 18 detik, diawali tanda dua detik. Hanya satu peti aktif, hilang setelah delapan detik, dan berhenti muncul pada 10 detik terakhir. Peti memakai urutan acak tanpa pengulangan sampai semua item yang memenuhi syarat keluar. Saat tangan kosong, gunakan Aksi untuk mengambil. Ikon Aksi berubah menjadi Gunakan. Ketuk untuk memakai sesuai arah joystick atau arah terakhir. Taruh membuang item. Item tidak bisa disusun menjadi hidangan.

| Item | Efek awal | Cara menghadapi |
|---|---|---|
| Banana Peel | Jebakan terlihat selama enam detik. Lawan yang menginjak meluncur 0,7 detik | Lewat samping atau tunggu habis |
| Tomato Bomb | Cipratan di tepi layar selama 1,5 detik dan gerak melambat 20% | Hindari lintasan merah. Tiket, bahaya dan indikator timing selalu terbaca |
| Baby Octopus | Mengurangi kecepatan 35% selama dua detik | Dash untuk melepaskan lebih awal |
| Super Chili | Mendorong lawan ke arah geraknya selama 0,6 detik | Netralkan gerak atau belok sebelum terkena. Hentikan di tepi aman |
| Food Magnet | Menarik satu bahan lepas terdekat dalam tiga petak | Pungut lebih dulu. Barang di tangan, kompor dan rakitan terkunci aman |
| Swap Potion | Tukar posisi kedua koki setelah tanda satu detik | Masuk ke zona aman bertanda. Batalkan jika posisi terhalang atau sedang menjalankan proses terkunci |
| Seagull | Menyambar satu bahan mentah setelah peringatan 1,2 detik dan menjatuhkannya di tengah | Taruh atau oper bahan sebelum burung tiba |
| Bubble Trap | Mengurung maksimal dua detik | Dua ketukan Aksi membebaskan lebih awal. Tekanan untuk keluar tidak menjalankan aksi dapur |

Peti sabotase menggantikan jadwal power-up biasa pada Duel Dek dengan sabotase aktif. Saat sabotase mati, gunakan enam power-up ekspansi. Dapur Duet memakai adaptasi power-up tim. Terapkan perlindungan pada semua jalur efek yang menargetkan lawan. Item yang gagal karena sasaran tidak sah sebelum aktivasi tetap bisa dipakai. Setelah proyektil dilepas atau peringatan dimulai, item dianggap terpakai.

### Tujuh karakter dan Ultimate

Kostum dan kemampuan dipilih terpisah agar pemain bisa mempertahankan profil favorit. Semua kemampuan tersedia dari awal dalam duel. Pilihan karakter yang sama diperbolehkan. Tampilkan kartu ringkas berisi efek yang benar-benar aktif di mode tersebut.

| Koki | Ultimate | Duel dengan sabotase | Co-op dan duel aman |
|---|---|---|---|
| Captain Chef | Captain’s Order | Proses waktu milik sendiri 30% lebih cepat selama enam detik | Berlaku pada kedua koki di tim, pada pemilik di duel |
| Ninja Chef | Shadow Dash | Tiga dash dalam lima detik, maksimal satu dorongan | Tiga dash untuk berpindah cepat |
| Magic Chef | Food Summon | Pilih satu bahan mentah menu aktif saat tangan kosong | Panggil bahan untuk slot rakitan yang belum lengkap |
| Pirate Chef | Plunder | Rebut satu bahan mentah dalam dua petak setelah tanda satu detik | Ambil satu bahan mentah dari rak pilihan tanpa berjalan |
| Robot Chef | Auto Cook | Selesaikan satu proses masak sah dengan kualitas Good | Sama, bisa mengambil alih kompor tim |
| Frost Chef | Frozen Deck | Zona licin radius 1,5 petak selama tiga detik | Perpanjang batas hangus masakan aktif empat detik |
| Fire Chef | Flame Master | Matangkan masakan sendiri seketika, lalu angkat manual | Berlaku untuk kompor tim di Co-op dan milik sendiri di duel |

- Meter pribadi mulai dari 0 dan penuh di 100. Sajian sah memberi penyaji 25, hidangan tiga bintang memberi tambahan 10, dan estafet memberi rekan penyaji 15. Setiap transaksi mengisi meter paling banyak sekali per koki. Tampilkan jumlah yang masuk pada hasil aksi.
- Pemakaian sah mengosongkan meter dan memulai cooldown 15 detik. Jika syarat gagal, pertahankan meter. Setelah ronde, bersihkan meter dan efek. Ultimate aktif dalam kampanye mulai wilayah ketiga sesuai aturan level. Party memakai perangkat aksi khusus mini game.
- Percepatan Captain berlaku pada proses baru yang waktunya berjalan sendiri. Durasi memasak minimum 1,5 detik saat digabung dengan Golden Pan. Pertahankan lebar jendela timing. Robot menyerahkan masakan ke tangan kosong dan mengosongkan kompor dalam satu transaksi. Fire hanya bisa dipakai sebelum matang. Setiap masakan menerima tambahan waktu Frost maksimal sekali.
- Hak akses kompor mengikuti mode. Di duel hanya pemilik masakan yang boleh mengangkat, mematangkan atau memperpanjang waktunya. Di mode tim kedua koki boleh melakukannya. Untuk Plunder dan Food Summon, syarat tangan kosong berlaku saat aktivasi dan saat pemindahan.

<a id="dek"></a>
## 6. Dek dinamis dan ritme pertandingan

Setiap pola bahaya memiliki waktu peringatan, area, durasi, jalur pemulihan dan aturan saat berbarengan. Tentukan pola dari nilai acak ronde agar dua klien melihat hasil yang sama. Pertandingan baru memulai 15 detik pertama dengan ruang untuk belajar.

| Kejadian | Peringatan → aktif | Dampak dan pemulihan |
|---|---|---|
| Kapal oleng | 2 → 2 detik | Panah menunjukkan arah. Barang lepas bergeser dan sajian bonus muncul seperti di map dasar |
| Dek terbelah | 3 → 6 detik | Celah memutus jalur langsung. Lempar melewati celah atau gunakan jembatan samping. Pindahkan koki yang berdiri di garis retakan ke sisi terdekat |
| Meja bergeser | 2 → 2 detik | Panah menandai jalur meja. Rakitan dan isi meja ikut. Jika tujuan terhalang, batalkan perpindahan |
| Lantai berlubang | 2 → 5 detik | Petak retak lalu terbuka. Pemain yang tertinggal jatuh dan bisa diselamatkan. Tutup lubang otomatis |
| Kompor terbakar | 2 → maksimal 5 detik | Pindahkan masakan ke baki aman dengan sisa waktu dibekukan. Tahan Aksi satu detik untuk memadamkan atau tunggu api padam |
| Banjir dan ombak besar | 2 → 4 detik | Jalur bertanda memperlambat gerak dan menyapu bahan lepas ke tepi dek |
| Tentakel | 2 → 4 detik | Blokir satu jalur. Saat serangan boss, tentakel bisa mengambil satu bahan yang ditandai dan menjatuhkannya saat surut |
| Kawanan camar | 2 → 3 detik | Incar satu barang lepas yang terlihat. Pemain dapat menyelamatkannya dengan memungut |
| Meriam | 2 → 1 detik | Lingkaran menunjukkan titik jatuh. Dorong koki satu petak aman dan sebar bahan lepas |

**Penjadwalan.** Pada Duel Dek dan Dapur Duet, ambil maksimal tiga bahaya besar per ronde dari pola map, terpisah minimal 18 detik. Satu bahaya besar aktif pada satu waktu. Hindari dua peringatan besar bersamaan dan tunda sampai ada ruang atau lewatkan. Selama 10 detik terakhir hanya selesaikan kejadian yang sudah berjalan. Pola kampanye dan boss mengikuti skrip level.

**Kelayakan arena.** Sebelum mengaktifkan pola, cek jalur menuju setidaknya satu sumber setiap bahan wajib, alat, meja dan loket dari tiap posisi aman. Hindari menutup akses tunggal, menimpa obyek penting, merusak satu-satunya alat permanen, atau memaksa koki tunggal mengangkat beban berdua saat pasangannya terjebak. Jika gagal, gunakan pola cadangan berupa oleng biasa. Barang penting misi yang hilang muncul kembali di titik asal setelah dua detik.

<a id="voyage"></a>
## 7. Grand Voyage — kampanye dua pemain

### Peta, target dan bintang

Tujuh wilayah berisi masing-masing lima level. Pemain mempelajari satu mekanik, membuka resep, menghadapi bahaya, menyelesaikan tugas duet, kemudian melawan boss. Peta memperlihatkan jalur, bintang terbaik, resep baru dan sasaran level berikutnya. Membuka level berikut memerlukan satu bintang. Setiap wilayah bisa diulang.

- **★** Selesaikan target wajib sebelum waktu habis. Pada level biasa, capai jumlah tiket dan tugas yang tercantum. Pada boss, selesaikan fase terakhir.
- **★★** Selesaikan target wajib dan raih ambang skor. **★★★** Penuhi keduanya serta syarat khusus. Ketiga sasaran ditampilkan sebelum mulai. Bintang level terpisah dari kualitas hidangan.
- Level 1–4 tiap wilayah berlangsung berturut-turut 90, 105, 120 dan 120 detik. Boss berlangsung maksimal 180 detik. Untuk level biasa, lanjutkan sampai waktu habis atau kedua pemain memilih **Selesai** setelah target wajib terpenuhi.
- Pada kampanye, gunakan skor dasar, kualitas, estafet dan combo tim. Gunakan tiket yang terisi empat detik setelah sajian, tanpa kehilangan hati. Level yang mewajibkan resep tertentu menjamin ketersediaan tiket itu sejak awal sampai kuota terpenuhi. Penerbitan tiket tetap mengikuti batas tiga slot. Bonus acak, kapten dan Fever dinonaktifkan agar ambang bintang bisa dibandingkan.

### Daftar 35 level

Kolom skor menunjukkan syarat bintang kedua. Kolom terakhir menjadi syarat tambahan bintang ketiga. Semua jumlah sajian merupakan total tim. Tugas di dalam tanda kurung termasuk dalam target.

| ID | Level | Target wajib dan mekanik | Skor | Tantangan ★★★ |
|---|---|---|---:|---|
| 1-1 | Dermaga Pagi | 3 sajian, belajar potong dan angkat ikan | 300 | Masing-masing menyajikan satu |
| 1-2 | Burger Bajak Laut | 4 sajian (1 burger), meja susun | 520 | Burger minimal dua bintang |
| 1-3 | Peti Bergulir | 4 sajian, barang ikut oleng | 540 | Pungut satu bonus ombak dan sajikan |
| 1-4 | Selat Kembar | 5 sajian dan 1 tangkapan saat dek terbelah | 680 | Dua estafet |
| 1-5 | Kapten Paruh | Kalahkan boss Pirate Bay | 760 | Camar gagal mencuri bahan |
| 2-1 | Pantai Surut | 4 sajian, kenali jalur banjir | 460 | Tiga menu berbeda |
| 2-2 | Kios Es | 4 sajian (2 es buah), belajar campur | 580 | Satu es buah Perfect |
| 2-3 | Arus Balik | 5 sajian, ombak berganti arah | 650 | Selamatkan dua bahan dari jalur ombak |
| 2-4 | Peti Berdua | Antar satu peti berat dan 4 sajian | 550 | Peti sampai tanpa diturunkan |
| 2-5 | Ratu Karang | Kalahkan boss Tropical Sea | 840 | Dua tangkapan berhasil |
| 3-1 | Pelabuhan Es | 4 sajian, momentum dan Ultimate | 510 | Gunakan satu Ultimate |
| 3-2 | Gulung Cepat | 5 sajian (2 sushi) | 710 | Satu sushi Perfect |
| 3-3 | Retak Dingin | 5 sajian, lantai berlubang | 740 | Keduanya bertahan di dek |
| 3-4 | Jembatan Beku | 5 sajian dan 2 tangkapan | 760 | Kedua koki menangkap |
| 3-5 | Walrus Utara | Kalahkan boss Frozen Ocean | 900 | Tiga estafet |
| 4-1 | Jalur Bara | 5 sajian, hindari petak panas | 670 | Hindari semua petak aktif |
| 4-2 | Oven Gunung | 5 sajian (2 pizza) | 820 | Angkat dua pizza Perfect |
| 4-3 | Alarm Merah | 5 sajian dan padamkan satu api | 790 | Tidak ada masakan hangus |
| 4-4 | Baki Membara | 6 sajian dan angkat baki berat bersama | 920 | Tiga estafet |
| 4-5 | Naga Tungku | Kalahkan boss Volcano Island | 1.000 | Padamkan semua api secara manual |
| 5-1 | Lampu Padam | 5 sajian, navigasi dengan siluet | 700 | Saji saat gelap |
| 5-2 | Wajan Hantu | 5 sajian (2 nasi goreng) | 840 | Satu nasi goreng Perfect |
| 5-3 | Rak Berpindah | 6 sajian, bahan lepas berpindah | 920 | Semua tiket selesai tanpa membuang |
| 5-4 | Bisikan Dapur | 5 sajian dengan petunjuk resep terbagi | 800 | Dua estafet setelah pergantian peran |
| 5-5 | Nakhoda Kabut | Kalahkan boss Ghost Waters | 1.050 | Tiga menu berbeda |
| 6-1 | Jejak Tinta | 5 sajian, tentakel memblokir jalan | 790 | Hindari semua sapuan |
| 6-2 | Pesta Laut | 4 sajian (1 seafood platter) | 870 | Keduanya memasak untuk platter |
| 6-3 | Dek Pecah | 5 sajian, retakan dan banjir bergantian | 850 | Kedua koki tetap di dek |
| 6-4 | Pasang Tinggi | 5 sajian dan kirim satu peti berat | 900 | Tiga tangkapan |
| 6-5 | King Kraken | Kalahkan boss Kraken’s Territory | 1.200 | Platter akhir minimal dua bintang |
| 7-1 | Jamuan Istana | 5 sajian dengan rotasi bahan | 880 | Combo tiga sajian |
| 7-2 | Resep Kerajaan | Sajikan burger, sushi, pizza dan es buah | 860 | Semua minimal dua bintang |
| 7-3 | Meriam Emas | 6 sajian, hindari tembakan | 980 | Kedua koki lolos dari semua ledakan |
| 7-4 | Pawai Jamuan | 6 sajian dan antar meja berat | 1.050 | Empat estafet |
| 7-5 | Admiral Royal | Menangkan jamuan akhir Royal Kitchen | 1.380 | Keduanya menyajikan pada fase akhir |

Saat suatu sasaran bergantung pada bencana, benda atau menu, jadwalkan kesempatan yang cukup secara eksplisit. Contohnya 4-3 menjadwalkan dua kebakaran dan 7-2 membuka resep keempat saat slot pertama kosong. Pada 5-4, tampilkan resep untuk satu koki dan penanda bahan untuk koki lain. Tukar peran setelah dua sajian. Pada satu layar, pakai petunjuk bersama dan tugas bergilir.

### Tujuh boss

Jam 180 detik dibagi ke tiga fase dengan satu anggaran bersama. Target fase berikut muncul sesudah fase sebelumnya tuntas. Bekukan jam selama transisi dua detik, bersihkan bahaya lama, pertahankan skor dan ganti daftar tiket. Setiap hidangan yang sudah dihitung hanya mengisi satu target. Hasil tercapai segera setelah sajian terakhir sah. Pemain bisa mengulang dari awal boss.

| Boss | Fase 1 | Fase 2 | Fase 3 |
|---|---|---|---|
| Kapten Paruh | Sajikan dua ikan | Dua burger sambil menghindari camar | Satu burger estafet |
| Ratu Karang | Dua es buah | Dua ikan saat jalur bergantian banjir | Satu burger dan satu es buah |
| Walrus Utara | Dua sushi | Dua burger di dek licin | Satu sushi estafet dan satu ikan |
| Naga Tungku | Dua pizza | Padamkan api dan sajikan dua sate | Satu pizza dan satu burger |
| Nakhoda Kabut | Dua nasi goreng | Dua sushi saat lampu berkedip redup | Satu burger dan satu nasi goreng |
| King Kraken | Ikan, sate dan sushi | Dua sate dan satu burger di antara tentakel | Seafood platter dengan kontribusi dua koki |
| Admiral Royal | Burger, sushi dan pizza | Nasi goreng, es buah dan sate | Dua seafood platter, masing-masing koki menjadi penyaji satu kali |

### Contoh terperinci — King Kraken

1. **Hungry Kraken.** Tiga ikon makanan tampil di atas bar kenyang. Setiap 12 detik, bayangan tentakel memperingatkan satu jalur yang akan tertutup. Satu hidangan yang benar mengisi satu ikon.
2. **Angry Kraken.** Setiap 10 detik, bergantian antara mengambil bahan dan merusak satu meja selama enam detik. Pindahkan rakitan dari meja yang rusak ke baki di sampingnya. Pertahankan satu meja aktif. Pastikan kedua koki dapat mengaksesnya.
3. **Final Feast.** Sorot tiga slot platter. Satu koki bisa memotong udang dan mengurus cumi, sementara pasangan memanggang ikan lalu mengangkat hasil rekannya. Kompor dipakai bergiliran. Saat kedua ikon kontribusi menyala, sajikan untuk menang. Jika kontribusi masih tunggal, izinkan pasangan membantu menata platter dengan Aksi sebelum disajikan.

Pada hasil, tampilkan fase terjauh dan komponen tersisa. Jika waktu habis saat tinggal cumi, misalnya, tulis **Tinggal memasak cumi untuk menyelesaikan platter**. Tawarkan **Coba Lagi** dan **Kembali ke Peta**.

<a id="party"></a>
## 8. Party Chaos

Pilih **Main Satu Kali** atau **Best of 5**. Tampilkan tujuan, kendali dan satu contoh animasi sebelum mulai. Hilangkan tiket masak saat tidak relevan. Gunakan empat tombol yang sama dengan label kontekstual. Jeda antargame maksimal 10 detik setelah kedua koki siap. Tukar sisi dan prioritas awal setiap permainan.

| Mini game | Durasi | Cara bermain dan cara menang |
|---|---:|---|
| Tomato Fight | 45 dtk | Bidik dan lempar tomat. Setiap kena langsung memberi satu poin. Kebal satu detik setelah kena. Poin terbanyak menang |
| Catch the Fish | 40 dtk | Ikuti bayangan ikan dan tekan Tangkap. Ikan biasa satu poin, ikan emas tiga. Nilai tertinggi menang |
| Potato Panic | 45 dtk | Oper kentang sebelum meledak setiap sembilan detik. Penerima mendapat jeda 0,5 detik sebelum bisa mengoper balik. Ledakan paling sedikit menang |
| Last Chef Standing | 45 dtk | Hindari petak retak dan dorongan. Koki yang bertahan terakhir menang. Jika keduanya bertahan, gunakan jumlah petak aman bertanda yang diklaim |
| Chop Master | 30 dtk | Selesaikan sebanyak mungkin sapuan. Perfect tiga poin, Good satu, Miss nol. Nilai tertinggi menang |
| Food Thief | 50 dtk | Ambil bahan dari tengah atau rak lawan dan antar ke markas. Setiap setoran sah bernilai satu. Setoran terbanyak menang |
| Memory Kitchen | 45 dtk | Lihat urutan tiga sampai enam ikon, lalu pilih rak sesuai urutan. Rangkaian lengkap terpanjang menang, lalu waktu penyelesaian tercepat |
| Floor is Lava | 45 dtk | Cari zona aman yang berpindah tiap lima detik. Setiap putaran aman memberi satu poin. Nilai tertinggi menang |
| Treasure Rush | 40 dtk | Ambil maksimal tiga koin per perjalanan, lalu setor ke peti. Koin yang sudah disetor menentukan pemenang |
| Blind Cooking | 60 dtk | Satu pemain melihat resep, satu lagi mengolah dengan petunjuk suara pemain atau tombol ikon. Bertukar peran pada detik 30. Tim menang jika menyelesaikan tiga hidangan sederhana |

**Aturan seri.** Ambil lima permainan berbeda di antara sembilan permainan kompetitif. Pemenang pertama yang mencapai tiga kemenangan menutup seri. Bila satu permainan imbang, mainkan satu tantangan Chop Master selama 10 detik. Jika tetap sama, ulangi dengan urutan baru atau akhiri seri lewat persetujuan bersama. Sediakan ringkasan skor per mini game dan tombol revan. Blind Cooking tersedia sebagai permainan tim terpisah. Di perangkat bersama, tampilkan resep singkat sebelum penyusun mulai dan kunci peran per giliran.

**Kasus batas.** Kentang yang sedang terbang saat waktu habis menjadi tanggung jawab pelempar sampai operan diterima. Jika kedua pemain jatuh pada langkah simulasi yang sama di Last Chef Standing, nyatakan imbang. Reset seluruh benda, kemampuan, target, status jatuh dan input antargame. Ulangi penjelasan kontrol untuk aturan baru.

<a id="online"></a>
## 9. Online, progres dan pemulihan

### Progres pelayaran

Usulan tahap pertama memakai **buku pelayaran per perangkat**. Tim dapat mulai dari peta P1 atau P2 lewat pilihan di lobi. Tampilkan nama pemilik dan level terjauh sebelum kedua pemain menekan Siap. Masing-masing perangkat online menerima catatan penyelesaian level yang dimainkan bersama. Di lokal, satu buku dipakai bersama. Jelaskan di layar peta bahwa progres tersimpan di browser dan bisa hilang bila data situs dihapus.

| Kejadian | Aturan simpan |
|---|---|
| Tim menamatkan level | Simpan ID level, versi konten, bintang terbaik, skor tertinggi, tantangan tercapai, dan ID hasil resmi. Bintang dan skor memakai nilai maksimum masing-masing |
| Tamu ikut level yang lebih tinggi | Tamu mendapat medali dan skor level tersebut. Jalur pribadinya terbuka berurutan mulai 1-1. Saat prasyarat lengkap, buka lanjutan dari level yang sudah tuntas |
| Main ulang atau hasil diterima dua kali | Gunakan ID hasil untuk mencegah pencatatan ganda. Hasil yang lebih rendah tidak menghapus rekor |
| Putus di tengah misi | Bekukan ronde dan tawarkan pemulihan. Setelah kedaluwarsa, kembalikan ke level terakhir yang selesai |
| Penyimpanan browser penuh atau ditolak | Pertahankan hasil selama sesi. Tampilkan **Progres belum tersimpan di perangkat ini** dan tombol Coba Simpan Lagi |
| Rilis menambah level atau resep | Versikan skema, gunakan ID stabil, dan migrasikan salinan data dengan validasi sebelum mengganti data lama |

Buku ini dipakai untuk kampanye kasual. Akun lintas perangkat, papan peringkat global dan ekonomi berbayar berada di luar lingkup rilis ini. Penyimpanan akun bersama dapat dinilai setelah uji apakah pasangan rutin berganti perangkat.

### Pembagian tanggung jawab

| Bagian proyek | Tanggung jawab usulan |
|---|---|
| [Simulasi](../../src/sim/match.ts) dan [model](../../src/sim/model.ts) | Identitas objek, kemajuan resep, kualitas, kontribusi, lintasan, cooldown, fase boss, skor dan hasil. Gunakan konfigurasi per aturan agar mode lama tetap bisa dimainkan |
| [Arena](../../src/sim/arena.ts) dan [interaksi](../../src/sim/interaction.ts) | Petak berubah, jalur aman, benda yang dibawa berdua, pemilihan target dan perebutan objek |
| [Presentasi](../../src/game/presentation.ts) dan [HUD](../../src/game/hud.ts) | Proyeksi isometrik, urutan gambar, sorotan alat, peringatan, meter timing, tiket dan hasil |
| [Kontrol HP](../../src/game/touch.ts) dan [keyboard](../../src/game/keyboard.ts) | Pisahkan arah, aksi dan identitas sentuhan per koki. Gabungkan input P1 dan P2 dalam satu langkah simulasi lokal. Latihan hanya membaca koki latihan. Online hanya mengirim kontrol kursi sendiri |
| [Lobi](../../src/game/lobby.ts) dan [panduan](../../src/game/guide.ts) | Matriks aturan, pilihan pengalaman, penjelasan situasional, contoh resep dan bantuan setelah gagal |
| [Protokol](../../src/shared/protocol.ts), [server room](../../server/room.ts) dan [klien](../../src/online/client.ts) | Versi kompatibel, pemilihan level, konfirmasi perintah, snapshot lengkap, pemulihan, suara kedua pemain dan hasil final |
| Katalog konten baru | Data per wilayah, resep, tuntutan waktu, daftar bahaya, lokasi aman, kondisi bintang dan aturan mini game. Validasi semua referensi sebelum level dirilis |

Frontend memakai Vite dan Phaser di Vercel. Node.js dan Socket.IO di Railway menjalankan simulasi online pada satu replika dengan room di memori. Gunakan simulasi TypeScript yang sama untuk lokal, latihan dan server. Rilis bertahap perlu menyembunyikan pilihan yang belum didukung oleh versi server aktif. Ketika versi protokol berbeda, arahkan pemain memuat ulang sebelum membuat room.

### Waktu, keadilan dan kondisi balapan

- Pertahankan 60 langkah simulasi per detik dan target 20 snapshot per detik. Gunakan jam simulasi saat menentukan kematangan, arah gerak, fase dan waktu pelanggan. Nomor langkah simulasi disebut tick.
- Untuk timing online, server menjadwalkan sapuan mulai 300 ms setelah menerima permintaan yang sah. Kirim ID proses, tick mulai dan batas zona. Klien menampilkan meter berdasarkan perkiraan tick server dan memberi respons visual saat diketuk. Server menilai satu ketukan sah per sapuan dengan waktu penerimaan dikurangi setengah median waktu bolak-balik koneksi yang diukur server, dibatasi 100 ms dan dibulatkan ke tick terdekat. Beri masa tunggu enam tick hanya untuk penutupan sapuan. Putuskan hasil sebelum melepaskan alat. Batas ronde, hangus dan klaim objek memakai tick resmi biasa.
- Gunakan ID aksi dan urutan input per kursi. Dalam satu tick, selesaikan batas waktu, gerak dan bahaya, tangkapan, interaksi, transaksi lalu hasil. Saat dua koki memperebutkan satu barang, tiket atau slot, ikuti prioritas yang bergilir. Bila dua pesanan berbeda selesai bersamaan, proses keduanya sebelum menentukan pemenang. Untuk combo tim pada tick yang sama, hitung menurut urutan kursi prioritas.
- Klien memprediksi gerak sendiri dan menampilkan bidikan. Server mengesahkan lintasan, sasaran, tangkapan, kualitas, konsumsi meter, skor, bintang dan pemenang. Sertakan ID level, versi aturan, fase, ID objek, isi meja, kontribusi, proyektil, peringatan dan tenggat dalam snapshot. Batasi informasi yang dikirim ke tiap kursi pada Blind Cooking sesuai perannya.
- Saat jeda, rotasi, hilang fokus atau putus koneksi, bekukan waktu permainan, lepaskan input, batalkan bidikan yang belum dilepas dan pertahankan objek yang sudah terbang. Jika ketukan timing belum disahkan, ulangi sapuan dari awal seusai hitung mundur. Simpan jumlah percobaan dan hasil yang sudah sah.
- Gunakan tenggat pemulihan 30 detik dan persetujuan lanjut kedua pemain dari PRD online. Setelah sambung ulang, pulihkan dari snapshot penuh. Abaikan input dan efek lama. Saat proses server berhenti, room aktif berakhir. Level yang sudah tersimpan tersedia di peta perangkat.
- Hasil akhir memuat skor per sumber, estafet, jumlah masakan Perfect, penyelamatan, progres bintang dan alasan gagal. Kartu hasil mengikuti pilihan penyamaran nama. Perbarui Buku Panduan dalam setiap tahap rilis agar hanya menampilkan fitur yang bisa dimainkan.

<a id="rilis"></a>
## 10. Tahapan implementasi

Setiap tahap diakhiri dengan sesi uji dua pemain. Angka di bawah menjadi syarat untuk melanjutkan pengembangan. Urutan mengutamakan pembuktian bahwa kontrol dan koordinasi terasa menyenangkan sebelum memproduksi banyak arena.

| Tahap | Lingkup yang dapat dimainkan | Syarat lanjut |
|---|---|---|
| 0 · Prototipe dek | Satu arena 2.5D, dua koki, alat, kamera dan proyeksi arah. Dua joystick di Main Lokal, satu di Latihan dan satu per perangkat online | Dua pemain bisa bergerak dan beraksi bersamaan di satu HP. Pemain solo bisa langsung mencoba joystick di Latihan. Target performa tercapai |
| 1 · Ronde pertama | Dapur Duet di Selat Kembar dengan tiga resep, kualitas, estafet, lempar, tangkap, belahan dek, kombo, kapten, Fever dan hasil. Latihan timing. Lokal dan dua klien online | Lima pasangan menuntaskan uji alur. Masalah kontrol, skor ganda dan kehilangan benda tanpa sebab sudah diselesaikan |
| 2 · Duel Dek | Sabotase opsional, delapan item, tujuh Ultimate, perlindungan, Best of 3, Sudden Death dan adaptasi enam map | Kedua kursi bisa menang dari sisi mana pun. Item dapat dilawan dan pilihan sabotase dihormati |
| 3 · Pirate Bay | Lima level pertama, Kapten Paruh, peta, bintang, buku pelayaran dan melanjutkan progres | Satu wilayah bisa ditamatkan, diulang dan dimuat setelah menutup browser |
| 4 · Party Chaos | Uji awal Tomato Fight, Potato Panic dan Chop Master satu per satu. Lengkapi sepuluh permainan dan seri ketika sedikitnya lima permainan kompetitif siap | Seluruh sepuluh aturan lolos uji. Seri mencapai tiga kemenangan tanpa pengulangan mini game utama |
| 5 · Ekspedisi | Rilis wilayah 2–3, 4–5, lalu 6–7. Tambahkan resep dan bahaya sesuai level pertama yang memakainya | Seluruh 35 level, tujuh boss, sembilan resep dan 105 bintang bisa dicapai melalui alur normal |

**Cakupan rilis pertama untuk pemain.** Setelah prototipe, fokus pada satu ronde Dapur Duet lengkap dari beranda sampai hasil. Sediakan preset **Coba Selat Kembar** di lobi, aturan singkat dan Latihan. Siapkan sakelar rilis untuk mematikan pengalaman baru bila terjadi gangguan koneksi atau regresi kontrol. Pertahankan akses ke room dan pilihan permainan lama.

**Ketergantungan konten.** Gunakan kembali sistem profil, emote, peta, undangan, suara dan kartu hasil yang sudah ada. Siapkan aset asli berupa tile dek, permukaan dan sisi stasiun, pose koki per arah, ikon bahan per tahap, indikator area bahaya dan siluet tiap boss. Muat aset wilayah saat dipilih. Sediakan indikator memuat untuk kedua kursi dan izinkan kembali ke lobi jika aset gagal dimuat.

<a id="uji"></a>
## 11. Pengujian dan ukuran keberhasilan

### Uji main awal

Ajak minimal lima pasangan, termasuk pemain baru, bermain dua ronde dari perangkat yang biasa mereka pakai. Pada ronde pertama, amati tanpa memberi petunjuk lisan. Pada ronde kedua, minta mereka bertukar tugas. Catat waktu, jumlah percobaan, sebab kegagalan dan pilihan main lagi. Ukur target ini sebagai hipotesis desain.

| Pertanyaan uji | Target awal | Tindakan jika gagal |
|---|---|---|
| Apakah pemain HP menemukan analog? | 5 dari 5 pasangan membuka mode yang sesuai dan bergerak sendiri | Perjelas label perangkat dan contoh sentuh sebelum Siap |
| Apakah ronde mudah dimulai? | 4 dari 5 pasangan menyajikan hidangan pertama dalam 30 detik aktif | Kurangi pilihan rak awal, sorot alat terdekat dan sederhanakan petunjuk |
| Apakah keduanya berperan? | 4 dari 5 pasangan berhasil melakukan satu estafet dan satu tangkapan dalam dua ronde | Perlebar zona tangkap atau ubah tata letak agar mengoper menghemat perjalanan |
| Apakah timing terasa wajar? | Setidaknya 80% langkah timing selesai tanpa bantuan otomatis pada ronde kedua | Tinjau lebar zona dan perbedaan hasil menurut jaringan |
| Apakah ada keinginan mengulang? | Minimal 3 dari 5 pasangan memilih bermain lagi secara sukarela sesudah dua ronde | Tanyakan momen paling menyenangkan dan paling membingungkan, lalu uji ulang satu perubahan |
| Apakah Duel seimbang? | Setelah 40 ronde berganti sisi, tingkat kemenangan tiap sisi antara 40% dan 60% dari ronde yang punya pemenang | Tinjau jarak rak, spawn peti, urutan prioritas dan waktu serangan |

### Skenario penerimaan

Semua kasus berikut wajib lulus saat fitur terkait dirilis. Catat hasil aktual, perangkat, versi aturan dan nilai acak ronde untuk reproduksi.

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| GV01 | Masuk dari satu HP bersama, dua HP, HP dan laptop, lalu satu keyboard bersama | Main Lokal di HP menampilkan dua joystick. Online menampilkan satu joystick per HP. Keyboard lokal mengendalikan dua kursi terpisah |
| GV02 | Bergerak dan dash di delapan arah di sekitar meja tinggi | Arah layar sesuai input. Kaki, bayangan, sasaran dan tabrakan konsisten |
| GV03 | Tekan Potong tepat pada awal dan akhir tiap zona, lalu sengaja Miss dua kali | Batas konsisten. Bantuan menyelesaikan langkah sekali dan paling tinggi satu bintang untuk hidangan itu |
| GV04 | Angkat pada tick matang, satu tick sebelum dan tepat di batas hangus | Perfect memulihkan dash sekali. Good sebelum hangus. Tepat di batas hangus, tak ada hidangan yang dapat diangkat |
| GV05 | Dua koki memasukkan komponen sama ke satu slot, lalu dua komponen berbeda | Slot sama menerima satu objek. Dua slot berbeda bisa terisi bersamaan tanpa kehilangan bahan |
| GV06 | Lempar melewati celah, jatuh di petak sibuk, tangkap bersamaan, lalu putar HP saat membidik | Tepat satu pemilik atau satu lokasi akhir. Pembatalan mempertahankan bawaan dan menetralkan gerak |
| GV07 | Pindahkan komponen Perfect melalui meja, lantai dan tangan pasangan, lalu sajikan | Kualitas dan kontribusi ikut berpindah. Estafet dibayar sekali. Barang berikutnya memulai riwayat baru |
| GV08 | Sajikan contoh burger 555 poin sambil menyimpan Double Score, ulangi ID aksi | Satu transaksi 555 poin. Double Score masih tersedia. Kedua layar menampilkan hasil sama |
| GV09 | Bandingkan tick sebelum Fever, saat dimulai, tick 7199 dan 7200 | Bonus hanya berlaku dalam rentang aktif. Jam dan nilai tiket tepat. Fase penentu bebas bonus |
| GV10 | Matikan sabotase, pilih Pirate Chef dan dash menabrak lawan | Tidak ada pencurian atau dorongan. Kartu kemampuan sesuai varian aman |
| GV11 | Gunakan semua item dan Ultimate, termasuk saat target pindah atau kebal | Batas sasaran dan cooldown berlaku. Efek merugikan tidak mengunci kontrol beruntun |
| GV12 | Jatuh berdua, tinggalkan peti berat, lalu picu pola yang akan menutup semua jalan | Dua koki pulih, peti ditempatkan aman, pola tidak layak diganti |
| GV13 | Selesaikan setiap level dengan satu dan tiga bintang, ulang di skor lebih rendah | Jalur terbuka berurutan. Nilai tertinggi terjaga. Total maksimum 105 bintang |
| GV14 | Putus saat berganti fase Kraken, saat lemparan di udara, saat memotong dan sesudah hasil | Pemulihan tepat waktu melanjutkan keadaan resmi tanpa duplikasi benda, poin, audio atau bintang |
| GV15 | Mainkan seri Party 3–0, 3–2 dan satu babak imbang | Urutan unik, pemenang sah dan aturan seri konsisten. Blind Cooking memakai hasil tim |
| GV16 | Muat progres lama, bergabung pada level lebih tinggi dan simulasikan penyimpanan penuh | Progres lokal tidak hilang. UI menjelaskan level yang terkunci dan status penyimpanan |
| GV17 | Ulangi mode awal, latihan di lobi, Best of 3, pergantian aturan, jeda dan kartu hasil | Konfigurasi lama, kendali, skor dan alur kembali ke lobi lulus regresi |
| GV18 | Di satu HP, buka Main Lokal saat server tidak tersedia. Tekan Siap per sisi lalu gerakkan kedua joystick sambil kedua koki menekan Aksi | Ronde berjalan dengan empat sentuhan serentak. Arah, sasaran, tombol dan cooldown sesuai masing-masing koki |
| GV19 | Seret jari P1 melewati panel P2, lepaskan, lalu putar HP saat P2 membidik | P2 tetap bergerak saat P1 melepas joystick. Rotasi menjeda keduanya. Setelah lanjut, kedua joystick netral dan barang tetap di tangan |
| GV20 | Buka Latihan dari beranda tanpa server, ganti resep dan ulangi. Coba juga dari lobi sebagai P2 lalu kembali ke room | Satu joystick tersedia sejak awal Latihan di kedua jalur. Pengaturan tersimpan, kursi online kembali benar dan input lama bersih |
| GV21 | Pilih Sentuh secara manual, lalu pindah dari Main Lokal ke Latihan dan kembali | Jumlah joystick berubah dari dua ke satu lalu dua. Setiap ketukan menghasilkan satu aksi. Tidak ada tombol tertutup atau arena yang perlu digulir |

### Perangkat, jaringan dan performa

- Uji fisik Chrome Android dan Safari iOS dari dua jaringan berbeda. Lengkapi dengan ukuran efektif 568 × 280, 568 × 320, 667 × 375, 844 × 390 serta laptop 1024 × 576 dan 1366 × 768. Pastikan area aman, ketukan simultan dan teks tiket tetap terjangkau tanpa menggulir.
- Target 60 fps dengan minimal 30 fps selama 95% waktu aktif pada HP sasaran. Rekam ronde dengan dua koki, tiga tiket, proyektil, gelombang dan boss. Kurangi partikel dan bayangan lebih dahulu jika target gagal.
- Pada waktu bolak-balik jaringan sampai 100 ms, target respons visual satu sampai dua frame dan konfirmasi server persentil ke-95 di bawah 250 ms dari 100 aksi. Uji tambahan pada 200 ms dan kehilangan paket 2%. Bandingkan hasil timing yang ditekan pada titik meter sama di dua klien.
- Sebelum membuka tahap berikutnya, jalankan tes simulasi, build frontend, build server, integrasi dua klien dan sesi fisik. Catat risiko tersisa beserta keputusan lanjut atau revisi. Prioritaskan hilangnya kontrol, ketidaksamaan hasil, hilangnya progres dan level yang buntu.
