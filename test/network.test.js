import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { connectRaces } from '../server/rooms.js'

test('two clients share a grid, play under server authority and transfer ownership', {timeout:8000}, async t => {
  const server = createServer()
  const rooms = connectRaces(server)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  async function client() {
    const ws = new WebSocket('ws://127.0.0.1:'+server.address().port+'/race')
    t.after(()=>ws.terminate())
    const next = async () => JSON.parse((await once(ws,'message'))[0])
    const { id } = await next()
    return {id,ws,next,send:(type,options)=> ws.send(JSON.stringify({type,...options}))}
  }
  const host = await client(), friend = await client()
  host.send('create', {name:'Eva'})
  const {code} = await host.next()
  friend.send('join', {code,name:'Jay',power:'pursuit'})
  const [a,b] = await Promise.all([host.next(),friend.next()])
  assert.deepEqual(a,b)
  assert.equal(a.players.length,2)
  friend.send('start')
  await new Promise(resolve=>setTimeout(resolve,50))
  const room = rooms.get(code)
  assert.equal(room.phase,'lobby')
  host.send('start')
  const [grid,copy] = await Promise.all([host.next(),friend.next()])
  assert.deepEqual(grid,copy)
  assert.equal(grid.race.cars.length,8)
  friend.send('input',{steer:100,v:500,s:10000})
  room.ticks = -1
  const snap = await friend.next()
  assert.equal(snap.type,'frame')
  assert.ok(snap.cars[1].s < 0)
  assert.ok(snap.cars[1].steer <= 1)
  host.ws.close()
  let msg
  do { msg = await friend.next() } while (msg.type === 'frame')
  assert.equal(msg.id,friend.id)
  assert.ok(room.race.cars[0].bot)
  room.deadline = 0
  do { msg = await friend.next() } while (msg.type === 'frame')
  assert.equal(msg.type,'results')
  friend.send('again')
  assert.equal((await friend.next()).players.length,1)
})
