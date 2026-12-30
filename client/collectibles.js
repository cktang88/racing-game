import * as T from 'three'
import { VisibleGroup } from './visible-group.js'
import { createCollectibleLibrary, animatePickup } from './collectible-models.js'
import { pickupDetail } from './collectible-detail.js'
import { ITEMS, PICKUP_COOLDOWN } from '../shared/items.js'

const { PI, cos, sin } = Math
// Rotating induction rails and scattered light are a single additive draw.
// The falloff follows the physical base on hills. No camera-facing cards.
function induction(distant = false) {
  const vertices = [],
    color = [],
    indices = []
  function band(points, start = 0, arc = 2 * PI, n = distant ? 16 : 36) {
    const from = vertices.length / 3
    for (let i = 0; i <= n; i++) {
      const a = start + (arc * i) / n
      for (const [j, [radius, h, alpha, value = 1]] of points.entries()) {
        vertices.push(radius * cos(a), h, radius * sin(a))
        color.push(value, value, value, alpha)
        if (j === 0 || !i) continue
        const k = from + i * points.length + j
        indices.push(k - points.length - 1, k - 1, k, k, k - points.length, k - points.length - 1)
      }
    }
  }
  band([
    [0, 0.05, 0.36],
    [0.82, 0.052, 0.21],
    [1.19, 0.051, 0.17],
    [1.82, 0.05, 0]
  ])
  band([
    [0.56, 0.059, 0.59],
    [0.8, 0.18, 0.13],
    [0.97, 0.68, 0.058],
    [1.37, 1.91, 0]
  ])
  band([
    [0.16, 0.08, 0.31],
    [0.59, 0.42, 0.06],
    [0.64, 1.22, 0]
  ])
  band([
    [0.62, 0.096, 0.08],
    [0.682, 0.122, 0.67, 1.8],
    [0.712, 0.126, 0.85, 3.5],
    [0.741, 0.094, 0.33],
    [0.81, 0.073, 0]
  ])
  for (let i = 0; i < 3; i++) {
    const a = (2 * PI * i) / 3
    band(
      [
        [0.825, 0.11, 0],
        [0.94, 0.14, 0.46],
        [0.98, 0.21, 0.83, 3.1],
        [1.064, 0.2, 0.67, 1.8],
        [1.173, 0.14, 0]
      ],
      a,
      1.57,
      distant ? 6 : 15
    )
    if (distant) continue
    for (let j = 0; j < 3; j++)
      band(
        [
          [0.988, 0.101, 0.69, 2],
          [1.115, 0.117, 0.8, 2]
        ],
        a + 1.697 + j * 0.11,
        0.06,
        2
      )
    for (let j = 0; j < 4; j++) {
      const h = 0.67 + 0.62 * cos(7 * j + 2 * i)
      band(
        [
          [0.825, 0.083, 0.34],
          [0.885, 0.21, 0.157],
          [1.044, h + 0.29, 0]
        ],
        a + 0.19 + j * 0.454,
        0.033,
        1
      )
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 4))
  g.setIndex(indices)
  return g
}

