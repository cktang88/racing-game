import { raceConnection } from './connection.js'

// Events overlap across snapshots. Keep recent one-shots even when a slow
// rendering thread misses several frames, without replaying a whole race.
function mergeEvents(previous, next) {
  if (!previous?.events?.length) return next
  const events = new Map()
  for (const event of previous.events) {
    if (next.time - event.time < 0.75) events.set(event.id, event)
  }
  for (const event of next.events) events.set(event.id, event)
  return { ...next, events: [...events.values()] }
}

export function startRaceWorker(scope, now) {
  const { protocol, host } = scope.location
  const url = (protocol === 'https:' ? 'wss://' : 'ws://') + host + '/race'
  let visible = true,
    generation = 0,
    serial = 0,
    inFlight = 0,
    newest,
    admission,
    playerId,
    lastReady,
    lastRoundTrip

  const connection = raceConnection({
    now,
    open: () => new scope.WebSocket(url),
    receive,
    offline(joined) {
      newest = undefined
      post({ kind: 'offline', joined })
    }
  })

  function post(message) {
    lastReady = connection.ready
    lastRoundTrip = connection.roundTrip
    scope.postMessage({ ...message, generation, ready: lastReady, roundTrip: lastRoundTrip })
  }

  // At most one snapshot can be queued on the UI thread. Reliable messages
  // such as a grid, an itemized result or a host change never wait for ACK.
  function flush() {
    if (inFlight || !newest) return
    inFlight = ++serial
    post({ kind: 'packet', ...newest, ack: inFlight })
    newest = undefined
  }

  function receive(packet) {
    if (packet.type === 'frame') {
      newest = { packet: mergeEvents(newest?.packet, packet), receivedAt: Date.now() }
      return flush()
    }
    if (packet.type === 'results') packet = mergeEvents(newest?.packet, packet)
    if (['grid', 'results', 'lobby', 'restored', 'hello'].includes(packet.type) || packet.lost) {
      newest = undefined
    }
    if (packet.type === 'hello' || packet.type === 'restored' || packet.lost) playerId = packet.id
    if (packet.type === 'hello' && admission) {
      connection.send(admission.type, admission.payload)
      admission = undefined
    }
    // The networking thread keeps sole ownership of private resume tickets.
    if (packet.token !== undefined) delete packet.token
    post({ kind: 'packet', packet })
  }

  function poll() {
    connection.poll(visible)
    if (connection.ready !== lastReady || connection.roundTrip !== lastRoundTrip) post({ kind: 'state' })
  }

  scope.onmessage = ({ data }) => {
    if (data.kind === 'close') {
      scope.clearInterval(timer)
      scope.onmessage = null
      newest = undefined
      connection.close(() => scope.postMessage({ kind: 'closed' }))
    } else if (data.kind === 'ack') {
      if (data.ack === inFlight) {
        inFlight = 0
        flush()
      }
    } else if (data.kind === 'visible') {
      visible = data.visible
      poll()
    } else if (data.kind === 'send') {
      if (data.type === 'leave') {
        generation = data.generation
        admission = newest = undefined
        connection.send('leave')
        // Leaving may race the first greeting or a completed reconnect.
        post({ kind: 'state', playerId })
      } else if (generation === data.generation) {
        const accepted = connection.send(data.type, data.payload)
        if (!accepted && ['join', 'create', 'quick'].includes(data.type)) {
          // A click can reach us while the offline callback is still queued
          // for the UI. Hold only that admission until hello or Back.
          if (!connection.ready) admission = data
          else post({ kind: 'rejected' })
        }
      }
    }
  }
  post({ kind: 'state' })
  const timer = scope.setInterval(poll, 200)
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  startRaceWorker(self)
}
