import { z } from 'zod'

export const scenario = z.enum(['before', 'after', 'limited'])
export type Scenario = z.infer<typeof scenario> | `lot-${number}`
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: string,
  ) {
    super(code)
  }
}

const name = z.string().trim().min(1)
const amount = z.int().nonnegative()
const common = z.object({
  seasonYear: z.literal(2027),
  competition: name,
  lastUpdatedAt: z.iso.datetime(),
})
const details = common.extend({ title: name, status: name, venue: name, totalPursePerTeam: amount })
const page = common.extend({
  auctionStatus: name,
  meta: z.object({
    page: z.literal(1),
    totalPages: z.literal(1),
    total: amount,
    limit: z.int().positive(),
  }),
})
const team = z.object({
  id: name,
  name,
  shortName: name,
  purseTotal: amount,
  purseSpent: amount,
  purseRemaining: amount,
  retainedSpent: z.literal(0),
  playersBought: amount,
})
const player = z.object({ id: name, displayName: name, role: name, basePrice: amount })
const sold = player.extend({
  status: z.literal('SOLD'),
  soldTeam: team.pick({ id: true }),
  winningBid: z.int().positive(),
})
const routes = {
  details,
  teams: page.extend({ teams: z.array(team) }),
  sold: page.extend({ players: z.array(sold) }),
  unsold: page.extend({ players: z.array(player.extend({ status: z.literal('UNSOLD') })) }),
  'to-be-auctioned': page.extend({
    players: z.array(player.extend({ status: z.literal('PENDING') })),
  }),
}

export async function readMock(scene: Scenario, port = 4617) {
  const signal = AbortSignal.timeout(3000)
  async function get<T>(key: keyof typeof routes, schema: z.ZodType<T>): Promise<T> {
    const response = await fetch('http://127.0.0.1:' + port + '/api/bff/auction/2027/' + key, {
      headers: { 'X-Demo-Scenario': scene },
      redirect: 'manual',
      signal,
    })
    if (response.headers.get('x-data-source') !== 'synthetic') throw invalid()
    if (response.status === 429) {
      const delay = response.headers.get('retry-after') ?? ''
      throw new ApiError(429, 'MOCK_LIMITED', /^\d+$/.test(delay) ? delay : undefined)
    }
    if (
      response.status !== 200 ||
      !response.headers.get('content-type')?.startsWith('application/json')
    ) {
      throw invalid()
    }
    const envelope = z.object({ status: z.literal(200), data: z.unknown() })
    return schema.parse(envelope.parse(await response.json()).data)
  }
  try {
    const auction = await get('details', routes.details)
    const [teams, sold, unsold, pending] = await Promise.all([
      get('teams', routes.teams),
      get('sold', routes.sold),
      get('unsold', routes.unsold),
      get('to-be-auctioned', routes['to-be-auctioned']),
    ])
    return { auction, teams, sold, unsold, pending }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (signal.aborted) throw new ApiError(504, 'MOCK_TIMEOUT')
    if (error instanceof TypeError) throw new ApiError(503, 'MOCK_UNAVAILABLE')
    throw invalid()
  }
}
export const invalid = () => new ApiError(502, 'INVALID_MOCK_DATA')
export type AuctionProvider = typeof readMock
