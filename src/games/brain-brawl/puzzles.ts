export const categories = ['Hitungan', 'Logika', 'Ingatan', 'Refleks', 'Kata'] as const
export type Category = typeof categories[number]
export type Difficulty = 0 | 1 | 2
export type Random = () => number
export const games = [
  ['M01', 'Math Rush', 0, 20], ['M02', 'Make 24', 0, 40], ['M03', 'Missing Number', 0, 25],
  ['M04', 'Bigger or Smaller', 0, 20], ['M05', 'Number Sequence', 0, 25], ['M06', 'Target Number', 0, 40],
  ['L01', 'Pattern Finder', 1, 25], ['L02', 'Odd One Out', 1, 15], ['L03', 'Pipe Connect', 1, 30],
  ['L04', 'Sliding Puzzle', 1, 45], ['L05', 'Mini Sudoku', 1, 50], ['L06', 'Matchstick Puzzle', 1, 35],
  ['I01', 'Memory Card', 2, 30], ['I02', 'Flash Number', 2, 15], ['I03', 'Color Sequence', 2, 20],
  ['I04', 'Grid Memory', 2, 25], ['I05', "What's Missing", 2, 20],
  ['R01', 'Reaction Test', 3, 10], ['R02', 'Color Trap', 3, 20], ['R03', 'Tap in Order', 3, 25],
  ['R04', 'Find the Emoji', 3, 15], ['R05', 'Direction Trap', 3, 20],
  ['K01', 'Susun Kata', 4, 30], ['K02', 'Tebak Kata', 4, 25], ['K03', 'Word Search', 4, 40],
  ['K04', 'Emoji Quiz', 4, 20], ['K05', 'Kuis Pengetahuan', 4, 30],
] as const
export type Game = typeof games[number]
export type Mode = 'Classic' | 'Party' | 'Royale' | 'Co-op' | 'Survival' | 'Practice'
export type Format = 'Quick Battle' | 'Championship' | 'Category Battle' | 'Custom Battle' | 'Couple Battle'
export const modes: Mode[] = ['Classic', 'Party', 'Royale', 'Co-op', 'Survival', 'Practice']
export const formats: Format[] = ['Quick Battle', 'Championship', 'Category Battle', 'Custom Battle', 'Couple Battle']
export const levels = ['Easy', 'Normal', 'Hard', 'Expert'] as const
export type Level = typeof levels[number]
export const pick = <T>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)]
export const integer = (random: Random, low: number, high: number) => low + Math.floor(random() * (high - low + 1))
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = integer(random, 0, i)
    const item = result[j]
    result[j] = result[i]
    result[i] = item
  }
  return result
}
const sequence = (size: number) => Array.from({ length: size }, (_, i) => i)

export type Operation = [number, '+' | '−' | '×' | '÷', number]
export type Answer = string | number | number[] | Operation[]
export type Puzzle = {
  kind: 'choice' | 'digits' | 'tiles' | 'grid' | 'math' | 'pipes' | 'slide' | 'sudoku' | 'match' | 'pairs' | 'search' | 'reaction'
  prompt: string
  options?: string[]
  cells?: number[]
  width?: number
  count?: number
  target?: number
  observe?: string
  highlight?: number[]
  tint?: string
  words?: string[]
}
export type Task = { puzzle: Puzzle, solution: Answer, explain: string }
export type Challenge = { game: Game, tasks: Task[], watch: number, total: number }
const question = (prompt: string, choices: string[], solution: string, random: Random, explain = solution): Task => {
  const options = shuffle([...new Set(choices)], random)
  return { puzzle: { kind: 'choice', prompt, options }, solution: options.indexOf(solution), explain }
}
const numeric = (prompt: string, value: number, random: Random, explain = String(value)) =>
  question(prompt, [value, value + 2, value - 1, value + 5].map(String), String(value), random, explain)

