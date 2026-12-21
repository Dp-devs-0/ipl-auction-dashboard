import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { preview } from 'vite'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
let web
try {
  web = await preview({ preview: { port: 0 } })
  const page = await browser.newPage({ viewport: { width: 1420, height: 1000 } })
  page.setDefaultTimeout(12000)
  let reads = 0
  const external = []
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== '127.0.0.1') {
      external.push(url.hostname)
      return route.abort()
    }
    if (url.pathname.startsWith('/api/')) reads++
    return route.continue()
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const saved = page.waitForResponse((r) => r.url().endsWith('/snapshot/stored'))
  await page.goto('http://127.0.0.1:' + web.httpServer.address().port + '/')
  const body = await (await saved).json()
  assert.equal(body.polling, false)
  assert.equal(body.database, 'auction_live')
  const { teams, players } = body.snapshot
  await page.locator('.totals,.alert').first().waitFor()
  console.log(
    await page
      .locator('body')
      .innerText()
      .then((s) => s.slice(0, 400)),
  )
  const purse = teams.reduce((sum, t) => sum + t.purseRemaining, 0)
  assert.deepEqual(await page.locator('.totals b').allTextContents(), [
    '\u20b9223.25 Cr',
    '68',
    '\u20b9' + purse.toFixed(2) + ' Cr',
    '1',
  ])
  assert.match(await page.locator('.buy').first().innerText(), /Pathirana/)
  await page
    .locator('.buy .portrait img')
    .first()
    .evaluate((img) => img.decode())
  await page.screenshot({ path: '../evidence/player-overview.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: '../evidence/centre-mobile.png', fullPage: true })
  await page.selectOption('.compare select', '2')
  assert.equal(await page.locator('.rank strong').first().innerText().then(parseFloat), 9)
  await page.selectOption('.compare select', '0')
  for (const [i, n] of [
    [1, 68],
    [2, 227],
  ]) {
    await page.locator('.pills button').nth(i).click()
    await page.getByText(n + ' results').waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await page.locator('.pills button').first().click()
  await page.setViewportSize({ width: 1420, height: 1000 })
  const checkPrivacy = async () =>
    assert.doesNotMatch(
      await page.locator('body').innerText(),
      /database|mongodb|auction_live|27027|polling off/i,
    )
  await checkPrivacy()
  await page.locator('.buy').first().click()
  await page.locator('.squad').getByText('24 players').waitFor()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.locator('.team').first().click()
  await page.locator('.squad').getByText('Chennai Super Kings').waitFor()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByText('Players', { exact: true }).first().click()
  await page.selectOption('[aria-label="Status"]', 'Unsold')
  await page.getByText('227 results').waitFor()
  await page.getByText('Franchises', { exact: true }).first().click()
  assert.equal(await page.locator('.team').count(), 10)
  const names = players.filter((p) => p.status === 'sold').map((p) => p.displayName)
  for (const t of teams) {
    await page.locator('.team').filter({ hasText: t.name }).click()
    const squad = page.locator('.squad')
    await squad.getByText(t.name, { exact: true }).waitFor()
    assert.equal(await squad.locator('strong').innerText(), t.totalPlayers + ' players')
    assert.equal(
      await squad.locator('.breakdown b').first().innerText(),
      t.totalPlayers - t.playersBought + ' before auction',
    )
    assert.equal(await page.locator('tbody tr').count(), t.playersBought)
    const earlier = await squad.locator('.roster li').allTextContents()
    if (t.shortName === 'MI') {
      await squad
        .locator('.roster li')
        .filter({ hasText: 'Rohit Sharma' })
        .locator('img')
        .evaluate((img) => img.decode())
      await squad.screenshot({ path: '../evidence/player-squad.png' })
    }
    assert.equal(earlier.length, t.totalPlayers - t.playersBought)
    names.push(...earlier)
    await page.getByRole('button', { name: 'Franchises', exact: true }).click()
  }
  assert.equal(new Set(names.map((n) => n.toLowerCase().replace(/[^a-z]/g, ''))).size, 249)
  await page.locator('.team').filter({ hasText: 'Mumbai Indians' }).click()
  await page.getByText('8 results').waitFor()
  await page.fill('input[type=search]', 'Pathirana')
  assert.equal(await page.locator('tbody tr').count(), 1)
  const analytics = page.getByRole('button', { name: 'Analytics' })
  await analytics.focus()
  await page.keyboard.press('Enter')
  await page.locator('.insights').waitFor()
  assert.equal(await page.locator('main:focus').count(), 1)
  const values = page.locator('.insights ol strong')
  const spend = teams.map((t) =>
    players.reduce((sum, p) => (p.teamId === t.id ? sum + p.winningBid : sum), 0),
  )
  const currency = (amounts) =>
    amounts.sort((a, b) => b - a).map((n) => '\u20b9' + n.toFixed(2) + ' Cr')
  assert.deepEqual(await values.allTextContents(), currency(spend))
  for (const role of new Set(players.map((p) => p.role))) {
    const rows = players.filter((p) => p.role === role)
    const sold = rows.filter((p) => p.status === 'sold').length
    const item = page.locator('.insights ul li').filter({ hasText: role })
    assert.equal(
      await item.locator('strong').innerText(),
      ((sold * 100) / rows.length).toFixed(1) + '%',
    )
  }
  await page.screenshot({ path: '../evidence/phase7-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Purchases', exact: true }).click()
  assert.deepEqual(
    (await values.allTextContents()).map(Number),
    teams.map((t) => t.playersBought).sort((a, b) => b - a),
  )
  await page.getByRole('button', { name: 'Purse left' }).click()
  assert.deepEqual(await values.allTextContents(), currency(teams.map((t) => t.purseRemaining)))
  for (const width of [768, 320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow at ' + width,
    )
  }
  await page.screenshot({ path: '../evidence/phase7-mobile.png', fullPage: true })
  await page.locator('.insights ol button').filter({ hasText: 'Mumbai Indians' }).click()
  await page.locator('.squad').getByText('16 before auction').waitFor()
  await page.getByText('8 results').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('nav button')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.equal(reads, 1)
  // Exercise the UI without contacting IPL or writing to the live archive.
  let clicks = 0
  await page.route('**/refresh', async (route) => {
    const req = route.request()
    assert.equal(req.method(), 'POST')
    assert.equal(req.headers()['x-auction-source'], 'official')
    clicks++
    await route.fulfill(
      clicks === 1 ? { json: body } : { status: 502, json: { error: 'Refresh unavailable.' } },
    )
  })
  for (const [index, label] of ['Refresh', 'Refresh auction data'].entries()) {
    const refreshed = page.waitForResponse((r) => r.url().endsWith('/refresh'))
    await page.getByRole('button', { name: label, exact: true }).click()
    assert.equal((await refreshed).status(), index === 0 ? 200 : 502)
    await page.getByRole('button', { name: label, exact: true }).waitFor()
    assert.equal(clicks, index + 1)
  }
  await page.getByRole('alert').waitFor()
  assert.equal(await page.locator('.totals b').count(), 4)
  assert.equal(reads, 1)
  assert.deepEqual(external, [])
  await page.route('**/snapshot/stored', (route) => route.abort(), { times: 1 })
  await page.reload()
  await page.getByRole('alert').waitFor()
  await checkPrivacy()
  await page.getByRole('button', { name: 'Retry' }).click()
  await page.locator('.totals').waitFor()
  assert.equal(reads, 2)
  assert.deepEqual(errors, [])
  assert.deepEqual(external, [])
  console.log(
    'PASS local archive, filters, analytics, keyboard, responsive layout, single read and manual recovery',
  )
} finally {
  await browser.close()
  await web?.close()
}
