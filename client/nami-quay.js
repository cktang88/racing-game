import * as T from 'three'
import { frame } from './nami-batch.js'

// World coordinates of the concrete top and the trolley rails. The atlas,
// abutments, yard shadows and crane geometry all refer to this same slab.
export const quay = { x: 150, z: -139, w: 186.5, d: 159.5, y: 5.225 }
export const railLines = [
  [65, -214.5, 222, -214.5],
  [65, -199.5, 222, -199.5],
  [224.5, -202, 224.5, -72],
  [239.5, -202, 239.5, -72]
]
export function onQuay(x, z, margin = 0) {
  return Math.abs(x - quay.x) < quay.w / 2 - margin && Math.abs(z - quay.z) < quay.d / 2 - margin
}

// The two pairs of rails run through the bogies, parallel to the quay
// wall. Keep the well, running surface and end stops separate in profile.
export function craneRails({ box }) {
  for (const [x, z, u, v] of railLines) {
    const len = Math.hypot(x - u, z - v)
    const h = x === u ? Math.PI / 2 : 0
    const f = frame([(x + u) * 0.5, quay.y, (z + v) * 0.5], h)
    box(f(0, 0.031, 0), len, 0.098, 0.74, 0x1a2030, h)
    box(f(0, 0.117, 0), len, 0.103, 0.19, 0xa3adc1, h)
    for (const d of [-1, 1]) {
      box(f(d * (len * 0.5 - 0.64), 0.38, 0), 1.06, 0.69, 0.84, 0xfa812f, h)
      box(f(d * (len * 0.5 - 1.22), 0.59, 0), 0.24, 0.42, 0.69, 0x202030, h)
    }
  }
}

// Set the same grain scale as the main road without decoding the scan again.
// Both the lit and emissive terms read the unique quay atlas on UV channel 1.
export function addQuay(group, concrete) {
  const road = group.children.find(o => o.material?.name === 'Wet asphalt')?.material
  const { w, d, x, y, z } = quay
  const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
  const tex = g.attributes.uv
  g.setAttribute('uv1', tex.clone())
  for (let i = 0; i < tex.count; i++) tex.setXY(i, (tex.getX(i) * w) / 18, (tex.getY(i) * d) / 18)
  const map =
    concrete ??
    new T.TextureLoader().load('/light/east-quay.webp', () => {
      group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
    })
  map.channel = 1
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const paint = new T.MeshStandardMaterial({
    name: 'East quay apron',
    map,
    emissiveMap: map,
    emissive: 0xf4f5ff,
    emissiveIntensity: 0.36,
    roughness: 0.84,
    roughnessMap: road?.roughnessMap ?? null,
    metalness: 0.11,
    normalMap: road?.normalMap ?? null,
    normalScale: new T.Vector2(0.69, 0.69)
  })
  const top = new T.Mesh(g, paint)
  top.name = 'Nami · East quay concrete'
  top.position.set(x, y, z)
  group.add(top)
  return top
}
