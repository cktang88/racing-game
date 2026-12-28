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
  let closed = false,
    deadline = 0
  function refresh() {
    group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
  }
  async function start() {
    const maps = await read(id)
    if (!maps || closed) return
    await Promise.all(
      [...waiting].map(async ([texture, url]) => {
        if (!maps[url]) return
        const image = await unpack(maps[url])
        if (closed || !waiting.delete(texture)) return
        texture.image = image
        texture.needsUpdate = true
        if (!waiting.size || (deadline && performance.now() >= deadline)) refresh()
      })
    )
  }
  // Network and decoding errors leave the normal asset requests running.
  start().catch(() => {})
  const stream = {
    watch(map, url) {
      waiting.set(map, url)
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
