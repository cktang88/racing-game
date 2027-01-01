import { DefaultLoadingManager, FileLoader, Texture } from 'three'
import { readImage } from './paint-source.js'
import { asset } from './assets.js'
import { advanceBuild } from './build-steps.js'

// Optional models can arrive while the grid is uploading. Count only CPU
// assembly, never the download. Bakes also wait through the last slice.
export function loadDetail(group, path, build, material) {
  const data = group.userData
  let live = true
  material?.addEventListener('dispose', () => { live = false })
  const url = asset(path)
  new FileLoader().setResponseType('arraybuffer').load(url, bytes => {
    if (!live || data.retired) return
    const work = build(bytes)
    const mark = url + '#geometry'
    data.detailJobs = (data.detailJobs || 0) + 1
    DefaultLoadingManager.itemStart(mark)
    function step() {
      let more = false
      try {
        if (!live || data.retired) return
        more = !advanceBuild(work)
        if (!more) data.sceneryRevision = (data.sceneryRevision || 0) + 1
      } finally {
        if (!more) {
          data.detailJobs--
          DefaultLoadingManager.itemEnd(mark)
        }
      }
      if (more) requestAnimationFrame(step)
    }
    step()
  })
}

// Carry the first mip of each road, building and horizon texture in a
// single early response. Full maps still use Three's normal loader and
// loading manager. On a warm cache no miniature needs to be decoded.
async function starter(id) {
  const response = await fetch(asset('/first/' + id + '.json'), { priority: 'high' })
  if (response.ok) return response.json()
}
function decode(data) {
  return readImage('data:image/webp;base64,' + data)
}

export function courseStream(group, id, read = starter, unpack = decode) {
  const waiting = new Map()
  const scans = new Map()
  let watched = 0,
    closed = false,
    deadline = 0,
    detailUntil = 0
  function refresh() {
    group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
  }
  // Builders can register textures over several frames. A cached starter
  // may already be available when a later district requests its maps.
  const starterMaps = read(id).catch(() => null)
  async function preview(url, needed) {
    const maps = await starterMaps
    if (!closed && maps?.[url] && needed()) return unpack(maps[url])
  }
  async function paint(texture, url) {
    const image = await preview(url, () => waiting.has(texture))
    if (!image || closed || !waiting.delete(texture)) return
    texture.image = image
    texture.needsUpdate = true
    if (!waiting.size || (deadline && performance.now() >= deadline)) refresh()
  }
  const stream = {
    preview,
    refresh,
    // The road, banks and buildings can all request the same scan. Share
    // only its final pixels. UVs, samplers and miniature lifetimes belong
    // to individual textures, even when WebGL can reuse the upload.
    load(loader, url, complete) {
      const shared = scans.get(url)
      if (shared) {
        const view = new Texture()
        const finish = () => {
          if (closed) return
          if (shared.source) {
            // WebGL releases an old upload by looking up its current
            // source. Retire the miniature before switching, and bump
            // the view's version without dirtying the shared pixels.
            stream.upgrade(view)
            view.needsUpdate = true
            view.source = shared.source
          }
          complete()
        }
        if (shared.source) queueMicrotask(finish)
        else shared.copies.push(finish)
        stream.watch(view, url)
        return view
      }
      const scan = { copies: [] }
      scans.set(url, scan)
      const finish = map => {
        if (closed) return
        if (map) {
          stream.upgrade(map)
          scan.source = map.source
        } else scans.delete(url)
        for (const notify of scan.copies) notify()
        scan.copies.length = 0
        complete()
      }
      const map = loader.load(asset(url), finish, undefined, () => finish())
      stream.watch(map, url)
      return map
    },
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
    // A synchronous course build can enumerate the exact slots that
    // need a preview before either the starter or a full image arrives.
    get pendingUrls() {
      return waiting.values()
    },
    get fraction() {
      return watched ? (watched - waiting.size) / watched : 1
    },
    get pending() {
      if (!waiting.size || closed) return false
      if (!deadline) deadline = performance.now() + 3200
      return performance.now() < deadline
    },
    // Share one short grace period across every model and every retry.
    // A suspended animation frame must never hold the countdown open.
    get detailPending() {
      if (closed || !group.userData.detailJobs) return false
      const now = performance.now()
      detailUntil ||= now + 100
      return now < detailUntil
    },
    close() {
      closed = true
      waiting.clear()
      for (const scan of scans.values()) scan.copies.length = 0
      scans.clear()
    }
  }
  return stream
}
