import { BufferGeometry, Quaternion, Vector3 } from 'three'
import { radius } from './car-curves.js'
import { wheelCentre } from './lift-tyres.js'

// The oblique view from the chase camera often sees just the tread and
// inside of a wheel. A ray to a hidden face must cross the continuous
// 41-sided rubber shell, between its outer shoulder and inboard seam.
// Keep the original triangles and draw order everywhere else.
const shallow = 0.1,
  steep = 0.38,
  seam = -0.275,
  lip = 0.0005
const backs = new WeakMap()
function inboard(source, offset) {
  if (backs.has(source)) return backs.get(source)
  const p = source.attributes.position
  const hidden = new Uint8Array(p.count)
  // Inscribed radius of the x = 1 mm shoulder, rounded down. Lifted
  // tyres have a taller sidewall and are centred on the suspension.
  const shoulder = offset ? 0.274 : 0.316
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - offset
    const r = Math.hypot(p.getY(i), p.getZ(i))
    // At the nearest possible exit the ray is behind the shoulder.
    // Even crossing the full diameter it stays ahead of x = -276 mm.
    hidden[i] = r < shoulder && x < lip + shallow * (shoulder - r) && x - steep * (radius + r) > seam
  }
  const list = source.index.array
  const kept = []
  for (let i = 0; i < list.length; i += 3) {
    const a = list[i],
      b = list[i + 1],
      c = list[i + 2]
    if (!(hidden[a] && hidden[b] && hidden[c])) kept.push(a, b, c)
  }
  const g = new BufferGeometry()
  for (const [name, a] of Object.entries(source.attributes)) g.setAttribute(name, a)
  g.setIndex(kept)
  if (!source.boundingSphere) source.computeBoundingSphere()
  g.boundingSphere = source.boundingSphere
  source.addEventListener('dispose', () => g.dispose())
  backs.set(source, g)
  return g
}

const local = new Vector3(),
  eye = new Vector3(),
  inverse = new Quaternion()

// Bound the inboard slope of every ray from this eye to the recessed
// faces. Include the full width and radius of the hub in both bounds.
function screened(x, d) {
  const near = x + seam + steep * radius
  const far = x + lip + shallow * radius
  return near > shallow * (d + radius) && far < steep * (d - radius)
}

export function wheelSight(car, { wheels, rideHeight }) {
  if (!wheels.length) return
  const offset = rideHeight > 0 ? wheelCentre : 0
  const parts = wheels.map(wheel => {
    const full = wheel.geometry
    return { wheel, full, back: inboard(full, offset) }
  })
  let restored = true
  return (position, mapped) => {
    // A shadow map needs the opposite view from the sun too.
    if (mapped && restored) return
    restored = mapped
    if (!mapped)
      local.copy(position).sub(car.position).applyQuaternion(inverse.copy(car.quaternion).invert())
    for (let i = 0; i < parts.length; i++) {
      const { wheel, full, back } = parts[i]
      let x, d
      if (!mapped) {
        eye.copy(local).sub(wheel.position).applyQuaternion(inverse.copy(wheel.quaternion).invert())
        x = offset - eye.x / wheel.scale.x
        d = Math.sqrt(eye.y * eye.y + eye.z * eye.z) / wheel.scale.y
      }
      wheel.geometry = !mapped && screened(x, d) ? back : full
      if (wheel.userData.opposite) {
        // The rear trike hub has a second, mirrored face.
        const other = wheel.children[0]
        other.geometry = !mapped && screened(-other.position.x - x, d) ? back : full
      }
    }
  }
}
