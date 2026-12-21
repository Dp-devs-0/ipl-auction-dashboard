import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from '../dist/provider.js'
import { Synchronizer } from '../dist/sync.js'
import { createLiveApp } from '../dist/app.js'
import { once } from 'node:events'

const success = async () => ({ changed: true, snapshot: { version: 1 } })

test('manual mode isolates practice and refuses unconfigured refresh', async (t) => {
  assert.throws(() => createLiveApp({ source: 'synthetic' }), /live store/)
  const server = createLiveApp({
    source: 'live',
    connected: () => true,
    read: async () => null,
  }).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1/auctions/2027'
  const status = await (await fetch(base + '/sync/status')).json()
  assert.equal(status.polling, false)
  assert.equal(status.configured, false)
  assert.equal((await fetch(base + '/snapshot')).status, 404)
  assert.equal((await fetch(base + '/snapshot/save', { method: 'POST' })).status, 404)
  assert.equal((await fetch(base + '/snapshot/stored')).status, 404)
  assert.equal((await fetch(base + '/sync/refresh')).status, 404)
  const response = await fetch(base + '/sync/refresh', { method: 'POST' })
  assert.equal(response.status, 503)
  assert.equal((await response.json()).error.code, 'LIVE_PROVIDER_NOT_CONFIGURED')
  assert.equal(
    (
      await fetch(base + '/sync/refresh', {
        method: 'POST',
        headers: { 'X-Demo-Scenario': 'after' },
      })
    ).status,
    400,
  )
})

test('overlapping refresh cannot start a second read', async () => {
  const sync = new Synchronizer()
  const pending = Promise.withResolvers()
  const first = sync.run(() => pending.promise)
  assert.equal(sync.status().running, true)
  await assert.rejects(
    sync.run(() => assert.fail('unexpected read')),
    { code: 'SYNC_IN_PROGRESS' },
  )
  pending.resolve(await success())
  await first
  assert.equal(sync.status().running, false)
})

test('throttling preserves success and blocks reads until retry time', async () => {
  let now = 0
  const sync = new Synchronizer(() => now)
  await sync.run(success)
  const previous = sync.status().lastSuccess
  await assert.rejects(
    sync.run(async () => {
      throw new ApiError(429, 'LIMITED', '60')
    }),
    { status: 429 },
  )
  assert.deepEqual(sync.status().lastSuccess, previous)
  assert.equal(sync.status().lastFailure.code, 'LIMITED')
  now = 59999
  await assert.rejects(
    sync.run(() => assert.fail('unexpected read')),
    { retryAfter: '1' },
  )
  now++
  await sync.run(async () => ({ changed: false, snapshot: { version: 1 } }))
  assert.equal(sync.status().lastSuccess.changed, false)
  assert.equal(sync.status().lastFailure, null)
})
