import { asset } from './assets.js'
// Carry the first mip of each road, building and horizon texture in a
// single early response. Full maps still use Three's normal loader and
// loading manager. On a warm cache no miniature needs to be decoded.
async function starter(id) {
  const response = await fetch(asset('/first/' + id + '.json'), { priority: 'high' })
  if (response.ok) return response.json()
}
async function decode(data) {
  const image = new Image()
  image.src = 'data:image/webp;base64,' + data
  await image.decode()
  return image
}

export function courseStream(group, id, read = starter, unpack = decode) {
  const waiting = new Map()
  let watched = 0,
    closed = false,
    deadline = 0
  function refresh() {
    group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
  }
  // Builders can register textures over several frames. A cached starter
  // may already be available when a later district requests its maps.
  const starterMaps = read(id).catch(() => null)
  async function paint(texture, url) {
    const maps = await starterMaps
    if (closed || !maps?.[url] || !waiting.has(texture)) return
    const image = await unpack(maps[url])
    if (closed || !waiting.delete(texture)) return
    texture.image = image
    texture.needsUpdate = true
    if (!waiting.size || (deadline && performance.now() >= deadline)) refresh()
  }
  const stream = {
    watch(map, url) {
      if (!waiting.has(map)) watched++
      waiting.set(map, url)
      paint(map, url).catch(() => {})
    },
    upgrade(map) {
      if (closed || waiting.delete(map)) return
      // WebGPU allocates immutable-sized textures. Release the miniature
      // and its lighting cache before uploading the final dimensions.
      map.dispose()
      map.needsPMREMUpdate = true
      map.needsUpdate = true
      refresh()
    },
    get fraction() {
      return watched ? (watched - waiting.size) / watched : 1
    },
    get pending() {
      if (!waiting.size || closed) return false
      if (!deadline) deadline = performance.now() + 3200
      return performance.now() < deadline
    },
    close() {
      closed = true
      waiting.clear()
    }
  }
  return stream
}
