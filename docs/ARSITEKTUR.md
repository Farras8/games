# Arsitektur Dapur Kapal Oleng

[PRD](PRD.md) · [Mockup](arena.html) · [Rencana implementasi dan QA](IMPLEMENTASI.md)

**Status** — rancangan implementasi MVP lokal. Nama file, tipe, dan fungsi di bawah adalah kontrak yang diusulkan untuk kode yang akan dibuat. Contoh TypeScript menunjukkan batas tanggung jawab tiap modul.

## 1. Stack dan alasan pemilihan

| Kebutuhan | Pilihan | Alasan praktis |
|---|---|---|
| Bahasa | TypeScript dengan strict mode | Tipe gabungan membatasi isi kompor dan perubahan bahan yang sah |
| Dev server dan build | Vite, npm, lockfile masuk repositori | Prototipe browser dengan satu perintah dev dan keluaran statis di dist |
| Tampilan dan input | Phaser 3, satu scene pertandingan | Sprite, kamera tetap, input keyboard, efek, dan suara berada dalam satu runtime |
| Simulasi | Fungsi TypeScript dengan langkah tetap 60 Hz | Dua pemain dinilai dalam langkah yang sama. Jam, skor, dan tabrakan bisa diuji tanpa kanvas |
| Pengujian | Vitest untuk logika, uji manual pada keyboard sasaran | Kasus batas bisa direproduksi persis. Kombinasi tombol fisik perlu dicoba di perangkat asli |
| Distribusi | Hosting statis untuk berkas build | Seluruh data ronde berada di memori satu tab |

**Batas utama.** Simulasi memiliki posisi, waktu, barang dan skor. Phaser membaca hasilnya dan menggambar. Hindari menyalakan fisika kedua untuk sprite yang sudah memiliki posisi di simulasi. Sebuah animasi yang terlambat selesai tidak boleh menunda masakan atau menambah skor lagi.

## 2. Aliran data

```mermaid
flowchart LR
  A[Keyboard dan fokus tab] --> B[Input untuk dua koki]
  B --> C[GameScene dan jam langkah tetap]
  C --> D[stepMatch]
  E[Layout, resep, aturan] --> D
  D --> F[MatchState]
  F --> D
  F --> G[Render arena dan HUD]
  D --> H[Peristiwa satu langkah]
  H --> I[Efek, suara, pesan]
  J[Menu dan hasil] --> C
```

**Contoh saat K ditekan.** Adapter merekam satu tekanan P2. Pada langkah berikutnya, simulasi memeriksa barang di tangan dan loket terdekat, lalu membandingkan permintaan P1. Jika P2 menang, satu perubahan mengosongkan tangan, menambah jumlah sajian, dan memasang waktu buka tiket berikutnya. HUD membaca skor baru. Peristiwa served menyalakan bunyi dan teks +150 sekali saja.

## 3. Struktur target

```text
index.html
src/
  main.ts                   konfigurasi Phaser, skala, pemasangan game
  game/
    GameScene.ts            siklus layar, fixed step, pause, rematch
    keyboard.ts             pemetaan tombol, edge, blur, lepas listener
    presentation.ts         sprite, sorotan, posisi, animasi, suara
    hud.ts                  tiket, waktu, panel pemain, menu, hasil
  sim/
    model.ts                tipe state, aksi, peristiwa
    rules.ts                resep, durasi, poin, jadwal
    arena.ts                layout, spawn, batas, target
    match.ts                createMatch, stepMatch, result
    movement.ts             gerak koki dan benturan dek
    interaction.ts          kandidat aksi, validasi, arbitrase
    kitchen.ts              proses, kompor, penyajian, poin
    wave.ts                 fase ombak, bonus, gerak barang lantai
  assets/                   gambar dan audio yang diimpor oleh tampilan
tests/
  kitchen.test.ts
  interaction.test.ts
  wave.test.ts
  match.test.ts
```

Buat file ketika fitur pertama yang memakainya dibuat. Modul sim hanya mengimpor modul sim lain. game boleh mengimpor sim. main menghubungkan konfigurasi dengan scene. Konfigurasi yang memengaruhi hasil pertandingan berada di rules dan arena. Label, warna, durasi partikel, dan format tampilan ada di game.

## 4. Model domain

