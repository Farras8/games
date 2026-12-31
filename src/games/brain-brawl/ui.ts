import { expression, neighbors, rotate, type Answer, type Operation, type Puzzle } from './puzzles'
import type { Snapshot } from './engine'

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', style = '') {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (style) node.className = style
  return node
}
export function button(name: string, click: () => void, primary = false) {
  const node = element('button', name, 'bb-button' + (primary ? ' bb-primary' : ''))
  node.type = 'button'
  node.onclick = click
  return node
}
export function group(...children: HTMLElement[]) {
  const row = element('div', '', 'bb-actions')
  row.append(...children)
  return row
}
export function labeled(label: string, control: HTMLElement) {
  const node = element('label', '', 'bb-field')
  node.append(element('span', label), control)
  return node
}
export function select(label: string, choices: [string, string][], value: string, changed: (value: string) => void) {
  const node = element('select')
  for (const [id, title] of choices) node.add(new Option(title, id))
  node.value = value
  node.onchange = () => changed(node.value)
  return labeled(label, node)
}
export function toggle(label: string, enabled: boolean, changed: (value: boolean) => void) {
  const node = element('input')
  node.type = 'checkbox'
  node.checked = enabled
  node.onchange = () => changed(node.checked)
  return labeled(label, node)
}

const shapes = ['◆', '●', '■', '▲', '✦', '☾', '♥', '✿']
const pipeIcons = ['', '╵', '╶', '└', '╷', '│', '┌', '├', '╴', '┘', '─', '┴', '┐', '┤', '┬', '┼']

export class Draft {
  selection: number[] = []
  operations: Operation[] = []
  digits = ''
  operation: Operation[1] = '+'
  values: number[] = []
  previous = -1
  private key = ''
  reset(key: string, puzzle?: Puzzle) {
    if (key === this.key) return
    this.key = key
    this.clear(puzzle)
  }
  clear(puzzle?: Puzzle) {
    this.selection = []
    this.operations = []
    this.digits = ''
    this.values = puzzle?.kind === 'pipes' ? puzzle.cells!.map(() => 0) : [...(puzzle?.cells ?? [])]
    this.previous = -1
  }
}

