import * as T from 'three'
import { roadWear } from './wear.js'
import { district, surfaceAt } from './districts.js'
import { finishBuild } from './build-steps.js'
import { approachDust } from './approach-dust.js'
import { jointDepth } from './deck-joints.js'
import { FORK_X, HALF_WIDTH } from '../shared/track.js'

// Use the same road maps and the same UVs as the adjoining deck. Only
// the opacity mask uses local coordinates, fading from the old kerb over
// the paving. Nothing here changes the grip boundary or the route.
export function driftMask(verge) {
  if (!verge) return finishBuild(approachDust())
  const w = 384,
    h = 96
  const pixels = new Uint8Array(w * h * 4)
  let seed = 77921
  for (let x = 0; x < w; x++) {
    const phase = (x / w) * Math.PI * 2
    const wave = 0.11 * Math.sin(phase * 3) + 0.07 * Math.cos(phase * 7) + 0.09 * Math.sin(phase * 13)
    for (let y = 0; y < h; y++) {
      const k = 4 * (x * h + y)
      seed = Math.imul(seed, 16807) >>> 0
      const d = (y + 0.5) / h
      const grit = (seed / 4294967296 - 0.5) * 0.56
      const alpha = 1 - T.MathUtils.smoothstep(d + grit * 0.31, 0.68 + 0.35 * wave, 0.94 + 0.21 * wave)
      // Match the green WebGL alpha lookup and scalar node conversions.
      const fade = 1 - T.MathUtils.smoothstep(d, 0.93, 0.99)
      pixels[k] = pixels[k + 1] = pixels[k + 2] = pixels[k + 3] = 255 * alpha * fade
    }
  }
  const mask = new T.DataTexture(pixels, h, w)
  mask.wrapT = T.RepeatWrapping
  mask.channel = 1
  mask.minFilter = T.LinearMipmapLinearFilter
  mask.magFilter = T.LinearFilter
  mask.generateMipmaps = true
  mask.needsUpdate = true
  return mask
}

export function spillMaterial(track, road, verge = false, mask = driftMask(verge)) {
  const apron = road.clone()
  apron.alphaMap = mask
  apron.transparent = true
  apron.depthWrite = false
  apron.polygonOffset = true
  apron.polygonOffsetFactor = -1
  apron.polygonOffsetUnits = -1
  roadWear(apron, track, null, road.wearMap)
  apron.userData.spill = true
  apron.userData.painted = true
  if (verge) {
    apron.userData.looseBank = true
    apron.name = 'Loose ' + road.userData.deck + ' bank'
    apron.color.multiplyScalar(road.userData.deck === 'beach' ? 0.62 : 0.96)
  }
  return apron
}

export function stoneJoins(track, strip, paving, rail) {
  return finishBuild(stoneJoinSteps(track, strip, paving, rail))
}
export function* stoneJoinSteps(track, strip, paving, rail) {
  if (track.id === 'nami') return
  const dust = yield* approachDust()
  const historic = track.id === 'delta' || track.id === 'vale'
  const sill = historic ? rail.clone() : null
  if (sill) sill.name = 'Stone sill'
  // The looser surface moves across the harder one. Preserve which
  // scan is actually in use, including the separate haul road on Spire.
  const deposits = historic
    ? ['arena']
    : track.id === 'lido'
      ? ['beach', 'quayside']
      : track.id === 'spire'
        ? ['gravel', 'hardpan']
        : ['hardpan', 'saltpan', 'cinder']
  const aprons = new Map()
  function apron(road) {
    if (!aprons.has(road)) aprons.set(road, spillMaterial(track, road, false, dust))
    return aprons.get(road)
  }
  return ({ start, end, route, surface, edge, cut }) => {
    if (route) {
      // Carry fines off the unsealed spur within its own half of the
      // junction. The shared deck uses the same transverse scan origin.
      if (surface !== 'gravel' && surface !== 'forest') return
      const { side } = cut
      const left = side < 0 ? -HALF_WIDTH : FORK_X
      const right = side < 0 ? -FORK_X : HALF_WIDTH
      const u = left / (2 * HALF_WIDTH) + 0.5
      const v = right / (2 * HALF_WIDTH) + 0.5
      const deposit = apron(paving(surface))
      strip(deposit, left, right, 0.012, 0.012, start - 7.4, start, 1, 0.39, 0, true, [u, v, 1, 0, side])
      strip(deposit, left, right, 0.012, 0.012, end, end + 9.6, 1, 0.39, 0, true, [u, v, 0, 1, side])
      return
    }
    if (!start) return
    const last = surfaceAt(track, start - 0.01)
    if (last === surface || last === 'pier' || surface === 'pier') return
    const left = edge(-1),
      right = edge(1)
    if (last === 'steel' || surface === 'steel') {
      // Wheels carry grit beyond the first joint. On the far side a
      // shorter wind-blown drift collects beside the exit plate. Borrow
      // just the broken tail of the existing mask and keep the slot clear.
      const entry = surface === 'steel'
      const lip = start + (entry ? jointDepth : -jointDepth)
      const road = paving(entry ? last : surface)
      strip(
        apron(road),
        left,
        right,
        0.012,
        0.012,
        entry ? lip : lip - 3.8,
        entry ? lip + 6 : lip,
        1,
        0.46,
        0,
        true,
        entry ? [0, 1, 0.18, 1] : [1, 0, 1, 0.26]
      )
      return
    }
    const material = deposits.find(name => last === name || surface === name)
    if (material) {
      const forward = last === material
      const districtId = district(track.id, forward ? start - 0.01 : start)
      const road = paving(material, districtId === 'haul')
      const hard = material === 'quayside'
      const variation = Math.cos(start * 7.03)
      // Stop before the next lane diverges. A single ribbon across a
      // lane split would bridge empty air or paint over its median.
      const reach = Math.min(
        forward ? end - start : start,
        (hard ? 4.7 : forward ? 12.7 : 10.6) * (1 + 0.16 * variation)
      )
      const u = variation < 0 ? 0 : 1
      strip(
        apron(road),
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
        forward ? [u, 1 - u, 0, 1] : [u, 1 - u, 1, 0]
      )
      if (!hard) return { start, run: forward ? reach : -reach, material, flip: u === 1, mask: dust.image }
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
