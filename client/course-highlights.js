import { cues } from './course-cues.js'

// Only two cuts per lap. Aim at the action, not the start of its run-up.
// Repeated volleys, waves and vents get one entry each.
const scenes = {
  vale: [
    ['breach', 'Wall breach', 0],
    ['joust', 'Lance strike']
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
  const targets = scenes[track.id].map(([kind, text, at]) => {
    const key = kind === 'scoop' ? kind : cues[track.id].findIndex(c => c[0] === kind)
    return { key, kind, text, at: at ?? cues[track.id][key][4], lap: -1 }
  })
  const marks = []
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
      marks.push({ car: car.id, time: time - (age - target.at), text: target.text, kind: target.kind })
      target.lap = lap
    }
  }
  return { marks, record }
}