```ts
type PlayerId = 1 | 2
type Dish = 'pickle' | 'grilledFish' | 'shrimpSatay'
type Item = 'cucumber' | 'fish' | 'shrimp' | 'skeweredShrimp' | Dish
type Position = { x: number, y: number }
type BoardId = 'left' | 'right'
type CookingDish = Exclude<Dish, 'pickle'>

type Stove =
  | { kind: 'empty' }
  | {
      kind: 'occupied'
      owner: PlayerId
      dish: CookingDish
      readyAt: number
      burnAt: number
    }

type Chef = {
  position: Position
  held: Item | null
  chopping: { board: BoardId, finishAt: number } | null
  served: Record<Dish, number>
}

type FloorItem = {
  id: number
  item: Item
  position: Position
  expiresAt: number
}

type MatchState = {
  round: number
  tick: number
  chefs: Record<PlayerId, Chef>
  stove: Stove
  opensAt: Record<Dish, number>
  floor: FloorItem[]
  nextItemId: number
  priority: PlayerId
}

type Controls = {
  horizontal: -1 | 0 | 1
  vertical: -1 | 0 | 1
  interactPressed: boolean
  dropPressed: boolean
}

type FrameInput = Record<PlayerId, Controls>
```

- tick adalah indeks langkah aktif berikutnya, mulai dari 0. Semua waktu di state berupa tick absolut dalam ronde. Nilai awal opensAt setiap menu adalah 0.
- Ukur posisi dari sudut kiri atas arena. Pusat petak (kolom, baris) di PRD adalah (kolom − 0,5, baris − 0,5). Contoh pusat kompor (7,5 · 4,5) dalam satuan petak. Koki mulai di (4,5 · 3,5) dan (10,5 · 3,5).
- Menu yang sedang dimasak sudah diketahui ketika kompor diisi. Status matang dihitung dari readyAt. Pemilik talenan diperoleh dari chopping kedua koki. Skor selalu dihitung dari jumlah sajian dikali tabel poin. Hindari dua salinan data yang bisa berbeda.
- Hanya timun dan udang yang boleh masuk kondisi chopping. Saat memotong, barang tetap di tangan, sehingga tidak bisa ditaruh atau diambil lawan. Simpan nomor barang baru secara berurutan untuk membedakan dua item sejenis.
- Layar aktif, pilihan menu, suara, dan penghitung awal berada di GameScene. Simulasi pertandingan hanya berjalan saat layar playing. Buat objek state baru sampai ke objek turunannya pada setiap rematch.

### Tabel transisi barang

| Aksi | Sebelum | Syarat | Sesudah |
|---|---|---|---|
| Ambil di rak | Tangan kosong | Dekat rak | Tangan memegang bahan rak |
| Potong | cucumber / shrimp | Talenan kosong | Setelah 48 tick menjadi pickle / skeweredShrimp |
| Masukkan | fish / skeweredShrimp | Kompor kosong | Tangan kosong. Kompor berisi grilledFish / shrimpSatay milik pemasak |
| Angkat | Tangan kosong | Pemasak di kompor, readyAt ≤ tick < burnAt | Pindah sajian ke tangan, kompor kosong |
| Hangus | Kompor terisi | tick ≥ burnAt | Kompor kosong |
| Taruh | Ada barang | Pusat petak lantai cukup ruang | Pindah barang ke lantai, expiresAt = tick + 480 |
| Pungut | Tangan kosong | Barang masih ada dan terjangkau | Hapus dari lantai, isi tangan |
| Buang | Ada barang | Dekat tong | Kosongkan tangan |
| Antar | Sajian matang | Di loket, tick ≥ opensAt[menu] | Tambah served[menu], kosongkan tangan, opensAt[menu] = tick + 240 |

Setiap aksi gagal mempertahankan kepemilikan barang. Saat sebuah aksi berhasil, hasil perubahan hanya bisa dipakai untuk perintah baru pada langkah berikutnya.

## 5. Jam, layar, dan urutan eksekusi

```mermaid
stateDiagram-v2
  [*] --> ready
  ready --> countdown: Kedua pemain siap
  countdown --> playing: Hitungan selesai
  countdown --> paused: Jeda
  playing --> paused: Jeda
  paused --> countdown: Lanjut dari hitungan
  paused --> playing: Lanjut dari pertandingan
  paused --> ready: Konfirmasi keluar
  playing --> results: Waktu habis
  results --> countdown: Tanding ulang
  results --> ready: Kembali ke awal
```

Simpan layar asal saat masuk paused. Hitung mundur 180 tick terpisah dari jam ronde. Tanding ulang menaikkan round satu kali, menukar titik awal, mengatur prioritas ke pemain kiri, dan membalik arah ombak. Kembali ke ready memulai sesi baru pada ronde 1.

