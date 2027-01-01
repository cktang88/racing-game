// Taper the back of the passenger cell and finish in a flat mounting
// plane. All rigid fittings beyond the taper use the very same transform.
import { MathUtils } from 'three'
import { tailKits } from './aero-layout.js'

export const tail = {
  width: 0.66,
  height: 0.5,
  length: 0.633,
  rise: 0.846,
  pivot: 0.6
}
export const taper = z => MathUtils.smoothstep(z, 0.49, 1.951)
export const tailY = y => tail.rise + y * tail.height
export const tailZ = z => z - Math.max(0, z - tail.pivot) * (1 - tail.length)
export const tailX = (x, t) => x * (1 - (1 - tail.width) * t)

export function fitTail(frame) {
  frame.scale.set(tail.width, tail.height, tail.length)
  frame.position.set(0, tail.rise, tail.pivot * (1 - tail.length))
}

// The wagon carries its high wing on the long roof. The low deck on the
// other four models takes a pair of shoes fitted to its actual triangles.
export function aeroMount(body, aero, trike) {
  if (body.roofWing && (aero === 'wing' || tailKits[aero]))
    return trike
      ? { width: 0.72, height: 0.54, length: 0.46, rise: 1.025, offset: 0.328 }
      : { width: 1, height: 0.724, length: 0.75, rise: 0.766, offset: 0.128 }
  if (!trike) return null
  return {
    width: body.trikeSpan ?? 0.69,
    height: tail.height,
    length: tail.length,
    rise: tail.rise - (body.trikeInset?.[aero] ?? 0),
    offset: tail.pivot * (1 - tail.length)
  }
}
