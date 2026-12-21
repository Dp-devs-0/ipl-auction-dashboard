import express from 'express'
import mongoose from 'mongoose'
import {makeRound} from './demoData.js'

const uri=process.env.MONGODB_URI
if(!uri || !(uri.startsWith('mongodb+srv://') || (!process.env.RENDER && uri.startsWith('mongodb://127.0.0.1:'))))
  throw Error('Configure MONGODB_URI in the service environment')
const client=new mongoose.mongo.MongoClient(uri,{maxPoolSize:5,serverSelectionTimeoutMS:10000})
const rounds=client.db('auction_demo').collection<{_id:string, snapshot:ReturnType<typeof makeRound>}>('rounds')
const key=(n:number)=>'v1-'+n
const app=express()
app.disable('x-powered-by')
app.get('/health',(_req,res)=>{res.json({status:'ready',source:'simulation',polling:false})})
app.get('/api/demo/:round',async(req,res)=>{
  res.set('Access-Control-Allow-Origin','https://dp-devs-0.github.io')
  if(!/^[0-9]$/.test(req.params.round))return res.sendStatus(404)
  try{
    const doc=await rounds.findOne({_id:key(Number(req.params.round))})
    if(doc?.snapshot.source!=='simulation')return res.sendStatus(503)
    return res.set('Cache-Control','public, max-age=60').json(doc.snapshot)
  }catch{return res.sendStatus(503)}
})
try{
  await client.connect()
  // Insert each fixture once. Restarts leave existing snapshots untouched.
  await rounds.bulkWrite(Array.from({length:10},(_,i)=>({updateOne:{
    filter:{_id:key(i)},update:{$setOnInsert:{snapshot:makeRound(i)}},upsert:true
  }})))
  const server=app.listen(Number(process.env.PORT??10000),process.env.RENDER?'0.0.0.0':'127.0.0.1')
  function stop(){server.close(()=>void client.close())}
  process.once('SIGINT',stop)
  process.once('SIGTERM',stop)
}catch{
  console.error('Database setup failed. Check the service secret, database user and Atlas network access.')
  await client.close()
  process.exitCode=1
}
