import { formula } from './car-formula.js'
import { prototype } from './car-prototype.js'
import { pack } from './car-vespro.js'
import { pursuit } from './car-pursuit.js'
import { flow } from './car-flow.js'
import { volt } from './car-volt.js'
import { drag } from './car-drag.js'
import { touring } from './car-touring.js'
import { estate } from './car-estate.js'

// These bodies share running gear, arch geometry and the finish pipeline.
// The game and the wet-road proxies both read the same exhaust and lamp
// positions, including when the tail is scaled for a three-wheeler.
export const coachwork = {
  __proto__: null,
  pack,
  pursuit,
  flow,
  estate,
  volt,
  drag,
  touring,
  prototype,
  formula
}

// The open-wheel conversion uses one shared monocoque over any running gear.
export const bodyId = (model, chassis) => (chassis === 'formula' ? 'formula' : model)
export const exhaustFor = id => (coachwork[id] || pack).outlet
export const lampsFor = id => exhaustFor(id).glow
