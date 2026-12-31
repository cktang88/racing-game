import { drySurfaceLight } from './dry-surface-light.js'

// A coarse mip is enough for the microstructure under a distant tyre.
// Keep the authored colour, sign, cutout and tread filters at every
// resolution. The software driver already emulates every extra tap.
const surfaceMaps = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap']

export function courseFilter(software, limited, webgl = false) {
  const widths = new Map()
  const scans = new Set()
  let modest = limited,
    fastLight = software || limited
  function add(material) {
    if (webgl && !scans.has(material) && drySurfaceLight(material, software)) {
      scans.add(material)
      if (fastLight) material.defines.FAST_DRY_LIGHT = 1
    }
    if (software) {
      for (const map of Object.values(material)) if (map?.isTexture && map.anisotropy > 1) map.anisotropy = 1
      return
    }
    for (const key of surfaceMaps) {
      const map = material[key]
      if (!map?.isTexture || map.anisotropy <= 1 || map === material.map || map === material.alphaMap)
        continue
      widths.set(map, map.anisotropy)
      if (modest) map.anisotropy = 1
    }
  }
  function graphics(quality) {
    // Three includes defines in the program key. Change the lighting
    // variant only at a settings switch, never in response to frame time.
    const speed = quality === 'speed'
    const fast = speed || ((software || limited) && quality === 'auto')
    if (fastLight !== fast) {
      fastLight = fast
      for (const material of scans) {
        if (fast) material.defines.FAST_DRY_LIGHT = 1
        else delete material.defines.FAST_DRY_LIGHT
        material.needsUpdate = true
      }
    }
    const next = speed || (limited && quality === 'auto')
    if (modest === next) return
    modest = next
    // Only an explicit change in the settings may invalidate a sampler.
    // Resizing or changing the per-frame budget must never reupload maps.
    for (const [map, width] of widths) {
      map.anisotropy = modest ? 1 : width
      // WebGPU uses a placeholder at version zero. Leave it in place
      // until the loader supplies pixels and schedules the first upload.
      if (map.image) map.needsUpdate = true
    }
  }
  function clear() {
    widths.clear()
    scans.clear()
  }
  return { add, graphics, clear }
}
