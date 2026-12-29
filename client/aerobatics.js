import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

const { cos, sin, hypot, atan2, min, max, PI } = Math
const navy = 0x121c30, red = 0xe4341b, gold = 0xffb334, white = 0xfff5dd

// A low-wing aerobatic single. X runs from the rudder to the spinner.
// The fuselage, canopy, gear and airfoils share one indexed surface.
function monoplane() {
  const xyz = [], rgb = [], index = []
  const color = new T.Color()
  function point(x, y, z, paint, k = 1) {
    color.setHex(paint).multiplyScalar(k)
    rgb.push(color.r, color.g, color.b)
    return xyz.push(x, y, z) / 3 - 1
  }
  function join(a, b, flip) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      if (flip) index.push(a[j], b[j], a[k], a[k], b[j], b[k])
      else index.push(a[j], a[k], b[j], a[k], b[k], b[j])
    }
  }
  // Elliptical sections describe the taper and the crown of the cowling.
  function shell(rows, offset = 0, n = 14) {
    let last
    for (const [x, y, h, r, paint] of rows) {
      const ring = []
      for (let j = 0; j < n; j++) {
        const a = PI * 2 * j / n
        ring.push(point(x, y + h * cos(a), offset + r * sin(a), paint, 0.82 + cos(a) * 0.18))
      }
      if (last) join(last, ring, false)
      last = ring
    }
  }
  shell([
    [-4.14, 0.08, 0.09, 0.045, red], [-3.67, 0.12, 0.24, 0.13, red],
    [-3.25, 0.14, 0.26, 0.19, white], [-2.12, 0.16, 0.37, 0.33, white],
    [-1.88, 0.17, 0.41, 0.37, navy], [-1.58, 0.14, 0.46, 0.42, navy],
    [-1.55, 0.13, 0.47, 0.43, red], [0.9, 0.04, 0.58, 0.56, red],
    [1.61, 0.06, 0.54, 0.54, white], [1.68, 0.06, 0.55, 0.55, navy],
    [2.66, 0.04, 0.5, 0.53, navy], [2.79, 0.02, 0.415, 0.432, gold],
    [2.8, 0.02, 0.24, 0.23, navy], [2.98, 0.02, 0.22, 0.22, white],
    [3.26, 0.02, 0.012, 0.012, red]
  ])
  shell([
    [-2.11, 0.47, 0.055, 0.064, navy], [-1.46, 0.51, 0.35, 0.32, navy],
    [-0.81, 0.57, 0.48, 0.4, 0x425c74], [-0.36, 0.58, 0.5, 0.42, 0x82a6b2],
    [0.26, 0.57, 0.39, 0.4, 0x263d53], [0.85, 0.52, 0.08, 0.23, navy]
  ])
  function foil(side, rows) {
    let last
    for (const [span, front, back, lift, thickness, paint] of rows) {
      const section = []
      for (const [u, v] of [[0, 0], [0.07, 0.75], [0.32, 1], [0.81, 0.47], [1, 0], [0.35, -0.6], [0.06, -0.46]]) {
        const x = front + u * (back - front), y = lift + thickness * v
        section.push(side ? point(x, y, side * span, paint) : point(x, span, y, paint))
      }
      if (last) join(last, section, side !== 1)
      last = section
    }
  }
  for (const side of [-1, 1]) {
    foil(side, [
      [0.28, 1.21, -0.83, -0.17, 0.21, navy], [1.42, 1.08, -0.69, -0.12, 0.16, white],
      [2.65, 0.89, -0.55, -0.08, 0.14, white], [2.7, 0.88, -0.54, -0.08, 0.14, red],
      [3.44, 0.74, -0.45, -0.07, 0.11, red], [3.48, 0.73, -0.44, -0.07, 0.11, white],
      [3.86, 0.67, -0.39, -0.06, 0.1, white], [3.89, 0.66, -0.38, -0.06, 0.1, navy],
      [4.61, 0.52, -0.28, -0.01, 0.075, navy], [4.78, 0.37, -0.24, 0.03, 0.012, red]
    ])
    foil(side, [[0, -2.64, -4.05, 0.16, 0.1, navy], [1.14, -3.01, -4.14, 0.17, 0.07, white],
      [1.23, -3.05, -4.14, 0.17, 0.06, red], [1.76, -3.48, -4.03, 0.2, 0.015, red]])
    foil(side, [[0.22, 1.17, 0.85, -0.26, 0.055, navy], [0.98, 1.42, 1.16, -1.12, 0.044, navy]])
    shell([[0.81, -1.17, 0.02, 0.03, red], [1.29, -1.19, 0.21, 0.115, red],
      [1.55, -1.2, 0.19, 0.11, navy], [1.68, -1.18, 0.07, 0.04, red]], side * 0.98, 8)
  }
  foil(0, [[0.18, -2.58, -4.24, 0, 0.13, navy], [0.65, -3, -4.32, 0, 0.09, red],
    [1.06, -3.22, -4.33, 0, 0.06, white], [1.15, -3.27, -4.34, 0, 0.06, navy],
    [1.79, -3.68, -4.29, 0, 0.014, navy]])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Time offsets keep the wingmen clear of the lead. They cross the deck
// between the last cable stays, then fan out in the climb over the sea.
const formation = [
  [0, 5, 10.6, 0xe1281e],
  [0.36, -7, 14.6, 0xfff8eb],
  [0.68, -18, 19.8, 0x1573ec]
]
const crossing = 1.55
function path(p, n, t) {
  const [, z, y] = formation[n]
  const rise = max(0, t)
  return p.set(-56 * t, y + 5.5 * t * t + n * 2.35 * rise * rise, z + 8 * t)
}

