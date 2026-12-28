import { asset } from './assets.js'
import { BufferAttribute, BufferGeometry } from 'three'
import { checksum, readTraffic } from './traffic-data.js'

// The chassis and wheel sets have separate thresholds. Keep lights,
// markings, glazing and custom spoilers at full detail throughout.
export const parts = ['paint', 'trim', 'weave']
export const partKey = (id, trike, name) => id + (trike ? '-trike-' : '-') + name

// Tag an index list with its source topology. A stale optional asset can
// never be applied to a different layout with the same number of points.
export function stamp(g) {
  return checksum(g.index.array, g.attributes.position.count)
}

function reduced(g, entry) {
  if (!entry || entry.stamp !== stamp(g)) return g
  const list = entry.indices
  if (!(list instanceof Uint16Array) || list.length % 3 || !list.length || list.length >= g.index.count)
    return g
  const count = g.attributes.position.count
  if (count > 65536) return g
  for (const n of list) if (n >= count) return g
  const mesh = new BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) mesh.setAttribute(name, a)
  mesh.setIndex(new BufferAttribute(list, 1))
  mesh.boundingSphere = g.boundingSphere
  return mesh
}

// One optional request per family. Full geometry stays usable during
// download or offline, and a shared body needs just one new index buffer.
export function traffic(load, approach = false) {
  async function download() {
    const path = approach ? '/rivals/approach.bin' : '/rivals/distance.bin'
    const response = await fetch(asset(path), { priority: 'low' })
    if (response.ok) return readTraffic(new Uint8Array(await response.arrayBuffer()))
  }
  const lower = approach ? 78 : 30,
    upper = approach ? 94 : 34
  const surfaces = new WeakMap()
  let index
  async function prepare() {
    try {
      index = await (load || download)()
    } catch {
      /* Keep full detail. */
    }
  }

  function bind(car) {
    const source = approach ? car.userData.coachwork : car.userData.shell
    if (!source) return
    const { body, id, trike } = source
    const changes = []
    for (const name of parts) {
      const near = body.get(name)
      // A full-detail car can have a second decal draw on the same
      // painted surface. Move both meshes together to avoid z-fighting.
      for (const mesh of car.userData.cabin.children)
        if (mesh.geometry === near) changes.push({ mesh, near, key: partKey(id, trike, name) })
    }
    let distant = false
    // A 14 mm target at 30 pixels/m or 6 mm at 78 pixels/m is under
    // half a pixel. In a crowded pack, cars without priority can stretch
    // to 147 pixels/m (0.88 px) before restoring every triangle.
    car.userData.project = (scale, priority = true) => {
      car.userData.runningGear?.project(scale)
      const crowded = approach && !priority
      if (!index || (distant ? scale <= (crowded ? 147 : upper) : scale >= (crowded ? 112 : lower))) return
      distant = !distant
      for (const { mesh, near, key } of changes) {
        if (distant && !surfaces.has(near)) surfaces.set(near, reduced(near, index[key]))
        mesh.geometry = distant ? surfaces.get(near) : near
      }
    }
  }
  return { prepare, bind }
}
