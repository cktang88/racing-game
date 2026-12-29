import { readBuild, sameBuild } from './builds.js'

// The room owns its circuit. A preview borrows the parked model only.
// Never write another driver's build into the local profile or race entry.
export function gridPreview(world, local) {
  let guest, track, build
  let name = local.name
  function view(room, id, choice = guest) {
    const selected = room.players.find(p => p.id === choice && p.id !== id)
    const next = selected && readBuild(selected)
    const driver = selected ?? local
    if (selected?.id !== guest || driver.name !== name || (next && !sameBuild(build, next)))
      world.customize({ ...driver, track: room.track })
    else if (track !== room.track) world.select(room.track)
    name = driver.name
    build = next
    track = room.track
    guest = selected?.id
    return guest ?? id
  }
  function close(circuit = local.track) {
    if (guest) world.customize({ ...local, track: circuit })
    name = local.name
    guest = track = build = undefined
  }
  return { view, close }
}
