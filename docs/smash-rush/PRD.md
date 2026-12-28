# Smash Rush — Badminton arcade 1v1

**PRD v1.0 · 28 Desember 2026 · Usulan untuk ditinjau sebelum implementasi**

[Pembaruan v2.0 · Ultimate Edition](PRD-v2.md) · [Platform Duo Arcade](../platform/PRD.md) · [Acuan kontrol dan koneksi proyek](../online-mobile/PRD.md)

> Raka mundur mengantisipasi smash. Naya melompat, lalu menjatuhkan kok tipis di dekat net. Raka menjatuhkan diri dan berhasil mengangkat kok. Naya punya satu kesempatan untuk menutup reli sebelum Raka bangkit.

**Janji permainan.** Pemain baru bisa mengembalikan kok dengan satu tombol. Pemain yang mulai mahir bisa mengecoh lawan lewat posisi, pilihan pukulan dan waktu kontak. Satu lapangan terlihat utuh dari samping sehingga kedua pemain selalu bisa membaca gerakan satu sama lain.

Semua angka kecepatan, stamina, waktu dan ukuran di bawah adalah nilai awal prototipe. Uji bersama pasangan pemula dan pemain yang sering bermain sebelum menetapkan keseimbangan final.

## 1. Cakupan dan pengalaman pertama

| Tahap | Isi |
|---|---|
| **P0 · Rilis utama** | Classic satu gim atau Best of 3, Satu Poin, Latihan dengan bot, satu lapangan Indoor Stadium, dua karakter kosmetik, empat pukulan, lompat, diving save, stamina, Perfect, lokal dan online, panduan, hasil dan rematch |
| **P1 · Setelah reli terasa enak** | Chaos dengan enam Ultimate, efek arena, pilihan bot, tantangan berdua, kartu hasil PNG dan emote |
| **P2 · Setelah ada data uji** | Mode kompetitif dengan peringkat bila tersedia identitas dan penyimpanan yang memadai, turnamen lintas game, replay reli terbaik |

**Batas P0.** Dua pemain manusia atau satu manusia melawan bot latihan. Tidak ada ganda, penonton, pencarian lawan acak, inventaris berbayar atau kebutuhan akun. Nama kerja **Smash Rush**, ID tetap `smash-rush`. Gunakan karakter dan ilustrasi asli.

### Dari beranda ke reli pertama

1. Pilih **Smash Rush** di Duo Arcade. Lihat contoh singkat **Lob ke belakang, Drop ke depan, Smash saat kok tinggi**. Pilih **Main Lokal**, **Main Online** atau **Latihan**.
2. Lobi menampilkan nama, sisi lapangan, karakter, kontrol aktif, target skor, format dan tombol **Coba kontrol**. Default Classic, satu gim sampai 7, Indoor Stadium. Kedua karakter memiliki statistik sama.
3. Pemain baru dapat mencoba servis dan satu pengembalian lewat contoh lokal yang bisa dilewati. Di room, latihan hanya memengaruhi kursi sendiri. Kembali ke lobi sebelum Siap. Tidak ada tutorial yang menahan lawan setelah hitung mundur.
4. Saat kedua pemain Siap dan layar sesuai, tampilkan **3, 2, 1**. Sorot pemain servis dan tombol yang bisa dipakai. Arahkan karakter otomatis menghadap net.
5. Setelah setiap reli, tunjukkan titik jatuh, penerima poin dan alasan singkat, misalnya **Naya +1 · Kok jatuh di sisi Raka**. Pertahankan lapangan di layar. Setelah hasil akhir, pilih **Main lagi**, **Ganti game** atau **Ke beranda**.

### Contoh reli yang ingin dicapai

| Waktu contoh | Aksi | Keputusan lawan |
|---|---|---|
| 0,0 dtk | P1 servis panjang dengan Lob | P2 mundur mendekati garis belakang |
| 1,2 dtk | P2 memukul Lob tinggi | P1 bisa mengambil posisi dan melompat |
| 2,4 dtk | P1 melompat lalu memilih Drop | P2 yang menunggu di belakang harus maju |
| 3,2 dtk | P2 melakukan diving save | Kok naik, P2 butuh waktu untuk berdiri |
| 4,2 dtk | P1 melakukan Smash ke ruang kosong | P2 berusaha menjangkau atau kehilangan poin |

