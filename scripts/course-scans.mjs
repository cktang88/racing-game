// CPU-only census. Build real stages and settle their full-size scans
// together, without fetching images, loading performers or opening a GPU.
import * as T from 'three'
import { createStage } from '../client/stage.js'
import { TRACKS } from '../shared/track.js'

const brush = new Proxy({}, {
  get(_, key) {
    if (key === 'measureText') return () => ({ width: 8 })
    if (key === 'getImageData' || key === 'createImageData')
      return (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * (w ?? x) * (h ?? y)) })
    return () => brush
  }
})
globalThis.document = { createElement: () => ({ getContext: () => brush }) }
globalThis.Path2D = class {}
globalThis.Image = class {
  async decode() {
    throw new Error('Skip baked probes')
  }
}
globalThis.fetch = async () => ({ ok: false })
T.FileLoader.prototype.load = T.ImageLoader.prototype.load = () => {}

// Match getTextureCacheKey in Three r188 WebGLTextures. Two different
// transforms can use one upload. Different sampler settings cannot.
function key(t) {
  return [
    t.source.uuid, t.wrapS, t.wrapT, t.wrapR || 0, t.magFilter, t.minFilter,
    t.anisotropy, t.internalFormat, t.format, t.type, t.generateMipmaps,
    t.mipmapsAutoUpdate, t.premultiplyAlpha, t.flipY, t.unpackAlignment, t.colorSpace
  ].join()
}

async function census(track, software) {
  const requests = []
  T.TextureLoader.prototype.load = (url, ready) => {
    const map = new T.Texture()
    requests.push(() => {
      map.image = { scan: url, width: 512, height: 512 }
      map.needsUpdate = true
      ready?.(map)
    })
    return map
  }
  const scene = new T.Scene()
  const sky = new T.HemisphereLight()
  const sun = new T.DirectionalLight()
  const stage = createStage(scene, sky, sun, software, undefined, true)
  stage.select(track)
  for (const finish of requests) finish()
  await new Promise(resolve => setImmediate(resolve))

  const views = new Set()
  function collect(value) {
    if (value?.isTexture && value.image?.scan) views.add(value)
  }
  scene.traverse(object => {
    collect(object.environment)
    for (const mat of [object.material].flat()) {
      if (!mat) continue
      for (const value of Object.values(mat)) collect(value)
      for (const uniform of Object.values(mat.uniforms ?? {})) collect(uniform?.value)
    }
  })
  const sources = new Set([...views].map(t => t.source))
  const keys = new Set([...views].map(key))
  return {
    course: track.id,
    software,
    calls: requests.length,
    views: views.size,
    sources: sources.size,
    keys: keys.size
  }
}

const rows = []
const ids = process.argv.slice(2)
for (const id of ids.length ? ids : Object.keys(TRACKS))
  for (const software of [false, true]) rows.push(await census(TRACKS[id], software))
console.table(rows)
