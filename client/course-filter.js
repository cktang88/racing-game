// A coarse mip is enough for the microstructure under a distant tyre.
// Keep the authored colour, sign, cutout and tread filters at every
// resolution. The software driver already emulates every extra tap.
const surfaceMaps = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap']

export function courseFilter(software, limited) {
  const widths = new Map()
  let modest = limited
  function add(material) {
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
    const next = quality === 'speed' || (limited && quality === 'auto')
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
  return { add, graphics, clear: () => widths.clear() }
}
