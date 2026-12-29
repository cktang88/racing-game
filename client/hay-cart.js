// Open rack, iron tyres and paired through-axles. Each wheel pair is
// merged around its own spindle so travel and spoke rotation agree.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function hayCart() {
  const group = new T.Group()
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.81 })
  const parts = []
  const wood = 0x995428,
    oak = 0x5e3320,
    iron = 0x33292a
  function add(g, color, x, y, z, angle = 0) {
    g.rotateZ(angle).translate(x, y, z)
    const c = new T.Color(color),
      a = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < a.count; i++) {
      const v = 0.86 + 0.14 * Math.sin(i * 6.5)
      a.setXYZ(i, v * c.r, v * c.g, v * c.b)
    }
    g.setAttribute('color', a)
    parts.push(g)
  }
  const box = (x, y, z, w, h, d, c, a) => add(new T.BoxGeometry(w, h, d), c, x, y, z, a)
  function merge() {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    parts.length = 0
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  for (let i = 0; i < 7; i++) box(0, 0.68, (i - 3) * 0.128, 2.19, 0.087, 0.121, wood)
  for (const side of [-1, 1]) {
    box(0, 0.58, 0.34 * side, 2.33, 0.13, 0.11, oak)
    box(0, 1.33, 0.53 * side, 2.37, 0.085, 0.09, wood)
    for (let i = -4; i <= 4; i++) {
      const p = new T.BoxGeometry(0.052, 0.74, 0.056).rotateX(side * 0.15)
      add(p, i % 2 ? wood : oak, i * 0.266, 0.99, 0.49 * side)
    }
    box(0, 0.94, 0.52 * side, 2.35, 0.066, 0.05, oak)
    // A scarlet wool hanging carries the gatehouse lozenge on both faces.
    box(0, 1.12, 0.608 * side, 1.13, 0.78, 0.036, 0xcd1828)
    box(0, 1.12, 0.634 * side, 0.46, 0.46, 0.018, 0xffecac, Math.PI / 4)
    box(0, 1.12, 0.649 * side, 0.23, 0.23, 0.018, 0xac1322, Math.PI / 4)
    for (const x of [-0.49, 0.49]) box(x, 1.12, 0.636 * side, 0.064, 0.78, 0.016, 0xffcc62)
  }
  for (let i = -1; i <= 1; i++) {
    box(i * 0.78, 1.12, 0, 0.72, 0.76, 0.88, i ? 0xd29531 : 0xefbd57)
    for (const dx of [-0.21, 0.21]) box(i * 0.78 + dx, 1.12, 0, 0.024, 0.78, 0.91, oak)
  }
  for (let i = 0; i < 42; i++)
    box(
      1.06 * Math.sin(i * 2.8),
      1.5 + 0.07 * Math.sin(i),
      0.39 * Math.cos(i * 1.33),
      0.26,
      0.042,
      0.086,
      i % 2 ? 0xffda76 : 0xe69829,
      Math.cos(i) * 0.23
    )
  merge()
  for (const side of [-1, 1]) {
    add(new T.TorusGeometry(0.46, 0.044, 7, 32), oak, 0, 0, side * 0.636)
    add(new T.TorusGeometry(0.499, 0.021, 6, 32), iron, 0, 0, side * 0.636)
    add(new T.CylinderGeometry(0.102, 0.12, 0.18, 14).rotateX(Math.PI / 2), wood, 0, 0, side * 0.636)
    for (let i = 0; i < 6; i++) box(0, 0, side * 0.636, 0.9, 0.039, 0.038, wood, (i * Math.PI) / 6)
  }
  add(new T.CylinderGeometry(0.049, 0.049, 1.51, 10).rotateX(Math.PI / 2), iron, 0, 0, 0)
  const front = merge(),
    back = front.clone()
  group.add(back)
  front.position.set(0.77, 0.52, 0)
  back.position.set(-0.77, 0.52, 0)
  group.roll = x => {
    front.rotation.z = back.rotation.z = -x / 0.52
  }
  group.dispose = () => {
    group.children[0].geometry.dispose()
    front.geometry.dispose()
    material.dispose()
  }
  return group
}
