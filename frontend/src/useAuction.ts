import { useEffect, useState } from 'react'
import { z } from 'zod'

const team = z.object({
  id: z.string(),
  name: z.string(),
  shortName: z.string(),
  playersBought: z.number(),
  purseTotal: z.number().positive(),
  purseRemaining: z.number(),
  totalPlayers: z.number(),
  overseas: z.number(),
})
const player = z.object({
  setNumber: z.number().nullish(),
  id: z.string(),
  displayName: z.string(),
  role: z.string(),
  basePrice: z.number(),
  serialNo: z.number().nullish(),
})
const response = z.object({
  polling: z.literal(false),
  database: z.literal('auction_live'),
  port: z.number(),
  snapshot: z.looseObject({
    source: z.literal('official'),
    season: z.literal(2027),
    partial: z.literal(false),
    savedAt: z.iso.datetime(),
    auction: z.looseObject({ venue: z.string(), auctionDate: z.string(), status: z.string() }),
    teams: z.array(team.loose()).nonempty(),
    players: z
      .array(
        z.discriminatedUnion('status', [
          player
            .extend({ status: z.literal('sold'), teamId: z.string(), winningBid: z.number() })
            .loose(),
          player
            .extend({
              status: z.literal('unsold'),
              teamId: z.null(),
              winningBid: z.null().optional(),
            })
            .loose(),
        ]),
      )
      .nonempty(),
  }),
})
type Archive = z.infer<typeof response>
export type Snapshot = Archive['snapshot']
export type Team = Snapshot['teams'][number]

export function useAuction() {
  const [archive, setArchive] = useState<Archive>()
  const [error, setError] = useState('')
  const [checked, setChecked] = useState('')
  const [busy, setBusy] = useState(true)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    setBusy(true)
    async function read() {
      try {
        const res = await fetch('/api/v1/auctions/2027/snapshot/stored', {
          signal: controller.signal,
          redirect: 'error',
        })
        if (!res.ok) throw Error()
        const result = response.safeParse(await res.json())
        if (!result.success) return setError('The IPL 2027 auction data is incomplete or invalid.')
        setArchive(result.data)
      } catch {
        if (!controller.signal.aborted)
          setError('Unable to load auction results. Please try again.')
      } finally {
        if (!controller.signal.aborted) setBusy(false)
      }
    }
    void read()
    return () => controller.abort()
  }, [attempt])
  async function refresh() {
    if (busy) return
    setBusy(true)
    setError('')
    setChecked('')
    try {
      const res = await fetch('/api/v1/auctions/2027/refresh', {
        method: 'POST',
        headers: { 'X-Auction-Source': 'official' },
        redirect: 'error',
        signal: AbortSignal.timeout(55000),
      })
      const body = await res.json()
      if (!res.ok) {
        setError(
          (typeof body.error === 'string' ? body.error : 'Refresh failed.') +
            ' Showing previously loaded results.',
        )
        return
      }
      const saved = response.parse(body)
      setArchive(saved)
      setChecked(new Date(saved.snapshot.savedAt).toLocaleTimeString())
    } catch {
      setError('Could not confirm the refresh. Showing previously loaded results.')
    } finally {
      setBusy(false)
    }
  }
  return { archive, error, busy, checked, refresh, retry: () => retry((n) => n + 1) }
}