Gunakan contoh ini untuk menguji taktik. Pemain bertahan harus bisa mematahkan pola tersebut.

## 2. Aturan pertandingan

| Mode | Kondisi menang | Perkiraan durasi |
|---|---|---|
| Classic · satu gim | Capai 7 dengan selisih 2, batas mutlak 10 | 2–4 menit |
| Classic · Best of 3 | Menang dua gim memakai aturan Classic | 4–10 menit |
| Satu Poin | Menangkan satu reli. Format selalu satu gim | 10–30 detik termasuk persiapan |
| Latihan | Tantangan atau reli tanpa akhir. Pemain bebas mengulang | Bebas |

Durasi adalah perkiraan, tanpa penghitung waktu yang memotong reli. Skor 7–5 selesai, 7–6 lanjut, 8–6 selesai, 9–9 berarti poin berikutnya menang 10–9. Skor tidak bisa seri di hasil akhir. Pemenang setiap reli mendapat satu poin dan servis berikutnya. Best of 3 berhenti pada 2–0 atau 2–1.

### Servis dan pergantian gim

- Pilih servis pertama dari undian simulasi yang sama di kedua layar. Ganti pemegang servis awal pada gim berikut dan saat rematch. P1 tetap di kiri dan P2 di kanan sepanjang sesi agar posisi tangan lokal tidak bertukar.
- Setiap servis dimulai dari titik tetap, pemain servis 40% dan penerima 50% dari net menuju garis belakang masing-masing. Keduanya diam hingga kok dilepas. **Pukul** mengirim servis pendek, **Lob** servis panjang. Dalam 5 detik aktif tanpa input, lakukan servis pendek otomatis dengan peringatan pada dua detik terakhir.
- Di lapangan tampak samping, servis cukup melintasi net dan jatuh di sisi lawan bila dibiarkan. Smash, Drop dan diving dinonaktifkan saat servis.
- Setelah poin, hentikan input selama 1,2 detik dan tampilkan jejak jatuh. Kembalikan posisi, kosongkan aksi antre dan pulihkan stamina penuh. Saat berganti gim tampilkan skor seri, lalu tunggu **Lanjut** dari kedua pemain. Rematch memulai seri baru.

### Kapan mendapat poin

| Peristiwa | Putusan |
|---|---|
| Kok jatuh di lantai dalam lapangan, termasuk tepat di garis belakang | Pemain di sisi seberang mendapat poin |
| Kok jatuh melewati garis belakang | Lawan pemukul terakhir mendapat poin |
| Kok menyentuh pita atau badan net saat melintas | Lawan pemukul terakhir mendapat poin segera. Tidak ada pantulan acak |
| Ayunan meleset | Reli masih berjalan sampai terjadi kontak sah, net atau lantai |
| Pemukul mencoba memukul dua kali sebelum lawan menyentuh kok | Tolak kontak kedua. Jangan menciptakan poin tambahan |
| Koneksi hilang, tab tersembunyi atau HP diputar | Bekukan waktu, posisi, servis dan skor. Tidak ada poin dari jeda |

Kok boleh dipukul hanya di sisi sendiri setelah melewati net. Pemain boleh membiarkan kok panjang jatuh keluar. Hitung panjang reli dari jumlah kontak sah termasuk servis, tanpa menghitung ayunan kosong. Satu reli hanya boleh menghasilkan satu keputusan final.

<a id="kontrol"></a>
## 3. Kontrol desktop dan HP

### Pemetaan dasar

| Aksi | P1 lokal | P2 lokal | Sentuh |
|---|---|---|---|
| Kiri / kanan | A / D | ← / → | Geser joystick horizontal sesuai arah layar |
| Lompat | W | ↑ | Dorong joystick ke atas, termasuk diagonal |
| Diving save | S | ↓ | Dorong ke bawah. Arah otomatis menuju kok di sisi sendiri |
| Pukul / servis pendek | E | K | Tombol besar **Pukul** |
| Lob / servis panjang | Q | L | **Lob** |
| Drop | R | O | **Drop** |
| Smash | F | J | **Smash** |
| Jeda / lanjut | Esc | Esc | Tombol jeda di HUD |

