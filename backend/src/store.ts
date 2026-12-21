import { createHash } from 'node:crypto'
import mongoose, { Schema } from 'mongoose'
import { ApiError } from './provider.js'
import type { snapshot } from './service.js'

type Practice = Awaited<ReturnType<typeof snapshot>>
export type LiveSnapshot = Omit<Practice, 'source' | 'scenario'> & {
  source: 'live'
  scenario?: never
}
type Snapshot = Practice | LiveSnapshot
const required = { type: String, required: true }
const amount = { type: Number, min: 0, required: true }
const player = new Schema(
  {
    id: required,
    displayName: required,
    role: required,
    basePrice: amount,
    status: { ...required, enum: ['SOLD', 'UNSOLD', 'PENDING'] },
    teamId: String,
    winningBid: Number,
  },
  { _id: false },
)
const team = new Schema(
  {
    id: required,
    name: required,
    shortName: required,
    purseTotal: amount,
    purseSpent: amount,
    purseRemaining: amount,
    retainedSpent: amount,
    playersBought: amount,
  },
  { _id: false },
)

const schema = new Schema(
  {
    source: { ...required, enum: ['synthetic', 'live'] },
    season: amount,
    scenario: { type: String, match: /^(before|after|lot-(0|[1-9]\d?|1\d\d|2[0-3]\d|240))$/ },
    version: { type: Number, required: true, min: 1 },
    contentHash: required,
    savedAt: { type: Date, required: true },
    sourceUpdatedAt: { type: Date, required: true },
    currency: required,
    unit: required,
    auction: { title: required, status: required, venue: required },
    teams: [team],
    players: [player],
    topBuy: player,
  },
  { versionKey: false, strict: 'throw', bufferCommands: false },
)
schema.index({ source: 1, season: 1 }, { unique: true })

function digest(data: Snapshot) {
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
  const normalized = {
    ...data,
    teams: [...data.teams].sort(byId),
    players: [...data.players].sort(byId),
  }
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex')
}

export async function connectStore(
  port = 27027,
  mode: 'synthetic' | 'simulation' | 'live' = 'synthetic',
) {
  const source = mode === 'simulation' ? 'synthetic' : mode
  const key = { source, season: 2027 }
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid local MongoDB port')
  const dbName =
    mode === 'simulation'
      ? 'auction_simulation'
      : source === 'live'
        ? 'auction_live'
        : 'auction_practice'
  const db = mongoose.createConnection('mongodb://127.0.0.1:' + port + '/' + dbName, {
    serverSelectionTimeoutMS: 3000,
    directConnection: true,
  })
  const snapshots = db.model('Snapshot', schema)
  try {
    await db.asPromise()
    await snapshots.init()
  } catch (error) {
    await db.close()
    throw error
  }

  async function read() {
    return snapshots.findOne(key, { _id: 0 }).lean().exec()
  }

  async function save(data: Snapshot) {
    if ((mode === 'simulation') !== !!data.scenario?.startsWith('lot-'))
      throw new ApiError(400, 'INVALID_SCENARIO')
    if (data.season !== key.season || data.source !== key.source)
      throw new ApiError(400, 'INVALID_SOURCE')
    const contentHash = digest(data)
    const current = await read()
    if (current) {
      if (current.contentHash === contentHash) return { changed: false, snapshot: current }
      const delta = Date.parse(data.sourceUpdatedAt) - current.sourceUpdatedAt.getTime()
      if (delta <= 0) throw new ApiError(409, delta < 0 ? 'OLDER_SNAPSHOT' : 'TIMESTAMP_CONFLICT')
    }
    const record = new snapshots({
      ...data,
      contentHash,
      savedAt: new Date(),
      version: (current?.version ?? 0) + 1,
    })
    await record.validate()
    const { _id, ...replacement } = record.toObject()
    try {
      const result = await snapshots.replaceOne(
        { ...key, version: current?.version ?? 0 },
        replacement,
        { upsert: !current, writeConcern: { w: 1, j: true } },
      )
      if (result.matchedCount || result.upsertedCount)
        return { changed: true, snapshot: replacement }
    } catch (error) {
      if (!(error instanceof mongoose.mongo.MongoServerError && error.code === 11000)) throw error
    }
    const winner = await read()
    if (winner?.contentHash === contentHash) return { changed: false, snapshot: winner }
    throw new ApiError(409, 'CONCURRENT_WRITE')
  }
  return { mode, source, read, save, close: () => db.close(), connected: () => db.readyState === 1 }
}
export type Store = Awaited<ReturnType<typeof connectStore>>
