import './style.css'

export function showGuide(host: HTMLElement, online = false) {
  const dialog = document.createElement('dialog')
  dialog.className = 'arcade-dialog hm-guide'
  dialog.setAttribute('aria-label', 'Panduan Hangman')
  dialog.innerHTML = `
    <h2>Panduan Hangman</h2>
    <p>Tebak kata bahasa Inggris dari kategori yang tampil. Gunakan papan tombol A–Z di layar atau keyboard fisik. Nama seperti New Zealand ditulis NEWZEALAND pada papan.</p>
    <details open><summary>Coba dengan GIRAFFE</summary>
      <p>Kategori Hewan · Animals. Ketuk A, lalu F. Papan menjadi <strong>_ _ _ A F F _</strong>. Satu pilihan F membuka kedua kotak. Huruf salah memakai satu kesempatan. Huruf yang sudah dipilih tidak bisa dipakai lagi.</p>
      <p><strong>Petunjuk</strong> membuka kalimat bahasa Inggris. Easy selalu menampilkan petunjuk. Normal bisa memintanya kapan saja. Hard membuka tombol setelah dua kesalahan. Extreme tidak punya petunjuk.</p>
      <p><strong>Tebak Kata</strong> mengisi kotak kosong. Tombol Kirim mengunci jawaban. Tebakan kata yang keliru memakai dua kesempatan. Backspace menghapus dan Esc membatalkan. Skor untuk kata yang selesai adalah 100 + 10 per kesempatan tersisa, ditambah 20 tanpa bantuan opsional dan 25 bila selesai lewat Tebak Kata.</p>
    </details>
    <details><summary>Classic, Versus, dan Secret Word</summary>
      <p>Classic menantangmu menyelesaikan satu kata tanpa timer. Versus ditentukan oleh kemenangan ronde. Online mendapat kata yang sama. Lokal memakai kata berbeda dari kategori dan panjang yang sama. Serahkan perangkat ketika nama pemain lain tampil.</p>
      <p>Di Secret Word, pilih satu dari tiga kata untuk lawan. Tukar peran setelah setiap tebakan. Setelah masing-masing menebak tiga kali, pemenang ditentukan dari skor.</p>
    </details>
    <details><summary>Co-op, Battle Royale, Time Attack, dan Survival</summary>
      <p>Co-op berbagi papan dan nyawa untuk 10 kata. Pemain aktif punya 15 detik tiap giliran. Battle Royale mengeliminasi pemain yang gagal atau paling lambat. Pemain yang bertahan paling lama menang.</p>
      <p>Time Attack memberi 90 detik. Kata selesai menambah 5 detik dan kehilangan satu kesempatan memotong 2 detik. Survival memberi 10 nyawa untuk satu sesi, dengan pemulihan satu nyawa tiap tiga kata berhasil.</p>
    </details>
    <details><summary>Chaos, reaksi, dan kosmetik</summary>
      <p>Satu huruf benar memberi satu energi. Tiga huruf benar berturut-turut memberi satu energi tambahan. Shield melindungi dari satu huruf salah, Reveal membuka satu huruf, dan Smoke menutupi dua kotak lawan selama tiga detik. Gunakan Reaksi untuk mengirim emoji.</p>
      <p>Warna kapur dan aksesori bisa dipilih melalui tombol Tampilan. Tantangan bersifat opsional. Pilih tantangan saat semua sepakat, lalu tandai Siap di lobi online.</p>
    </details>
    <details><summary>Room dan koneksi</summary>
      <p>Gunakan kode, tautan, atau QR untuk mengundang teman. Semua manusia menekan Siap sebelum host memulai. Putus koneksi memberi waktu 30 detik untuk kembali ke kursi yang sama.</p>
      <p>${online ? 'Timer online tetap berjalan selama panduan terbuka.' : 'Timer dijeda saat panduan terbuka di mode solo dan lokal. Timer online tetap berjalan.'}</p>
    </details>
    <form method="dialog"><button class="hm-button hm-primary" autofocus>Tutup</button></form>`
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  host.append(dialog)
  dialog.showModal()
  return dialog
}
