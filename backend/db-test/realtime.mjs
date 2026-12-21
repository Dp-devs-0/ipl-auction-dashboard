import assert from 'node:assert/strict'
import { once } from 'node:events'
import { io as client } from 'socket.io-client'
import { simulationServer } from '../dist/realtime.js'

export async function verifyRealtime(store) {
  const { server, io } = simulationServer(store, true)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  const base = url + '/api/v1/auctions/2027'
  const clients = [0, 1].map(() =>
    client(url, {
      transports: ['websocket'],
      autoConnect: false,
      forceNew: true,
      reconnection: false,
    }),
  )
  const received = [[], []]
  const next = (socket, event) => once(socket, event, { signal: AbortSignal.timeout(5000) })
  const connect = async (socket) => {
    const ready = next(socket, 'connect')
    socket.connect()
    await ready
    assert.equal(socket.io.engine.transport.name, 'websocket')
  }
  const read = async () => (await (await fetch(base + '/snapshot/stored')).json()).snapshot
  const advance = (lot, headers = {}) =>
    fetch(base + '/sync/refresh', {
      method: 'POST',
      headers: { 'X-Auction-Lot': String(lot), ...headers },
    })
  try {
    clients.forEach((socket, i) =>
      socket.on('auction:updated', (notice) => received[i].push(notice)),
    )
    await Promise.all(clients.map(connect))
    const initial = await read()
    const lot = Number(initial.scenario.slice(4))
    const v = initial.version
    const both = clients.map((socket) => next(socket, 'auction:updated'))
    const first = await advance(lot + 1)
    assert.equal(first.status, 200)
    await Promise.all(both)
    assert.equal((await read()).version, v + 1)
    const notice = { source: 'synthetic', season: 2027, version: v + 1 }
    assert.deepEqual(received, [[notice], [notice]])
    assert.equal((await (await advance(lot + 1)).json()).changed, false)
    assert.equal((await advance(lot)).status, 409)
    clients[1].disconnect()
    const update = next(clients[0], 'auction:updated')
    assert.equal((await advance(lot + 2)).status, 200)
    await update
    await connect(clients[1])
    const missed = await read()
    assert.equal(missed.version, v + 2)
    assert.equal(missed.scenario, 'lot-' + (lot + 2))
    assert.equal((await advance(lot + 3, { 'X-Demo-Scenario': 'limited' })).status, 429)
    assert.equal((await advance(lot + 3)).status, 429)
    // WebSocket packets are ordered. Drain both clients before checking for extra notices.
    const drained = clients.map((socket) => next(socket, 'test:drain'))
    io.emit('test:drain')
    await Promise.all(drained)
    assert.deepEqual(received, [[notice, { ...notice, version: v + 2 }], [notice]])
    assert.equal((await read()).version, v + 2)
    assert.equal((await (await fetch(base + '/sync/status')).json()).polling, false)
  } finally {
    clients.forEach((socket) => socket.close())
    await io.close()
  }
}
