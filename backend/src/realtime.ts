import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { createApp } from './app.js'
import type { Store } from './store.js'

type Notice = { source: 'synthetic'; season: 2027; version: number }
type Events = { 'auction:updated': (notice: Notice) => void }

export function simulationServer(store: Store, manual: boolean) {
  if (store.mode !== 'simulation') throw Error('Socket.IO requires the simulation database')
  const io = new Server<{}, Events>({
    transports: ['websocket'],
    serveClient: false,
    allowRequest: (req, allow) => {
      const origin = req.headers.origin
      allow(null, !origin || /^http:\/\/(127\.0\.0\.1|localhost):(3000|5173|4173)$/.test(origin))
    },
  })

  const notifyingStore: Store = {
    ...store,
    async save(data) {
      const result = await store.save(data)
      if (result.changed) {
        io.emit('auction:updated', {
          source: 'synthetic',
          season: 2027,
          version: result.snapshot.version,
        })
      }
      return result
    },
  }
  const server = createServer(createApp(undefined, notifyingStore, manual))
  io.attach(server)
  return { server, io }
}
