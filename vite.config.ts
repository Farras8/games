import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: {
    strictPort: true,
    proxy: { '/socket.io': { target: 'ws://127.0.0.1:3001', ws: true } },
  },
  preview: {
    proxy: { '/socket.io': { target: 'ws://127.0.0.1:3001', ws: true } },
  },
})
