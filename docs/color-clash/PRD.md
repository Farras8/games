# Color Clash — Game kartu untuk 2–4 pemain

**PRD v1.0 · Rancangan untuk ditinjau · Nama kerja Color Clash**

[Platform Duo Arcade](../platform/PRD.md) · [Room online dan perangkat seluler](../online-mobile/PRD.md)

> Farras dan Naya masuk dari dua HP. Naya ingin meja berempat, jadi Farras menambahkan dua bot. Di tengah ronde, Naya tinggal memegang satu kartu ungu. Warna aktif sudah berubah menjadi biru, tetapi ungu masih terlihat di penanda Jejak. Naya memakai token terakhirnya untuk menutup ronde. Di lobi berikutnya, dua teman masuk menggantikan bot lewat kode yang sama.

**Tujuan pemain** adalah menghabiskan kartu lebih dulu dengan mencocokkan warna, angka atau simbol. Sekali per ronde, tiap pemain bisa memakai warna terakhir yang berbeda dari warna aktif. Satu pertandingan dapat diisi dua hingga empat teman dari perangkat masing-masing atau gabungan manusia dan bot.

Kebutuhan utama dari diskusi adalah permainan kartu warna yang mudah dikenali, pilihan 2–4 pemain dan bot untuk mengisi kursi. Dokumen ini mengusulkan identitas visual orisinal, mekanik Jejak, aturan Classic sebagai bawaan dan opsi aturan meja yang diatur host. Nama, jumlah kartu, skor dan durasi merupakan keputusan desain awal untuk uji main.

## 1. Ruang lingkup dan prioritas

| Prioritas | Hasil yang bisa dimainkan | Syarat selesai |
|---|---|---|
| P0 | Classic satu ronde, Solo, Lokal bergantian, Online, bot Normal, panduan, hasil dan main lagi | Dua manusia + dua bot dan empat manusia berhasil menuntaskan ronde lewat room yang sama pada dua sesi berturut-turut |
| P0 | Integrasi Duo Arcade, kartu privat, pemulihan sesi, penggantian pemain yang putus dan kontrol sentuh | Kursi 3 dan 4 dapat masuk kembali. Setiap perangkat hanya menerima isi tangan miliknya |
| P1 | Championship, Team Battle, House Rules, empat tingkat bot, emote dan riwayat sesi | Seluruh kombinasi aturan yang tersedia di lobi punya hasil yang konsisten di lokal dan online |
| P2 | Pilihan motif belakang kartu, animasi tambahan, kartu hasil PNG | Kosmetik menjaga keterbacaan. Kartu hasil hanya berisi informasi publik |

**Batas rilis awal.** Meja privat, tamu dengan nama panggilan, satu perangkat per manusia saat online. Main Lokal memakai satu perangkat bergantian. Akun, peringkat global, penonton, obrolan bebas dan pencocokan lawan acak berada di luar cakupan.

## 2. Dari katalog ke meja

- Tambah satu kartu **Color Clash** dengan kategori **Kartu · 2–4 pemain**. Deskripsi singkatnya *Cocokkan kartu, simpan Jejak, dan habiskan tanganmu lebih dulu.* Sediakan **Mainkan** dan **Panduan**. Tautan langsung menggunakan `/?game=color-clash`.
- **Solo** membuka pengaturan 1–3 bot. Default satu bot Normal. **Main Lokal** meminta nama dan jumlah manusia yang bergantian memakai perangkat. **Main Online** menawarkan Buat Room dan Gabung pakai kode. **Belajar** membuka satu ronde pendek dengan kartu yang sudah diatur.
- Host memilih jumlah kursi aktif, pemain dan aturan. Tampilkan ringkasan sebelum setiap orang menekan **Siap**. Setelah semua kursi terisi dan semua manusia siap, host menekan **Mulai**. Hitung mundur tiga detik, bagikan kartu dan sorot pemain pertama.
- Saat hasil muncul, pemain bisa memilih **Main lagi**, **Atur meja**, **Ganti game** jika kapasitas tujuan sesuai, atau **Keluar**. Simpan nama dan pengaturan meja saat bermain ulang. Acak kartu dan ganti pembagi.

### Seluruh kombinasi yang didukung

| Total kursi | Solo | Lokal atau online bersama teman |
|---|---|---|
| 2 | 1 manusia + 1 bot | 2 manusia |
| 3 | 1 manusia + 2 bot | 2 manusia + 1 bot, atau 3 manusia |
| 4 | 1 manusia + 3 bot | 2 manusia + 2 bot, 3 manusia + 1 bot, atau 4 manusia |

Solo dan Lokal dapat dimulai setelah aset tersedia di perangkat. Room online boleh dibuat seorang diri sambil menunggu teman. Jika hanya host yang hadir, tawarkan **Isi dengan bot** agar ia bisa mulai atau **Latihan sambil menunggu** untuk mencoba permainan secara lokal.

### Lobi contoh untuk dua manusia dan dua bot

~~~text
Color Clash                         Room K7M4TX
Salin tautan     Bagikan     Tampilkan QR

Kursi 1    Farras     Host             Siap
Kursi 2    Naya       Teman            Siap
Kursi 3    Bruno      Bot · Normal     Ubah
Kursi 4    Luna       Bot · Normal     Ubah

Classic · Satu ronde · 4 kursi · Timer mati
Atur meja                            Mulai
~~~