const wordSets = [
  [['BOLA', 'Benda bulat untuk olahraga'], ['KOPI', 'Minuman dari biji yang disangrai'], ['MEJA', 'Perabot dengan permukaan datar'], ['ROTI', 'Makanan dari adonan tepung yang dipanggang'], ['IKAN', 'Hewan air yang bernapas dengan insang']],
  [['KELAPA', 'Buah berdaging putih dengan batok keras'], ['JENDELA', 'Bukaan untuk cahaya dan udara'], ['SEPEDA', 'Kendaraan kayuh beroda dua'], ['KERTAS', 'Lembaran untuk menulis atau mencetak'], ['SEMUT', 'Serangga kecil yang hidup berkoloni']],
  [['MATAHARI', 'Bintang yang menerangi Bumi'], ['PERPUSTAKAAN', 'Tempat membaca dan meminjam buku'], ['KEPOMPONG', 'Tahap yang dilalui ulat sebelum menjadi kupu-kupu'], ['TEROPONG', 'Alat untuk melihat benda jauh'], ['JEMBATAN', 'Bangunan penghubung dua sisi sungai']],
] as const
const arrows = ['↑', '→', '↓', '←']
const shapes = ['◆', '●', '■', '▲', '✦', '☾', '♥', '✿']
const colorNames = ['Merah', 'Biru', 'Kuning', 'Hijau']
const ink = ['#ff9eaa', '#86d0ff', '#ffdc78', '#a2ec92']
const trivia = [
  ['Berapa hari dalam satu pekan?', '7', '5', '6', '8'],
  ['Berapa menit dalam satu jam?', '60', '30', '45', '100'],
  ['Bentuk yang memiliki tiga sisi disebut apa?', 'Segitiga', 'Lingkaran', 'Persegi', 'Persegi panjang'],
  ['Berapa bulan dalam satu tahun?', '12', '10', '11', '13'],
  ['Organ apa yang memompa darah?', 'Jantung', 'Paru-paru', 'Lambung', 'Kulit'],
  ['Apa nama satelit alami Bumi?', 'Bulan', 'Mars', 'Matahari', 'Venus'],
  ['Benda mana yang paling mudah ditarik magnet?', 'Paku besi', 'Penghapus', 'Kertas', 'Kancing plastik'],
  ['Indra apa yang digunakan untuk mencium aroma?', 'Penciuman', 'Pendengaran', 'Penglihatan', 'Peraba'],
  ['Benda mana yang memiliki empat roda?', 'Mobil', 'Sepeda', 'Perahu', 'Skuter'],
  ['Berapa sentimeter dalam satu meter?', '100', '10', '50', '1000'],
] as const

