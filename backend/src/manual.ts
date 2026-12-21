import { z } from 'zod'

const text = z.string().min(1)
const count = z.int().nonnegative()
const common = z.object({
  competition: z.literal('ipl'),
  seasonYear: z.literal(2027),
  lastUpdatedAt: z.iso.datetime({ offset: true }),
})
const details = common.extend({
  id: text,
  title: text,
  status: z.literal('completed'),
  venue: text,
  auctionDate: text,
  auctionTime: text,
  totalPursePerTeam: z.number(),
  totalPursePerTeamDisplay: text,
})
const page = common.extend({
  auctionStatus: z.literal('completed'),
  meta: z.object({
    total: count,
    page: z.literal(1),
    totalPages: count.max(1),
    limit: count,
  }),
})
const club = z.object({ id: text, name: text, shortName: text })
const team = club.extend({
  playersBought: count,
  totalPlayers: count.max(25),
  overseas: count.max(8),
  purseTotal: z.number().positive(),
  purseRemaining: z.number().nonnegative(),
  purseSpent: z.number(),
  retainedSpent: z.number(),
  purseTotalDisplay: text,
  purseSpentDisplay: text,
  purseRemainingDisplay: text,
  capped: count,
  uncapped: count,
})
const player = z.object({
  id: text,
  displayName: text,
  role: text,
  basePrice: z.number().nonnegative(),
  nationality: text,
  isOverseas: z.boolean(),
  basePriceDisplay: text,
  capped: z.boolean().optional(),
  rtmUsed: z.boolean().optional(),
  age: count.nullish(),
  previousTeam: club.nullish(),
  squadStatus: text.nullish(),
  setNumber: count.nullish(),
  serialNo: count.nullish(),
  lotNo: count.nullish(),
  setNo: count.nullish(),
})
const sale = player.extend({
  status: z.literal('sold'),
  winningBid: z.number().positive(),
  winningBidDisplay: text,
  soldTeam: club,
})
const soldPage = page.extend({ players: z.array(sale).nonempty() })
const unsoldPage = page.extend({
  players: z.array(player.extend({ status: z.literal('unsold') })).nonempty(),
})
const teamPage = page.extend({ teams: z.array(team).length(10) })
const pendingPage = page.extend({ players: z.array(z.unknown()).length(0) })
const envelope = z.object({ data: z.unknown(), error: z.object({}).strict().nullish() })
export type Saved = {
  _id: string
  source: string
  season: number
  partial: boolean
  savedAt: Date
  requests: { url: string; sourceUpdatedAt: string }[]
  auction: { id: string }
}
export class RefreshError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export function officialReader(request: typeof fetch) {
  let nextAllowed = 0
  return async (previous: Saved, signal: AbortSignal) => {
    if (Date.now() < nextAllowed)
      throw new RefreshError(429, 'IPL has requested a pause. Please try later.')
    const requests: (Saved['requests'][number] & {
      at: Date
      status: number
      auctionStatus: string
      meta: unknown
      returned: number | null
    })[] = []
    async function read<T extends { lastUpdatedAt: string }>(path: string, schema: z.ZodType<T>) {
      const url = 'https://www.iplt20.com/api/bff/auction/2027/' + path
      const res = await request(url, {
        signal,
        redirect: 'error',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
      const retry = res.headers.get('retry-after')
      if (res.status === 429 || retry) {
        const until =
          retry && /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry ?? '')
        nextAllowed = Math.max(Date.now() + 60000, Number.isFinite(until) ? until : 0)
        throw new RefreshError(429, 'IPL has requested a pause. Please try later.')
      }
      if ([401, 403, 451].includes(res.status))
        throw new RefreshError(403, 'IPL declined this request.')
      if (res.status !== 200 || !res.headers.get('content-type')?.includes('application/json'))
        throw Error('Unexpected response')
      const data = schema.parse(envelope.parse(await res.json()).data)
      const old = previous.requests.find((r) => r.url === url)
      if (old && Date.parse(old.sourceUpdatedAt) > Date.parse(data.lastUpdatedAt))
        throw new RefreshError(409, 'IPL returned an older snapshot. Saved results were kept.')
      const meta = 'meta' in data ? page.parse(data).meta : null
      const returned =
        'teams' in data && Array.isArray(data.teams)
          ? data.teams.length
          : 'players' in data && Array.isArray(data.players)
            ? data.players.length
            : null
      if (meta && meta.total !== returned) throw Error('Incomplete list')
      requests.push({
        url,
        at: new Date(),
        status: res.status,
        sourceUpdatedAt: data.lastUpdatedAt,
        auctionStatus: 'completed',
        meta,
        returned,
      })
      return data
    }
    const auction = await read('details', details)
    if (auction.id !== previous.auction.id) throw Error('Wrong auction')
    const { teams } = await read('teams', teamPage)
    const { players: sold } = await read('sold', soldPage)
    const { players: unsold } = await read('unsold', unsoldPage)
    const { players: topBuys } = await read('sold?filter=top_buys', soldPage)
    await read('to-be-auctioned', pendingPage)
    const players = [
      ...sold.map((p) => ({ ...p, list: p.status, teamId: p.soldTeam.id })),
      ...unsold.map((p) => ({ ...p, list: p.status, teamId: null })),
    ]
    if (
      new Set(players.map((p) => p.id)).size !== players.length ||
      new Set(teams.map((t) => t.id)).size !== 10 ||
      sold.some((p) => !teams.some((t) => t.id === p.soldTeam.id)) ||
      teams.some(
        (t) =>
          sold.filter((p) => p.soldTeam.id === t.id).length !== t.playersBought ||
          t.playersBought > t.totalPlayers,
      ) ||
      topBuys.some(
        (p) =>
          !sold.some(
            (s) =>
              s.id === p.id && s.winningBid === p.winningBid && s.soldTeam.id === p.soldTeam.id,
          ),
      )
    )
      throw Error('Inconsistent results')
    return {
      auction,
      teams,
      players,
      topBuys,
      requests,
      mode: 'manual',
      currency: 'INR',
      savedAt: new Date(),
    }
  }
}
