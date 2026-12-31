import { UNO_TITLE } from '../../shared/game-catalog'
import './style.css'

export function showGuide(host: HTMLElement) {
  const dialog = document.createElement('dialog')
  dialog.className = 'cc-dialog arcade-dialog'
  dialog.setAttribute('aria-label', 'Panduan ' + UNO_TITLE)
  dialog.innerHTML = `
    <h2>Panduan ${UNO_TITLE}</h2>
    <p>Habiskan kartu sebelum lawan. Mulai dengan tujuh kartu dan satu token Jejak.</p>
    <details open><summary>Satu giliran</summary>
      <p>Cocokkan warna aktif, angka, atau simbol aksi pada kartu teratas. Koral 4 bisa ditutup Biru 4. Ketuk kartu, lalu ketuk <strong>Mainkan</strong>. Kamu juga bisa ketuk kartu yang sama sekali lagi.</p>
      <p>Kalau memilih <strong>Ambil</strong>, kamu bisa memainkan kartu yang baru diambil jika cocok, atau menyimpannya dan mengakhiri giliran.</p>
    </details>
    <details open><summary>Jejak dan Terakhir!</summary>
      <p>Saat warna berubah, warna lama menjadi Jejak. Gunakan satu token per ronde untuk menurunkan kartu angka berwarna Jejak. Warna kartu itu langsung aktif.</p>
      <p>Jika langkahmu menyisakan tepat satu kartu, tekan <strong>Terakhir!</strong> sebelum memainkannya. Kamu punya tiga detik untuk menyusul. Jika pemain lain menekan <strong>Tangkap</strong> dahulu, ambil dua kartu.</p>
    </details>
    <details><summary>Prisma, Badai, dan kartu aksi</summary>
      <ul>
        <li><strong>Putar</strong> membalik arah. Di duel, kamu mendapat giliran lagi.</li>
        <li><strong>Lewat</strong> melewati kursi berikutnya. <strong>Tarik Dua</strong> menambah dua kartu ke tangan lawan sekaligus melewati gilirannya.</li>
        <li><strong>Prisma</strong> memilih warna aktif baru.</li>
        <li><strong>Badai</strong> memilih warna dan memaksa kursi berikut memilih <strong>Ambil 4</strong> atau <strong>Tantang</strong>. Jika pengirim masih punya kartu angka berwarna aktif sebelumnya, ia menarik empat dan penerima tetap bermain. Jika tantangan gagal, penerima menarik enam dan dilewati. Menerima Badai berarti menarik empat dan dilewati.</li>
      </ul>
    </details>
    <details><summary>Room, bot, dan main lokal</summary>
      <p>Host bisa membuka 2–4 kursi, mengundang teman lewat kode atau QR, dan mengisi kursi kosong dengan bot. Semua manusia menekan <strong>Siap</strong> sebelum host mulai. Jika koneksi putus, perangkat akan mencoba menyambung kembali. Bot pengganti bisa melanjutkan setelah 30 detik jika opsi itu aktif.</p>
      <p>Di satu HP, oper perangkat saat layar meminta. Pemain berikutnya menekan <strong>Lihat kartuku</strong> untuk mulai. Di desktop gunakan ← dan → untuk memilih kartu, Enter untuk main, A untuk ambil, J untuk Jejak, dan T untuk Terakhir.</p>
    </details>
    <details><summary>Format dan opsi meja</summary>
      <p>Main Cepat selesai dalam satu ronde. Championship berakhir pada 500 poin. Kartu angka mengikuti nilai tercetak, aksi berwarna 15, kartu netral 30. Team Battle membagi empat kursi menjadi tim 1+3 dan 2+4. Satu anggota yang menghabiskan tangan memenangkan ronde untuk timnya.</p>
      <p>Host bisa mengaktifkan batas waktu, stacking kartu sejenis, menyela dengan kartu angka yang identik, dan tukar tangan saat memainkan 7. Stacking menonaktifkan tantangan Badai. Menyela tersedia di Solo dan Online.</p>
    </details>
    <form method="dialog"><button class="arcade-button">Tutup</button></form>
  `
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  host.append(dialog)
  dialog.showModal()
  return dialog
}