function arithmetic(id: Game[0], difficulty: Difficulty, random: Random): Task[] {
  const high = [9, 16, 24][difficulty]
  const numbers = () => [integer(random, 2, high), integer(random, 2, high), integer(random, 2, 7)]
  if (id === 'M02' || id === 'M06') {
    const factors = [[3, 8], [4, 6], [2, 12], [6, 4]]
    const [a, factor] = id === 'M02' ? pick(factors, random) : [integer(random, 2, 8), integer(random, 4, 12)]
    const x = integer(random, 1, factor - 2)
    const z = integer(random, 1, high)
    const useAll = id === 'M02'
    const extras = useAll ? [] : sequence(difficulty).map(i => ({ n: integer(random, 2, high), role: 4 + i }))
    const bag = shuffle([{ n: a, role: 0 }, { n: x, role: 1 }, { n: factor - x + z, role: 2 }, { n: z, role: 3 }, ...extras], random)
    const [i, j, k, l] = sequence(4).map(role => bag.findIndex(item => item.role === role))
    return [{ puzzle: { kind: 'math', prompt: useAll ? 'Gunakan setiap keping tepat satu kali.' : 'Capai target dengan keping yang tersedia. Keping boleh tersisa.',
      cells: bag.map(item => item.n), target: a * factor, count: useAll ? bag.length : undefined },
    solution: [[k, '−', l], [j, '+', bag.length], [i, '×', bag.length + 1]], explain: a + ' × (' + x + ' + ' + bag[k].n + ' − ' + z + ') = ' + a * factor }]
  }
  if (id === 'M05') return sequence(2).map(() => {
    const [a, b, c] = numbers()
    const advance = (i: number) => difficulty === 2 ? a + i * b + i * i : a + i * c
    return numeric((difficulty === 2 ? 'Selisih bertambah 2. ' : 'Selisih tetap. ') + sequence(4).map(advance).join(', ') + ', …', advance(4), random)
  })
  return sequence(id === 'M04' ? 4 : 3).map(() => {
    const [a, b, c] = numbers()
    if (id === 'M03') return { puzzle: { kind: 'digits', prompt: a + ' + □ = ' + (a + b), count: String(b).length }, solution: String(b), explain: 'Kurangi ' + (a + b) + ' dengan ' + a + ' untuk mendapat ' + b + '.' }
    if (id === 'M04') {
      const right = a + b - c + integer(random, -2, 2)
      const sign = a + b === c + right ? '=' : a + b > c + right ? '>' : '<'
      return question(a + ' + ' + b + '  □  ' + c + ' + (' + right + ')', ['<', '=', '>'], sign, random, (a + b) + ' ' + sign + ' ' + (c + right))
    }
    const value = difficulty === 0 ? a + b - c : difficulty === 1 ? a + b * c : (a + b) * c
    const prompt = difficulty === 0 ? a + ' + ' + b + ' − ' + c : difficulty === 1 ? a + ' + ' + b + ' × ' + c : '(' + a + ' + ' + b + ') × ' + c
    return numeric(prompt, value, random, prompt + ' = ' + value)
  })
}

const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111]
export const segments = ['━━', '┃', '┃', '━━', '┃', '┃', '━━']
export function rotate(mask: number, turns = 1) {
  for (let i = 0; i < turns; i++) mask = ((mask << 1) & 15) | (mask >> 3)
  return mask
}
export function neighbors(index: number, width: number, size: number) {
  return [index >= width ? index - width : -1, index % width < width - 1 && index + 1 < size ? index + 1 : -1,
    index + width < size ? index + width : -1, index % width > 0 ? index - 1 : -1]
}

