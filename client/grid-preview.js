// The room owns its circuit. A preview borrows the parked model only.
// Never write another driver's build into the local profile or race entry.
export function gridPreview(world, local) {
  let guest, track
  function view(room, id, choice = guest) {
    const selected = room.players.find(p => p.id === choice && p.id !== id)
    if (selected?.id !== guest) world.customize({ ...(selected ?? local), track: room.track })
    else if (track !== room.track) world.select(room.track)
    track = room.track
    guest = selected?.id
    return guest ?? id
  }
  function close(circuit = local.track) {
    if (guest) world.customize({ ...local, track: circuit })
    guest = track = undefined
  }
  return { view, close }
}
