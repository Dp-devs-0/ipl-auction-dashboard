import { archiveApp } from '../dist/archive.js'
import mongoose from 'mongoose'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'

const port = Number(process.env.AUCTION_DB_PORT ?? 27027)
const client = new mongoose.mongo.MongoClient('mongodb://127.0.0.1:' + port, {
  serverSelectionTimeoutMS: 4000,
})
const db = client.db('auction_refresh_test_' + randomUUID().replaceAll('-', ''))
const collection = db.collection('snapshots')
const original = await client
  .db('auction_live')
  .collection('snapshots')
  .findOne({ _id: 'ipl-2027-official-once' })
assert.ok(original)
const calls = []
let scenario = 'ok'
async function replay(url) {
  const key = url.split('/').pop()
  calls.push(key)
  if (scenario === 'denied') return new Response('', { status: 403 })
  if (scenario === 'limited') return new Response('', { status: 429 })
  const record = original.requests.find((r) => r.url === url)
  assert.ok(record, key)
  const data =
    key === 'details'
      ? { ...original.auction }
      : {
          competition: 'ipl',
          seasonYear: 2027,
          auctionStatus: 'completed',
          lastUpdatedAt: record.sourceUpdatedAt,
          meta: record.meta,
          ...(key === 'teams'
            ? { teams: original.teams }
            : {
                players: key.includes('filter')
                  ? original.topBuys
                  : original.players.filter((p) => p.status === key),
              }),
        }
  if (scenario === 'partial' && key === 'sold') data.players.pop()
  if (scenario === 'stale') data.lastUpdatedAt = '2001-01-01T00:00:00.000Z'
  if (scenario === 'busy') await new Promise((resolve) => setTimeout(resolve, 60))
  return Response.json({ data })
}
const api = archiveApp(port, replay, db.databaseName)
const server = api.app.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/api/v1/auctions/2027'
const refresh = () =>
  fetch(url + '/refresh', { method: 'POST', headers: { 'X-Auction-Source': 'official' } })
try {
  await collection.insertOne(original)
  assert.equal((await fetch(url + '/snapshot/stored')).status, 200)
  assert.equal((await fetch(url + '/refresh', { method: 'POST' })).status, 403)
  assert.equal(calls.length, 0)
  const res = await refresh()
  const body = await res.json()
  assert.equal(res.status, 200, JSON.stringify(body.error))
  assert.equal(body.polling, false)
  assert.equal(body.snapshot.players.length, original.players.length)
  assert.equal(calls.length, 6)
  assert.equal(new Set(calls).size, 6)
  const saved = await collection.findOne({})
  assert.equal(saved.savedAt.toISOString(), body.snapshot.savedAt)
  assert.notEqual(saved.savedAt.getTime(), original.savedAt.getTime())
  for (const [name, status] of [
    ['partial', 502],
    ['stale', 409],
    ['denied', 403],
  ]) {
    scenario = name
    assert.equal((await refresh()).status, status)
    assert.deepEqual(await collection.findOne({}), saved)
  }
  scenario = 'busy'
  const results = await Promise.all([refresh(), refresh()])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  scenario = 'limited'
  const before = calls.length
  assert.equal((await refresh()).status, 429)
  assert.equal((await refresh()).status, 429)
  assert.equal(calls.length, before + 1)
  console.log(
    'PASS snapshot replay, atomic save, partial/stale rejection, access denial, concurrent clicks and backoff',
  )
} finally {
  server.close()
  await api.close()
  await db.dropDatabase()
  await client.close()
}