1. Default meja baru berisi host dan satu kursi teman. Tombol **Main berempat** membuka empat kursi. **Isi dengan bot** hanya mengisi kursi kosong, dan memperlihatkan jumlah bot yang akan ditambahkan.
2. Host dapat memilih **Tunggu teman**, **Tambah bot**, **Ubah tingkat bot** atau **Tutup kursi** di lobi. Kursi yang ditempati manusia hanya kosong setelah ia keluar atau masa pemulihannya habis. Pertahankan minimal dua kursi aktif.
3. Penerima undangan mengisi kursi teman kosong dengan nomor terkecil. Jika penuh oleh bot, beri tahu host bahwa ada teman yang ingin bergabung. Host membuka kursi bot di lobi, lalu teman mencoba lagi dengan kode yang sama. Saat pertandingan aktif tampilkan *Ronde sedang berjalan. Coba lagi setelah selesai.*
4. Perubahan jumlah kursi, susunan pemain, tim, tingkat bot atau aturan membatalkan semua status Siap. Nama, volume dan preferensi tangan dominan hanya mengubah tampilan. Bot otomatis siap. **Mulai** menjelaskan penyebab jika masih terkunci, misalnya *Kursi 4 masih menunggu teman*.
5. Saat hitung mundur dimulai, kunci pengaturan dan keanggotaan. Batalkan hitung mundur jika ada manusia terputus sebelum kartu dibagikan. Kembali ke lobi sambil menahan kursinya.

## 3. Aturan Classic

### 3.1 Kartu dan persiapan

Gunakan satu tumpukan berisi **104 kartu**. Empat keluarga warna memiliki penanda bentuk tetap agar pemain dapat membedakan kartu tanpa bergantung pada warna.

| Keluarga | Penanda | Angka | Aksi berwarna | Total |
|---|---|---:|---:|---:|
| Koral | Matahari | 1–9, masing-masing dua | 2 Putar, 2 Lewat, 2 Tarik Dua | 24 |
| Biru | Ombak | 1–9, masing-masing dua | 2 Putar, 2 Lewat, 2 Tarik Dua | 24 |
| Mint | Daun | 1–9, masing-masing dua | 2 Putar, 2 Lewat, 2 Tarik Dua | 24 |
| Ungu | Bulan | 1–9, masing-masing dua | 2 Putar, 2 Lewat, 2 Tarik Dua | 24 |
| Netral | Bintang empat sisi | — | 4 Prisma dan 4 Badai | 8 |

Pilih pembagi pertama secara acak. Bagikan tujuh kartu per kursi secara tertutup. Ambil satu kartu angka sebagai pembuka, lalu acak kembali kartu aksi yang terlewati ke tumpukan ambil. Warna pembuka menjadi warna aktif. Jejak awal kosong. Permainan berjalan searah jarum jam mulai dari kursi aktif sesudah pembagi. Pada ronde berikutnya, pindahkan pembagi satu kursi searah jarum jam.

Saat empat pemain mulai, terdapat 28 kartu di tangan, satu kartu terbuka dan 75 kartu untuk diambil. Setiap kartu punya ID unik meskipun ada dua kartu dengan wajah sama.

### 3.2 Satu giliran

1. Pemain melihat kartu teratas, warna aktif, Jejak, arah putaran dan nama pemain berikutnya. Sorot kartu yang bisa dimainkan langsung. Tampilkan tanda khusus untuk kartu yang memerlukan Jejak.
2. Mainkan satu kartu dengan warna aktif, angka yang sama, atau simbol aksi yang sama dengan kartu teratas. Prisma dan Badai dimainkan menurut tabel aksi. Kartu angka dan kartu aksi memiliki jenis simbol yang berbeda.
3. Pemain juga boleh memilih **Ambil satu**. Jika kartu baru cocok, tawarkan **Mainkan** atau **Simpan**. Setelah mengambil, hanya kartu baru itu yang dapat dimainkan pada giliran tersebut. Jika kartu baru tidak cocok, giliran berpindah otomatis. Pengambilan akibat penalti langsung mengakhiri giliran penerima.
4. Saat memakai kartu netral, pemain memilih warna di dialog sebelum mengirim aksi final. **Batal** mengembalikan pemain ke tangan sebelumnya. Server memproses kartu dan warna dalam satu keputusan.
5. Perbarui meja, selesaikan efek dan pemeriksaan kartu terakhir, lalu pindahkan giliran. Animasi mengikuti keputusan permainan. Ketukan ganda hanya menghasilkan satu langkah.

### 3.3 Jejak warna

**Setiap kursi memiliki satu token Jejak per ronde.** Saat warna aktif berubah, tampilkan warna lama di samping tumpukan buang. Memainkan kartu dengan warna yang sama mempertahankan Jejak sebelumnya. Pemain yang punya token dapat menekan **Gunakan Jejak** untuk memainkan satu kartu angka berwarna Jejak, walau angkanya berbeda. Warna kartu itu menjadi aktif dan warna yang digantikan menjadi Jejak berikutnya.

- Contoh, kartu biru 6 menutup ungu 6. Warna aktif sekarang biru dan Jejak ungu. Naya dapat memakai token untuk menurunkan ungu 3. Kini warna aktif ungu dan Jejak biru.
- Token hanya terpakai setelah server menerima langkah sah. Utamakan langkah biasa jika kartu bisa dimainkan tanpa token. Pembatalan atau penolakan menjaga token tersedia. Jika koneksi putus sebelum konfirmasi tiba, ikuti status token pada server saat tersambung kembali.
- Jejak berlaku untuk giliran biasa sebelum mengambil kartu. Kartu aksi, penalti, interupsi dan kartu baru hasil ambil memakai aturan masing-masing. Status token tiap kursi terlihat semua pemain.

