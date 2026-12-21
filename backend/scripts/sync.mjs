const lot = process.argv[2]
if (process.argv.length !== 3 || !/^(0|[1-9]\d{0,2})$/.test(lot) || Number(lot) > 240) {
  console.error('Choose a lot from 0 to 240. Example: npm run sync -- 120')
  process.exitCode = 1
} else {
  try {
    const response = await fetch('http://127.0.0.1:3000/api/v1/auctions/2027/sync/refresh', {
      method: 'POST',
      headers: { 'X-Auction-Lot': lot },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    const result = await response.json()
    if (!response.ok) {
      const wait = response.headers.get('retry-after')
      throw Error(result.error.code + (wait ? ' (retry in ' + wait + ' seconds)' : ''))
    }
    const s = result.snapshot
    console.log(
      'Synthetic auction',
      s.scenario,
      'version',
      s.version,
      result.changed ? 'saved' : 'unchanged',
    )
    const player = s.players.find((p) => p.id === 'L' + lot)
    if (player) {
      const team = s.teams.find((t) => t.id === player.teamId)
      console.log(player.displayName, player.status, team?.name ?? '', player.winningBid ?? '')
    }
    console.table(
      s.teams.map((t) => ({
        team: t.name,
        bought: t.playersBought,
        remainingINR: t.purseRemaining,
      })),
    )
  } catch (error) {
    console.error(error.cause?.code ?? error.message)
    process.exitCode = 1
  }
}
