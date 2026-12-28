import { ARENA_NAMES, ULTIMATE_INFO, type SmashMode } from './rules'

export function showGuide(host: HTMLElement, mode?: SmashMode) {
  const dialog = document.createElement('dialog')
  dialog.className = 'arcade-dialog'
  dialog.setAttribute('aria-label', 'Panduan Smash Rush')
  dialog.innerHTML = `
    <form method="dialog">
      <div class="arcade-dialog-heading"><h2>Panduan Smash Rush</h2><button class="icon-button" aria-label="Tutup panduan" autofocus>×</button></div>
      <details open><summary>Mulai dan skor</summary><p>Tekan Pukul untuk servis pendek atau Lob untuk servis panjang. Yang menang reli mendapat satu poin dan servis berikutnya. Garis belakang masih masuk. Kok keluar atau kena net memberi poin ke lawan.</p><p>Classic sampai 7 dengan selisih dua. Pada 9–9, poin berikutnya menang. Best of 3 dimenangkan oleh pemain yang merebut dua gim.</p></details>
      <details><summary>Keyboard dan joystick</summary><p>Pemain 1 memakai A/D untuk gerak, W untuk lompat dan S untuk diving. Pukulan memakai E, Q, R dan F.</p><p>Pemain 2 memakai panah kiri/kanan, atas dan bawah. Pukulan memakai K, L, O dan J.</p><p>Di HP, pakai joystick ke samping untuk bergerak, ke atas untuk lompat dan ke bawah untuk diving. Main Lokal punya dua joystick. Main Online dan Latihan punya satu. Pilih Sentuh bila joystick tidak muncul.</p></details>
      <details><summary>Empat pukulan</summary><p><strong>Pukul</strong> aman untuk memulai. <strong>Lob</strong> memaksa lawan mundur. <strong>Drop</strong> jatuh dekat net. <strong>Smash</strong> menukik saat kok cukup tinggi. Kalau terlalu rendah, karakter memakai Pukul biasa.</p></details>
      <details><summary>Cara melakukan Smash</summary><p>Tunggu umpan tinggi dari lawan. Pada HP, dorong joystick ke atas untuk melompat. Di keyboard gunakan W lalu F untuk P1, atau ↑ lalu J untuk P2.</p><p>Tunggu kok mendekat ke raket, lalu tekan Smash saat tombolnya berwarna oranye. Kalau terlalu jauh di belakang, maju beberapa langkah agar kok bisa menukik melewati net. Lompat dan Smash memerlukan total 40 stamina. Saat servis, gunakan Pukul atau Lob.</p><p>Buka Latihan → Lompat dan smash untuk mencoba lima umpan dengan petunjuk di layar.</p></details>
      <details><summary>Timing dan stamina</summary><p>Ketuk ketika kok sejajar dengan raket untuk Perfect. Lompat, Smash, dan diving memakai stamina. Diving mengejar kok rendah, lalu perlu waktu untuk bangkit. Stamina pulih saat kamu memberi jeda dan terisi lagi sebelum servis.</p></details>
      <details ${mode === 'duel' ? 'open' : ''}><summary>Duel, bidikan dan Blok</summary><p>P1 tahan D lalu tekan E untuk Pukul dekat. P2 tahan panah kiri lalu tekan K. Arah menjauhi net membidik jauh, joystick netral membidik tengah. Aktifkan Bidikan otomatis bila ingin berlari dengan sasaran standar.</p><p>Balas Smash dengan Pukul saat tanda bintang menyala untuk Blok dekat net. Blok adalah ayunan raket. Diving adalah gerakan rendah untuk mengejar kok sebelum jatuh.</p></details>
      <details ${mode === 'chaos' ? 'open' : ''}><summary>Chaos dan Ultimate</summary><p>Pengembalian sah mengisi 15 meter, ditambah 5 untuk Perfect. Saat penuh, ketuk Jurus atau tekan G / I sebelum mengayun. Meter dipakai saat jurus berhasil. Thunder Dash langsung bergerak mengikuti arah.</p><ul>${Object.values(ULTIMATE_INFO).map(([name, effect]) => '<li><strong>' + name + '</strong> · ' + effect + '</li>').join('')}</ul><p>${ARENA_NAMES.sunset} punya angin untuk Lob, ${ARENA_NAMES.frozen} mengurangi pengereman dan ${ARENA_NAMES.volcano} memperlambat pemulihan stamina di zona panas. Efek arena bisa dimatikan di lobi.</p></details>
      <details><summary>Grand Championship</summary><p>Kalahkan lima rival solo. Menang memberi perunggu, menuntaskan misi juga memberi perak, dan menahan lawan di maksimal empat poin memberi emas. Selesaikan tur untuk jersey juara. Dapatkan lima emas untuk jejak raket emas. Progres tersimpan di perangkat.</p></details>
      <details ${mode === 'team' ? 'open' : ''}><summary>Reli Kompak dan emote</summary><p>Kejar 20 pengembalian yang melewati net dalam 60 detik. Kamu punya tiga kesempatan. Umpan menggantikan Smash untuk memberi pasangan kok tinggi.</p><p>Ketuk ☺ atau tekan T / P untuk memilih ekspresi. Kamu bisa membisukan emote lawan di Pengaturan kontrol. Di lobi, kedua pemain bisa setuju pada satu tantangan. Dari hasil, unduh kartu PNG dengan nama atau label P1 dan P2.</p></details>
      <details><summary>Main bareng</summary><p>Bagikan tautan, kode, atau QR dari lobi. Membuka panduan menjeda pertandingan. Jika koneksi putus, kembali melalui tab yang sama dalam 30 detik. Kedua pemain harus siap untuk melanjutkan.</p></details>
    </form>`
  host.append(dialog)
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  dialog.showModal()
  return dialog
}
