import { pack } from './car-vespro.js'
import { pursuit } from './car-pursuit.js'
import { flow } from './car-flow.js'
import { volt } from './car-volt.js'
import { estate } from './car-estate.js'

// These bodies share running gear, arch geometry and the finish pipeline.
// The game and the wet-road proxies both read the same exhaust and lamp
// positions, including when the tail is scaled for a three-wheeler.
export const coachwork = { __proto__: null, pack, pursuit, flow, estate, volt }
export const exhaustFor = id => (coachwork[id] || pack).outlet
export const lampsFor = id => exhaustFor(id).glow
