import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { tailor, gold, bronze, iron, leather } from './tailor.js'
import { randomSource } from './lido-batch.js'
import { cobalt, crimson, gold as yellow, ivory } from './vale-tilt.js'

const { sin, cos, PI, min, abs } = Math
const { smoothstep, clamp } = T.MathUtils
const sides = [-1, 1]
const ink = 0x201714

// Fit each piece in the unposed coordinates of the englandrpg rig. In
// particular the bit belongs to the jaw and the dock has six segments.
function fit(geometry, joint) {
  const { position } = geometry.attributes
  const indices = new T.BufferAttribute(new Uint16Array(position.count * 4), 4)
  const weights = new T.BufferAttribute(new Float32Array(position.count * 4), 4)
  for (let i = 0; i < position.count; i++) {
    const k = joint(position.getY(i), position.getZ(i))
    const whole = Math.floor(k),
      fraction = k - whole
    indices.setXYZW(i, whole, whole + 1, 0, 0)
    weights.setXYZW(i, 1 - fraction, fraction, 0, 0)
  }
  geometry.setAttribute('skinIndex', indices)
  geometry.setAttribute('skinWeight', weights)
  return geometry
}

function bridle(blue, small) {
  const { bar, ball, finish } = tailor(1.49, 1.45)
  const badge = blue ? gold : iron
  const n = small ? 4 : 7
  for (const s of sides) {
    // Brow strap, cheek pieces and noseband wrap around the muzzle.
    const bit = [s * 0.083, 1.187, -1.397]
    const cheek = [s * 0.124, 1.46, -1.228]
    const brow = [s * 0.116, 1.62, -1.214]
    const nose = [s * 0.074, 1.314, -1.445]
    bar(bit, cheek, 0.011, 0.017, leather, n)
    bar(cheek, brow, 0.016, 0.016, leather, n)
    bar(brow, [s * 0.066, 1.722, -1.094], 0.021, 0.02, leather, n)
    bar(brow, [s * 0.08, 1.65, -1.276], 0.021, 0.019, leather, n)
    bar([s * 0.08, 1.65, -1.276], [0, 1.639, -1.31], 0.02, 0.02, badge, n)
    bar(nose, [0, 1.371, -1.501], 0.018, 0.021, leather, n)
    bar(nose, bit, 0.015, 0.01, leather, n)
    bar(nose, [s * 0.05, 1.246, -1.344], 0.014, 0.014, leather, n)
    ball(...brow, 0.016, 0.026, 0.025, badge, small ? 5 : 8)
    ball(...cheek, 0.012, 0.021, 0.021, bronze, small ? 5 : 8)
    ball(...nose, 0.014, 0.022, 0.022, badge, small ? 5 : 8)
    ball(s * 0.104, 1.528, -1.269, 0.018, 0.017, 0.026, 0x130e0a, small ? 5 : 10)
    if (!small) {
      ball(s * 0.12, 1.535, -1.278, 0.003, 0.004, 0.005, 0xc4e1ed, 5)
      ball(s * 0.054, 1.235, -1.512, 0.013, 0.019, 0.02, 0x211715, 8)
      for (let j = 0; j < 4; j++)
        ball(s * (0.093 + 0.007 * j), 1.267 + 0.051 * j, -1.355 + j * 0.029, 0.006, 0.006, 0.006, gold, 5)
    }
    const ring = t => [bit[0], bit[1] + 0.038 * cos(t), bit[2] + 0.038 * sin(t)]
    for (let j = 0; j < n + 1; j++)
      bar(ring((2 * PI * j) / (n + 1)), ring((2 * PI * (j + 1)) / (n + 1)), 0.006, 0.006, iron, 4)
  }
  ball(0, 1.636, -1.327, 0.035, 0.047, 0.013, gold, small ? 5 : 10)
  ball(0, 1.636, -1.337, 0.019, 0.025, 0.009, blue ? cobalt : crimson, small ? 5 : 8)
  return fit(finish(), () => 5)
}