Di Online dan Latihan, salah satu kelompok tombol keyboard menggerakkan kursi sendiri. Dua binding untuk aksi yang sama pada tick yang sama hanya menghasilkan satu aksi. Matikan input pertandingan saat fokus berada di isian nama, panduan atau dialog. Abaikan pengulangan otomatis tombol untuk semua aksi sekali tekan.

### Susunan mendatar

~~~text
  Naya  ▰▰▰▰        5  ·  6        ▰▰▰▱  Raka     Ⅱ
                   Reli 8
               · · ○
          P1           ║                P2
  ━━━━━━━━━━━━━━━━━━━━━╩━━━━━━━━━━━━━━━━━━━━━━━━━━━
          Lob   Smash              Smash   Lob
   ( ◉ )  Drop  Pukul              Pukul  Drop  ( ◉ )
~~~

- **Lokal di satu HP** memakai dua joystick di sudut luar dan kelompok empat tombol di sebelah dalam masing-masing. Masing-masing pemain cukup satu jari untuk bergerak atau melompat dan satu untuk memukul. Tidak ada kombinasi wajib tiga jari per pemain. Label P1/P2 dan pola jersey membedakan sisi.
- **Online dan Latihan** memakai satu joystick kiri dan kelompok tombol kanan, termasuk saat menjadi P2. Sediakan opsi tangan kiri untuk menukar posisi panel pribadi. Arah gerak tetap sama dengan arah layar.
- Ukuran minimum sasaran 44 × 44 piksel CSS dengan jarak minimal 4 piksel. Pada 568 × 280 sisihkan setidaknya 92 piksel untuk dua baris tombol. Perkecil dekorasi dan panel statistik dahulu. Jika area aman tidak mencukupi, jeda dan beri pilihan layar penuh atau rotasi. Jangan menimpa garis lapangan atau kok dengan tombol.
- Joystick aktif setelah 20% simpangan. Komponen horizontal tetap dibaca saat lompat diagonal. Lompat atau diving terpicu sekali ketika sumbu vertikal melewati 65% dan dapat dipicu kembali setelah kembali ke bawah 35% simpangan vertikal. Menahan atas tidak membuat karakter melompat terus.
- Kunci pointer ke kontrol awal sampai dilepas. Melintasi sisi lain tidak memindahkan kontrol. Saat `pointercancel`, kehilangan fokus, rotasi atau jeda, hapus semua input tertahan. Setelah lanjut, butuh sentuhan baru. Uji empat jari serentak di perangkat fisik.
- Pilihan **Otomatis / Sentuh / Keyboard** tersedia di lobi dan jeda. Jika platform sudah memilih Sentuh, gunakan sejak layar pertama. Sediakan pratinjau tombol yang menyala saat disentuh sebelum pertandingan.

## 4. Gerak, pukulan dan ketepatan waktu

### Model lapangan untuk prototipe

Gunakan koordinat dunia, terlepas dari resolusi layar. Lapangan selebar 12 unit dengan net pada x = 0, garis belakang pada −6 dan +6, lantai y = 0 dan pita net y = 1,55. Sediakan ruang visual untuk kok keluar dan puncak lob. Kamera tetap memperlihatkan kedua garis belakang. Bila kok melampaui batas atas tampilan, tunjukkan posisi dengan indikator di tepi atas.

| Parameter | Nilai uji awal |
|---|---|
| Posisi pusat pemain | 0,35–5,95 unit dari net pada sisi masing-masing |
| Kecepatan dan akselerasi | Maksimum 4,8 unit/detik, mencapai kecepatan penuh dalam 0,15 detik |
| Lompat | Tambahan tinggi 0,95 unit, total 0,65 detik di udara, tanpa lompat ganda |
| Jangkauan raket biasa | Selisih horizontal ≤ 0,95 unit, tinggi 0,3–2,15 unit di atas kaki |
| Diving | Bergerak hingga 1,45 unit dalam 0,25 detik, jangkauan rendah 0,10–1,10 unit di atas lantai, pemulihan 0,45 detik |
| Pemulihan ayunan biasa / smash | 0,18 / 0,32 detik, berlaku juga saat meleset |

