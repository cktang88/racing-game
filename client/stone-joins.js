import * as T from 'three'
import { roadWear } from './wear.js'
import { surfaceAt } from './districts.js'

// Use the same road maps and the same UVs as the adjoining deck. Only
// the opacity mask uses local coordinates, fading from the old kerb over
// the paving. Nothing here changes the grip boundary or the route.
export function driftMask(verge) {
  const w = 384,
    h = 96
  const pixels = new Uint8Array(w * h * 4)
  let seed = 77921
  for (let x = 0; x < w; x++) {
    const phase = (x / w) * Math.PI * 2
    const wave = 0.11 * Math.sin(phase * 3) + 0.07 * Math.cos(phase * 7) + 0.09 * Math.sin(phase * 13)
    for (let y = 0; y < h; y++) {
      const k = 4 * (verge ? x * h + y : y * w + x)
      seed = Math.imul(seed, 16807) >>> 0
      const d = (y + 0.5) / h
      const grit = (seed / 4294967296 - 0.5) * 0.56
      const alpha =
        1 -
        (verge
          ? T.MathUtils.smoothstep(d + grit * 0.31, 0.68 + 0.35 * wave, 0.94 + 0.21 * wave)
          : T.MathUtils.smoothstep(d + grit * Math.sin(d * Math.PI), 0.06, wave + 0.77))
      // Match the green WebGL alpha lookup and scalar node conversions.
      const fade = verge ? 1 - T.MathUtils.smoothstep(d, 0.93, 0.99) : 1
      pixels[k] = pixels[k + 1] = pixels[k + 2] = pixels[k + 3] = 255 * alpha * fade
    }
  }
  const mask = new T.DataTexture(pixels, verge ? h : w, verge ? w : h)
  if (verge) mask.wrapT = T.RepeatWrapping
  mask.channel = 1
  mask.minFilter = T.LinearMipmapLinearFilter
  mask.magFilter = T.LinearFilter
  mask.generateMipmaps = true
  mask.needsUpdate = true
  return mask
}

export function spillMaterial(track, road, verge = false) {
  const apron = road.clone()
  apron.alphaMap = driftMask(verge)
  apron.transparent = true
  apron.depthWrite = false
  apron.polygonOffset = true
  apron.polygonOffsetFactor = -1
  apron.polygonOffsetUnits = -1
  roadWear(apron, track, null, road.wearMap)
  apron.userData.spill = true
  apron.userData.painted = true
  if (verge) {
    apron.name = 'Loose ' + road.userData.deck + ' bank'
    apron.color.multiplyScalar(road.userData.deck === 'beach' ? 0.62 : 0.96)
  }
  return apron
}

export function stoneJoins(track, strip, paving, rail) {
  if (track.id === 'nami') return
  const historic = track.id === 'delta' || track.id === 'vale'
  const sill = historic ? rail.clone() : null
  if (sill) sill.name = 'Stone sill'
  // Weathered mortar overshoots the neat edge of the paving. Reuse one
  // apron per circuit, and keep it off bridge expansion joints.
  const deposit = historic
    ? 'arena'
    : track.id === 'lido'
      ? 'quayside'
      : track.id === 'spire'
        ? 'gravel'
        : 'slab'
  const aprons = new Map()
  return ({ start, route, surface, edge }) => {
    if (route || !start) return
    const last = surfaceAt(track, start - 0.01)
    if (last === surface || last === 'pier' || surface === 'pier') return
    const left = edge(-1),
      right = edge(1)
    const sand = last === 'beach' || surface === 'beach'
    const material = sand ? 'beach' : deposit
    if (last === material || surface === material) {
      const road = paving(material)
      let apron = aprons.get(road)
      if (!apron) {
        apron = spillMaterial(track, road)
        aprons.set(road, apron)
      }
      const forward = last === material
      const reach = sand
        ? 8.3
        : historic
          ? 5
          : deposit === 'gravel'
            ? 7.2
            : 2.8 + 0.9 * Math.cos(start * 7.03)
      strip(
        apron,
        left,
        right,
        0.012,
        0.012,
        forward ? start : start - reach,
        forward ? start + reach : start,
        1,
        0.35,
        0,
        true,
        forward ? [0, 1, 0, 1] : [1, 0, 1, 0]
      )
    } else if (historic) {
      // Two staggered courses of pale dressed stone at changes of paving.
      for (const d of [-0.43, 0]) {
        const u = d ? 0.14 : 0.39
        strip(sill, left, right, 0.016, 0.016, start + d, start + d + 0.43, 1, 0.22, 0, false, [
          u,
          u + 0.047,
          0,
          6,
          true
        ])
      }
    }
  }
}
