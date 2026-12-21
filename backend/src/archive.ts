import express from 'express'
import mongoose from 'mongoose'
import { officialReader, RefreshError, type Saved } from './manual.js'

export function archiveApp(
  port = Number(process.env.AUCTION_DB_PORT ?? 27027),
  request = fetch,
  dbName = 'auction_live',
) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid MongoDB port')
  const app = express()
  const client = new mongoose.mongo.MongoClient('mongodb://127.0.0.1:' + port + '/auction_live', {
    directConnection: true,
    serverSelectionTimeoutMS: 3000,
  })
  const snapshots = client.db(dbName).collection<Saved>('snapshots')
  const filter = { _id: 'ipl-2027-official-once', source: 'official', season: 2027, partial: false }
  const read = officialReader(request)
  let busy = false
  const base = '/api/v1/auctions/2027'
  const status = { source: 'official', database: dbName, port, polling: false, manual: true }
  app.post(base + '/refresh', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (
      req.get('X-Auction-Source') !== 'official' ||
      !['127.0.0.1', 'localhost'].includes(req.hostname)
    )
      return res.sendStatus(403)
    if (busy) return res.status(409).json({ error: 'A refresh is already running.' })
    busy = true
    const controller = new AbortController()
    res.once('close', () => controller.abort())
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(45000)])
    try {
      const previous = await snapshots.findOne(filter)
      if (!previous) return res.status(404).json({ error: 'Saved auction unavailable.' })
      const update = await read(previous, signal)
      signal.throwIfAborted()
      const snapshot = await snapshots.findOneAndUpdate(
        { ...filter, savedAt: previous.savedAt },
        { $set: update },
        { returnDocument: 'after' },
      )
      if (!snapshot)
        return res.status(409).json({ error: 'Results changed during refresh. Reload the page.' })
      return res.json({ snapshot, ...status })
    } catch (e) {
      if (controller.signal.aborted) return
      if (e instanceof RefreshError) return res.status(e.status).json({ error: e.message })
      console.error('Manual refresh failed', e instanceof Error ? e.name : 'unknown')
      return res.status(502).json({ error: 'Could not verify and save the latest IPL results.' })
    } finally {
      busy = false
    }
  })
  app.get(['/health', base + '/sync/status'], (_, res) => {
    res.json(status)
  })
  app.get(base + '/snapshot/stored', async (_, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      const snapshot = await snapshots.findOne(filter)
      if (!snapshot) return res.status(404).json({ error: 'Complete IPL snapshot missing' })
      return res.json({ snapshot, ...status })
    } catch {
      return res.status(503).json({ error: 'Local MongoDB unavailable' })
    }
  })
  return { app, close: () => client.close() }
}