function logic(id: Game[0], difficulty: Difficulty, random: Random): Task {
  if (id === 'L01') {
    const start = integer(random, 0, 3)
    const step = pick([1, 3], random)
    const shape = (i: number) => arrows[(start + i * step) % 4]
    return question(sequence(3).map(shape).join('   ') + '   ?', arrows, shape(3), random, 'Panah berputar 90° ' + (step === 1 ? 'searah' : 'berlawanan arah') + ' jarum jam.')
  }
  if (id === 'L02') {
    const odd = pick(['◤', '◥', '◣', '◢'], random)
    return question('Pilih bentuk tanpa simetri vertikal.', [...shuffle(['▲', '●', '◆', '■', '♥'], random).slice(0, 3), odd], odd, random, 'Segitiga siku-siku ini tidak memiliki simetri vertikal.')
  }
  if (id === 'L03') {
    const width = difficulty === 2 ? 4 : 3
    const goal = width * width - 1
    const path = [0]
    while (path.at(-1) !== goal) {
      const current = path.at(-1)!
      const directions = neighbors(current, width, goal + 1)
      path.push(pick([directions[1], directions[2]].filter(n => n >= 0), random))
    }
    const solved = sequence(goal + 1).map(() => 0)
    path.forEach((cell, i) => {
      for (const near of [path[i - 1], path[i + 1]]) {
        if (near !== undefined) solved[cell] |= 1 << neighbors(cell, width, goal + 1).indexOf(near)
      }
    })
    const cells = solved.map(mask => rotate(mask, integer(random, 0, 3)))
    if (cells[0] === solved[0]) cells[0] = rotate(cells[0])
    return { puzzle: { kind: 'pipes', prompt: 'Putar pipa dari sumber ke tujuan.', cells, width }, solution: solved, explain: 'Sambungkan setiap pipa aktif di kedua arah tanpa ujung terbuka.' }
  }
  if (id === 'L04') {
    const solution = [1, 2, 3, 4, 5, 6, 7, 8, 0]
    const cells = [...solution]
    let last = -1
    for (const _ of sequence(5 + difficulty * 4)) {
      const blank = cells.indexOf(0)
      const move = pick(neighbors(blank, 3, 9).filter(i => i >= 0 && i !== last), random)
      cells[blank] = cells[move]
      cells[move] = 0
      last = blank
    }
    return { puzzle: { kind: 'slide', prompt: 'Geser keping sampai tersusun 1–8.', cells, width: 3 }, solution, explain: 'Isi dari kiri atas dengan 1 sampai 8. Sisakan kanan bawah kosong.' }
  }
  if (id === 'L05') {
    const digits = shuffle([1, 2, 3, 4], random)
    const solution = sequence(16).map(i => digits[(i % 4 + [0, 2, 1, 3][Math.floor(i / 4)]) % 4])
    const cells = [...solution]
    let removed = 0
    for (const index of shuffle(sequence(16), random)) {
      cells[index] = 0
      if (countSudoku(cells) === 1) removed += 1
      else cells[index] = solution[index]
      if (removed === 4 + difficulty * 2) break
    }
    return { puzzle: { kind: 'sudoku', prompt: 'Isi 1–4 tanpa pengulangan pada baris, kolom, atau kotak 2×2.', cells, width: 4 }, solution, explain: 'Setiap baris, kolom, dan kotak 2×2 harus memuat angka 1–4.' }
  }
  const { cells, solution } = pick(matchPuzzles(), random)
  return { puzzle: { kind: 'match', prompt: 'Pindah satu batang untuk memperbaiki penjumlahan.', cells }, solution,
    explain: 'Pindah batang dari angka ' + (Math.floor(solution[0] / 7) + 1) + ' ke angka ' + (Math.floor(solution[1] / 7) + 1) + ' sesuai solusi.' }
}

function countSudoku(cells: number[]): number {
  const empty = cells.indexOf(0)
  if (empty < 0) return 1
  const row = Math.floor(empty / 4)
  const col = empty % 4
  const seen = cells.filter((_, i) => Math.floor(i / 4) === row || i % 4 === col ||
    (Math.floor(i / 8) === Math.floor(row / 2) && Math.floor((i % 4) / 2) === Math.floor(col / 2)))
  let count = 0
  for (const n of [1, 2, 3, 4]) if (!seen.includes(n)) {
    const next = [...cells]
    next[empty] = n
    count += countSudoku(next)
    if (count > 1) break
  }
  return count
}