### 3.4 Kartu aksi

| Kartu | Efek di meja 3–4 pemain | Efek di meja 2 pemain |
|---|---|---|
| Putar | Balik arah, lalu lanjut ke tetangga dalam arah baru | Pemain yang menurunkan kartu mendapat giliran lagi |
| Lewat | Lewati pemain berikutnya | Pemain yang menurunkan kartu mendapat giliran lagi |
| Tarik Dua | Kursi berikut mengambil dua dan kehilangan giliran | Setelah lawan mengambil dua, giliran kembali ke pengirim |
| Prisma | Pilih salah satu dari empat warna. Giliran berjalan normal | Lawan bermain dengan warna pilihanmu |
| Badai | Pilih warna dan arahkan risiko ke kursi berikutnya. Selesaikan tantangan di bawah | Lawan menghadapi keputusan yang sama |

**Badai dan tantangan.** Badai mengancam empat kartu. Pemain boleh mengambil risiko memainkannya saat masih memiliki kartu angka berwarna aktif. Simpan fakta itu saat kartu dimainkan, sebelum mengganti warna. Penerima melihat pilihan **Ambil 4** atau **Tantang** selama delapan detik aktif.

| Keputusan | Perubahan tangan | Giliran berikutnya |
|---|---|---|
| Terima atau waktu habis | Penerima mengambil 4 | Sesudah penerima |
| Tantang berhasil karena pengirim masih memegang angka berwarna aktif lama | Pengirim mengambil 4 | Penerima tetap bermain |
| Tantang gagal | Penerima mengambil 6 | Sesudah penerima |

Warna pilihan Badai berlaku pada ketiga hasil. Server hanya mengumumkan keputusan dan jumlah kartu. Saat Badai menjadi kartu terakhir, tunggu keputusan tantangan sebelum menutup ronde. Kartu yang sekadar cocok lewat Jejak tidak menjadi bukti tantangan.

### 3.5 Peringatan satu kartu dan akhir ronde

- Saat memegang dua kartu, pemain dapat mengaktifkan **Terakhir!** sebelum menurunkan kartu. Tampilkan juga opsi **Mainkan + Terakhir!** pada pratinjau. Jika aksi diterima dan tersisa satu kartu, lencana muncul di kursinya. Reset pilihan saat aksi dibatalkan atau giliran berakhir.
- Jika lupa, buka waktu tanggapan tiga detik. Pemilik bisa menyusul panggilan atau pemain lain menekan **Tangkap**. Aksi sah pertama yang diterima menentukan hasil. Tertangkap berarti tambah dua kartu satu kali. Bila tak ada tanggapan, lanjutkan permainan. Bekukan timer giliran berikut sampai proses selesai.
- Di Lokal bergantian, gunakan layar publik tanpa isi tangan untuk tanggapan. Tombol **Tangkap** tersedia untuk meja. Bot memakai jeda reaksi yang sama dengan rentang keputusan levelnya. Lewati tanggapan jika perubahan kartu dipicu pertukaran otomatis.
- Urutan penyelesaian satu langkah adalah validasi, pindahkan kartu, perbarui warna dan Jejak, proses panggilan satu kartu, selesaikan efek atau utang kartu, lalu periksa pemenang. Pemain dengan tangan kosong pertama setelah efek selesai menang. Jika ada utang kartu, selesaikan dahulu. Hanya satu keputusan hasil per ronde.
- Bila tumpukan ambil habis, sisakan kartu teratas dan acak ulang sisanya. Simpan warna aktif dan Jejak terpisah. Jika kartu tetap kurang, bagikan sebanyak yang tersedia. Satu putaran penuh tanpa kartu yang bisa dimainkan atau diambil memicu hasil buntu. Tangan dengan nilai terkecil menang. Di Team Battle, bandingkan jumlah nilai kedua tangan tiap tim. Nilai terendah sama menghasilkan seri dan pembagian ulang tanpa poin.

## 4. Format pertandingan dan aturan meja

**Classic** menjadi aturan bawaan. **Main Cepat** dan **Championship** menentukan durasi. **Individu** dan **Team Battle** menentukan siapa yang menang. **House Rules** menyimpan perubahan pilihan host. Ringkasan lobi harus menunjukkan kombinasi yang benar-benar aktif.

| Pilihan | Ketentuan |
|---|---|
| Main Cepat | Satu ronde. Pemain atau tim yang menutup ronde menang. Target durasi awal 4–10 menit |
| Championship | Akumulasi nilai sampai 500. Usai setiap ronde tampilkan poin tambahan, total, lalu **Lanjut** untuk semua manusia |
| Team Battle | Tepat empat kursi. Kursi 1 dan 3 melawan 2 dan 4. Host bisa menukar susunan sebelum Siap agar dua manusia dapat melawan dua bot. Satu anggota habis kartu berarti tim menang |

Nilai kartu angka mengikuti angka tercetak. Putar, Lewat dan Tarik Dua bernilai 15 per kartu. Prisma dan Badai bernilai 30. Pemenang mendapat jumlah nilai kartu lawan setelah penalti. Dalam tim, hitung hanya dua tangan tim lawan. Contoh, sisa lawan berupa 8, 5, Putar dan Prisma memberi **58 poin**. Hasil seri buntu memberi nol poin.