Karakter otomatis berbalik ke arah net. Animasi menjangkau belakang boleh dipakai dalam radius raket. Tidak ada gerak menembus net. Gerakan di udara mempertahankan kecepatan saat lepas landas dengan koreksi horizontal terbatas. Input horizontal berlawanan bersamaan bernilai netral.

### Pilihan pukulan

Jarak target dihitung dari net ke arah garis belakang lawan. Bantuan arah otomatis membuat empat tombol bisa dipakai tanpa membidik dengan jari tambahan.

| Pukulan | Syarat dan sasaran normal | Konsekuensi |
|---|---|---|
| **Pukul** | Kontak biasa. Target 3,4 unit, lintasan sedang | Aman untuk pemula. Memberi lawan waktu mengambil posisi |
| **Lob** | Kontak biasa. Target 5,45 unit, puncak tinggi | Memaksa lawan mundur dan memberi waktu pulih. Bisa disambut smash |
| **Drop** | Tinggi kontak ≥ 1,15. Target 0,95 unit, sedikit di atas net | Menghukum lawan yang bertahan di belakang. Kok terlalu rendah menjadi Pukul |
| **Smash** | Tinggi kontak ≥ 1,95, cukup stamina dan ada lintasan menukik yang melewati net. Target 3,8 unit | Cepat, pemulihan lebih lama. Jika syarat gagal menjadi Pukul biasa dengan alasan singkat |
| **Diving save** | Di tanah, kok di sisi sendiri dan rendah. Satu upaya kontak otomatis selama meluncur | Berhasil menghasilkan lob defensif ke 3,0 unit. Gagal tetap harus bangkit |

**Umpan balik waktu kontak.** Saat kok mendekat, cincin kecil di raket menyempit. Ketuk saat menyala untuk Perfect. Tetap tampilkan kok asli paling terang. Pemain boleh mematikan cincin tanpa mengubah perhitungan.

1. Simulasi berjalan 60 tick/detik. Saat tombol ditekan, cari kontak sah sekarang atau dalam 6 tick berikutnya. Simpan maksimal satu ayunan per pemain. Ketukan berulang selama antrean atau pemulihan diabaikan. Ketika dua aksi tiba bersamaan gunakan urutan tetap Smash, Drop, Lob, Pukul. Diving yang sudah aktif menolak ayunan biasa.
2. Pukul pada tick pertama yang memenuhi jangkauan. **Perfect** jika pada tick tekan kok sudah dalam jangkauan dan berjarak horizontal ≤ 0,30 unit dari pemain. **Good** untuk kontak sah lain. **Miss** setelah jendela habis. Servis, diving dan fallback ke Pukul tidak menghasilkan Perfect.
3. Perfect memperpendek waktu terbang 10% untuk Pukul dan Smash, menambah kedalaman Lob hingga 5,75 unit atau mendekatkan Drop hingga 0,70 unit. Tidak menambah skor atau menembus pertahanan otomatis.
4. Untuk membuat garis belakang relevan, Lob Good yang mengenai kok di ujung jangkauan horizontal lebih dari 0,85 unit menjadi terlalu panjang dengan target 6,20 unit. Tampilkan **Terlalu jauh** pada kontak dan tanda garis saat jatuh. Pemain lawan tetap boleh memukul sebelum kok jatuh.

### Stamina

| Aksi | Biaya awal | Bila kurang |
|---|---|---|
| Gerak biasa, Pukul, Lob, Drop | 0 | Selalu tersedia jika syarat posisi terpenuhi |
| Lompat | 10 | Tetap di tanah |
| Smash sah | 30 | Gunakan Pukul, tampilkan **Stamina rendah** |
| Diving | 35 | Tetap bergerak biasa tanpa meluncur |

