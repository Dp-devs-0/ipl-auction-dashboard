import { useState, useEffect } from 'react'
import {
  makeRound,
  playerName,
  teamCodes,
  ROUND_COUNT,
  RETAINED_PER_TEAM,
} from '../../backend/src/demoData'
import { z } from 'zod'

export const photos: Record<string, string> = {}
export const earlierPlayers = Object.fromEntries(
  teamCodes.map((code, teamIndex) => [
    code,
    Array.from({ length: RETAINED_PER_TEAM }, (_, playerIndex) =>
      playerName(200 + teamIndex * RETAINED_PER_TEAM + playerIndex),
    ),
  ]),
)
export function LeagueLogo() {
  return <span aria-hidden="true">🏏</span>
}
export function OfficialTeam({ name }: { name: string }) {
  return <span className="club">{name}</span>
}

// Only standalone builds generate rounds in the browser. A failed cloud read must stay visible.
const api = import.meta.env.VITE_DEMO_API?.replace(/\/$/, '')
const roundSchema = z.object({
  source: z.literal('simulation'),
  round: z
    .int()
    .min(0)
    .max(ROUND_COUNT - 1),
  season: z.literal(2027),
  auction: z.object({ venue: z.string(), status: z.string() }),
  teams: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        shortName: z.string(),
        playersBought: z.number(),
        totalPlayers: z.number(),
        overseas: z.number(),
        purseTotal: z.number(),
        purseRemaining: z.number(),
      }),
    )
    .length(10),
  players: z
    .array(
      z.object({
        id: z.string(),
        displayName: z.string(),
        role: z.string(),
        serialNo: z.number(),
        setNumber: z.number(),
        basePrice: z.number(),
        status: z.enum(['sold', 'unsold']),
        winningBid: z.number().nullable(),
        teamId: z.string().nullable(),
      }),
    )
    .length(180),
})
export function useAuction() {
  const [round, setRound] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [snapshot, setSnapshot] = useState<z.infer<typeof roundSchema>>()
  const [busy, setBusy] = useState(Boolean(api))
  const [error, setError] = useState('')
  useEffect(() => {
    if (!api) return
    const controller = new AbortController()
    setBusy(true)
    setError('')
    async function loadRound() {
      try {
        const result = await fetch(api + '/api/demo/' + round, {
          redirect: 'error',
          credentials: 'omit',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(100000)]),
        })
        if (!result.ok) throw Error()
        const data = roundSchema.parse(await result.json())
        if (data.round !== round) throw Error()
        if (!controller.signal.aborted) setSnapshot(data)
      } catch {
        if (!controller.signal.aborted) setError('The demo service is unavailable. Please retry.')
      } finally {
        if (!controller.signal.aborted) setBusy(false)
      }
    }
    void loadRound()
    return () => controller.abort()
  }, [round, attempt])
  const data = api ? snapshot : makeRound(round)
  return {
    archive: data ? { snapshot: data } : undefined,
    busy,
    error,
    checked: '',
    retry: () => setAttempt((n) => n + 1),
    refresh: () => setRound((n) => (n + 1) % ROUND_COUNT),
  }
}
