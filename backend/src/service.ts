import { invalid, type AuctionProvider, type Scenario } from './provider.js'

export async function snapshot(provider: AuctionProvider, scene: Scenario) {
  const { auction, teams, sold, unsold, pending } = await provider(scene)
  for (const page of [teams, sold, unsold, pending]) {
    const rows = 'teams' in page ? page.teams : page.players
    if (
      page.lastUpdatedAt !== auction.lastUpdatedAt ||
      page.competition !== auction.competition ||
      page.auctionStatus !== auction.status ||
      page.meta.total !== rows.length ||
      rows.length > page.meta.limit
    )
      throw invalid()
  }

  const purchases = sold.players.map(({ soldTeam, ...p }) => ({ ...p, teamId: soldTeam.id }))
  const players = [...purchases, ...unsold.players, ...pending.players]
  if (scene.startsWith('lot-')) {
    const lot = Number(scene.slice(4))
    if (
      players.length !== 240 ||
      teams.teams.length !== 10 ||
      pending.players.length !== 240 - lot ||
      teams.teams.some((t) => t.playersBought > 25) ||
      players.some(
        (p) =>
          !/^L[1-9]\d{0,2}$/.test(p.id) ||
          Number(p.id.slice(1)) > 240 ||
          Number(p.id.slice(1)) > lot !== (p.status === 'PENDING'),
      )
    )
      throw invalid()
  }
  const teamIds = new Set(teams.teams.map((t) => t.id))
  if (
    teamIds.size !== teams.teams.length ||
    new Set(players.map((p) => p.id)).size !== players.length ||
    purchases.some((p) => !teamIds.has(p.teamId) || p.winningBid < p.basePrice)
  )
    throw invalid()

  for (const team of teams.teams) {
    const bought = purchases.filter((p) => p.teamId === team.id)
    const spent = bought.reduce((sum, p) => sum + p.winningBid, 0)
    if (
      team.purseTotal !== auction.totalPursePerTeam ||
      team.playersBought !== bought.length ||
      team.purseSpent !== spent ||
      team.purseRemaining !== team.purseTotal - spent
    )
      throw invalid()
  }

  const topBuy = purchases.reduce<(typeof purchases)[number] | null>(
    (best, p) => (!best || p.winningBid > best.winningBid ? p : best),
    null,
  )
  return {
    source: 'synthetic',
    scenario: scene,
    season: auction.seasonYear,
    sourceUpdatedAt: auction.lastUpdatedAt,
    currency: 'INR',
    unit: 'rupee',
    auction: { title: auction.title, status: auction.status, venue: auction.venue },
    teams: teams.teams,
    players,
    topBuy,
  }
}
