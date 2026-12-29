import { readBuild, sameBuild } from './builds.js'

// The room owns its circuit. A preview borrows the parked model only.
// Never write another driver's build into the local profile or race entry.
export function gridPreview(world, local) {
  let guest, track, build
  function view(room, id, choice = guest) {
    const selected = room.players.find(p => p.id === choice && p.id !== id)
    const next = selected && readBuild(selected)
    if (selected?.id !== guest || (next && !sameBuild(build, next)))
      world.customize({ ...(selected ?? local), track: room.track })
    else if (track !== room.track) world.select(room.track)
    build = next
    track = room.track
    guest = selected?.id
    return guest ?? id
  }
  function close(circuit = local.track) {
    if (guest) world.customize({ ...local, track: circuit })
    guest = track = build = undefined
  }
  return { view, close }
}
