import { cues } from './course-cues.js'
import { sceneTime } from './scene-time.js'

// Repeated volleys, waves and vents get one entry each. Each joust has
// its own gallery and replay camera, so keep its original cue index.
const tilts = cues.vale.filter(([kind]) => kind === 'joust').sort((a, b) => a[2] - b[2])
const scenes = {
  vale: [
    ['breach', 'Wall breach', 0],
    ...tilts.map((cue, i) => ['joust', i ? 'Return tilt' : 'Lance strike', cue[4], cues.vale.indexOf(cue)])
  ],
  lido: [
    ['surf', 'Breaking wave', 1.18],
    ['scoop', 'Marea 7 takeoff', 2.21]
  ],
  caldera: [
    ['steam', 'Steam release', 1.16],
    ['eruption', 'Rim eruption']
  ],
  spire: [
    ['monarchs', 'Monarch flight'],
    ['flypast', 'Bridge flypast']
  ],
  delta: [
    ['spill', 'Aqueduct fountains'],
    ['starlings', 'Starling flock', 1.29]
  ],
  nami: [
    ['shells', 'Harbour fireworks', 1.48],
    ['salute', 'Bridge salute']
  ]
}

export function courseHighlights(track) {
  const targets = scenes[track.id].map(([kind, text, at, site]) => {
    const key = site ?? (kind === 'scoop' ? kind : cues[track.id].findIndex(c => c[0] === kind))
    return { key, kind, text, at: at ?? cues[track.id][key][4], lap: -1 }
  })
  const marks = []
  const playback = new Float64Array(cues[track.id].length)
  let last = -Infinity

  // The renderer and sound mixer share one live cue clock. Read the first
  // crossing only, before the next tick overwrites the borrowed age buffer.
  function record(car, time, ages) {
    if (time <= last || car.s < 0 || car.finish != null) return
    last = time
    const lap = Math.floor(car.s / track.length)
    for (const target of targets) {
      if (target.lap >= lap) continue
      const age = ages[target.key]
      if (age == null || age < target.at || age > target.at + 0.5) continue
      const { text, kind, key, at } = target
      marks.push({ car: car.id, time: time - (age - at), text, kind, key, at })
      target.lap = lap
    }
  }
  // A muted game can receive several online poses before the worker or
  // GL fence releases the next frame. Only sample a pose neither the
  // renderer nor audio has already recorded, using the same owner check.
  function catchUp(car, race, readShow) {
    if (!race.time || race.time <= last || car.s < 0 || car.finish != null) return
    const ages = readShow(track, car, sceneTime(race, 0, 0))
    if (ages) record(car, race.time, ages)
  }
  // A seek may start after launch. The driver can have stopped by then
  // or rotated the screen. Reproduce the selected beat at its recorded
  // time, without writing back into the live predictor's age buffer.
  function play(car, race, ages) {
    const mark = race.watchScene
    if (!ages || !mark || mark.car !== car.id) return ages
    playback.set(ages)
    playback.faro = ages.faro
    playback.scoop = ages.scoop
    // A seek can leave a different charge active in the predictor.
    // Only the selected court may drive the cutaway and its sound.
    if (mark.kind === 'joust')
      for (const target of targets) if (target.kind === 'joust') playback[target.key] = -1
    playback[mark.key] = mark.at + (race.time - mark.time)
    return playback
  }
  return { marks, record, catchUp, play }
}