function locks(blue, small, tail) {
  const { bar, finish } = tailor(1.1, 0.56)
  const rand = randomSource(tail ? 341 : 742)
  const dyes = blue ? [0x5e5248, 0xa39482, 0xd2c2ad, 0x786b5e] : [0x271815, 0x110e10, 0x412521, 0x322321]
  const count = tail ? (small ? 9 : 23) : small ? 18 : 39
  const steps = tail ? (small ? 4 : 7) : small ? 2 : 4
  for (let i = 0; i < count; i++) {
    const u = (i + rand()) / count
    const light = dyes[Math.floor(rand() * 4)]
    const s = rand() > 0.58 ? -1 : 1
    const depth = rand()
    const length = tail ? 0.78 + 0.36 * rand() : 0.14 + 0.22 * rand()
    const a = 2 * PI * u
    let p
    for (let j = 0; j <= steps; j++) {
      const f = j / steps
      const radius = (0.015 + 0.054 * depth) * (0.48 + f)
      const q = tail
        ? [
            radius * sin(a + 0.66 * f) + 0.027 * sin(4 * f),
            1.398 - length * f,
            0.809 + 0.114 * sin(min(1, 2.8 * f) * 1.57) + 0.18 * f * f + radius * cos(a + 0.66 * f)
          ]
        : [
            s * (0.006 + (0.098 + 0.048 * u) * sin(1.48 * f)),
            1.776 - 0.238 * u + 0.048 * sin(PI * f) - 0.43 * length * f * f,
            -1.14 + 0.62 * u + length * f
          ]
      if (p)
        bar(
          p,
          q,
          (tail ? 0.034 : 0.024) * (1.04 - (j - 1) / steps),
          (tail ? 0.034 : 0.024) * (1.04 - f),
          light,
          small ? 3 : 5
        )
      p = q
    }
  }
  return fit(finish(), (y, z) =>
    tail ? 17 + clamp((1.371 - y) * 6.5, 0, 5) : 2 + clamp((-z - 0.53) * 3.6, 0, 2)
  )
}

function saddle(small) {
  const { rings, ball, bar, finish } = tailor(1.34, 0.84)
  const n = small ? 10 : 20
  rings(
    0,
    0,
    [
      [1.389, 0.27, 0.327, ink],
      [1.475, 0.26, 0.359, leather],
      [1.53, 0.217, 0.346, leather],
      [1.548, 0.205, 0.316, bronze],
      [1.58, 0.169, 0.258, ink],
      [1.593, 0, 0, leather]
    ],
    n
  )
  for (const s of sides) {
    const z = s * 0.241
    ball(0, 1.575, z, 0.218, s > 0 ? 0.152 : 0.109, 0.066, leather, n)
    bar([s * 0.252, 1.46, -0.27], [s * 0.294, 1.008, -0.27], 0.042, 0.033, leather, n / 2)
    const peg = [s * 0.262, 1.452, -0.384]
    const end = [s * 0.269, 1.162, -0.719]
    bar(peg, end, 0.026, 0.033, leather, n / 2)
    bar(end, [0, 1.02, -0.877], 0.033, 0.037, leather, n / 2)
    ball(...end, 0.031, 0.045, 0.047, bronze, small ? 5 : 8)
  }
  ball(0, 1.022, -0.88, 0.079, 0.086, 0.024, gold, n)
  return fit(finish(), () => 0)
}

