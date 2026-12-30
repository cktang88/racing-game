import { BufferAttribute, BufferGeometry, Color } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const runningLight = 0xff1d2a
export const brakeLight = 0xff8269
const kits = new Map()

// The aero mount is fixed relative to the cabin, even when the suspension
// or roof moves. Keep every lens and its HDR values in one unlit draw.
function lenses(fixed, rear, wing) {
  const parts = [rear.geometry]
  if (wing) {
    wing.parent.updateMatrix()
    parts.push(wing.geometry.clone().applyMatrix4(wing.parent.matrix))
  }
  const count = parts.reduce((n, g) => n + g.attributes.position.count, 0)
  for (const { geometry, material, parent } of fixed) {
    const panel = geometry.clone()
    // The rally lamps sit on a fixed bracket below the raised cabin.
    if (parent !== rear.parent) {
      parent.updateMatrix()
      panel.applyMatrix4(parent.matrix)
    }
    const colors = new Float32Array(panel.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) material.color.toArray(colors, i)
    parts.push(panel.setAttribute('color', new BufferAttribute(colors, 3)))
  }
  const dim = mergeGeometries(parts)
  const bright = new BufferGeometry()
  bright.setIndex(dim.index)
  for (const name of ['position', 'normal']) bright.setAttribute(name, dim.attributes[name])
  const glow = dim.attributes.color
  const stop = glow.clone()
  bright.setAttribute('color', stop)
  const low = new Color(runningLight)
  const high = new Color(brakeLight)
  for (let i = 0; i < count; i++) {
    const r = glow.getX(i), g = glow.getY(i), b = glow.getZ(i)
    glow.setXYZ(i, r * low.r, g * low.g, b * low.b)
    stop.setXYZ(i, r * high.r, g * high.g, b * high.b)
  }
  return { dim, bright }
}

// Cars with the same shell and wing share both buffers. A brake change
// only switches the mesh reference, without editing another driver's car.
export function raceLamps(cabin, mount, { lamp, light, blue }, rally) {
  const rear = cabin.children.find(o => o.material === lamp)
  const fixed = cabin.children.filter(o => o.material === light || o.material === blue)
  if (rally) fixed.push(...rally.children.filter(o => o.material === light))
  const wing = mount.children.find(o => o.material === lamp)
  const key = [rear.geometry.id, wing?.geometry.id, ...fixed.map(o => o.geometry.id)].join('/')
  if (!kits.has(key)) kits.set(key, lenses(fixed, rear, wing))
  const { dim, bright } = kits.get(key)
  for (const panel of fixed) panel.removeFromParent()
  wing?.removeFromParent()
  lamp.color.setHex(0xffffff)
  rear.geometry = dim
  return braking => {
    rear.geometry = braking ? bright : dim
  }
}
