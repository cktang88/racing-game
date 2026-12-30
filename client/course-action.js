import { finishBuild } from './build-steps.js'
import { processionSteps } from './procession.js'
import { harbourShow } from './harbour-show.js'
import { coursePlumes } from './course-plumes.js'
import { lidoBreakerSteps } from './lido-breakers.js'
import { abbeyGate, cues, cueClock } from './course-cues.js'
import { flock } from './flock.js'
import { aerobatics } from './aerobatics.js'
import { abbeyBells } from './abbey-bells.js'
import { harvest } from './mill-gust.js'
import { joust } from './joust.js'
import { monarchs } from './monarch.js'

export function courseAction(group, track, software) {
  return finishBuild(courseActionSteps(group, track, software))
}
export function* courseActionSteps(group, track, software) {
  const list = cues[track.id]
  const clock = cueClock(track, list)
  const people = track.id === 'delta' && (yield* processionSteps(group, track, software))
  const displays = []
  const riders = track.id === 'vale' && joust(group, track, software)
  if (track.id === 'vale') {
    yield
    displays.push(abbeyBells(group, track, software, abbeyGate))
    yield
    displays.push(harvest(group, track, software))
  }
  if (track.id === 'nami') displays.push(harbourShow(group, track, software))
  if (track.id === 'spire') {
    displays.push(aerobatics(group, track, software))
    yield
    displays.push(monarchs(group, track, software))
    if (group.userData.beacon) displays.push(group.userData.beacon)
  }
  yield
  displays.push(flock(group, track, software))
  yield
  if (track.id === 'lido') displays.push(yield* lidoBreakerSteps(group, track, software))
  else if (track.id !== 'vale') displays.push(coursePlumes(group, track, software))
  return (time, me, camera, scale, calm, ages = !calm && me && clock(me, time)) => {
    if (people) people(time, me, scale, calm, camera)
    let kind = null,
      station,
      side,
      age,
      bout
    if (ages)
      for (let i = 0; i < ages.length; i++) {
        // The siege runs several machines and wall collapses together.
        if (list[i][0] === 'breach' || list[i][0] === 'cast') continue
        // The second runout can overlap the abbey bells at boost speed.
        // Keep them independent. When runouts overlap, show the new approach.
        if (list[i][0] === 'joust') {
          if (ages[i] >= 0 && ages[i] < 7 && (bout == null || ages[i] < ages[bout])) bout = i
          continue
        }
        if (ages[i] < 0 || ages[i] >= (list[i][0] === 'spill' ? 7 : 5)) continue
        ;[kind, , station, side] = list[i]
        age = ages[i]
      }
    if (riders) riders(list[bout]?.[2], ages?.[bout], camera)
    for (const draw of displays) draw(kind, station, side, age, camera, scale, me, ages)
  }
}
