import { categories, games } from './puzzles'
import { element } from './ui'
import './style.css'

export function showGuide(host: HTMLElement) {
  const dialog = element('dialog', '', 'arcade-dialog bb-guide')
  dialog.setAttribute('aria-label', 'Panduan Brain Brawl')
  dialog.innerHTML = `
    <h2>Panduan Brain Brawl</h2>
    <p>Selesaikan soal hitungan, logika, ingatan, refleks, dan kata. Baca instruksi ronde, lalu ketuk pilihan atau kunci susunanmu.</p>
    <details open><summary>Cara menang</summary>
      <p>Jawaban benar bernilai hingga 100 poin per ronde. Jawaban sempurna tercepat menambah 50 poin. Jawaban salah mengurangi hingga 25 poin. Tiga ronde sempurna berturut-turut memberi 50 poin, dan lima ronde memberi 100 poin. Final Classic dan Party menggandakan poin positif jika opsi aktif.</p>
    </details>
    <details><summary>Classic, Party, dan Royale</summary>
      <p>Classic memakai total poin. Party menambah item. Sabotage menyembunyikan petunjuk tambahan selama tiga detik, Shield melindungimu, Double Points menggandakan poin dasar, dan Freeze Time menambah lima detik. Royale mengeliminasi skor babak terendah dan memulai babak baru dari nol. Skor seri dapat memicu Sudden Death.</p>
    </details>
    <details><summary>Online, lokal, dan latihan</summary>
      <p>Online mendukung 2–4 kursi termasuk bot. Teman bisa masuk lewat kode, tautan, atau QR. Semua manusia menekan Siap lalu host memilih Mulai. Saat main lokal, serahkan perangkat pada nama yang tampil. Latihan memungkinkan kamu memilih permainan dan mematikan timer.</p>
      <p>Untuk keyboard, gunakan angka untuk jawaban pilihan atau keypad, panah untuk fokus di papan, lalu Enter untuk memilih. Waktu online tetap berjalan ketika panduan terbuka.</p>
    </details>
  `
  for (const [index, category] of categories.entries()) {
    const section = element('details')
    section.append(element('summary', category), element('p', games.filter(game => game[2] === index).map(game => game[1]).join(' · ')))
    dialog.append(section)
  }
  const form = element('form')
  form.method = 'dialog'
  form.append(element('button', 'Tutup', 'arcade-button'))
  dialog.append(form)
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  host.append(dialog)
  dialog.showModal()
  return dialog
}
