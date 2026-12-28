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
  return mesh
}

// One optional request per page. Full geometry stays usable during
// download or offline, and a shared body needs just one new index buffer.
export function traffic(
  load = async () => {
    const response = await fetch(asset('/rivals/distance.bin'), { priority: 'low' })
    if (response.ok) return readTraffic(new Uint8Array(await response.arrayBuffer()))
  }
) {
  const surfaces = new WeakMap()
  let index
  async function prepare() {
    try {
      index = await load()
    } catch {
      /* Keep full detail. */
    }
  }

  function bind(car) {
    if (!car.userData.shell) return
    const { body, id, trike } = car.userData.shell
    const changes = []
    for (const name of parts) {
      const near = body.get(name)
      const mesh = car.userData.cabin.children.find(o => o.geometry === near)
      if (mesh) changes.push({ mesh, near, key: partKey(id, trike, name) })
    }
    let distant = false
    // Pixels per metre at the near end of a rival. A difference
    // of 14 mm projects to 0.42 px on approach to the switch. The two
    // thresholds keep minor camera and suspension motions from toggling it.
    car.userData.project = scale => {
      car.userData.runningGear?.project(scale)
      if (!index || (distant ? scale <= 34 : scale >= 30)) return
      distant = !distant
      for (const { mesh, near, key } of changes) {
        if (distant && !surfaces.has(near)) surfaces.set(near, reduced(near, index[key]))
        mesh.geometry = distant ? surfaces.get(near) : near
      }
    }
  }
  return { prepare, bind }
}
