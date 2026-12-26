import { createGameServer } from './game-server'

const { CLIENT_ORIGINS, NODE_ENV, PORT = '3001' } = process.env
const origins = (CLIENT_ORIGINS ?? (NODE_ENV === 'production' ? '' : 'http://localhost:5173,http://127.0.0.1:5173'))
  .split(',').map(origin => origin.trim()).filter(Boolean)
const game = createGameServer({ origins })
game.http.listen(Number(PORT), '0.0.0.0', () => console.log('Server pertandingan aktif pada port ' + PORT))
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void game.close())
