import { finishBuild } from './build-steps.js'
import { airShow } from './lido-air.js'
import { funivia } from './lido-funivia.js'
import { mercato } from './lido-mercato.js'
import { palace } from './lido-palace.js'
import { riviera } from './lido-riviera.js'
import { regatta } from './lido-regatta.js'
import { castello } from './lido-castello.js'
import { marina } from './lido-marina.js'
import { terraces } from './lido-town.js'
import { TRACKS } from '../shared/track.js'
import { batches } from './lido-batch.js'
import { seasideMaterials } from './lido-materials.js'
import { landscape, limestone } from './lido-land.js'
import { nursery, orchards, gardens } from './lido-plants.js'

export function addScenery(group, track = TRACKS.lido, software) {
  return finishBuild(addScenerySteps(group, track, software))
}

export function* addScenerySteps(group, track, software) {
  const b = batches(group, seasideMaterials(group, software))
  const land = landscape(b, track)
  const stone = limestone(b, track)
  const trees = nursery(b, track)
  yield
  castello(b, track, stone, nursery(b, track, 63912))
  // Give the houses their own random sequence. Moving a planter on a
  // balcony should leave the roadside crowns and their shadows alone.
  yield
  const plots = terraces(b, track, land, nursery(b, track, 477))
  yield
  orchards(track, land, stone, trees, plots)
  yield
  marina(b, track, stone, trees)
  yield
  mercato(b, track, trees)
  funivia(b, stone, nursery(b, track, 8793))
  regatta(b, track)
  yield
  riviera(b, track, land, stone, nursery(b, track, 46791))
  yield
  palace(b, track, land, nursery(b, track, 65224))
  yield
  gardens(b, track, land, trees, plots)
  airShow(group, b)
  yield
  return b.finish(track)
}
