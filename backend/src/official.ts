import { Router } from 'express'
import { z } from 'zod'

const text = z.string().min(1)
const common = z.object({
  seasonYear: z.literal(2027),
  auctionStatus: text,
  lastUpdatedAt: text,
  meta: z.object({
    total: z.int().nonnegative(),
    page: z.int().nonnegative(),
    totalPages: z.int().nonnegative(),
  }),
})
const player = z.object({ id: text, displayName: text, role: text, basePriceDisplay: text })
const lists = common.extend({ players: z.array(player) })
const sold = common.extend({
  players: z.array(
    player.extend({
      winningBidDisplay: text,
      soldTeam: z.object({ name: text }),
    }),
  ),
})
const teams = common.extend({
  teams: z.array(
    z.object({
      id: text,
      name: text,
      playersBought: z.int().nonnegative(),
      purseRemainingDisplay: text,
      purseSpentDisplay: text,
    }),
  ),
})

export function officialRoutes() {
  const router = Router()
  const seconds = Number(process.env.IPL_APPROVED_INTERVAL_SECONDS)
  const enabled = Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 2147483
  let busy = false
  let nextRead = 0
  let blocked = false
  router.get('/official', async (req, res) => {
    if (!enabled)
      return res
        .status(403)
        .json({
          error:
            'Official polling requires permission and an approved interval. No IPL request was sent.',
        })
    if (req.get('X-Auction-Source') !== 'official') return res.sendStatus(400)
    if (blocked)
      return res
        .status(403)
        .json({ error: 'Official access was denied. Review access before restarting.' })
    if (busy || Date.now() < nextRead) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((nextRead - Date.now()) / 1000))))
      return res
        .status(429)
        .json({ error: 'Another refresh is active or the polling interval has not elapsed.' })
    }
    busy = true
    const controller = new AbortController()
    res.once('close', () => controller.abort())
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])
    async function get<T>(path: string, schema: z.ZodType<T>) {
      const upstream = await fetch('https://www.iplt20.com/api/bff/auction/2027/' + path, {
        signal,
        redirect: 'manual',
        headers: { Accept: 'application/json' },
      })
      if ([401, 403, 451].includes(upstream.status)) blocked = true
      const retry = upstream.headers.get('retry-after')
      if (retry) {
        const until = /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry)
        if (Number.isFinite(until)) nextRead = Math.max(nextRead, until)
      }
      if (upstream.status === 429) {
        if (!retry) nextRead = Math.max(nextRead, Date.now() + 60000)
        throw Error('limited')
      }
      if (
        upstream.status !== 200 ||
        retry ||
        !upstream.headers.get('content-type')?.includes('application/json')
      )
        throw Error('unavailable')
      const envelope = z.object({ data: z.unknown() }).parse(await upstream.json())
      return schema.parse(envelope.data)
    }
    try {
      const result = {
        source: 'official',
        intervalSeconds: seconds,
        sold: await get('sold', sold),
        unsold: await get('unsold', lists),
        pending: await get('to-be-auctioned', lists),
        teams: await get('teams', teams),
      }
      res.json(result)
    } catch (err) {
      if (controller.signal.aborted) return
      const limited = err instanceof Error && err.message === 'limited'
      res
        .status(blocked ? 403 : limited ? 429 : 502)
        .json({
          error: blocked
            ? 'IPL denied access.'
            : limited
              ? 'IPL rate limit reached.'
              : 'Official results unavailable or unexpected format.',
        })
    } finally {
      nextRead = Math.max(nextRead, Date.now() + seconds * 1000)
      busy = false
    }
  })
  return router
}
