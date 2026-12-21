import { archiveApp } from './archive.js'

const preview = process.argv.includes('--preview-only')
const archive = archiveApp()
const app = preview ? (await import('./app.js')).createApp() : archive.app
const server = app.listen(3000, '127.0.0.1', () => {
  console.log(preview ? 'Practice preview' : 'Local IPL archive', 'at http://127.0.0.1:3000')
})
function shutdown() {
  server.close()
  void archive.close()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
