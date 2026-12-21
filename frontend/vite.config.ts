import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const target = 'http://127.0.0.1:3000'
const local = {
  host: '127.0.0.1',
  strictPort: true,
  proxy: {
    '/api/v1/auctions/2027/': { target },
  },
}
export default defineConfig(({ mode }) => {
  if (mode !== 'demo') return { plugins: [react()], server: local, preview: local }
  return {
    base: './',
    publicDir: false,
    build: { outDir: 'demo-dist' },
    plugins: [react()],
    resolve: {
      alias: [{ find: /^\.\/(useAuction|Logos|photos|rosters)$/, replacement: '/src/demo.tsx' }],
    },
  }
})
