export function showGuide(host: HTMLElement) {
  const dialog = document.createElement('dialog')
  dialog.className = 'arcade-dialog'
  dialog.setAttribute('aria-label', 'Panduan Smash Rush')
  dialog.innerHTML = `
    <form method="dialog">
      <div class="arcade-dialog-heading"><h2>Panduan Smash Rush</h2><button class="icon-button" aria-label="Tutup panduan" autofocus>×</button></div>
      <details open><summary>Mulai dan skor</summary><p>Tekan Pukul untuk servis pendek atau Lob untuk servis panjang. Yang menang reli mendapat satu poin dan servis berikutnya. Garis belakang masih masuk. Kok keluar atau kena net memberi poin ke lawan.</p><p>Classic sampai 7 dengan selisih dua. Pada 9–9, poin berikutnya menang. Best of 3 dimenangkan oleh pemain yang merebut dua gim.</p></details>
      <details><summary>Keyboard dan joystick</summary><p>Pemain 1 memakai A/D untuk gerak, W untuk lompat dan S untuk diving. Pukulan memakai E, Q, R dan F.</p><p>Pemain 2 memakai panah kiri/kanan, atas dan bawah. Pukulan memakai K, L, O dan J.</p><p>Di HP, pakai joystick ke samping untuk bergerak, ke atas untuk lompat dan ke bawah untuk diving. Main Lokal punya dua joystick. Main Online dan Latihan punya satu. Pilih Sentuh bila joystick tidak muncul.</p></details>
      <details><summary>Empat pukulan</summary><p><strong>Pukul</strong> aman untuk memulai. <strong>Lob</strong> memaksa lawan mundur. <strong>Drop</strong> jatuh dekat net. <strong>Smash</strong> menukik saat kok cukup tinggi. Kalau terlalu rendah, karakter memakai Pukul biasa.</p></details>
      <details><summary>Timing dan stamina</summary><p>Ketuk ketika kok sejajar dengan raket untuk Perfect. Lompat, Smash, dan diving memakai stamina. Diving mengejar kok rendah, lalu perlu waktu untuk bangkit. Stamina pulih saat kamu memberi jeda dan terisi lagi sebelum servis.</p></details>
      <details><summary>Main bareng</summary><p>Bagikan tautan, kode, atau QR dari lobi. Membuka panduan menjeda pertandingan. Jika koneksi putus, kembali melalui tab yang sama dalam 30 detik. Kedua pemain harus siap untuk melanjutkan.</p></details>
    </form>`
  host.append(dialog)
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  dialog.showModal()
  return dialog
}