### House Rules yang bisa dipilih host

Pada P0, pengganti otomatis selalu aktif untuk pertandingan online. Pada P1, host dapat mengubahnya bersama opsi lain di bawah ini.

| Pengaturan | Bawaan | Perilaku jika aktif |
|---|---|---|
| Timer giliran | Mati | Pilih 15, 20 atau 30 detik. Saat waktu habis, ambil satu lalu simpan. Jika sudah mengambil, simpan saja. Dialog pilihan warna yang belum dikonfirmasi dibatalkan |
| Stacking | Mati | Tumpuk Tarik Dua dengan Tarik Dua atau Badai dengan Badai. Tambahkan penalti ke pemain berikut. Maksimal empat kartu dalam satu rantai |
| Jump-in | Mati | Selama dua detik setelah kartu angka biasa, pemain lain dapat menyela dengan angka dan warna identik. Giliran berikut dihitung dari penyela |
| Tukar tangan | Mati | Angka 7 yang dimainkan dari tangan memberi opsi menukar seluruh tangan dengan satu kursi lain. Tampilkan konfirmasi dan hitungan kartu sebelum keputusan |
| Pengganti otomatis | Aktif online | Bot Normal melanjutkan kursi terputus setelah masa pemulihan awal |

**Benturan aturan.** Saat stacking aktif, tampilkan *Tantangan Badai dimatikan selama stacking* sebelum semua pemain Siap. Penerima punya delapan detik untuk menumpuk atau menerima seluruh utang. Jika menerima atau waktu habis, ia mengambil seluruh utang dan kehilangan giliran. Kartu keempat langsung memaksa pembayaran. Warna terakhir menentukan warna aktif. Bila pemain menghabiskan tangan di tengah rantai, kursi berikut langsung mengambil seluruh utang tanpa kesempatan membalas. Setelah itu tutup ronde dan hitung skor.

Jump-in hanya berlaku saat online atau solo. Pemain di satu HP memerlukan waktu untuk menyerahkan perangkat. Aksi Jejak, efek yang sedang diproses, kartu terakhir dan angka 7 dengan tukar tangan aktif menutup jendela interupsi. Maksimal satu penyela per giliran normal. Jalankan jendela interupsi setelah pemeriksaan pemenang dan sebelum membuka giliran reguler berikutnya. Jika beberapa pemain bereaksi, server menerima aksi sah pertama.

Tukar tangan hanya tersedia ketika pemilik masih memiliki kartu setelah menurunkan 7. Selesaikan pemeriksaan panggilan atas kartu yang diturunkan, lalu beri waktu konfirmasi selama delapan detik. Jika waktu habis, lanjutkan tanpa pertukaran. Perubahan jumlah kartu karena pertukaran tidak memerlukan panggilan baru. Di Team Battle, tukar tangan hanya dengan lawan.

## 5. Contoh satu putaran bersama dua bot

Meja empat kursi berurutan Farras → Naya → Bruno → Luna. Bruno dan Luna adalah bot. Classic aktif, arah awal searah jarum jam. Kartu pembuka koral 4.

| Langkah | Peristiwa di meja | Hal yang perlu terlihat |
|---|---|---|
| 1 | Farras memainkan biru 4 | Warna aktif biru, Jejak koral. Naya disorot |
| 2 | Naya memakai Jejak untuk koral 8 | Token Naya habis, Jejak menjadi biru |
| 3 | Bruno memainkan Putar koral | Panah berbalik. Giliran kembali ke Naya |
| 4 | Naya memainkan Tarik Dua koral | Farras mengambil dua dan dilewati. Luna mendapat giliran |
| 5 | Luna memainkan Badai dan memilih mint | Bruno menerima pilihan tantangan. Isi tangan Luna tetap privat |
| 6 | Bruno menantang. Saat memainkan Badai, Luna masih memegang koral 2 | Luna mengambil empat, Bruno bermain dengan warna mint |

Gunakan susunan tetap ini untuk tutorial dan tes integrasi. Di pertandingan biasa, server mengacak kartu setiap ronde.

## 6. Bot dan pengendalian kursi

### Tingkat kesulitan

| Tingkat | Strategi | Perkiraan waktu berpikir |
|---|---|---|
| Easy | Pilih acak dari langkah sah, kadang lupa panggilan terakhir | 1,2–2,0 detik |
| Normal | Dahulukan warna yang paling banyak dimiliki, simpan Jejak jika ada langkah biasa | 0,9–1,6 detik |
| Hard | Ingat warna yang sering dilewati lawan, perhatikan sisa kartu dan arah putaran | 0,7–1,4 detik |
| Expert | Bandingkan beberapa urutan tindakan berdasarkan informasi publik dan perkiraan respons, termasuk kepentingan rekan setim | 0,6–1,2 detik |

Setiap bot menerima tampilan privat kursinya sendiri serta riwayat publik. Keputusan tantangan Badai memakai perkiraan. Bot mengetahui hasil sebenarnya setelah keputusan. Terapkan validasi langkah yang sama untuk bot dan manusia. Online menjalankan bot di server, Solo dan Lokal menjalankannya di perangkat. Batasi satu keputusan tertunda per kursi dan fase. Batalkan saat fase berubah, jeda, atau kendali kembali ke pemilik.