Kapasitas 100 per pemain. Pulihkan 15 per detik setelah 0,75 detik tanpa pengeluaran, berhenti saat jeda dan batasi ke 100. Biaya lompat dan diving dibayar saat gerak dimulai. Smash dibayar saat kontak sah saja. Lompat lalu smash menghabiskan 40. Pulihkan penuh sebelum servis berikutnya. Jika stamina hampir selalu penuh atau selalu habis pada reli pendek, sesuaikan sebelum menambah kemampuan baru.

### Lintasan dan keputusan pada batas

- Hitung lintasan dari posisi kontak ke sasaran, dengan kecepatan horizontal yang berkurang dan ketinggian parabola. Nilai awal waktu terbang dari tengah lapangan adalah 0,85 detik untuk Pukul, 1,35 untuk Lob, 0,75 untuk Drop dan 0,48 untuk Smash. Sesuaikan dengan jarak. Waktu terbang serangan ke lantai minimal 0,40 detik agar masih bisa dibaca.
- Untuk servis dan pukulan berbantuan, hitung lintasan yang melewati pita dengan jarak aman. Smash yang tak punya sudut menukik aman berubah menjadi Pukul. Jika lintasan aktual mengenai net, gunakan aturan net. Jangan mengubah sasaran setelah kontak untuk mengejar lawan.
- Dalam satu langkah, periksa sepanjang lintasan dari posisi lama ke baru agar kok cepat tidak melewati raket atau net di antara dua tick. Proses kejadian paling awal. Jika waktunya persis sama, net lebih dahulu, lalu lantai, lalu raket. Titik acuan adalah pusat kok. Setelah poin terkunci, abaikan kontak lain untuk reli tersebut.
- Gunakan satu implementasi simulasi untuk lokal, bot, tes dan server. Phaser menggambar posisi dan animasi. Kecepatan layar 30, 60 atau 120 Hz tidak mengubah hasil dari rangkaian input yang sama.

## 5. Latihan, panduan dan presentasi

### Latihan P0

| Pilihan | Perilaku | Tujuan dan cara mengulang |
|---|---|---|
| **Belajar servis** | Kok kembali ke tangan setelah jatuh, sasaran pendek dan panjang bergantian | Tepat 4 dari 5 servis. Ulangi tanpa keluar arena |
| **Jaga reli** | Bot mengembalikan kok ke area tengah selama terjangkau | Capai 8 kontak beruntun. Tampilkan rekor sesi dan mulai lagi saat jatuh |
| **Lompat dan smash** | Bot mengirim lob teratur. Tampilkan penanda posisi dan waktu lompat | Masukkan 3 smash sah dari 5 umpan. Perlihatkan penyebab kegagalan |
| **Main bebas** | Bot bergantian Pukul dan Lob, mulai lagi setiap poin | Tampilkan skor latihan dan tombol ulang serta kembali |

Bot P0 membaca lintasan setelah jeda reaksi awal 250 ms, berjalan maksimum 80% kecepatan manusia dan tunduk pada jangkauan serta pemulihan yang sama. Ia tidak membaca tombol berikutnya atau berpindah instan. Pada latihan umpan, pelontar boleh mengatur ulang posisi kok di antara percobaan. Tidak perlu server. Dari lobi online gunakan alur latihan platform dan kembalikan pemain ke kursi semula.

### Buku panduan dan tampilan

