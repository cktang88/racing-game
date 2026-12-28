// Keep moving scenery, road lights and rotating items in phase on every
// client and on a second viewing. Only the paddock runs on a free clock.
// Count the lights in from zero, so none of the looping UVs or trains
// need to wrap a negative timestamp before the start.
export function sceneTime(race, elapsed, dt) {
  if (!race) return elapsed + dt
  if (!race.time) return 3 + Math.max(-180, Math.min(0, race.gridTicks ?? -180)) / 60
  return 3 + race.time
}