### Putus koneksi dan kembali ke meja

| Kejadian | Perilaku |
|---|---|
| Lobi | Tahan kursi 30 detik, kosongkan status Siap. Jika habis, buka kembali kursi untuk teman. Serahkan host yang keluar kepada manusia tersambung dengan nomor kursi terkecil |
| Putus saat pertandingan | Tampilkan penanda pada kursi. Lanjutkan aksi pemain lain sampai ada keputusan yang membutuhkan kursi terputus. Bekukan keputusan tersebut beserta sisa waktunya sampai pemain pulih atau 30 detik sejak putus terlewati |
| Pemilik kembali dalam 30 detik | Verifikasi token sesi, kirim tampilan privat terbaru dan lanjutkan keputusan dengan sisa waktu. Tolak aksi dari koneksi lama |
| Lewat 30 detik, pengganti aktif | Ubah pengendali menjadi bot Normal sambil mempertahankan tangan, skor, tim, token Jejak dan utang kartu. Tandai **Bot menggantikan Naya** |
| Pemilik kembali setelah bot mengambil alih | Pemilik yang masih punya sesi sah mendapat kendali pada awal keputusan berikutnya. Tampilkan *Kamu kembali bermain setelah langkah bot ini*. Batalkan aksi bot yang belum mulai |
| Pengganti dimatikan | Jika masa pemulihan habis, batalkan pertandingan tanpa pemenang, tampilkan alasan dan kembalikan pemain tersambung ke lobi |
| Keluar dengan sengaja | Tampilkan konsekuensi sebelum keluar. Lepaskan token segera. Saat bermain, bot mengambil alih jika diizinkan, atau pertandingan berakhir tanpa pemenang |
| Seluruh manusia terputus | Bekukan meja. Bila semua masa pemulihan habis, tutup room dan hapus data privat. Hindari pertandingan bot yang berjalan tanpa pemain |

Pada pergantian ronde Championship, bot pengganti tetap bermain sampai pemilik kembali. Setelah hasil akhir, tawarkan kursi pengganti sebagai bot biasa untuk sesi selanjutnya. Pensiunkan token lama saat meja kembali ke lobi tanpa pemiliknya. Kode undangan hanya memberi akses ke kursi kosong di lobi.

## 7. Desain meja, kartu dan kontrol

### Identitas kartu

Gunakan tema **langit malam dan rasi bintang**. Meja biru tinta, tepi kartu terang, angka geometris tebal di dua sudut berlawanan, serta ilustrasi bentuk keluarga di tengah. Angka utama berada di bidang persegi bersudut membulat. Belakang kartu memakai pola rasi bintang simetris dan monogram CC. Prisma dan Badai memakai ikon berlainan yang terbaca saat kartunya bertumpuk.

- Setiap warna punya bentuk dan pola tepi sendiri. Warna aktif ditulis, misalnya **Biru · Ombak**. Jejak memakai bentuk kecil bergaris putus-putus dengan label tersendiri.
- Bagian tangan lawan cukup menampilkan maksimal lima punggung kartu dan angka jumlah sebenarnya. Gunakan punggung yang sama untuk semua kartu dalam satu meja. Aset wajah kartu dibuat orisinal dan diuji pada ukuran terkecil.
- Sorot kartu sah lewat garis tepi dan ikon. Naikkan kartu terpilih sedikit, tampilkan nama dan efek sebelum dimainkan. Saat pengurangan gerak aktif, gunakan pergantian keadaan langsung. Animasi ambil, buang dan balik arah dapat dilewati tanpa menunda giliran.

### Contoh tampilan HP potret

~~~text
Color Clash               Panduan   Jeda
               Bruno · Bot
                 5 kartu

Naya · 2                         Luna · 6
              ↻ ke Naya
          [ Ambil ] [ Biru 4 ]
             Jejak · Koral

             Giliran kamu
        [Jejak ×1]   [Terakhir!]

  [K8] [B3] [M4] [U1] [Putar] [Prisma]
         [ Mainkan koral 8 ]
~~~

Huruf pada sketsa menyingkat warna. Posisi pemain sendiri selalu di bawah, pemain lain mengikuti urutan kursi mengelilingi meja. Di empat kursi, lawan seberang ada di atas. Perubahan arah hanya membalik panah dan urutan giliran. Pada meja dua kursi, letakkan lawan di atas dan gunakan ruang samping untuk status efek.

| Perangkat | Interaksi |
|---|---|
| HP potret | Ketuk untuk memilih, lalu ketuk lagi atau tekan **Mainkan**. Geser horizontal untuk tangan panjang. Gerakan gulir membatalkan ketukan |
| HP mendatar | Tangan di bawah, aksi di sisi ibu jari. Pilihan warna berupa empat tombol besar dengan ikon dan label. Sediakan posisi tombol kiri atau kanan |
| Desktop | Klik kartu lalu konfirmasi. Panah kiri dan kanan berpindah kartu, Enter memilih atau mengonfirmasi, A mengambil, J memakai Jejak, T memanggil Terakhir, Esc menutup dialog |
| Lokal bergantian | Setelah setiap keputusan privat, sembunyikan isi tangan. Layar **Serahkan ke Naya** muncul dahulu. Pemilik menekan **Lihat kartuku** untuk membuka tangan dan memulai timer |