// A trail samples the aircraft's past positions, independent of frame
// rate. Each cross-section has a lit rim, an umber underside and a soft
// edge. Advect the old smoke with wind instead of turning it with the wing.
function smokeTrails(group, software) {
  const spans = software ? 56 : 104
  const cols = 7
  const count = (spans + 1) * cols * 3
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.StreamDrawUsage)
  const ink = new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.StreamDrawUsage)
  const g = new T.BufferGeometry(), index = []
  for (let n = 0; n < 3; n++)
    for (let i = 0; i < spans; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = ((spans + 1) * n + i) * cols + j
        index.push(a, a + 1, a + cols, a + cols, a + 1, a + cols + 1)
      }
  g.setAttribute('position', pos)
  g.setAttribute('color', ink)
  g.setIndex(index)
  const material = new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: T.DoubleSide, forceSinglePass: true, depthWrite: false
  })
  const mesh = new T.Mesh(g, material)
  mesh.name = 'Spire · display smoke'
  mesh.frustumCulled = mesh.visible = false
  group.add(mesh)
  const p = new T.Vector3(), color = new T.Color()
  const upload = uploadPrefix(pos, ink)
  function draw(age) {
    let k = 0
    for (let n = 0; n < 3; n++) {
      const [lag, , , paint] = formation[n]
      color.setHex(paint)
      for (let i = 0; i <= spans; i++) {
        const old = 2.68 * i / spans
        const t = age - lag - crossing - old - 0.06
        path(p, n, t)
        const opacity = min(1, max(0, (t + crossing) * 3), (5 - age) * 1.2) * (1 - old / 2.68) ** 0.75
        const phase = 42 * t + 2.7 * n
        const width = 0.46 + old * (3.1 + 0.45 * sin(phase) + 0.35 * cos(phase * 1.7))
        const drift = old * (0.72 * sin(17 * t) + 0.39 * cos(phase + n))
        for (let j = 0; j < cols; j++) {
          const v = j / 3 - 1
          const curl = sin(phase * 1.7 + 2 * v) * cos(phase * 0.49 - v)
          const gain = 1.03 + 0.3 * v + 0.22 * curl
          pos.setXYZ(k, p.x, p.y + drift + width * (v + 0.19 * curl), p.z + old * (2 + curl))
          const a = (1 - v * v) ** 2 * opacity * (0.93 + 0.07 * curl)
          ink.setXYZW(k++, color.r * gain, color.g * gain, color.b * gain, a)
        }
      }
    }
    upload(k)
  }
  return { mesh, draw }
}

export function aerobatics(group, track, software) {
  const paint = new T.MeshPhongMaterial({
    vertexColors: true, specular: 0x936542, shininess: 38, side: T.DoubleSide
  })
  const planes = new T.InstancedMesh(monoplane(), paint, 3)
  planes.name = 'Spire · aerobatic singles'
  planes.castShadow = !software
  // The shutter integrates the propeller over a fraction of a turn.
  const disc = new T.RingGeometry(0.16, 1.18, 36, 3)
  const colors = []
  for (let i = 0; i < disc.attributes.position.count; i++) {
    const tip = i >= 3 * 37
    const arc = 0.1 + 0.26 * max(0, cos(i * PI / 6)) ** 3
    colors.push(tip ? 1 : 0.04, tip ? 0.72 : 0.045, tip ? 0.4 : 0.07, arc)
  }
  disc.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  disc.rotateY(PI * 0.5).translate(2.88, 0, 0)
  const props = new T.InstancedMesh(disc, new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, vertexColors: true, forceSinglePass: true
  }), 3)
  props.name = 'Spire · propeller arcs'
  for (const mesh of [planes, props]) {
    mesh.visible = mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.StreamDrawUsage)
    group.add(mesh)
  }
  const trails = smokeTrails(group, software)
  const pose = new T.Object3D()
  let site, p
  return (kind, station, _side, age, camera) => {
    planes.visible = props.visible = trails.mesh.visible = false
    if (kind !== 'flypast' || !camera || !(age >= 0 && age < 5)) return
    if (site !== station) {
      site = station
      p = track.sample(site)
      for (const mesh of [planes, props, trails.mesh]) {
        mesh.position.copy(p)
        mesh.rotation.y = -p.heading
      }
    }
    if (camera.position.distanceToSquared(p) > 310 ** 2) return
    planes.count = props.count = 0
    for (let i = 0; i < 3; i++) {
      const t = age - crossing - formation[i][0]
      if (t > 2.75) continue
      path(pose.position, i, t)
      const vy = 11 * t + i * 4.7 * max(0, t)
      const bank = -0.61 + 0.48 * sin(2.1 * t + i) + (i === 0 ? PI * 2 * min(1, max(0, t / 1.74)) : 0)
      pose.rotation.set(bank, atan2(-8, -56), atan2(vy, hypot(56, 8)), 'YZX')
      pose.updateMatrix()
      planes.setMatrixAt(planes.count++, pose.matrix)
      pose.rotateX(21 * age + i)
      pose.updateMatrix()
      props.setMatrixAt(props.count++, pose.matrix)
    }
    planes.visible = props.visible = planes.count > 0
    if (planes.visible) {
      planes.instanceMatrix.needsUpdate = true
      props.instanceMatrix.needsUpdate = true
    }
    trails.mesh.visible = true
    trails.draw(age)
  }
}
