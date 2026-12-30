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
    ball(s * 0.12, 1.535, -1.278, 0.003, 0.004, 0.005, 0xc4e1ed, 5)
    if (!small) {
      ball(s * 0.055, 1.236, -1.507, 0.012, 0.022, 0.014, 0x211715, 8)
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

// Sweep overlapping ridged locks. Vary both the root and the free end,
// so a grazing view catches individual strands against a darker core.
function locks(blue, small, tail) {
  const { vertex, faces, finish } = tailor(1.1, 0.56)
  const rand = randomSource(tail ? 341 : 742)
  const dyes = blue ? [0x655b54, 0x928777, 0xb5a48f, 0x786b5e] : [0x271815, 0x170d0e, 0x54362f, 0x35201b]
  const count = tail ? (small ? 12 : 40) : small ? 20 : 48
  const steps = tail ? (small ? 5 : 9) : small ? 3 : 6
  for (let i = 0; i < count; i++) {
    const core = tail && !i
    const u = (i + rand()) / count
    const dye = core ? dyes[0] : dyes[Math.floor(rand() * 4)]
    // Lay the crest to the right where the couched lance passes the poll.
    const s = u > 0.35 && i % 3 === 0 ? -1 : 1
    const depth = rand()
    const length = tail ? 0.76 + 0.39 * rand() : 0.128 + 0.17 * rand()
    const a = 2 * PI * u
    const n = core ? 7 : 2
    const curl = rand() * PI * 2
    const width = core ? 0.063 : (small ? 0.034 : 0.016) * (0.8 + 0.74 * rand())
    for (let j = 0; j <= steps; j++) {
      const f = j / steps
      const wave = sin(8 * f + curl)
      const r = width * (1 - 0.958 * f ** 1.8)
      let x, y, z
      if (tail) {
        const radius = core ? 0 : (0.027 + 0.031 * depth) * (0.68 + f) + 0.018 * wave * f
        x = radius * sin(a + 0.83 * f) + 0.042 * sin(5 * f)
        y = 1.407 - length * f
        z =
          0.822 +
          0.129 * sin((min(1, 2.87 * f) * PI) / 2) +
          0.165 * f * f +
          radius * cos(a + 0.83 * f) +
          0.012 * sin(8.4 * f)
      } else {
        x = s * (0.014 + (0.068 + 0.053 * depth) * sin(1.48 * f) + 0.019 * f * wave)
        y =
          1.763 - 0.227 * u + 0.041 * sin(PI * f) - (0.25 + 0.56 * depth) * length * f * f + 0.036 * f * wave
        z = -1.167 + 0.612 * u + length * f
      }
      for (let k = 0; k <= n; k++) {
        const angle = (tail ? a + 0.83 * f : -s * 1.04) + (k / n - 0.5) * PI * (core ? 2 : 1.1)
        const gain = (0.65 + 0.33 * f + 0.11 * wave) * (k === 1 && !core ? 1.27 : 0.86)
        const p = tail
          ? vertex(x - r * sin(angle), y, z + r * cos(angle), dye, gain)
          : vertex(x - r * sin(angle), y + r * cos(angle), z, dye, gain)
        if (j && k) faces.push(p - n - 2, p - n - 1, p, p - n - 2, p, p - 1)
      }
    }
  }
  return fit(finish(), (y, z) =>
    tail ? 17 + clamp((1.371 - y) * 6.5, 0, 5) : 2 + clamp((-z - 0.53) * 3.6, 0, 2)
  )
}

function saddle(blue, small) {
  const { rings, ball, bar, vertex, faces, finish } = tailor(1.34, 0.84)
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
    // Run a broad girth behind the stirrup leathers and under the
    // barrel. Both ends stay visible once the rider has fallen off.
    const girth = [
      [0.212, 1.474],
      [0.247, 1.362],
      [0.281, 1.264],
      [0.302, 1.153],
      [0.309, 1.008],
      [0.289, 0.883],
      [0.217, 0.783],
      [0.116, 0.708],
      [0, 0.69]
    ]
    for (const [j, [x, y]] of girth.entries()) {
      for (const d of [-1, -0.76, 0.76, 1]) {
        const edge = abs(d) === 1
        const p = vertex(
          s * x * (1 + 0.048 * d + (edge ? 0 : 0.027)),
          y,
          -0.176 + 0.053 * d,
          leather,
          edge ? 0.53 : 0.89
        )
        if (j && d !== -1) {
          if (s > 0) faces.push(p - 5, p - 4, p, p - 5, p, p - 1)
          else faces.push(p - 5, p, p - 4, p - 5, p - 1, p)
        }
      }
    }
    const peg = [s * 0.262, 1.452, -0.384]
    const end = [s * 0.269, 1.162, -0.719]
    bar([s * 0.2, 1.449, -0.19], peg, 0.035, 0.026, leather, n / 2)
    bar(peg, end, 0.026, 0.033, leather, n / 2)
    bar(end, [0, 1.02, -0.877], 0.033, 0.037, leather, n / 2)
    ball(...end, 0.031, 0.045, 0.047, bronze, small ? 5 : 8)
  }
  ball(0, 1.022, -0.899, 0.079, 0.086, 0.034, gold, n)
  ball(0, 1.022, -0.928, 0.052, 0.06, 0.016, blue ? cobalt : crimson, n / 2)
  ball(0, 1.022, -0.944, 0.025, 0.029, 0.009, gold, n / 2)
  // The underside of the barrel follows both forelegs. Blend the
  // cinch around the centreline so it stays above the coat on each beat.
  const g = fit(finish(), () => 0)
  const { position, skinIndex, skinWeight } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    if (y >= 0.94) continue
    const weight = 0.183 * (1 - smoothstep(y, 0.748, 0.94))
    const side = smoothstep(position.getX(i), -0.079, 0.079)
    skinIndex.setXYZW(i, 0, 30, 41, 0)
    skinWeight.setXYZW(i, 1 - weight, weight * side, weight * (1 - side), 0)
  }
  return g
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
          z += 0.121 * smoothstep(v, 0.082, 0.576) * (1 - u) ** 6
          const w = 0.358 - 0.036 * smoothstep(u, 0.34, 0.57) - 0.072 * smoothstep(u, 0.88, 1)
          x = w * sin((min(1, v * 2.56) * PI) / 2) ** 0.82 + (0.044 + 0.141 * u) * v * v
          const back = 1.525 + 0.043 * sin(u * 3.8) - 0.067 * smoothstep(u, 0.73, 1)
          const hem = 0.506 + 0.125 * (1 - u) ** 4 + 0.123 * u ** 4 + 0.024 * fold
          y = back + (hem - back) * v * (0.54 + 0.46 * smoothstep(v, 0, 0.52))
        } else {
          const under = smoothstep(u, 0, 0.43)
          x = 0.112 + 0.149 * under + 0.042 * u - 0.067 * u * (1 - v) ** 2
          z = -0.84 + 0.45 * u + (0.067 - 0.057 * u ** 4) * v * v
          const high = 1.08 + 0.347 * u
          const low = 0.62 + 0.096 * cos(2 * PI * u) - 0.019 * fold
          y = high + (low - high) * v
          x += 0.05 * (1 - smoothstep(u, 0.17, 0.48)) * (0.38 + 0.62 * smoothstep(v, 0, 0.144)) * (1 - v)
          x += 0.176 * (1 - under) * smoothstep(v, 0, 0.68) + 0.042 * v
        }
        x += fold * (0.005 + 0.019 * fan) * (rear ? smoothstep(v, 0, 0.14) : 1) + lift
        return vertex(s * x, y, z, color, (0.93 + 0.1 * fold) * (1 - 0.13 * fan))
      }
      const n = rear ? (small ? 16 : 32) : small ? 7 : 14
      function patch(start, end, v1, v2, count, rows, color, lift = 0) {
        for (let j = 0; j <= rows; j++)
          for (let i = 0; i <= count; i++) {
            const u = start + ((end - start) * i) / count
            const v = v1 + ((v2 - v1) * j) / rows + (blue && lift ? abs(u - 9 / 16) * 0.57 : 0)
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
        // Match the embroidery to whole columns of the backing mesh.
        // A coarser fold can otherwise swallow the edge of a chevron.
        const sew = (a, b, v1, v2, rows = 2) =>
          patch(a / 16, b / 16, v1, v2, ((b - a) * n) / 16, rows, braid, 0.008)
        if (blue) {
          for (const v of [0.279, 0.477]) {
            sew(5, 9, v, v + 0.084)
            sew(9, 13, v, v + 0.084)
          }
        } else {
          sew(8, 10, 0.254, 0.783, 9)
          sew(5, 8, 0.437, 0.54)
          sew(10, 13, 0.437, 0.54)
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
function waves(g, n, hair) {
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
    // The bones supply the dock's swing. Pass a smaller ripple down
    // the outer locks and over the crest without lifting the roots.
    for (let i = hair; i < p.count; i++) {
      const z = p.getZ(i),
        x = p.getX(i),
        y = p.getY(i)
      const a = offset + 8 * y - 10 * z + x
      if (z > 0) {
        const w = 1 - smoothstep(y, 0.36, 1.36)
        move.setXYZ(i, 0.037 * w * sin(a), 0, 0.032 * w * sin(a - 1.5))
      } else {
        const w = smoothstep(abs(x), 0.03, 0.13)
        move.setXYZ(i, 0.012 * w * sin(a), 0.024 * w * sin(a - 0.7), 0)
      }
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
    const released = rider.released ? smoothstep(t, 0.116, 0.19) : 0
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
        // Once the glove opens, turn the two sides of the loop
        // across the withers with a common tangent at the join.
        if (released) {
          const round = released * smoothstep(f, 0.56, 1)
          p.y += round * (c.y - p.y)
          p.z += round * (c.z - p.z)
        }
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
  const tack = [panel, bridle(blue, compact), saddle(blue, compact)]
  const hair = tack.reduce((n, g) => n + g.attributes.position.count, 0)
  const geometry = mergeGeometries([...tack, locks(blue, compact, true), locks(blue, compact, false)])
  waves(geometry, panel.attributes.position.count, hair)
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