| Konstanta | Nilai awal | Penggunaan |
|---|---:|---|
| HZ | 60 | 1 langkah = 1000/60 ms |
| ROUND_TICKS | 7200 | Langkah valid 0 sampai 7199 |
| CHOP_TICKS | 48 | 0,8 detik |
| COOK_TICKS / READY_TICKS | 180 / 180 | Matang dan jendela angkat |
| TICKET_TICKS | 240 | Tunggu 4 detik per menu |
| FLOOR_TICKS | 480 | Usia barang lepas 8 detik |
| WARNING_TICKS / TILT_TICKS | 120 / 120 | Peringatan dan geser |

**Loop browser.** Tambah delta waktu render ke akumulator. Selama ada minimal satu langkah penuh, ambil input dan jalankan satu langkah. Sisakan pecahan waktu untuk frame berikutnya. Batasi pemrosesan satu frame ke 8 langkah. Untuk jeda frame lebih dari 250 ms, masuk jeda otomatis dan kosongkan akumulator agar kedua pemain melihat kondisi yang sama sebelum melanjutkan. Kosongkan juga saat blur, pindah layar, atau rematch. Utamakan hasil ronde jika langkah terakhir baru berjalan.

```ts
function stepMatch(state: MatchState, input: FrameInput): MatchEvent[] {
  if (state.tick >= ROUND_TICKS) return []
  const events: MatchEvent[] = []
  finishProcesses(state, events)
  expireFloorItems(state)
  const wave = waveAt(state.round, state.tick)
  spawnBonusIfDue(state, wave, events)
  slideItems(state, wave)
  moveChefs(state, input)
  const requests = collectRequests(state, input)
  resolveRequests(state, requests, events)
  state.tick += 1
  if (state.tick === ROUND_TICKS) events.push({ kind: 'finished' })
  return events
}
```

Fungsi di atas memutasi state milik satu pertandingan. Setiap langkah mengembalikan daftar peristiwa baru. Render satu kali setelah semua langkah, namun konsumsi peristiwa dari setiap langkah agar bunyi dan skor yang muncul di antaranya tidak hilang. Peristiwa minimum meliputi chopped, ready, burnt, warning, bonusSpawned, pickedUp, served, rejected, dan finished. Beri playerId serta dish atau kode alasan jika relevan.

**Batas waktu.** Jika kompor diisi pada tick 100, bisa diangkat pada 280–459. Proses hangus berjalan sebelum input pada 460. Tiket yang diklaim pada 100 terbuka lagi pada 340. Perintah antar yang sah pada 7199 masuk hasil. Di 7200 seluruh permainan berhenti. Jam menampilkan pembulatan ke atas dari sisa tick dibagi 60.

## 6. Input dan perebutan

1. Pakai KeyboardEvent.code untuk KeyW/A/S/D, KeyE/Q, ArrowUp/Down/Left/Right, KeyK/L, Escape dan Enter. Cegah scroll panah hanya saat game aktif. Abaikan keydown berulang untuk aksi satu kali.
2. Simpan arah sebagai tombol ditahan. Dua arah berlawanan menghasilkan nol. Simpan aksi sekali tekan sampai langkah simulasi berikutnya, termasuk jika tombol sudah dilepas di antara dua frame. Habiskan sekali pada langkah pertama, sekalipun ada beberapa langkah per frame.
3. Saat layar berganti, kosongkan antrean aksi. Tunggu pelepasan tombol yang masih ditekan sebelum menerima tekanan berikutnya. Pasang listener sekali dan lepas pada shutdown. Hindari pendaftaran ulang saat rematch.
4. Hitung target untuk kedua pemain dari state yang sama sesudah gerak. Fungsi pemilih target yang sama dipakai untuk sorotan. Bandingkan jarak kuadrat dengan 1,15². Jika prioritas dan jarak sama, gunakan ID target terkecil. Bila tak ada aksi sah, pilih alasan dari objek terdekat yang relevan.
5. Susun permintaan tanpa mengubah dunia. Jika kedua permintaan valid dan kunci eksklusif sama, jalankan milik priority, tolak lainnya, lalu balik priority. Jika berbeda, jalankan keduanya. Permintaan yang tidak sah tidak ikut bersaing. Hindari menghitung ulang target pemain kedua sesudah aksi pertama.

| Objek | Kunci konflik | Kasus |
|---|---|---|
| Rak, tong | Bebas | Dua pemain bisa mengambil bahan dari rak sama |
| Talenan | board + sisi | Talenan kiri dan kanan bisa dipakai bersamaan |
| Kompor | stove | Dua pemain ingin memasukkan bahan pada langkah yang sama |
| Lantai | pickup + id barang, atau drop + koordinat petak | Dua pemain mengambil barang sama atau menaruh di petak sama |
| Loket | ticket + menu | Dua menu berbeda sah walaupun diantar dari petak loket yang sama |