**Privasi saat oper HP.** Sebelum menyerahkan perangkat, hapus elemen kartu pribadi dari layar, urutan fokus dan pohon aksesibilitas. Terapkan juga saat tantangan, pertukaran, kembali dari latar belakang dan pergantian orientasi. Keputusan publik boleh dilihat bersama. Bot berjalan di balik layar publik. Waktu menyerahkan perangkat tidak mengurangi jatah langkah.

**Ukuran dan aksesibilitas.** Uji dari 320 × 568 hingga 430 × 932, kebalikannya saat mendatar, dan desktop 1366 × 768. Target sentuh utama minimal 48 × 48 piksel CSS. Jaga sudut kartu yang bisa dipilih minimal 44 piksel, gunakan gulir saat ruang habis. Sediakan fokus keyboard, nama kartu bagi pembaca layar, status giliran tekstual dan isyarat visual saat suara mati. Abaikan pintasan ketika pemain mengedit nama atau membuka dialog.

### Panduan, jeda dan hasil

- **Panduan** tersedia dari katalog, lobi dan meja. Babnya meliputi cara menang, contoh satu giliran, kartu aksi, Jejak, tantangan Badai, panggilan terakhir, tim, aturan pilihan dan pemulihan. Jelaskan aturan aktif dengan contoh dari meja saat itu memakai informasi publik.
- **Belajar** mengarahkan pemain melewati pilihan angka, penggunaan Jejak, aksi tarik, keputusan Badai dan penutupan ronde. Sediakan **Ulangi langkah** serta **Lewati**. Latihan terpisah dari skor pertandingan.
- Di Solo dan Lokal, panduan menjeda permainan. Online memperlihatkan bahwa jam berjalan sampai semua manusia tersambung menyetujui jeda. Bot otomatis menyetujui. Untuk lanjut, semua manusia aktif menekan **Lanjut**, lalu hitung mundur tiga detik. Saat gangguan koneksi gunakan aturan bagian 6.
- **Emote** dapat dikirim lewat lima pilihan tetap dengan jeda dua detik per kursi. Sediakan pilihan bisu per perangkat. Efek hilang setelah 1,5 detik. Riwayat publik mencatat langkah dan penalti tanpa nilai kartu yang ditarik.
- **Hasil** memuat pemenang, jumlah kartu tersisa, rincian nilai dan pencapaian seperti *Paling sering membalik arah*. Riwayat sesi menyimpan 10 hasil terakhir di memori. Setelah semua manusia memilih **Main lagi**, mulai pertandingan baru. Permintaan **Atur meja** membatalkan suara main lagi dan mengembalikan pemain ke lobi setelah konfirmasi bersama.

## 8. Arsitektur Duo Arcade

### Titik perubahan di repositori

Saat PRD ditulis, `src/shared/protocol.ts` memakai protokol 6. Room mengikat kursi ke `PlayerId` 1 atau 2 dan menyertakan keadaan Dapur dalam snapshot. Penyimpanan sesi di browser juga memeriksa kursi 1 dan 2 secara eksplisit. Dukungan empat orang memerlukan perubahan pada pembuatan room, join, pemulihan, validasi, tampilan dan pengiriman data.

| Lokasi | Tanggung jawab yang diusulkan |
|---|---|
| `src/shared/game-catalog.ts`, `src/platform/games.ts` | Daftarkan ID dan slug `color-clash`, judul, sampul, panduan serta kapasitas tiap game. Aktifkan setelah persyaratan P0 lolos |
| `src/games/color-clash/rules.ts` | Katalog 104 kartu, aturan tindakan, sasaran efek dan perhitungan nilai |
| `src/games/color-clash/sim.ts` | Mesin giliran murni dengan keputusan berurutan. Pakai waktu dan urutan acak yang dapat dikendalikan oleh tes |
| `src/games/color-clash/bot.ts` dan `view.ts` | Pilih tindakan dari informasi satu kursi, bentuk tampilan publik dan privat |
| `src/games/color-clash/index.ts`, `guide.ts`, `style.css` | Pemasangan modul, lobi, kartu DOM, input, oper HP, tutorial, hasil dan pembersihan saat keluar |
| `src/shared/protocol.ts`, `src/platform/session.ts`, `src/online/client.ts` | Kontrak sesi, konfigurasi, aksi, konfirmasi, pemulihan dan versi protokol untuk empat kursi |
| `server/game-server.ts`, `server/room.ts`, `server/games/color-clash.ts` | Penetapan kursi, keputusan resmi, bot, timer, proyeksi per penerima dan berakhirnya room |
| `server/game-selection.ts`, `src/platform/room-switch.ts`, `src/main.ts` | Periksa jumlah manusia, dukung perpindahan yang sah, arahkan undangan ke modul sesuai jawaban server |

**Kapasitas dan sesi.** Gunakan tipe kursi platform 1–4 dan batasi pada kapasitas game saat masuk. Pertahankan tipe internal dua atlet dan dua koki untuk simulasi lama. Pisahkan nomor kursi, identitas sesi, hak host dan jenis pengendali. Validasi kursi kosong, hak mengubah pengaturan dan ketersediaan semua pemain lewat server. Kode room enam karakter, tautan `?room=` dan QR memakai alur platform. Klien versi lama mendapat petunjuk muat ulang saat kontrak berubah.

