import express, { type ErrorRequestHandler, type RequestHandler } from 'express'
import { ApiError, readMock, scenario, type AuctionProvider } from './provider.js'
import { snapshot } from './service.js'
import type { LiveSnapshot, Store } from './store.js'
import { Synchronizer } from './sync.js'
import { officialRoutes } from './official.js'

function auctionController(
  provider: AuctionProvider,
  sync: Synchronizer,
  store?: Store,
): RequestHandler {
  return async (req, res) => {
    if (req.params.season !== '2027') throw new ApiError(404, 'UNKNOWN_SEASON')
    const saving = req.method === 'POST'
    if (saving && !store?.connected()) throw new ApiError(503, 'DATABASE_UNAVAILABLE')
    const scene = scenario.safeParse(req.get('X-Demo-Scenario') ?? 'before')
    if (!scene.success) throw new ApiError(400, 'INVALID_SCENARIO')
    if (saving && store) {
      res.json(
        await sync.run(async () => {
          const data = await snapshot(provider, scene.data)
          return database(() => store.save(data))
        }),
      )
    } else res.json(await snapshot(provider, scene.data))
  }
}

async function database<T>(operation: () => Promise<T>) {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(503, 'DATABASE_UNAVAILABLE')
  }
}

const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  const failure = error instanceof ApiError ? error : new ApiError(500, 'INTERNAL_ERROR')
  if (failure.retryAfter) res.set('Retry-After', failure.retryAfter)
  res.status(failure.status).json({ error: { code: failure.code } })
}

export function createApp(provider: AuctionProvider = readMock, store?: Store, manual = true) {
  if (store?.source === 'live') throw Error('Practice requires a practice store')
  return routes(store, provider, undefined, manual)
}

export function createLiveApp(store?: Store, refresh?: () => Promise<LiveSnapshot>) {
  if (store && store.source !== 'live') throw Error('Live mode requires a live store')
  return routes(store, undefined, refresh)
}

function routes(
  store?: Store,
  provider?: AuctionProvider,
  refresh?: () => Promise<LiveSnapshot>,
  manual = false,
) {
  const app = express()
  const sync = new Synchronizer()
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      source: provider ? 'synthetic' : 'live',
      polling: false,
      ...(!provider && { configured: !!refresh }),
      ...(store && { database: store.connected() ? 'connected' : 'disconnected' }),
    })
  })
  app.get('/api/v1/auctions/2027/sync/status', (_req, res) => {
    res.json({ polling: false, manual, configured: !!(provider || refresh), ...sync.status() })
  })
  if (provider && store?.mode === 'simulation') {
    app.use('/api/v1/auctions/2027', officialRoutes())
    app.post('/api/v1/auctions/2027/sync/refresh', async (req, res) => {
      if (!manual) throw new ApiError(403, 'MANUAL_SYNC_DISABLED')
      const lot = req.get('X-Auction-Lot')
      const failure = req.get('X-Demo-Scenario')
      if (failure !== undefined && failure !== 'limited')
        throw new ApiError(400, 'INVALID_SCENARIO')
      if (!lot || !/^(0|[1-9]\d{0,2})$/.test(lot) || Number(lot) > 240) {
        throw new ApiError(400, 'INVALID_LOT')
      }
      if (!store.connected()) throw new ApiError(503, 'DATABASE_UNAVAILABLE')
      res.json(
        await sync.run(async () => {
          const data = await snapshot(provider, failure ? 'limited' : `lot-${Number(lot)}`)
          return database(() => store.save(data))
        }),
      )
    })
  } else if (provider) {
    app.get('/api/v1/auctions/:season/snapshot', auctionController(provider, sync))
    app.post('/api/v1/auctions/:season/snapshot/save', auctionController(provider, sync, store))
  } else {
    app.post('/api/v1/auctions/2027/sync/refresh', async (req, res) => {
      if (req.get('X-Demo-Scenario') !== undefined) throw new ApiError(400, 'DEMO_DISABLED')
      if (!refresh) throw new ApiError(503, 'LIVE_PROVIDER_NOT_CONFIGURED')
      if (!store?.connected()) throw new ApiError(503, 'DATABASE_UNAVAILABLE')
      res.json(
        await sync.run(async () => {
          const data = await refresh()
          return database(() => store.save(data))
        }),
      )
    })
  }
  app.get('/api/v1/auctions/:season/snapshot/stored', async (req, res) => {
    if (req.params.season !== '2027') throw new ApiError(404, 'UNKNOWN_SEASON')
    if (!store?.connected()) throw new ApiError(503, 'DATABASE_UNAVAILABLE')
    const saved = await database(store.read)
    if (!saved) throw new ApiError(404, 'NO_SAVED_SNAPSHOT')
    res.json({ freshness: 'unverified', snapshot: saved })
  })
  app.use(() => {
    throw new ApiError(404, 'NOT_FOUND')
  })
  app.use(errors)
  return app
}
