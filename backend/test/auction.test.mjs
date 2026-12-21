import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readMock } from '../dist/provider.js'
import { snapshot } from '../dist/service.js'

let mock, fixture
before(async () => {
  // The practice server may already be running on its default port.
  process.env.PORT = '0'
  const ready = import('../../postman/mocks/auction/default.js')
  mock = (await ready).default
  if (!mock.listening) await once(mock, 'listening')
  fixture = await readMock('before', mock.address().port)
})
after(() => mock?.close())

for (const [reason, mutate] of Object.entries({
  'duplicate player': (f) => {
    f.pending.players[0].id = f.sold.players[0].id
  },
  'unknown buyer': (f) => {
    f.sold.players[0].soldTeam.id = 'missing'
  },
  'mixed snapshots': (f) => {
    f.teams.lastUpdatedAt = '2027-01-01T10:01:00Z'
  },
  'missing row': (f) => {
    f.unsold.meta.total++
  },
  'wrong balance': (f) => {
    f.teams.teams[0].purseRemaining++
  },
  'incorrect player count': (f) => {
    f.teams.teams[0].playersBought++
  },
})) {
  test('rejects ' + reason, async () => {
    const data = structuredClone(fixture)
    mutate(data)
    await assert.rejects(
      snapshot(async () => data, 'before'),
      { status: 502, code: 'INVALID_MOCK_DATA' },
    )
  })
}

test('rejects incomplete JSON data', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ status: 200, data: {} }, { headers: { 'X-Data-Source': 'synthetic' } }),
  )
  await assert.rejects(readMock('before'), { status: 502 })
})

test('redirect cannot change the mock origin', async (t) => {
  const stub = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 302, headers: { Location: '/elsewhere' } }),
  )
  await assert.rejects(readMock('before'), { status: 502 })
  assert.equal(stub.mock.callCount(), 1)
  assert.equal(stub.mock.calls[0].arguments[1].redirect, 'manual')
})

test('unavailable mock fails without fallback', async (t) => {
  const stub = t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('offline')
  })
  await assert.rejects(readMock('after'), { status: 503 })
  assert.equal(stub.mock.callCount(), 1)
})

test('throttling stops immediately', async (t) => {
  const spy = t.mock.method(globalThis, 'fetch')
  await assert.rejects(readMock('limited', mock.address().port), { status: 429, retryAfter: '60' })
  assert.equal(spy.mock.callCount(), 1)
})