**Kasus khusus.** Jika pemilik mengangkat hasil pas lawan mencoba memasukkan ikan, lawan masih melihat kompor terisi di awal evaluasi. Angkat berhasil, lawan perlu menekan ulang. Prioritas tetap. Jika dua pemain saling melintas di atas satu bahan saat tidak menekan ambil, barang tetap di lantai.

## 7. Gerak dan ombak

**Koki.** Pusat hitbox berada di kaki sprite. Gunakan kotak 0,6 × 0,6 petak. Normalisasi vektor arah lalu kalikan 4/60 per langkah. Selesaikan sumbu X lalu Y dan jepit kotak terhadap batas arena dan stasiun padat. Gerak menyusur tepi tetap bisa dilakukan. Abaikan tumbukan dengan pemain lain dan barang.

**Barang.** Gunakan lebar fisik 0,6 petak, pusat Y selalu di tengah baris. Periksa jarak antarpusat minimal 0,6 pada baris yang sama ketika menaruh atau memunculkan barang. Barang dianggap diam jika tidak ada fase geser. Koki bebas memungut saat barang bergerak.

**Jadwal.** Simpan enam entri dari PRD sebagai data detik mulai, arah dasar, dan menu. Konversi detik ke tick sekali. Untuk awal ombak t, fase peringatan berlaku pada [t−120, t), geser pada [t, t+120). Kirim warning tepat di t−120, buat bonus sekali di t, lalu gerakkan pada tick itu juga. Pada ronde genap tukar kiri dan kanan.

**Algoritme geser.** Kelompokkan menurut baris, urutkan dari yang terdepan sesuai arah ombak. Usulkan gerakan 3/60 petak. Batasi ke tepi dek, sisi stasiun terdekat, dan posisi baru barang di depannya dengan memperhitungkan setengah lebar. Jika penghalang terangkat, barang berikutnya bisa maju pada tick berikutnya selama gelombang aktif. Tidak ada pantulan. Gunakan toleransi 0,0001 untuk pengujian pecahan petak.

**Contoh pengujian.** Dalam 120 langkah tanpa halangan, pusat bonus dari x = 7,5 menjadi 13,5 saat ke kanan atau 1,5 saat ke kiri. Barang di kiri kompor yang terdorong ke kanan berhenti di x = 6,7 karena tepi kiri kompor ada di x = 7. Barang berikutnya berhenti di x = 6,1.

## 8. Tampilan, performa, dan pemulihan

- Gunakan kanvas logis 1280 × 720 dengan FIT dan CENTER_BOTH. Arena mulai di (160,144), lebar 960 dan tinggi 576 piksel. Ukuran petak 64 piksel. Rumus layar adalah (160 + 64x, 144 + 64y). Area samping dipakai untuk kontrol dan legenda.
- Gambar lantai dan stasiun statis sekali. Pindahkan sprite yang sudah dibuat. Gunakan id barang sebagai kunci untuk membuat atau menghapus sprite. Pisahkan posisi kaki dari tinggi topi dan label. HUD tetap pada koordinat layar.
- Pertahankan teks status walau suara dibisukan atau audio browser belum aktif. Aktifkan audio setelah interaksi pemain. Beri indikator ketika aset gagal dimuat dan sediakan tombol coba lagi. Untuk prototipe, kotak berlabel cukup untuk mengenali tiap stasiun.
- Target awal 60 fps di laptop sasaran. Bandingkan hasil saat render 30, 60, dan 120 fps dengan rekaman perintah per tick yang sama. Periksa jumlah listener, sprite, dan durasi frame setelah 10 rematch.
- Jika pengguna mengubah ukuran jendela, sesuaikan skala tampilan. State pertandingan dan koordinat simulasi tetap dipakai. Pada kehilangan fokus, bersihkan input kedua pemain sebelum membuka jeda.

## 9. Jika nanti bermain dari dua perangkat

Pertahankan kontrak input dan fungsi stepMatch. Pindahkan eksekusi simulasi ke server Node.js yang menjadi penentu skor dan waktu. Klien mengirim arah dan aksi bernomor urut melalui Socket.IO, server mengirim snapshot bernomor tick dan hasil aksi. Server mengikat satu koneksi ke satu kursi di room berisi dua pemain. Uji latensi, aksi berulang, koneksi putus, dan aturan sambung kembali sebelum menjadikan mode itu bagian rilis. Pekerjaan tersebut memerlukan keputusan produk baru tentang toleransi keterlambatan saat berebut tiket.
