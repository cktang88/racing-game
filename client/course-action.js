import { finishBuild } from './build-steps.js'
import { procession } from './procession.js'
import { harbourShow } from './harbour-show.js'
import { coursePlumes } from './course-plumes.js'
import { cues, cueClock } from './course-cues.js'
import { flock } from './flock.js'

export function courseAction(group, track, software) {
  return finishBuild(courseActionSteps(group, track, software))
}
export function* courseActionSteps(group, track, software) {
  if (track.id === 'vale') return () => {}
  const list = cues[track.id]
  const clock = cueClock(track)
  const people = track.id === 'delta' && procession(group, track, software)
  const harbour = track.id === 'nami' && harbourShow(group, track, software)
  yield
  const birds = flock(group, track, software)
  yield
  const plume = coursePlumes(group, track, software)
  return (time, me, camera, scale, calm) => {
    if (people) people(time, me, scale, calm)
    if (calm) me = null
    const ages = me && clock(me, time)
    let kind = null,
      station,
      side,
      age
    if (ages)
      for (let i = 0; i < ages.length; i++) {
        if (ages[i] < 0 || ages[i] >= 5) continue
        ;[kind, , station, side] = list[i]
        age = ages[i]
      }
    if (harbour) harbour(kind, station, side, age, camera, scale)
    birds(kind, station, side, age, camera, scale)
    plume(kind, station, side, age, camera, scale)
  }
}