export function answerBoard(state: Snapshot, draft: Draft, send: (answer: Answer) => void, redraw: () => void) {
  const puzzle = state.puzzle!
  const board = element('div', '', 'bb-puzzle')
  const acting = state.phase === 'answer' && state.pausedAt === null
  const grid = (width: number) => {
    const node = element('div', '', 'bb-grid')
    node.style.setProperty('--columns', String(width))
    board.append(node)
    return node
  }
  function cell(label: string, action: () => void, picked = false, title = label) {
    const node = button(label, action)
    node.classList.add('bb-cell')
    node.setAttribute('aria-label', title)
    node.setAttribute('aria-pressed', String(picked))
    return node
  }
  const confirm = (answer: () => Answer, ready: boolean) => {
    const lock = button('Kunci jawaban', () => send(answer()), true)
    lock.disabled = !ready
    board.append(group(button('Atur ulang', () => { draft.clear(puzzle); redraw() }), lock))
  }

  if (puzzle.kind === 'reaction') {
    const reaction = button(acting ? 'Tekan sekarang!' : 'Tunggu sinyal…', () => send(1), acting)
    reaction.classList.add('bb-react')
    board.append(reaction)
    return board
  }
  if (!acting) {
    if (puzzle.kind === 'pairs' && puzzle.observe) {
      const tiles = grid(puzzle.width!)
      for (const symbol of puzzle.observe.split(' ')) tiles.append(element('span', symbol, 'bb-cell bb-selected'))
    } else if (puzzle.highlight) {
      const tiles = grid(puzzle.width!)
      for (let i = 0; i < puzzle.width! ** 2; i++) {
        const visible = puzzle.highlight.includes(i)
        tiles.append(element('span', visible ? '✦' : '·', 'bb-cell' + (visible ? ' bb-selected' : '')))
      }
    } else board.append(element('p', puzzle.observe ?? '', 'bb-observe'))
    return board
  }
  if (puzzle.kind === 'choice') {
    if (puzzle.tint) {
      const word = element('p', puzzle.observe, 'bb-observe')
      word.style.color = puzzle.tint
      board.append(word)
    }
    const tiles = grid(puzzle.width ?? 2)
    puzzle.options!.forEach((option, i) => {
      const node = cell(option, () => send(i))
      if (!puzzle.width) node.dataset.shortcut = String(i + 1)
      tiles.append(node)
    })
  } else if (puzzle.kind === 'digits') {
    board.append(element('output', draft.digits || '□', 'bb-observe'))
    const tiles = grid(5)
    for (const digit of '1234567890') {
      const node = cell(digit, () => { if (draft.digits.length < puzzle.count!) draft.digits += digit; redraw() })
      node.dataset.shortcut = digit
      tiles.append(node)
    }
    board.append(button('Hapus satu angka', () => { draft.digits = draft.digits.slice(0, -1); redraw() }))
    confirm(() => draft.digits, draft.digits.length === puzzle.count)
  } else if (puzzle.kind === 'tiles' || puzzle.kind === 'grid') {
    const options = puzzle.options ?? Array.from({ length: puzzle.width! ** 2 }, (_, i) => '·')
    const unique = puzzle.kind === 'grid' || puzzle.target === 1
    board.append(element('output', puzzle.kind === 'grid' ? draft.selection.length + '/' + puzzle.count + ' sel'
      : draft.selection.map(i => options[i]).join(puzzle.target === 1 ? '' : ' · ') || '…', 'bb-selection'))
    const tiles = grid(puzzle.width ?? Math.min(6, options.length))
    options.forEach((label, i) => {
      const picked = unique && draft.selection.includes(i)
      const title = puzzle.kind === 'grid' ? 'Sel ' + (Math.floor(i / puzzle.width!) + 1) + ', ' + (i % puzzle.width! + 1) : label
      tiles.append(cell(picked && puzzle.kind === 'grid' ? '✦' : label, () => {
        if (picked) draft.selection.splice(draft.selection.indexOf(i), 1)
        else if (draft.selection.length < puzzle.count!) draft.selection.push(i)
        redraw()
      }, picked, title))
    })
    if (!unique) board.append(button('Urungkan', () => { draft.selection.pop(); redraw() }))
    confirm(() => [...draft.selection], draft.selection.length === puzzle.count)
  } else if (puzzle.kind === 'math') {
    const current = expression(puzzle.cells!, draft.operations)!
    board.append(element('p', 'Target ' + puzzle.target, 'bb-observe'))
    const tiles = grid(Math.min(4, Math.max(2, current.size)))
    for (const [i, value] of current) tiles.append(cell(value.d === 1 ? String(value.n) : value.n + '/' + value.d, () => {
      if (draft.previous === -1) draft.previous = i
      else if (draft.previous === i) draft.previous = -1
      else {
        const step: Operation = [draft.previous, draft.operation, i]
        if (expression(puzzle.cells!, [...draft.operations, step])) { draft.operations.push(step); draft.previous = -1 }
      }
      redraw()
    }, draft.previous === i, value.text))
    const choices = (['+', '−', '×', '÷'] as const).map(op => cell(op, () => { draft.operation = op; redraw() }, draft.operation === op))
    board.append(group(...choices, button('Urungkan', () => { draft.operations.pop(); draft.previous = -1; redraw() })))
    if (current.size === 1) board.append(element('p', [...current.values()][0].text + ' → ' + ([...current.values()][0].n / [...current.values()][0].d), 'bb-selection'))
    confirm(() => draft.operations, puzzle.count ? current.size === 1 : draft.operations.length > 0)
  } else if (puzzle.kind === 'pipes' || puzzle.kind === 'slide' || puzzle.kind === 'sudoku') {
    const width = puzzle.width!
    const tiles = grid(width)
    puzzle.cells!.forEach((original, i) => {
      const value = draft.values[i]
      const pipe = puzzle.kind === 'pipes'
      const label = pipe ? (i === 0 ? 'S ' : i === puzzle.cells!.length - 1 ? 'T ' : '') + (pipeIcons[rotate(original, value)] || '·') : String(value || '·')
      const node = cell(label, () => {
        if (pipe) draft.values[i] = (value + 1) % 4
        else if (puzzle.kind === 'sudoku') draft.previous = i
        else {
          const blank = draft.values.indexOf(0)
          if (neighbors(blank, width, draft.values.length).includes(i) && draft.selection.length < 40) {
            draft.values[blank] = value
            draft.values[i] = 0
            draft.selection.push(i)
          }
        }
        redraw()
      }, draft.previous === i, 'Sel ' + (i + 1) + ', ' + label)
      node.disabled = puzzle.kind === 'sudoku' && Boolean(original)
      tiles.append(node)
    })
    if (puzzle.kind === 'sudoku') board.append(group(...[1, 2, 3, 4].map(n => button(String(n), () => {
      if (draft.previous >= 0) { draft.values[draft.previous] = n; redraw() }
    }))))
    confirm(() => puzzle.kind === 'slide' ? draft.selection : draft.values,
      puzzle.kind === 'pipes' || puzzle.kind === 'slide' && draft.selection.length > 0 || puzzle.kind === 'sudoku' && !draft.values.includes(0))
  } else if (puzzle.kind === 'match') {
    const digits = element('div', '', 'bb-matches')
    puzzle.cells!.forEach((mask, number) => {
      if (number) digits.append(element('span', number === 1 ? '+' : '='))
      const digit = element('div', '', 'bb-match')
      for (let i = 0; i < 7; i++) {
        const position = number * 7 + i
        let visible = Boolean(mask & 1 << i)
        const original = visible
        if (draft.selection[0] === position) visible = false
        if (draft.selection[1] === position) visible = true
        const node = cell('', () => {
          if (draft.selection[0] === position) draft.selection = []
          else if (!draft.selection.length && original) draft.selection = [position]
          else if (draft.selection.length && !original) draft.selection = [draft.selection[0], position]
          redraw()
        }, visible, 'Angka ' + (number + 1) + ', batang ' + (i + 1) + (visible ? ' terisi' : ' kosong'))
        node.classList.add('bb-stick', 'bb-stick-' + i)
        digit.append(node)
      }
      digits.append(digit)
    })
    board.append(digits)
    const positions = puzzle.cells!.flatMap((mask, digit) => Array.from({ length: 7 }, (_, i) => ({
      id: digit * 7 + i, label: 'Angka ' + (digit + 1) + ', batang ' + (i + 1), present: Boolean(mask & 1 << i),
    })))
    for (const [index, present] of [[0, true], [1, false]] as const) {
      board.append(select(present ? 'Batang asal' : 'Posisi tujuan', [['', 'Pilih'], ...positions.filter(item => item.present === present)
        .map(item => [String(item.id), item.label] as [string, string])], String(draft.selection[index] ?? ''), value => {
        if (!value) draft.selection = draft.selection.slice(0, index)
        else if (index === 0) draft.selection = [Number(value)]
        else if (draft.selection.length) draft.selection[1] = Number(value)
        redraw()
      }))
    }
    confirm(() => draft.selection, draft.selection.length === 2)
  } else if (puzzle.kind === 'pairs' || puzzle.kind === 'search') {
    const tiles = grid(puzzle.width!)
    if (puzzle.words) board.prepend(element('p', puzzle.words.map((word, i) => state.found.includes(i) ? '✓ ' + word : word).join('  ·  ')))
    const count = puzzle.count ?? puzzle.options!.length
    for (let i = 0; i < count; i++) {
      const known = state.memory?.find(card => card.index === i)
      const visible = puzzle.kind === 'pairs' ? (known ? shapes[known.symbol] : '?') : puzzle.options![i]
      const node = cell(visible, () => {
        if (puzzle.kind === 'pairs') send(i)
        else if (draft.previous !== -1) {
          const start = draft.previous
          draft.previous = -1
          send([start, i])
        } else { draft.previous = i; redraw() }
      }, draft.previous === i || Boolean(known), 'Sel ' + (i + 1) + ', ' + visible)
      if (puzzle.kind === 'pairs') node.disabled = Boolean(known) || (state.memory?.filter(tile => !state.found.includes(tile.index)).length ?? 0) >= 2
      tiles.append(node)
    }
  }
  return board
}