- **Mulai** menjelaskan skor, garis masuk, servis berikutnya dan contoh satu reli. **Kontrol** menampilkan perangkat aktif serta cara memunculkan joystick. **Pukulan** memperlihatkan empat busur berbeda dan kapan memakai masing-masing. **Strategi** menjelaskan stamina, diving dan Perfect. **Mabar** memuat jeda, kode, pemulihan serta ganti game.
- Dua karakter chibi dengan siluet berbeda, kostum kontras, pose siap, lari, lompat, empat ayunan, terjun, bangkit, menang dan kalah. Raket mencapai posisi kontak saat bunyi pukulan. Efek jejak singkat mengikuti arah kok. Penonton dan dekorasi lapangan tidak menghalangi siluet.
- HUD menunjukkan nama, skor gim, penanda kemenangan seri, ikon servis, stamina, panjang reli dan jeda. Umumkan **Poin penentu** hanya bila poin berikut dapat menutup gim. Tampilkan **Match point** saat juga bisa menutup seri. Jangan menutupi area di atas net dengan teks panjang.
- Bedakan bunyi raket, smash, net dan poin. Suara mengikuti setelan platform. Mode pengurangan gerak menonaktifkan getaran layar dan kilatan dekoratif. Tetap sediakan tanda visual selain warna dan bunyi.
- Hasil memuat pemenang, skor tiap gim, reli terpanjang, jumlah smash yang langsung menghasilkan poin, diving berhasil dan Perfect per pemain. Hitung dari peristiwa resmi. Sorot satu momen, misalnya **Reli terpanjang 14 pukulan**. Jangan menghitung ulang ketika snapshot diterima ulang.

## 6. Online dan struktur teknis

Ikuti [kontrak room bersama](../platform/PRD.md). Satu seat mengendalikan satu atlet. Server memegang waktu, skor dan keputusan kontak. Klien mengirim arah dan niat aksi. Tampilan boleh mengawali animasi ayunan segera, lalu mengikuti keputusan resmi untuk kok, stamina dan poin.

| Bagian usulan | Tanggung jawab |
|---|---|
| `src/games/smash-rush/sim/` | Aturan, model keadaan, gerak, lintasan, kontak, stamina, skor dan seri tanpa impor DOM atau Phaser |
| `src/games/smash-rush/practice/` | Bot dan skenario latihan memakai input simulasi yang sama |
| `src/games/smash-rush/view/` | Scene Phaser, karakter, lapangan, HUD dan bunyi |
| `src/games/smash-rush/controls/` | Keyboard, joystick, tombol dan pembersihan pointer per kursi |
| `src/games/smash-rush/index.ts` | Pemasangan modul, konfigurasi, panduan, hasil dan pelepasan |
| `server/games/smash-rush.ts` | Validasi aturan dan input, simulasi resmi, snapshot dan hasil |

**Keadaan minimum.** Simpan mode, format, servis awal, gim, skor tiap gim, nomor reli, tick, sisi servis, status pemain, posisi dan kecepatan kok, pemukul terakhir, stamina, aksi tertunda, pemulihan, hasil dan statistik. Fase dalam pertandingan mengikuti urutan persiapan servis → reli → keputusan poin → servis berikut atau akhir gim → hasil seri. Jeda membekukan fase aktif.

**Sinkronisasi.** Gunakan langkah tetap 60 Hz dan target snapshot gerak 20 Hz. Kirim poin, fase, jeda dan hasil secara andal. Tandai aksi dengan kursi dari sesi, game, nomor perpindahan, ronde, generasi, nomor reli dan ID aksi. Abaikan duplikat atau paket dari reli lama. Hentikan gerak setelah 300 ms tanpa pembaruan. Klien tidak boleh mengirim hasil kontak atau jumlah stamina.

**Keadilan timing.** P0 memakai tick penerimaan server dan jendela antrean bersama, tanpa memundurkan poin yang sudah sah. Tampilkan bantuan ketuk sedikit lebih awal berdasarkan waktu jaringan terukur. Uji kontak dari dua jaringan bergantian. Jika terdapat selisih keberhasilan yang besar, evaluasi toleransi timing sebelum memperkenalkan peringkat.

**Pemulihan.** Saat terputus, hentikan reli dan tahan kursi selama 30 detik. Buang input tertahan, pertahankan posisi kok, sisa servis dan stamina. Setelah terhubung, terima snapshot penuh dan minta kedua pemain melanjutkan. Hitung mundur tiga detik sebelum simulasi bergerak lagi. Setelah masa tunggu habis, akhiri pertandingan tanpa mencatat kemenangan. Sediakan kembali ke katalog atau buat room baru.

## 7. Pengembangan lanjutan