function memory(id: Game[0], difficulty: Difficulty, random: Random): Task {
  if (id === 'I02') {
    const digits = sequence(4 + difficulty * 2).map(() => integer(random, 0, 9)).join('')
    return { puzzle: { kind: 'digits', prompt: 'Ketik ulang angka yang muncul.', observe: digits, count: digits.length }, solution: digits, explain: digits }
  }
  if (id === 'I04') {
    const width = 3 + difficulty
    const positions = shuffle(sequence(width * width), random).slice(0, 3 + difficulty * 2)
    return { puzzle: { kind: 'grid', prompt: 'Pilih kembali sel yang menyala.', width, count: positions.length, highlight: positions },
      solution: positions, explain: positions.map(i => 'ABCDEFG'[Math.floor(i / width)] + (i % width + 1)).join(', ') }
  }
  if (id === 'I03') {
    const solution = sequence(4 + difficulty).map(() => integer(random, 0, 3))
    const options = ['◆ Merah', '● Biru', '▲ Kuning', '■ Hijau']
    return { puzzle: { kind: 'tiles', prompt: 'Ulangi urutan simbol.', options, count: solution.length, observe: solution.map(i => options[i].split(' ')[0]).join('  ') },
      solution, explain: solution.map(i => options[i]).join(' → ') }
  }
  if (id === 'I05') {
    const visible = shuffle(shapes, random).slice(0, 3 + difficulty)
    const missing = pick(visible, random)
    const task = question('Mana simbol yang menghilang?', [missing, ...shuffle(shapes.filter(s => !visible.includes(s)), random).slice(0, 3)], missing, random)
    task.puzzle.observe = visible.join('  ')
    task.puzzle.prompt += '  ' + visible.filter(s => s !== missing).join(' ')
    return task
  }
  const labels = shapes.slice(0, 4 + difficulty - 1)
  const solution = shuffle([...labels, ...labels], random)
  return { puzzle: { kind: 'pairs', prompt: 'Temukan pasangan simbol.', width: labels.length >= 4 ? 4 : 3, count: solution.length, observe: solution.join(' ') },
    solution: solution.map(symbol => shapes.indexOf(symbol)), explain: solution.join(' ') }
}

function reflex(id: Game[0], difficulty: Difficulty, random: Random): Task[] {
  if (id === 'R01') return [{ puzzle: { kind: 'reaction', prompt: 'Tunggu sinyal, lalu tekan sekarang.' }, solution: 1, explain: 'Waktu dihitung sejak sinyal muncul.' }]
  if (id === 'R03') {
    const options = shuffle(sequence(20).map(i => String(i + 1)), random)
    return sequence(20).map(n => ({ puzzle: { kind: 'choice', prompt: 'Ketuk angka ' + (n + 1), options, width: 5 },
      solution: options.indexOf(String(n + 1)), explain: String(n + 1) }))
  }
  if (id === 'R04') {
    const [base, odd] = shuffle(pick([['◆', '◇'], ['◉', '◎'], ['★', '✦'], ['▰', '▱'], ['✿', '❀']], random), random)
    const options = sequence(16 + difficulty * 4).map(() => base)
    const solution = integer(random, 0, options.length - 1)
    options[solution] = odd
    return [{ puzzle: { kind: 'choice', prompt: 'Ketuk satu simbol yang berbeda.', options, width: 4 }, solution, explain: 'Simbol yang berbeda adalah ' + odd + '.' }]
  }
  if (id === 'R02') return sequence(3).map(() => {
    const [name, shade] = shuffle(sequence(4), random)
    const task = question('Pilih warna tinta.', colorNames, colorNames[shade], random)
    task.puzzle.observe = colorNames[name]
    task.puzzle.tint = ink[shade]
    return task
  })
  return sequence(4).map(() => {
    const i = integer(random, 0, 3)
    const opposite = random() > .5
    return question((opposite ? 'Pilih arah kebalikan' : 'Ikuti panah') + '   ' + arrows[i], arrows, arrows[(i + (opposite ? 2 : 0)) % 4], random)
  })
}