**Ganti game.** Dari hasil atau lobi, izinkan pindah ke Dapur Ombak atau Smash Rush bila ada satu atau dua manusia dan semua setuju. Lepaskan bot ketika perpindahan berhasil. Jika manusia berada di kursi 1 dan 4, misalnya, petakan host ke P1 dan partner ke P2, lalu perbarui sesi masing-masing. Jika tiga atau empat manusia masih terhubung, jelaskan *Game tujuan mendukung dua orang. Kembali ke lobi untuk mengatur pemain.* Hindari memutus pemain secara otomatis. Jika pemuatan gagal, pulihkan meja asal beserta seluruh kursi. Dari game dua orang ke Color Clash, kedua pemain masuk di kursi 1 dan 2 dan bisa membuka dua kursi lagi.

### Informasi yang diterima setiap pihak

| Pihak | Data yang tersedia |
|---|---|
| Server | Susunan tumpukan, semua tangan, ID kartu, penilaian tantangan, sesi, giliran, bot dan batas waktu |
| Semua pemain | Kartu teratas, warna aktif, Jejak, arah, nama, jumlah kartu per kursi, token tersisa, pengendali, fase, utang, skor dan jam resmi |
| Pemilik kursi | Semua informasi publik, kartu sendiri, langkah yang tersedia, kartu yang baru diambil dan pilihan respons sendiri |
| Bot | Informasi yang sama dengan pemilik kursinya, ditambah riwayat aksi publik yang diizinkan oleh tingkat kesulitan |

Bangun pesan privat secara eksplisit dari data yang boleh diterima. Terapkan pada snapshot, konfirmasi, pesan galat, log, pemulihan dan hasil. Urutan kartu mendatang, isi tangan lawan dan fakta yang menentukan hasil tantangan tetap di server. Saat tukar tangan, ganti kedua tampilan privat dalam satu revisi. Dalam mode tim, kartu partner juga privat.

### Transaksi giliran

~~~text
Lobi → Siap → Pembagian → Giliran
Giliran → Ambil → Mainkan kartu baru / Simpan
Giliran → Main kartu → Panggilan terakhir bila perlu → Efek
Efek → Selesaikan respons → Cek hasil → Interupsi bila aktif → Giliran
Hasil ronde → Lanjut Championship / Hasil pertandingan
Hasil pertandingan → Main lagi / Atur meja / Ganti game / Keluar
~~~

- Klien mengirim niat yang memuat ID room, game, versi perpindahan, nomor ronde, ID keputusan dan ID aksi. Contoh tindakan meliputi main kartu dengan pilihan warna, ambil, simpan, tantang, tangkap dan konfirmasi tukar. Server menetapkan pelaku dari sesi.
- Server memeriksa pemilik kartu, fase, giliran, waktu, aturan aktif dan ID aksi sebelum mengubah keadaan. Pengiriman ulang ID yang sama mengembalikan keputusan awal. Aksi dari giliran kedaluwarsa menerima tampilan terbaru. Emote tidak membatalkan keputusan kartu.
- Server menetapkan waktu respons dan memutuskan aksi yang bersamaan. Terima aksi yang masuk sebelum batas waktu. Tepat pada batas, jalankan keputusan waktu habis satu kali. Saat jeda, simpan sisa durasi dan buat batas waktu baru setelah lanjut.
- Kirim pembaruan andal saat keputusan berubah. Klien menggambar sisa waktu dari jam resmi. Saat menyambung ulang, kirim satu tampilan lengkap khusus pemilik, abaikan revisi lama dan hindari memutar ulang animasi yang selesai.
- Gunakan frontend Vite di Vercel dan server Socket.IO di Railway yang sudah ada. Room aktif berada dalam memori satu proses. Jika proses dimulai ulang, arahkan pemain membuat room baru. Penyimpanan jangka panjang lintas perangkat berada di luar P0.

## 9. Tahapan pengerjaan

1. **Meja lokal lengkap.** Implementasikan paket kartu, aturan Classic, Jejak, satu bot Normal dan oper perangkat. Buktikan pembagian sampai hasil dan main lagi untuk dua, tiga dan empat kursi.
2. **Room empat kursi.** Perluas kontrak platform, uji masuk lewat kode dan QR, kursi 3–4, privasi, penggantian bot serta pemulihan. Uji ulang kedua game lama sebelum membuka kartu katalog baru.
3. **Rilis awal.** Finalisasi panduan interaktif, desain kartu dan meja HP, penjelasan efek, hasil serta uji perangkat fisik. Buka katalog setelah seluruh penerimaan P0 terpenuhi.
4. **Perluasan.** Tambah tingkat bot, Championship, Team Battle, House Rules, emote dan riwayat. Uji interaksi tiap opsi sebelum menawarkan preset gabungan. Kosmetik dan kartu hasil menyusul.

## 10. Kriteria penerimaan

