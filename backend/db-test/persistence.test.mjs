import test from 'node:test'
import assert from 'node:assert/strict'
import { writeFile, readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { connectStore } from '../dist/store.js'
import { createApp } from '../dist/app.js'
import { snapshot } from '../dist/service.js'
import { readMock } from '../dist/provider.js'
import { verifyRealtime } from './realtime.mjs'

async function runCollection(name) {
  const path = '../postman/collections/' + name + '.postman_collection.json'
  const file = resolve(path)
  const collection = JSON.parse(await readFile(file, 'utf8'))
  for (const item of collection.item) {
    assert.equal(new URL(item.request.url).origin, 'http://127.0.0.1:3003')
  }
  const args = [
    'collection',
    'run',
    path,
    '--ignore-redirects',
    '--no-report-events',
    '--timeout-request',
    '6000',
  ]
  const win = process.platform === 'win32'
  const child = spawn(
    win ? 'cmd.exe' : 'postman',
    win ? ['/d', '/c', 'postman.cmd', ...args] : args,
    { env: { ...process.env, NO_COLOR: '1', NO_PROXY: '127.0.0.1,localhost' } },
  )
  let log = ''
  child.stdout.setEncoding('utf8').on('data', (chunk) => {
    log += chunk
  })
  child.stderr.pipe(process.stderr)
  const [code] = await once(child, 'close')
  await writeFile(
    '../evidence/' + name + '-postman.txt',
    new Date().toISOString() +
      ' Isolated synthetic database\n' +
      log +
      '\nExit code ' +
      code +
      '\n',
  )
  assert.equal(code, 0, log.slice(-1500))
}

test('local practice persistence', async (t) => {
  const root = 'auction-test-' + randomUUID()
  const docker = (...args) =>
    execFileSync('docker', args, { encoding: 'utf8', timeout: 60000 }).trim()
  const volumes = new Set()
  let mongo, store, api, mock
  const start = async (folder) => {
    const volume = root + '-' + folder
    mongo = docker(
      'run',
      '--rm',
      '-d',
      '-p',
      '127.0.0.1::27017',
      '-v',
      volume + ':/data/db',
      'mongo:8.0',
    )
    volumes.add(volume)
    const port = Number(docker('port', mongo, '27017/tcp').split(':').pop())
    for (let attempt = 0; attempt < 30; attempt++) {
      if (docker('logs', '--tail', '60', mongo).includes('Waiting for connections')) break
      await wait(500)
    }
    store = await connectStore(port)
  }
  const stop = async () => {
    if (api?.listening) await new Promise((resolve) => api.close(resolve))
    await store?.close()
    if (mongo) docker('stop', mongo)
    store = mongo = undefined
  }
  try {
    process.env.PORT = '4617'
    mock = (await import('../../postman/mocks/auction/default.js')).default
    if (!mock.listening) await once(mock, 'listening')
    await start('http')
    api = createApp(readMock, store).listen(3003, '127.0.0.1')
    await once(api, 'listening')
    await t.test('Postman saves, reads, rejects regressions and survives throttling', () =>
      runCollection('persistence'),
    )
    await new Promise((resolve) => api.close(resolve))
    await store.close()
    const port = Number(docker('port', mongo, '27017/tcp').split(':').pop())
    store = await connectStore(port, 'simulation')
    assert.equal(await store.read(), null)
    api = createApp(readMock, store).listen(3003, '127.0.0.1')
    await once(api, 'listening')
    await t.test('manual league synchronization', () => runCollection('simulation'))
    await new Promise((resolve) => api.close(resolve))
    await t.test(
      'Socket.IO broadcasts committed versions only, two clients and reconnect catch-up',
      () => verifyRealtime(store),
    )
    await stop()

    await start('race')
    const first = await snapshot(readMock, 'before')
    const second = await snapshot(readMock, 'after')
    await t.test('concurrent inserts and updates change each version once', async () => {
      for (const data of [first, second]) {
        const outcomes = await Promise.all(Array.from({ length: 5 }, () => store.save(data)))
        assert.equal(outcomes.filter((x) => x.changed).length, 1)
      }
      assert.equal((await store.read()).version, 2)
    })
    const saved = await store.read()
    await t.test('reordered rows are identical, conflicting timestamps are rejected', async () => {
      const shuffled = { ...second, players: [...second.players].reverse() }
      assert.equal((await store.save(shuffled)).changed, false)
      const conflict = {
        ...second,
        auction: { ...second.auction, title: 'Conflicting test title' },
      }
      await assert.rejects(store.save(conflict), { code: 'TIMESTAMP_CONFLICT' })
      assert.deepEqual(await store.read(), saved)
    })
    await new Promise((resolve) => mock.close(resolve))
    await stop()
    await start('race')
    await t.test('disk restart retains version 2 without the mock', async () => {
      assert.deepEqual(await store.read(), saved)
      api = createApp(readMock, store).listen(3003, '127.0.0.1')
      await once(api, 'listening')
      const base = 'http://127.0.0.1:3003/api/v1/auctions/2027/snapshot'
      assert.equal((await fetch(base + '/save', { method: 'POST' })).status, 503)
      const result = await (await fetch(base + '/stored')).json()
      assert.equal(result.freshness, 'unverified')
      assert.equal(result.snapshot.version, 2)
      assert.equal(result.snapshot.teams.find((t) => t.id === 'A').purseRemaining, 6000000)
    })
  } finally {
    if (mock?.listening) mock.close()
    await stop()
    for (const volume of volumes) docker('volume', 'rm', volume)
  }
})