function words(id: Game[0], difficulty: Difficulty, random: Random): Task[] {
  const set = wordSets[difficulty]
  const [word, hint] = pick<readonly [string, string]>(set, random)
  if (id === 'K01') {
    const options = shuffle([...word], random)
    const remaining = sequence(options.length)
    const solution = [...word].map(letter => remaining.splice(remaining.findIndex(i => options[i] === letter), 1)[0])
    return [{ puzzle: { kind: 'tiles', prompt: hint, options, count: word.length, target: 1 }, solution, explain: word }]
  }
  if (id === 'K02') return [question(hint + '. Terdiri dari ' + word.length + ' huruf.', [word, ...shuffle(set.filter(([key]) => key !== word), random).slice(0, 3).map(([key]) => key)], word, random)]
  if (id === 'K03') {
    const keys = shuffle(['API', 'AIR', 'ROTI', 'KOPI', 'MEJA', 'BUKU', 'NASI', 'BOLA'], random).slice(0, 3)
    const width = 6
    const options = sequence(36).map(() => pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), random))
    const rows = shuffle(sequence(width), random)
    const solution = keys.flatMap((key, index) => {
      const start = rows[index] * width + integer(random, 0, width - key.length)
      ;[...key].forEach((letter, offset) => { options[start + offset] = letter })
      return [start, start + key.length - 1]
    })
    return [{ puzzle: { kind: 'search', prompt: 'Pilih huruf pertama dan terakhir setiap kata.', options, width, words: keys }, solution, explain: keys.join(', ') }]
  }
  if (id === 'K04') {
    const [clue, answer] = pick([['🌧️ ☂️', 'Payung'], ['🦷 🪥', 'Sikat gigi'], ['🏖️ 🏊', 'Pantai'], ['🚂 🛤️', 'Kereta api'], ['📚 📖', 'Buku']], random)
    return [question('Tebak benda atau tempat: ' + clue, [answer, ...shuffle(['Topi', 'Perahu', 'Tas', 'Gunung'], random).slice(0, 3)], answer, random)]
  }
  return shuffle(trivia, random).slice(0, 3).map(([prompt, solution, ...distractors]) =>
    question(prompt, [solution, ...distractors], solution, random, 'Jawaban yang tepat adalah ' + solution + '.'))
}

export function createChallenge(game: Game, difficulty: Difficulty, random: Random): Challenge {
  const [id, , category] = game
  const tasks = category === 0 ? arithmetic(id, difficulty, random) : category === 1 ? [logic(id, difficulty, random)]
    : category === 2 ? [memory(id, difficulty, random)] : category === 3 ? reflex(id, difficulty, random) : words(id, difficulty, random)
  const watch = id === 'R01' ? integer(random, 1500, 4000) : id === 'I02' ? 3000 : id === 'I05' ? 5000 : category === 2 ? 4000 : 0
  return { game, tasks, watch, total: id === 'I01' ? (tasks[0].puzzle.count ?? 0) / 2 : id === 'K03' ? 3 : tasks.length }
}

export function validAnswer(value: unknown): value is Answer {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 && value <= 128
  if (typeof value === 'string') return value.length <= 48
  if (!Array.isArray(value) || value.length > 40) return false
  return value.every(item => typeof item === 'number' ? Number.isInteger(item) && item >= 0 && item <= 128 :
    Array.isArray(item) && item.length === 3 && [item[0], item[2]].every(i => Number.isInteger(i) && i >= 0 && i <= 14) &&
    ['+', '−', '×', '÷'].includes(item[1]))
}

export function expression(numbers: number[], operations: Operation[]) {
  const cards = new Map(numbers.map((n, i) => [i, { n, d: 1, text: String(n) }]))
  for (const [i, op, j] of operations) {
    const a = cards.get(i)
    const b = cards.get(j)
    if (!a || !b || i === j || op === '÷' && !b.n) return
    const n = op === '+' ? a.n * b.d + b.n * a.d :
      op === '−' ? a.n * b.d - b.n * a.d : op === '×' ? a.n * b.n : a.n * b.d
    const d = op === '÷' ? a.d * b.n : a.d * b.d
    cards.delete(i)
    cards.delete(j)
    cards.set(numbers.length + (numbers.length - cards.size - 2), { n, d, text: '(' + a.text + ' ' + op + ' ' + b.text + ')' })
  }
  return cards
}

const list = (answer: Answer): number[] | undefined =>
  Array.isArray(answer) && answer.every((n): n is number => typeof n === 'number') ? answer : undefined
const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((item, i) => item === b[i])

