import { raceConnection } from './connection.js'

// Match raceConnection's synchronous controls. The worker owns the socket,
// heartbeat and reservations while scene setup or GPU compilation stalls UI.
export function raceLink(options) {
  if (typeof Worker === 'undefined') return raceConnection(options)
  let worker
  try {
    worker = new Worker(new URL('./race-worker.js', import.meta.url), { type: 'module' })
  } catch {
    return raceConnection(options)
  }

  const { receive, offline } = options
  let local,
    stopped = false,
    ready = false,
    roundTrip = 60,
    visible = true,
    joined = false,
    pending = false,
    generation = 0,
    playerId

  function send(type, payload) {
    if (stopped) return false
    if (local) {
      if (type === 'leave') joined = pending = false
      return local.send(type, payload)
    }
    if (type === 'leave') {
      // Discard callbacks already posted before the player pressed Back.
      generation++
      joined = pending = false
    } else if (!ready) return false
    else if (['join', 'create', 'quick'].includes(type)) {
      if (pending || joined) return false
      pending = true
    } else if (type === 'input' && !joined) return false
    worker.postMessage({ kind: 'send', type, payload, generation })
    return true
  }

  function poll(value = true) {
    if (stopped) return
    if (local) return local.poll(value)
    if (visible === value) return
    visible = value
    worker.postMessage({ kind: 'visible', visible })
  }

  function onPacket({ data }) {
    // Always release the worker's frame slot, even if this room was left
    // during a long task or a packet handler throws.
    try {
      if (data.generation !== generation) return
      ready = data.ready
      roundTrip = data.roundTrip
      if (data.kind === 'offline') {
        // The worker retains any admission accepted before this callback.
        joined = data.joined
        return offline(joined)
      }
      if (data.kind === 'state') {
        if (ready && data.playerId && data.playerId !== playerId) {
          playerId = data.playerId
          receive({ type: 'hello', id: playerId })
        }
        return
      }
      if (data.kind === 'rejected') {
        pending = false
        return
      }
      const { packet } = data
      if (packet.type === 'hello' || packet.type === 'restored' || packet.lost) playerId = packet.id
      if (packet.type === 'hello' && joined) {
        // Resume found no confirmed seat. The worker is retrying admission
        // on this new identity. Keep inputs and duplicate joins fenced.
        joined = false
        pending = true
      } else if (packet.type === 'lobby' || packet.type === 'restored') {
        joined = true
        pending = false
      } else if (packet.type === 'error') {
        pending = false
        if (packet.lost) joined = false
      }
      // A queued snapshot can be seconds old after device sleep. The ACK
      // requests the latest one without playing obsolete sounds or impacts.
      const queued = data.ack ? Math.max(0, Date.now() - data.receivedAt) : 0
      if (queued >= 750) return
      receive(packet, queued)
    } finally {
      if (data.ack && !stopped) worker.postMessage({ kind: 'ack', ack: data.ack })
    }
  }

  const visibility = () => poll(!document.hidden)
  function close() {
    if (stopped) return
    stopped = true
    ready = joined = pending = false
    globalThis.document?.removeEventListener('visibilitychange', visibility)
    if (local) return local.close()
    // A worker may still be loading or waiting on an unreachable socket.
    // Give it time to deliver leave, then bound teardown even on failure.
    const timeout = setTimeout(terminate, 2500)
    function terminate() {
      clearTimeout(timeout)
      worker.onmessage = worker.onerror = worker.onmessageerror = null
      worker.terminate()
    }
    worker.onmessage = ({ data }) => {
      if (data.kind === 'closed') terminate()
    }
    worker.onerror = worker.onmessageerror = terminate
    worker.postMessage({ kind: 'close' })
  }
  function fallback(event) {
    event.preventDefault()
    worker.onmessage = worker.onerror = worker.onmessageerror = null
    worker.terminate()
    globalThis.document?.removeEventListener('visibilitychange', visibility)
    // A failed module load happens before admission. A runtime failure may
    // also have destroyed the sole copy of a driver's private seat ticket.
    const hadSeat = joined || pending
    if (ready) offline(hadSeat)
    local = raceConnection({
      ...options,
      receive(packet) {
        if (packet.type === 'hello' && (joined || pending)) {
          joined = pending = false
          receive({ type: 'error', id: packet.id, lost: true, message: 'Connection reset. Join a new race.' })
        } else receive(packet)
      }
    })
  }

  worker.onmessage = onPacket
  worker.onerror = worker.onmessageerror = fallback
  if (globalThis.document) {
    document.addEventListener('visibilitychange', visibility)
    visibility()
  }
  return {
    send,
    poll,
    close,
    get ready() {
      return local ? local.ready : ready
    },
    get roundTrip() {
      return local ? local.roundTrip : roundTrip
    }
  }
}