**Chaos** bersifat opsional dan selalu dimatikan di Classic. Isi meter melalui pengembalian sah, tambah bonus kecil saat Perfect. Usulan awal 15 per pengembalian dan tambahan 5 untuk Perfect, maksimum 100. Bawa meter antarreli dalam satu gim, kosongkan saat berganti gim. Maksimal satu aktivasi per pemain per reli. Sediakan tombol terpisah yang dapat diketuk sebelum pukulan. Tampilkan efek aktif di kedua layar dan batalkan efek tersisa saat poin berakhir.

| Ultimate | Efek usulan | Cara menghadapi |
|---|---|---|
| Fire Smash | Smash berikutnya lebih cepat 15%, tetap patuhi batas waktu terbang | Ikon api muncul sebelum ayunan. Ambil posisi lebih awal |
| Frozen Shot | Saat lawan mengembalikan pukulan ini, kecepatan larinya turun 15% selama 0,8 detik | Kembalikan Lob agar punya waktu pulih |
| Thunder Dash | Langkah cepat 1,2 unit sesuai arah aktif, tanpa kontak otomatis | Arahkan pengembalian ke sisi yang ditinggalkan |
| Ghost Shuttle | Satu bayangan kok selama 0,35 detik. Kok asli selalu bergaris tegas | Ikuti garis tegas dan bayangan lantai |
| Tornado Shot | Pukulan membentuk lengkungan vertikal kedua dengan pratinjau jejak | Tunggu fase turun sebelum memukul |
| Perfect Guard | Perluas jangkauan horizontal 0,25 unit pada satu ayunan berikutnya | Gunakan Drop atau Lob untuk menarik lawan keluar posisi |

**Arena.** Indoor Stadium tetap netral. Sunset Beach mengubah angin antarservis dengan panah peringatan. Frozen Arena memperpanjang pengereman. Sakura Garden dan Neon Rooftop menawarkan variasi visual. Volcano Court menandai satu area panas yang memperlambat pemulihan stamina sementara. Batasi satu pengubah arena per gim. Classic hanya memakai visual dengan fisika standar.

**Tantangan berdua.** Sebelum Siap, tawarkan tantangan ringan seperti memilih camilan atau lagu berikutnya. Kedua pihak harus menyetujui, boleh menolak tanpa penalti, dan dapat melewati hasil tantangan. Tidak memengaruhi skor. Tambahkan pilihan bot Santai, Normal dan Sulit setelah data latihan tersedia.

## 8. Rencana pengerjaan dan validasi

1. **Prototipe reli.** Lapangan sederhana, dua pemain keyboard, servis, lintasan, empat pukulan dan aturan poin. Buktikan lob, drop dan smash masing-masing punya jawaban sebelum menambah efek.
2. **Satu sesi lengkap.** Tambahkan stamina, lompat, diving, dua panel sentuh, Classic, seri, Satu Poin, bot, panduan dan hasil. Uji dengan satu HP tanpa koneksi server.
3. **Integrasi platform.** Sambungkan lobi dan pergantian game, jalankan simulasi yang sama di server, uji pemulihan di tengah reli dan dua perangkat berbeda.
4. **Penyelesaian P0.** Finalisasi gambar, animasi, bunyi, aksesibilitas, pengurangan efek, pengujian performa dan penyesuaian keseimbangan. Chaos hanya dimulai setelah P0 diterima.

### Kriteria penerimaan

