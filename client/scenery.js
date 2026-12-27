import { marina } from './lido-marina.js'
import { terraces } from './lido-town.js'
import { TRACKS } from '../shared/track.js'
import { batches } from './lido-batch.js'
import { seasideMaterials } from './lido-materials.js'
import { landscape, limestone } from './lido-land.js'
import { nursery, orchards, gardens } from './lido-plants.js'

export function addScenery(group, track = TRACKS.lido, software) {
  const b = batches(group, seasideMaterials(group, software))
  const land = landscape(b, track)
  const stone = limestone(b, track)
  const trees = nursery(b, track)
  orchards(track, land, stone, trees)
  const occupied = terraces(b, track, land, trees)
  marina(b, track, stone, trees)
  gardens(b, track, land, trees, occupied)
  return b.finish(track)
}