| ID | Tahap | Skenario | Hasil wajib |
|---|---|---|---|
| CC01 | P0 | Buka katalog dan tautan langsung di HP | Judul, jumlah pemain, Mainkan dan Panduan dapat dijangkau. Belajar bisa diselesaikan |
| CC02 | P0 | Jalankan seluruh sembilan kombinasi di bagian 2 | Kursi, bot, hak host, pembagian dan pemenang sesuai konfigurasi |
| CC03 | P0 | Dua HP + dua bot selesai bermain, lalu ganti bot dengan dua teman | Empat manusia dapat main lagi memakai kode yang sama. Pemain kelima ditolak |
| CC04 | P0 | Dua orang mencoba kursi terakhir bersamaan | Hanya satu sesi memperoleh kursi. Perangkat lain melihat pesan penuh |
| CC05 | P0 | Hitung kartu setelah pembagian, penalti, pengacakan ulang dan hasil | Selalu 104 ID unik di seluruh zona. Empat pemain mulai dengan 75 kartu di tumpukan ambil |
| CC06 | P0 | Ambil satu lalu coba mainkan kartu lama | Hanya kartu baru yang cocok dapat dimainkan. Pengambilan kedua ditolak |
| CC07 | P0 | Ulangi contoh enam langkah di bagian 5 | Urutan, warna, Jejak, tantangan dan jumlah penalti cocok |
| CC08 | P0 | Uji Putar dan Lewat pada 2, 3 dan 4 kursi, termasuk kursi tengah ditutup | Urutan benar dan kursi tertutup selalu dilewati |
| CC09 | P0 | Coba Jejak saat kosong, batalkan, mainkan kartu biasa, lalu gunakan Jejak dua kali | Token hanya berkurang satu kali pada pemakaian sah |
| CC10 | P0 | Terima Badai, tantang benar, tantang salah, dan uji Badai sebagai kartu terakhir | Penerima, jumlah kartu dan pemenang sesuai urutan keputusan |
| CC11 | P0 | Dua pemain menekan Tangkap bersamaan dengan panggilan pemilik | Hanya keputusan pertama berlaku. Maksimal satu penalti |
| CC12 | P0 | Periksa pesan P1–P4 setelah ambil, keluar, tantangan dan pemulihan | Tiap penerima hanya memperoleh tangan sendiri. Kartu tersembunyi tidak muncul dalam payload publik |
| CC13 | P0 | Putuskan P3 saat memilih warna dan P4 saat menanggapi Badai | Pemulihan dalam 30 detik mengembalikan kursi dan waktu yang tepat. Setelah tenggat bot mengambil alih sesuai setelan |
| CC14 | P0 | Pemilik kembali saat bot sedang memutuskan aksi | Tidak ada dua aksi untuk keputusan yang sama. Pengguna memperoleh kendali pada batas keputusan |
| CC15 | P0 | Oper HP, buka aplikasi lain, putar layar, lalu kembali | Tangan lama tertutup sampai pemilik berikutnya membuka layar. Timer privat baru berjalan setelah dibuka |
| CC16 | P0 | Ulangi aksi dan kirim paket lama setelah main lagi atau ganti game | Satu perubahan tangan, satu pengumuman dan satu pembaruan skor |
| CC17 | P0 | Pindah dari empat kursi dengan dua bot, lalu coba dengan empat manusia | Dua manusia bisa pindah dengan kode sama. Empat manusia tetap di meja dan mendapat alasan kapasitas |
| CC18 | P0 | Tumpukan ambil habis saat penerima perlu empat kartu | Pertahankan kartu atas, warna aktif, Jejak dan utang. Kasus buntu berakhir menurut bagian 3 |
| CC19 | P1 | Main tim dengan dua manusia melawan dua bot, lalu tim campuran | Posisi partner konsisten, kartu privat, skor hanya menghitung lawan |
| CC20 | P1 | Championship dari 450 poin mendapat 58, lalu hasil dikirim ulang | Hasil akhir 508 dan satu kemenangan. Main lagi memulai skor baru |
| CC21 | P1 | Tumpuk dua Tarik Dua lalu coba balas Badai | Badai ditolak untuk rantai itu. Penerima mengambil empat bila tidak menumpuk lagi |
| CC22 | P1 | Uji dua interupsi bersamaan, tukar tangan pada kartu terakhir dan timer saat memilih warna | Satu penyela, tanpa pertukaran setelah tangan kosong, satu keputusan saat timer habis |
| CC23 | P1 | Jalankan empat tingkat bot dengan kartu tersembunyi lawan yang berbeda tetapi informasi publik sama | Dengan acak uji yang sama, keputusan bot tidak dipengaruhi kartu tersembunyi |
| CC24 | P2 | Unduh kartu hasil dan periksa isinya | Gambar terbaca, memuat hasil publik serta pilihan nama, bebas kode room dan data privat |

### Target uji dan syarat rilis

- Uji lima kelompok baru. Target empat kelompok membuat meja dua manusia + dua bot dan menyelesaikan giliran pertama dalam satu menit tanpa bantuan. Ulangi dengan empat perangkat manusia.
- Uji minimal 100 ronde otomatis per jumlah kursi. Periksa jumlah kartu, satu pengendali per kursi, penyelesaian efek, kasus buntu dan urutan hasil. Gunakan batas langkah uji untuk menandai simulasi yang perlu ditinjau.
- Uji Chrome Android, Safari iOS dan laptop. Cakup 20 kartu di tangan, pembesaran teks, penyamaran nama, mode senyap dan perangkat yang kehilangan koneksi saat keputusan aktif.
- Uji empat klien pada waktu bolak-balik jaringan 100 dan 200 ms dengan simulasi putus sementara. Target konfirmasi persentil ke-95 di bawah 350 ms pada 100 ms dan nol perbedaan hasil akhir.
- Jalankan `npm test`, `npm run build` dan `npm run build:server` pada tahap implementasi. Tahan rilis bila ada kebocoran tangan, giliran ganda, meja macet, kursi salah pulih, atau regresi Dapur Ombak dan Smash Rush.
