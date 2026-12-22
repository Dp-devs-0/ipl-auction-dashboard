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
  async function checkLayout(view) {
    await page.mouse.move(0, 0)
    for (const width of [1420, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: width === 1420 ? 1000 : 844 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        view + ' overflow at ' + width)
      if (width === 1420 || width === 390) {
        await page.screenshot({ path: '../evidence/' + view + '-' + width + '.png' })
      }
    }
    await page.setViewportSize({ width: 1420, height: 1000 })
  }
  const profile = page.locator('.profile')
  const cards = profile.locator('.playerCards li')
  const squadView = (label) => profile.getByRole('button', { name: new RegExp('^' + label) })
  const openView = (name) => page.locator('nav').getByRole('button', { name, exact: true }).click()
  await profile.getByRole('heading', { name: 'Chennai Super Kings' }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: '../evidence/franchise-desktop.png' })
  for (const width of [1051, 850, 768, 640, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'profile overflow at ' + width)
    if (width === 390) await page.screenshot({ path: '../evidence/franchise-mobile.png' })
  }
  await page.setViewportSize({ width: 1420, height: 1000 })
  await openView('Overview')
  await page.locator('.totals,.alert').first().waitFor()
  console.log(
    await page
      .locator('body')
      .innerText()
      .then((s) => s.slice(0, 400)),
  )
  await checkLayout('overview')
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
  await profile.getByText('Mumbai Indians').waitFor()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.locator('.team').first().click()
  await profile.getByText('Chennai Super Kings').waitFor()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByText('Players', { exact: true }).first().click()
  await checkLayout('players')
  await page.selectOption('[aria-label="Status"]', 'Unsold')
  await page.getByText('227 results').waitFor()
  await openView('Teams')
  await profile.getByText('Compare team purses').click()
  await checkLayout('purses')
  assert.equal(await page.locator('.team').count(), 10)
  await page.locator('.team').first().click()
  const names = []
  for (const t of teams) {
    await profile.getByRole('button', { name: t.shortName, exact: true }).click()
    await profile.getByRole('heading', { name: t.name }).waitFor()
    await squadView('Full squad').click()
    assert.equal(await cards.count(), t.totalPlayers)
    names.push(...await cards.locator('h3').allTextContents())
    assert.equal(await profile.locator('dd').first().innerText(), '₹' + t.purseRemaining.toFixed(2) + ' Cr')
    await squadView('Earlier squad').click()
    assert.equal(await cards.count(), t.totalPlayers - t.playersBought)
    if (t.shortName === 'MI') {
      await cards.filter({ hasText: 'Rohit Sharma' }).locator('.portrait img').evaluate((img) => img.decode())
    }
    await squadView('Auction buys').click()
    const bought = players.filter((p) => p.teamId === t.id)
    assert.equal(await cards.count(), t.playersBought)
    assert.deepEqual(await cards.locator('h3').allTextContents(), bought.map((p) => p.displayName))
  }
  assert.equal(new Set(names.map((n) => n.toLowerCase().replace(/[^a-z]/g, ''))).size, 249)
  await profile.getByRole('button', { name: 'MI', exact: true }).click()
  await squadView('Auction buys').click()
  await profile.getByLabel('Player role').selectOption('Bowler')
  await profile.getByLabel('Search squad').fill('Pathirana')
  assert.equal(await cards.count(), 1)
  assert.match(await cards.first().innerText(), /28\.00 Cr/)
  const analytics = page.getByRole('button', { name: 'Analytics' })
  await analytics.focus()
  await page.keyboard.press('Enter')
  await page.locator('.insights').waitFor()
  assert.equal(await page.locator('main:focus').count(), 1)
  await checkLayout('analytics')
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
  await profile.getByText('Mumbai Indians').waitFor()
  assert.equal(await cards.count(), 24)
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
  await profile.waitFor()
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