// A slit on either side leaves space for the stirrup. The front panel
// hangs from the breast strap. The rear pair meet behind the cantle.
function cloth(blue, small) {
  const { vertex, faces, finish } = tailor(1.03, 0.7)
  const dye = blue ? cobalt : crimson
  const braid = blue ? yellow : ivory
  for (const s of sides)
    for (const rear of [false, true]) {
      function point(u, v, color, lift = 0) {
        const fan = smoothstep(v, 0, 0.9)
        const pleat = (rear ? 24 : 15) * u + 1.85 * v + 0.38 * s
        const fold = 0.78 * sin(pleat) + 0.22 * sin(2.16 * pleat)
        let x, y, z
        if (rear) {
          // A short fitted piece over the rounded croup opens into a
          // looser, wind-swept flank with the deepest folds at the hem.
          z = -0.095 + 0.95 * u + (0.094 + 0.2 * u * u) * v * v
          const w = 0.358 - 0.036 * smoothstep(u, 0.34, 0.57) - 0.072 * smoothstep(u, 0.88, 1)
          x = w * sin((min(1, v * 2.56) * PI) / 2) ** 0.82 + (0.044 + 0.141 * u) * v * v
          const back = 1.525 + 0.043 * sin(u * 3.8) - 0.067 * smoothstep(u, 0.73, 1)
          const hem = 0.506 + 0.125 * (1 - u) ** 4 + 0.123 * u ** 4 + 0.024 * fold
          y = back + (hem - back) * v * (0.54 + 0.46 * smoothstep(v, 0, 0.52))
        } else {
          const under = smoothstep(u, 0, 0.43)
          x = 0.112 + 0.149 * under + 0.042 * u - 0.067 * u * (1 - v) ** 2
          z = -0.84 + 0.45 * u + 0.067 * v * v
          const high = 1.08 + 0.347 * u
          const low = 0.62 + 0.096 * cos(2 * PI * u) - 0.019 * fold
          y = high + (low - high) * v
          x += 0.176 * (1 - under) * smoothstep(v, 0, 0.68) + 0.042 * v
        }
        x += fold * (0.005 + 0.019 * fan) + lift
        return vertex(s * x, y, z, color, (0.93 + 0.1 * fold) * (1 - 0.13 * fan))
      }
      const n = rear ? (small ? 12 : 24) : small ? 7 : 14
      function patch(start, end, v1, v2, count, rows, color, lift = 0) {
        for (let j = 0; j <= rows; j++)
          for (let i = 0; i <= count; i++) {
            const u = start + ((end - start) * i) / count
            const v = v1 + ((v2 - v1) * j) / rows + (blue && lift ? abs(u - 0.544) * 0.57 : 0)
            const p = point(u, v, color, lift)
            if (!j || !i) continue
            if (s > 0) faces.push(p - count - 2, p - count - 1, p, p - count - 2, p, p - 1)
            else faces.push(p - count - 2, p, p - count - 1, p - count - 2, p - 1, p)
          }
      }
      patch(0, 1, 0, 0.904, n, small ? 7 : 11, dye)
      patch(0, 1, 0.904, 0.925, n, 1, braid)
      patch(0, 1, 0.925, 0.972, n, 1, dye)
      patch(0, 1, 0.972, 1, n, 1, braid)
      if (rear) {
        // Embroidered arms ride the same folds and deformation as the field.
        if (blue) {
          for (const v of [0.279, 0.477])
            for (const half of [0, 1])
              patch(0.324 + half * 0.22, 0.544 + half * 0.22, v, v + 0.084, small ? 4 : 8, 2, braid, 0.009)
        } else {
          patch(0.49, 0.593, 0.254, 0.783, small ? 2 : 4, 9, braid, 0.009)
          for (const [a, b] of [
            [0.318, 0.49],
            [0.593, 0.765]
          ])
            patch(a, b, 0.437, 0.54, small ? 3 : 6, 2, braid, 0.009)
        }
      }
    }
  // Align the linen weave with the horse's flank, keeping the
  // coordinates inside the cloth quadrant of the armour atlas.
  const g = finish()
  const { position, uv } = g.attributes
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.72 + position.getZ(i) * 0.217, 0.735 + (position.getY(i) - 0.99) * 0.386)
  return fit(g, (y, z) => smoothstep(z, 0.224, 0.712))
}