function pipeConnected(initial: number[], rotations: number[], width: number) {
  if (initial.length !== rotations.length || rotations.some(n => n > 3)) return false
  const board = initial.map((mask, i) => rotate(mask, rotations[i]))
  const seen = new Set<number>()
  const visit = [0]
  while (visit.length) {
    const i = visit.pop()!
    if (seen.has(i)) continue
    seen.add(i)
    const next = neighbors(i, width, board.length)
    for (let dir = 0; dir < 4; dir++) if (board[i] & (1 << dir)) {
      const j = next[dir]
      if (j < 0 || !(board[j] & (1 << ((dir + 2) % 4)))) return false
      visit.push(j)
    }
  }
  return seen.has(board.length - 1)
}

export function matchResult(cells: number[], from: number, to: number) {
  if (from < 0 || to < 0 || from >= 21 || to >= 21 || from === to) return false
  const a = Math.floor(from / 7)
  const b = Math.floor(to / 7)
  if (!(cells[a] & 1 << (from % 7)) || cells[b] & 1 << (to % 7)) return false
  const board = [...cells]
  board[a] ^= 1 << (from % 7)
  board[b] |= 1 << (to % 7)
  const [x, y, z] = board.map(mask => masks.indexOf(mask))
  return x >= 0 && y >= 0 && x + y === z
}

let matchBank: { cells: number[], solution: number[] }[] | undefined
function matchPuzzles() {
  if (matchBank) return matchBank
  matchBank = []
  for (const a of sequence(10)) for (const b of sequence(10 - a)) {
    const solved = [masks[a], masks[b], masks[a + b]]
    for (const from of sequence(21)) for (const to of sequence(21)) {
      const i = Math.floor(from / 7)
      const j = Math.floor(to / 7)
      if (!(solved[i] & 1 << (from % 7)) || solved[j] & 1 << (to % 7)) continue
      const cells = [...solved]
      cells[i] ^= 1 << (from % 7)
      cells[j] |= 1 << (to % 7)
      const [x, y, z] = cells.map(mask => masks.indexOf(mask))
      if (x >= 0 && y >= 0 && z >= 0 && x + y !== z) matchBank.push({ cells, solution: [to, from] })
    }
  }
  return matchBank
}

export function check(task: Task, answer: Answer) {
  const { puzzle, solution } = task
  if (puzzle.kind === 'choice' || puzzle.kind === 'digits' || puzzle.kind === 'reaction') return answer === solution
  if (puzzle.kind === 'math') {
    if (!Array.isArray(answer) || !answer.every(Array.isArray)) return false
    const result = expression(puzzle.cells!, answer as Operation[])
    if (!result || !answer.length || puzzle.count && result.size !== 1) return false
    return [...result.entries()].some(([id, value]) => id >= puzzle.cells!.length && value.n === puzzle.target! * value.d)
  }
  const values = list(answer)
  if (!values) return false
  if (puzzle.kind === 'pipes') return pipeConnected(puzzle.cells!, values, puzzle.width!)
  if (puzzle.kind === 'match') return values.length === 2 && matchResult(puzzle.cells!, values[0], values[1])
  if (puzzle.kind === 'tiles' && puzzle.target === 1) return new Set(values).size === values.length &&
    values.map(i => puzzle.options![i]).join('') === task.explain && values.length === puzzle.options!.length
  if (puzzle.kind === 'grid') return same([...values].sort(), [...(solution as number[])].sort())
  if (puzzle.kind === 'slide') {
    const board = [...puzzle.cells!]
    for (const move of values) {
      const blank = board.indexOf(0)
      if (!neighbors(blank, 3, board.length).includes(move)) return false
      board[blank] = board[move]
      board[move] = 0
    }
    return same(board, solution as number[])
  }
  return same(values, solution as number[])
}

export function pipeAnswer(task: Task) {
  return task.puzzle.cells!.map((n, i) => [0, 1, 2, 3].find(turns => rotate(n, turns) === (task.solution as number[])[i]) ?? 0)
}