function motes() {
  const p = [],
    c = []
  for (let i = 0; i < 16; i++) {
    const a = 2.4 * i,
      r = 1.12 + 0.266 * cos(1.855 * i),
      y = 0.52 + 0.99 * (1 + sin(i * 30))
    const x = r * cos(a),
      z = r * sin(a),
      w = 0.026 + 0.013 * cos(i),
      h = w * (1.68 + (i % 3))
    const pts = [
      [x, y + h, z],
      [x, y - h, z],
      [x + w, y, z],
      [x, y, z + w],
      [x - w, y, z],
      [x, y, z - w]
    ]
    for (let j = 0; j < 4; j++) {
      for (const k of [0, j + 2, ((j + 1) % 4) + 2, 1, ((j + 1) % 4) + 2, j + 2]) {
        p.push(...pts[k])
        const v = k < 2 ? 0.75 : 2.5
        c.push(v, v, v, k < 2 ? 0.13 : 0.96)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  return g
}

export function collectibleStand() {
  const levels = new WeakMap()
  const models = createCollectibleLibrary(levels)
  const rails = induction(),
    farRails = induction(true),
    sparks = motes(),
    lamps = new Map()
  function create(item, p) {
    const { type } = item
    // Rematches can change the item assigned to a given lane. Reuse its
    // glow material so each pad can dim independently at no extra draw.
    let lamp = lamps.get(item.id)
    if (!lamp) {
      lamp = new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        forceSinglePass: true,
        toneMapped: false,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending
      })
      lamps.set(item.id, lamp)
    }
    lamp.color.set(ITEMS[type].color)
    const bay = new VisibleGroup()
    bay.position.set(p.x, p.y, p.z)
    bay.rotation.set(p.pitch, -p.heading, 0, 'YXZ')
    bay.add(models.create(type), new T.Mesh(rails, lamp), new T.Mesh(sparks, lamp))
    bay.userData.detail = pickupDetail(levels, bay.children[0])
    reset(bay)
    bay.name = 'Induction · ' + ITEMS[type].name
    return bay
  }
  function reset(bay) {
    bay.userData.emptySince = null
    bay.userData.litSince = null
    bay.userData.passed = false
    bay.userData.afterglow = 0
  }
  function update(bay, item, t, d, fov, scale = 1) {
    const [device, pad, dust] = bay.children
    const state = bay.userData
    bay.visible = true
    if (d > 0) state.passed = false
    // Live rooms and replays carry a bit per lane. Use the time since it
    // went dark to animate the pad, never to predict a live item.
    if (d <= 0 && !state.passed) state.afterglow = pad.material.opacity
    if (item.cooldown) {
      state.emptySince ??= t
      state.litSince = null
      if (d <= 0) state.passed = true
    } else if (state.emptySince != null) {
      state.emptySince = null
      state.litSince = t
      if (d <= 0) state.passed = true
    }
    const ease = T.MathUtils.smoothstep
    const fade = ease(d, -6, -0.3) * (1 - ease(d, 143, 170))
    const empty = state.emptySince != null || state.passed
    const left = item.cooldown === 1 ? PICKUP_COOLDOWN - (t - state.emptySince) : item.cooldown
    const charge = state.emptySince == null ? 1 : 1 - ease(left, 0, 0.22)
    const ready = empty ? 0 : state.litSince == null ? 1 : ease(t - state.litSince, 0, 0.115)
    // Keep the silhouettes legible at the bend without three bright pools
    // of bloom competing with the riders or the next flag marshal.
    const distant = ease(d, 18, 54)
    const light = (0.34 * charge + 0.66 * ready) * (1 - 0.62 * distant)
    pad.material.opacity =
      fade * (1 - ease(d, 68, 108)) * (state.passed ? Math.min(state.afterglow, light) : light)
    pad.visible = pad.material.opacity > 0.005
    // At a shallow angle the outer dashes merge into a single pixel.
    pad.geometry = d > (scale < 0.8 ? 22 : 39) ? farRails : rails
    pad.scale.y = 0.37 + 0.63 * ready
    pad.scale.x = pad.scale.z = 0.55 + 0.45 * charge
    pad.rotation.y = t * 1.81 + item.id
    device.visible = !empty
    if (empty) {
      dust.visible = false
      bay.visible = pad.visible
      return 0
    }
    // Limit the projected diameter to 13% of screen height at the bonnet.
    // After the driver passes, drop it into the pad before it reaches the lens.
    const size =
      fade *
      (0.37 + 0.63 * ready) *
      (1 - 0.26 * distant) *
      Math.min(1.08 + Math.min(0.34, d * 0.004), (d + 7) * Math.tan((fov * PI) / 360) * 0.111)
    device.scale.setScalar(size)
    state.detail(d > (scale < 0.8 ? 26 : 64))
    animatePickup(device, item.type, t, item.id)
    device.position.y *= fade * (0.55 + 0.45 * ready)
    dust.visible = ready > 0.4 && d < 58 && scale > 0.7 && (d >= 0 || dust.visible)
    if (dust.visible) {
      dust.scale.setScalar(ease(ready, 0.4, 1) * fade * (1 - ease(d, 28, 58)))
      dust.rotation.y = -t * 1.56 - item.id
      dust.position.y = 0.15 * sin(t * 4.33 + item.id)
    }
    return size
  }
  return { create, update, reset }
}
