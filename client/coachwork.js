import { volt } from './car-volt.js'
import { estate } from './car-estate.js'
import { outlet } from './car-fascia.js'

// These bodies share running gear, arch geometry and the finish pipeline.
// The game and the wet-road proxies both read the same exhaust and lamp
// positions, including when the tail is scaled for a three-wheeler.
export const coachwork = { __proto__: null, estate, volt }
export const exhaustFor = id =>
  coachwork[id]?.outlet ?? (Object.hasOwn(outlet, id) ? outlet[id] : outlet.pack)
const lamps = [0.765, 2.316]
export const lampsFor = id => coachwork[id]?.outlet.glow ?? lamps