// Sewing the panels to the same skeleton avoids a lag at the saddle.
// Two offsets, a quarter stride apart, let the hem trail the shoulders.
function waves(g, n) {
  const { position: p } = g.attributes
  g.morphTargetsRelative = true
  g.morphAttributes.position = [0, PI / 2].map(offset => {
    const move = new T.BufferAttribute(new Float32Array(3 * p.count), 3)
    for (let i = 0; i < n; i++) {
      const z = p.getZ(i),
        x = p.getX(i),
        y = p.getY(i)
      const weight = 1 - smoothstep(y, 0.53, 1.25)
      const a = offset - z * 6.1 + 2.44 * y + x
      move.setXYZ(
        i,
        0.034 * weight * sin(a) * Math.sign(x),
        0.051 * weight * sin(a - 1.1),
        0.012 * weight * sin(a - 0.36)
      )
    }
    return move
  })
}

// A free loop over the withers settles there when the red rider lets go.
// Construct it in horse space so both ends stay on their moving pins.
function reins(mount, rider, small) {
  const n = small ? 7 : 14
  const geometry = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(12 * (n + 1)), 3)
  pos.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', pos)
  const triangles = []
  for (let side = 0; side < 2; side++)
    for (let i = 0; i < n; i++) {
      const k = 2 * (i + side * (n + 1))
      triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  geometry.setIndex(triangles)
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: ink, side: T.DoubleSide }))
  mesh.frustumCulled = false
  mesh.name = 'Bellfort · reins'
  mount.root.add(mesh)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    p = new T.Vector3(),
    neck = new T.Vector3()
  return (t, angle) => {
    const loose = rider.released ? smoothstep(t, 0.116, 0.456) : 0
    neck.set(0, 1.619, -0.513).applyMatrix4(mount.bones[2].matrix)
    c.copy(mount.seat).add(rider.rein)
    if (rider.released) {
      // Start at the release pose, independent of frame rate and seeks.
      c.set(-0.07, 2.141, -0.078)
      c.lerp(neck, loose)
    }
    let j = 0
    for (const s of sides) {
      a.set(s * 0.083, 1.187, -1.359).applyMatrix4(mount.bones[5].matrix)
      b.set(s * 0.275, 1.39, -0.766).applyMatrix4(mount.bones[3].matrix)
      for (let i = 0; i <= n; i++) {
        const f = i / n,
          k = 1 - f
        p.copy(a)
          .multiplyScalar(k * k)
          .addScaledVector(b, 2 * f * k)
          .addScaledVector(c, f * f)
        p.x += s * f * k * (0.343 - 0.048 * sin(angle + 2 * f))
        p.y += 0.016 * sin(angle + 2.7 * f) * k * f
        const w = small ? 0.013 : 0.009
        pos.setXYZ(j++, p.x, p.y - w, p.z + w * 0.52)
        pos.setXYZ(j++, p.x, p.y + w, p.z - w * 0.52)
      }
    }
    pos.needsUpdate = true
  }
}

export function caparison(mount, rider, blue, compact) {
  const panel = cloth(blue, compact)
  const geometry = mergeGeometries([
    panel,
    bridle(blue, compact),
    saddle(compact),
    locks(blue, compact, true),
    locks(blue, compact, false)
  ])
  waves(geometry, panel.attributes.position.count)
  const mesh = new T.SkinnedMesh(geometry, rider.root.children[0].material)
  mesh.name = blue ? 'Bellfort · azure barding' : 'Bellfort · crimson barding'
  mesh.bind(mount.body.skeleton, new T.Matrix4())
  mesh.castShadow = mesh.receiveShadow = !compact
  mesh.frustumCulled = false
  mount.root.add(mesh)
  const draw = reins(mount, rider, compact)
  return (t, phase) => {
    const angle = 2 * PI * phase
    mesh.morphTargetInfluences[0] = sin(angle)
    mesh.morphTargetInfluences[1] = cos(angle)
    draw(t, angle)
  }
}
