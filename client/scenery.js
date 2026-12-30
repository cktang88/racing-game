import { finishBuild } from './build-steps.js'
import { airShow } from './lido-air.js'
import { marea } from './lido-marea.js'
import { funivia } from './lido-funivia.js'
import { mercato } from './lido-mercato.js'
import { promenadePeople } from './lido-people.js'
import { palace } from './lido-palace.js'
import { riviera } from './lido-riviera.js'
import { regatta } from './lido-regatta.js'
import { castelloSteps } from './lido-castello.js'
import { marinaSteps } from './lido-marina.js'
import { terraceSteps } from './lido-town.js'
import { TRACKS } from '../shared/track.js'
import { batches } from './lido-batch.js'
import { seasideMaterials } from './lido-materials.js'
import { landscapeSteps, limestoneSteps } from './lido-land.js'
import { nursery, orchardSteps, gardens } from './lido-plants.js'
import { duneSteps } from './lido-dunes.js'
import { strandSteps } from './lido-strand.js'

export function addScenery(group, track = TRACKS.lido, software) {
  return finishBuild(addScenerySteps(group, track, software))
}

export function* addScenerySteps(group, track, software) {
  const b = batches(group, seasideMaterials(group, software))
  yield
  const land = yield* landscapeSteps(b, track, group)
  yield
  const stone = yield* limestoneSteps(b, track)
  const trees = nursery(b, track)
  yield
  yield* castelloSteps(b, track, stone, nursery(b, track, 63912))
  // Give the houses their own random sequence. Moving a planter on a
  // balcony should leave the roadside crowns and their shadows alone.
  yield
  const plots = yield* terraceSteps(b, track, land, nursery(b, track, 477))
  yield
  yield* orchardSteps(track, land, stone, trees, plots)
  yield
  yield* marinaSteps(b, track, stone, trees)
  yield
  mercato(b, track, trees)
  const visitors = promenadePeople(group, b, track, software)
  yield
  funivia(b, stone, nursery(b, track, 8793))
  yield
  const water = yield* regatta(b, track, group)
  yield
  yield* riviera(b, track, land, stone, nursery(b, track, 46791))
  yield
  yield* palace(b, track, land, nursery(b, track, 65224))
  yield
  yield* gardens(b, track, land, trees, plots)
  yield
  yield* duneSteps(b, track, stone, nursery(b, track, 2293), software, land.shoulder)
  yield* strandSteps(b, track, software)
  yield
  airShow(group, b)
  yield
  marea(b)
  yield
  const update = yield* b.finishSteps(track)
  return function animate(time, dt, camera, scale, sunMap, live, me, ages) {
    const view = update(time, dt, camera, scale, sunMap, live, me, ages)
    visitors(time, camera, view, scale, live ? me : null)
    water?.(time, camera, live)
  }
}