| ID | Skenario | Hasil wajib |
|---|---|---|
| SR01 | Dua pemain baru mulai dari katalog | Dapat servis dengan Pukul, memahami penerima poin, dan memilih main lagi tanpa membuka pengaturan lanjutan |
| SR02 | Coba kedua servis, diam selama lima detik dan jeda di detik keempat | Kok sah, servis otomatis hanya sekali, waktu jeda tidak dihitung |
| SR03 | Uji 7–5, 7–6, 8–6, 9–9 dan 10–9 | Gim berakhir hanya pada kondisi yang tepat. Tidak ada skor melewati 10 |
| SR04 | Uji Best of 3 pada 2–0 dan 2–1, lalu Satu Poin | Giliran servis awal bergantian, seri berhenti tepat waktu dan satu reli menentukan Satu Poin |
| SR05 | Kok menyentuh garis, lewat sedikit, mengenai pita, dan tiba di lantai bersamaan dengan raket | Putusan mengikuti prioritas dan posisi kontak. Setiap reli menghasilkan tepat satu poin |
| SR06 | Pukul dua kali, ayun terlalu awal, tekan pada batas antrean, tahan tombol | Kontak kedua ilegal tidak terjadi. Jendela 6 tick dan masa pemulihan konsisten. Tidak ada pengulangan otomatis |
| SR07 | Bandingkan Perfect, Good, Miss, Drop rendah, Smash rendah dan Lob di ujung raket | Lintasan dan alasan sesuai tabel, fallback tidak memakai stamina Smash, Lob panjang dapat dibiarkan keluar |
| SR08 | Lompat dan smash pada stamina 40 lalu 39, diving pada 35 lalu 34 | Biaya tepat, stamina tidak negatif. Pemain tetap bisa memakai pukulan gratis selama lelah |
| SR09 | Dorong joystick atas terus, diving dekat net, lalu ganti arah di udara | Tidak lompat berulang, tidak melewati net, pemulihan diving berlaku |
| SR10 | Pada satu HP kedua pemain bergerak dan memukul serentak, saling melintasi panel lalu rotasi | Empat sentuhan independen, arena terjeda, setiap kontrol kembali netral |
| SR11 | HP P2 melawan laptop, lalu masuk latihan dari lobi | Satu joystick menggerakkan kursi yang tepat. Input bot dan latihan tidak diteruskan ke lawan |
| SR12 | Putus saat smash, servis dan sesudah poin. Pulihkan dalam 30 detik, lalu uji kedaluwarsa | Kedua layar setuju atas posisi, skor dan fase. Tidak menggandakan poin atau memberikan kemenangan karena putus |
| SR13 | Kirim ulang input dan snapshot lama setelah poin, setelah rematch dan setelah ganti game | Tidak ada aksi, statistik atau bunyi ganda. Room masih bisa dipakai kembali untuk Dapur |
| SR14 | Putar ulang input sama di simulasi lokal dan server, render pada 30 dan 60 fps | Skor, urutan kontak, stamina dan keputusan akhir sama |
| SR15 | Mulai setiap latihan, ulangi, tutup panduan dan kembali ke lobi | Sasaran dan penghitung benar. Tidak ada pukulan tak sengaja, hasil kompetitif atau progres Dapur yang berubah |

### Target uji main

- Uji minimal lima pasangan. Target 4 dari 5 pasangan melakukan reli empat kontak dalam satu menit pertama dan mencoba setidaknya tiga jenis pukulan pada gim kedua. Catat penyebab tiap kegagalan sebelum mengubah angka.
- Mainkan setidaknya 40 gim dengan pasangan bertukar sisi. Target kemenangan tiap sisi 40–60%. Jika smash selalu dominan, uji waktu pemulihan dan sudut serangan lebih dahulu. Jika reli sering berhenti di servis, perbaiki indikator dan jangkauan dasar.
- Uji Chrome Android, Safari iOS, keyboard bersama dan HP + laptop. Cakup ukuran 568 × 280, 667 × 375, 844 × 390 dan 1366 × 768. Target 60 fps, minimal 30 fps selama 95% waktu aktif di HP sasaran.
- Pada waktu bolak-balik jaringan 100 ms, target respons visual lokal ≤ 2 frame dan konfirmasi server persentil ke-95 ≤ 250 ms dari 100 aksi. Bandingkan 100 umpan identik per sisi, target selisih pengembalian berhasil ≤ 10 poin persentase. Uji tambahan pada 200 ms dan kehilangan paket 2% untuk memastikan hasil konsisten.
- Syarat rilis mencakup tes simulasi, integrasi dua klien, build frontend dan server serta uji pindah Dapur → Smash → Dapur. Tahan rilis bila ada poin ganda, perbedaan pemenang, kontrol hilang, putus tanpa pemulihan yang semestinya atau kehilangan progres.
