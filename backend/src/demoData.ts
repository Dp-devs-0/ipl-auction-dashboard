const clubs = [
  'Chennai Super Kings',
  'Delhi Capitals',
  'Gujarat Titans',
  'Kolkata Knight Riders',
  'Lucknow Super Giants',
  'Mumbai Indians',
  'Punjab Kings',
  'Rajasthan Royals',
  'Royal Challengers Bengaluru',
  'Sunrisers Hyderabad',
]
export const teamCodes = ['CSK', 'DC', 'GT', 'KKR', 'LSG', 'MI', 'PBKS', 'RR', 'RCB', 'SRH']
const firstNames =
  'Ari Bela Cyrus Dara Ezra Finn Gia Hari Ivo Jai Kian Leo Mira Nico Omi Pia Ravi Sam Tara Uma'.split(
    ' ',
  )
const surnames =
  'Vale Moss North River Brook Sage Pike Fern Steel Gale Snow West Ray Lake Ash Frost Birch Rush Stone Finch'.split(
    ' ',
  )

export const ROUND_COUNT = 10
export const RETAINED_PER_TEAM = 15
const PLAYER_COUNT = 180
const PLAYERS_PER_SET = 10
const roles = ['Batter', 'Bowler', 'Wicketkeeper', 'All-rounder']

export function playerName(index: number) {
  const first = firstNames[index % firstNames.length]
  const last = surnames[Math.floor(index / firstNames.length)]
  return first + ' ' + last
}

// Use repeatable bids so a browser demo and a freshly seeded cluster agree.
function bidInCrores(index: number, round: number) {
  const bidInLakhs = 50 + ((index * 137 + round * 53) % 775)
  return bidInLakhs / 100
}

function makePlayers(round: number) {
  const soldCount = 60 + (round % 5) * 4
  return Array.from({ length: PLAYER_COUNT }, (_, index) => {
    const teamIndex = (index + round) % teamCodes.length
    const sold = index < soldCount
    const setIndex = Math.floor(index / PLAYERS_PER_SET)
    return {
      id: String(index),
      displayName: playerName(index),
      serialNo: index + 1,
      setNumber: setIndex + 1,
      role: roles[(index * 7 + setIndex) % roles.length],
      basePrice: 0.3,
      status: sold ? 'sold' : 'unsold',
      teamId: sold ? teamCodes[teamIndex] : null,
      winningBid: sold ? bidInCrores(index, round) : null,
    }
  })
}
export function makeRound(round: number) {
  const players = makePlayers(round)
  const teams = clubs.map((name, index) => {
    const id = teamCodes[index]
    const purchases = players.filter((player) => player.teamId === id)
    const spent = purchases.reduce((sum, player) => sum + (player.winningBid ?? 0), 0)
    const openingPurse = 60 + index
    return {
      id,
      name,
      shortName: id,
      playersBought: purchases.length,
      totalPlayers: RETAINED_PER_TEAM + purchases.length,
      overseas: 4 + (index % 5),
      purseTotal: 130,
      purseRemaining: openingPurse - spent,
    }
  })
  return {
    players,
    teams,
    season: 2027,
    auction: { venue: 'Practice auction', status: 'completed' },
    source: 'simulation' as const,
    round,
  }
}
