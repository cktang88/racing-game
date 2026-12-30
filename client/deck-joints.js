import * as T from 'three'

export const jointDepth = 0.72

// The Tana bridge joint has two combs of tapered fingers and a row of
// recessed bolts on each plate. Keep the slots in the mipmapped plate
// texture so a distant bridge doesn't turn into a row of flashing triangles.
// https://commons.wikimedia.org/wiki/File:20240816_0511_-_Tana_bridge_expansion_joints.jpg
function* jointMap() {
  const w = 192,
    h = 96
  const pixels = new Uint8Array(w * h * 4)
  let seed = 1936
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let j = 0; j < h; j++) {
    if (j && j % 16 === 0) yield
    const y = j + 0.5 - h / 2
    const edge = Math.abs(y)
    for (let i = 0; i < w; i++) {
      const x = i + 0.5
      const tooth = Math.abs((x % 24) - 12) - (6 + 0.14 * y)
      const gap = Math.max(Math.abs(tooth) - 2.32, edge - 31)
      const rim = Math.min(x, w - x, h / 2 - edge)
      const bolt = Math.hypot((x % 48) - 24, edge - 40)
      const grit = random() - 0.5
      const scuff = Math.sin(x * 0.23 + 0.021 * y) + Math.cos(0.92 * x - y * 0.07)
      // Polished lips, a dark backing strip, oxide trapped in the sockets.
      let iron = 119 + 6 * scuff + 33 * grit
      if (gap < 0 || rim < 1) iron = 31 + 22 * grit
      else if (gap < 1 || rim < 2) iron += 40
      if (bolt < 6) iron = (bolt < 3.6 ? 91 : bolt < 5 ? 35 : 152) + 35 * grit
      const rust = Math.max(0, 1 - Math.min(rim, bolt) / 10) * (0.65 + grit)
      const k = 4 * (j * w + i)
      pixels[k] = iron + 32 * rust
      pixels[k + 1] = iron - 4 * rust
      pixels[k + 2] = iron * (1.03 - 0.35 * rust)
      pixels[k + 3] = 255
    }
  }
  const map = new T.DataTexture(pixels, w, h)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.generateMipmaps = map.needsUpdate = true
  return map
}

export function* deckJointSteps(light) {
  const map = yield* jointMap()
  const metal = light
    ? new T.MeshLambertMaterial({ map })
    : new T.MeshStandardMaterial({ map, metalness: 0.39, roughness: 0.69 })
  metal.name = 'Bridge finger joints'
  return (strip, { start, end, route, edge }) => {
    // Seat both plates on the steel side of each boundary. On a spur this
    // keeps them entirely in its lane. Boost pads and scree stay on top.
    const panel = [0, route ? 4 : 12, 0, 1]
    for (const s of [start, end - jointDepth])
      strip(metal, edge(-1), edge(1), 0.014, 0.014, s, s + jointDepth, 1, 0.25, route, false, panel)
  }
}
