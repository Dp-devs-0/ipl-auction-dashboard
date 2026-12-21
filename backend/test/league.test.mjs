import test from 'node:test'
import assert from 'node:assert/strict'
import league from '../../postman/mocks/auction/league.js'
import { snapshot } from '../dist/service.js'

test('all 241 auction states reconcile and preserve earlier outcomes', async () => {
  const settled = new Map()
  for (let lot = 0; lot <= 240; lot++) {
    const m = league(lot)
    const s = await snapshot(
      async () => ({
        auction: m.get('details'),
        teams: m.get('teams'),
        sold: m.get('sold'),
        unsold: m.get('unsold'),
        pending: m.get('to-be-auctioned'),
      }),
      'lot-' + lot,
    )
    assert.equal(s.teams.length, 10)
    assert.equal(s.players.length, 240)
    assert.equal(new Set(s.players.map((p) => p.displayName)).size, 240)
    assert.ok(s.teams.every((t) => t.purseRemaining >= 0 && t.playersBought <= 25))
    assert.equal(s.topBuy?.id, m.get('sold?filter=top_buys').players[0]?.id)
    for (const p of s.players) {
      if (settled.has(p.id)) assert.deepEqual(p, settled.get(p.id))
      if (p.status !== 'PENDING') settled.set(p.id, p)
    }
    assert.equal(settled.size, lot)
  }
})
