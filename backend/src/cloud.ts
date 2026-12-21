import express from 'express'
import mongoose from 'mongoose'
import { makeRound, ROUND_COUNT } from './demoData.js'

const uri = process.env.MONGODB_URI
if (
  !uri ||
  !(
    uri.startsWith('mongodb+srv://') ||
    (!process.env.RENDER && uri.startsWith('mongodb://127.0.0.1:'))
  )
)
  throw Error('Configure MONGODB_URI in the service environment')
const client = new mongoose.mongo.MongoClient(uri, {
  maxPoolSize: 5,
  serverSelectionTimeoutMS: 10000,
})
const rounds = client
  .db('auction_demo')
  .collection<{ _id: string; snapshot: ReturnType<typeof makeRound> }>('rounds')
const roundId = (round: number) => 'v1-' + round
const app = express()
app.disable('x-powered-by')
app.get('/health', (_req, res) => {
  res.json({ status: 'ready', source: 'simulation', polling: false })
})
app.get('/api/demo/:round', async (req, res) => {
  res.set('Access-Control-Allow-Origin', 'https://dp-devs-0.github.io')
  if (!/^[0-9]$/.test(req.params.round)) return res.sendStatus(404)
  try {
    const document = await rounds.findOne({ _id: roundId(Number(req.params.round)) })
    if (document?.snapshot.source !== 'simulation') return res.sendStatus(503)
    return res.set('Cache-Control', 'public, max-age=60').json(document.snapshot)
  } catch {
    return res.sendStatus(503)
  }
})
async function seedMissingRounds() {
  // Insert each fixture once. Restarts leave existing snapshots untouched.
  await rounds.bulkWrite(
    Array.from({ length: ROUND_COUNT }, (_, round) => ({
      updateOne: {
        filter: { _id: roundId(round) },
        update: { $setOnInsert: { snapshot: makeRound(round) } },
        upsert: true,
      },
    })),
  )
}

// Start listening only after Atlas is ready to serve every round.
try {
  await client.connect()
  await seedMissingRounds()
  const server = app.listen(
    Number(process.env.PORT ?? 10000),
    process.env.RENDER ? '0.0.0.0' : '127.0.0.1',
  )
  function stop() {
    server.close(() => void client.close())
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
} catch {
  console.error(
    'Database setup failed. Check the service secret, database user and Atlas network access.',
  )
  await client.close()
  process.exitCode = 1
}
