import * as T from 'three'
import { randomSource } from './lido-batch.js'
import { bellStrokes } from './course-cues.js'

const { sin, cos, atan2, hypot, min, max } = Math
const species = { spire: 'condors', lido: 'gulls', delta: 'starlings', vale: 'doves' }

// In half-span units. X runs towards the primaries and Z towards
// the bill. Keep the dark trailing edges separate from the underwing.
function anatomy(condor, small, dove) {
  const vertices = [],
    index = [],
    tint = []
  const paint = new T.Color()
  const body = small ? 0x252332 : condor ? 0x271f21 : 0xeeeeeb
  const wing = small ? 0x18202a : condor ? 0x403736 : dove ? 0xfff8ee : 0xb6bdc7
  const tips = small ? 0x161622 : condor ? 0x211c20 : dove ? 0xcdced6 : 0x24232b
  function vertex(x, y, z, colour, gain = 1, travel = 0) {
    paint.setHex(colour).multiplyScalar(gain)
    tint.push(paint.r, paint.g, paint.b)
    return vertices.push([x, y, z, travel]) - 1
  }
  function patch(a, b, c, d) {
    index.push(a, b, c, a, c, d)
  }
  // Taper the breast into a narrower neck and a rounded head.
  const segments = small ? 3 : 7
  const profile = small
    ? [
        [-0.33, 0, 0.036],
        [0.06, 0, 0.154],
        [0.35, 0.066, 0.065],
        [0.48, 0.06, 0.002]
      ]
    : [
        [-0.29, 0.01, 0.027],
        [-0.13, -0.02, 0.072],
        [0.073, -0.019, 0.094],
        [0.164, 0.004, 0.072],
        [0.22, 0.029, 0.042],
        [0.278, 0.036, 0.055],
        [0.32, 0.033, 0.039],
        [0.34, 0.026, 0.02],
        [0.415, 0.018, 0.013],
        [0.432, condor ? -0.016 : 0.007, 0.003]
      ]
  for (let j = 0; j < profile.length; j++) {
    const [z, h, width] = profile[j]
    const colour = j >= 7 ? (dove ? 0x4b3643 : 0xe6a146) : j >= 4 && condor ? 0xa4593b : body
    const k = vertices.length
    for (let i = 0; i < segments; i++) {
      const a = (i * 2 * Math.PI) / segments
      const r = dove ? width * 1.36 : width
      const p = vertex(r * cos(a), h + r * sin(a), z, colour, 0.68 + 0.29 * sin(a))
      const q = k + ((i + 1) % segments)
      if (j) patch(p - segments, q - segments, q, p)
    }
  }
  for (const side of [-1, 1]) {
    if (!small) {
      const eye = 0x141110
      patch(
        vertex(side * 0.056, 0.032, 0.291, eye),
        vertex(side * 0.05, 0.046, 0.308, eye),
        vertex(side * 0.056, 0.059, 0.291, eye),
        vertex(side * 0.058, 0.044, 0.277, eye)
      )
    }
    patch(
      vertex(0, 0, -0.17, wing),
      vertex(0.055 * side, 0, -0.14, body),
      vertex((condor || dove ? 0.18 : 0.125) * side, 0.03, -0.418, small ? tips : wing),
      vertex(0, 0.012, -0.475, tips)
    )
    // A shallow camber at the elbow and swept, independently flexing
    // wrists. Adult condors have a broad silver panel under each wing.
    const rows = dove
      ? [
          [0.02, 0.13, -0.22], [0.21, 0.17, -0.265], [0.46, 0.16, -0.27],
          [0.62, 0.18, -0.243], [0.8, 0.16, -0.18], [0.96, 0.073, -0.06], [1, 0.02, -0.011]
        ]
      : small
      ? [
          [0.025, 0.14, -0.17],
          [0.47, 0.18, -0.12],
          [1, -0.12, -0.18]
        ]
      : [
          [0, 0.12, -0.16],
          [0.23, 0.16, -0.22],
          [0.46, 0.17, condor ? -0.24 : -0.15],
          [0.62, 0.16, condor ? -0.25 : -0.12],
          [0.78, condor ? 0.12 : 0.055, condor ? -0.26 : -0.16],
          [condor ? 0.85 : 1, condor ? 0.08 : -0.18, condor ? -0.23 : -0.206]
        ]
    for (const [j, [u, front, back]] of rows.entries()) {
      const k = vertices.length
      const shade = condor && j > 0 && j < 4 ? 0xe3d9c5 : j > 3 ? tips : wing
      const arc = small ? 0 : 0.053 * sin(4.2 * u)
      vertex(side * u, arc + 0.018, front, j > 3 ? tips : body, 0.91, u)
      vertex(side * u, arc + 0.048, front * 0.59 + back * 0.41, shade, 1, u)
      vertex(side * u, arc - 0.017, back, j > 2 ? tips : wing, 0.63, u)
      if (j) {
        patch(k - 3, k, k + 1, k - 2)
        patch(k - 2, k + 1, k + 2, k - 1)
      }
    }
    // Scalloped trailing fringe of the shorter secondary feathers.
    if (!small && !dove)
      for (let i = 0; i < 14; i++) {
        const u = 0.134 + 0.045 * i
        const arc = 0.053 * sin(4.2 * u)
        const z = condor ? -0.199 - 0.082 * sin(2.61 * u) : -0.181 - 0.028 * cos(5.6 * u)
        const gain = 0.61 + 0.18 * cos(i * 6.94)
        patch(
          vertex(side * u, arc + 0.008, z + 0.113, wing, 1, u),
          vertex(side * (u + 0.06), arc + 0.008, z + 0.113, wing, 1, u + 0.06),
          vertex(side * (u + 0.058), arc - 0.014, z + 0.006, wing, gain, u + 0.058),
          vertex(side * (u + 0.005), arc - 0.019, z, wing, 0.53, u + 0.005)
        )
      }
    // Slotted outer primaries spread into separate fingers in a glide.
    if (condor)
      for (let i = 0; i < 8; i++) {
        const z = 0.088 - 0.04 * i
        const u = 0.941 + 0.082 * sin(0.52 * i)
        const trail = z + 0.024 - 0.029 * i
        patch(
          vertex(side * 0.78, 0.012, z, tips, 0.92, 0.78),
          vertex(side * u, 0.048, trail, tips, 1, u),
          vertex(side * u, 0.052, trail - 0.042, tips, 0.7, u),
          vertex(side * 0.78, 0.012, z - 0.056, tips, 0.6, 0.78)
        )
      }
  }
  return { vertices, index, tint }
}

// One indexed mesh per circuit. The entire encounter is sampled from
// elapsed seconds so a replay seek or missed frame cannot split a flock.
export function flock(group, track, software) {
  const kind = species[track.id]
  if (!kind) return () => {}
  const condor = kind === 'condors'
  const small = kind === 'starlings'
  const dove = kind === 'doves'
  const count = dove ? (software ? 25 : 46) : condor ? 5 : small ? (software ? 92 : 175) : software ? 11 : 18
  const { vertices, index, tint } = anatomy(condor, small, dove)
  const pos = new T.BufferAttribute(new Float32Array(3 * vertices.length * count), 3)
  pos.setUsage(T.StreamDrawUsage)
  const g = new T.BufferGeometry()
  const colours = []
  const indices = []
  const rand = randomSource(82677)
  const birds = Array.from({ length: count }, (_, i) => {
    for (const k of index) indices.push(i * vertices.length + k)
    const gain = 0.79 + 0.27 * rand()
    if (dove && i % 3 === 1) {
      // Blue-grey backs, a green throat and soot-black primary bars
      // amongst the white birds. Keep both colourways in one draw.
      const pigment = new T.Color()
      for (const [j, [x, , z]] of vertices.entries()) {
        const u = Math.abs(x)
        const stripe = u > 0.78 || (u > 0.45 && u < 0.51)
        pigment.setHex(z > 0.15 && u < 0.13 ? 0x487d76 : stripe ? 0x434353 : 0x93a6bf)
        colours.push(tint[3 * j] * pigment.r * gain, tint[3 * j + 1] * pigment.g * gain, tint[3 * j + 2] * pigment.b * gain)
      }
    } else for (const c of tint) colours.push(c * gain)
    // Concentrate every third starling around a following pocket. Keep
    // it interleaved so a reduced draw range still has the same shape.
    const knot = small && i % 3 === 1
    const bird = {
      phase: rand() * 6.28,
      span: (small ? 0.3 : condor ? 1.55 : 0.86) * (0.89 + 0.19 * rand()),
      depth: knot ? -5 + 4 * rand() : (rand() - 0.5) * (small ? 15 : 22),
      pace: knot ? 0.97 + rand() * 0.06 : 0.88 + rand() * 0.23,
      lag: i === 0 ? 0 : knot ? 0.4 + 0.27 * rand() : (rand() - 0.5) * (small ? 1.73 : 1.96),
      lift: i === 0 ? 0 : knot ? 0.62 + 1.38 * rand() : rand() * (small ? 3.1 : 7)
    }
    // Descend in staggered pairs. Give the leading bird a clear run
    // into the bend while the last one is still broadside to the sun.
    if (condor) {
      bird.depth = [-3, -19, 9, -12, -30][i]
      bird.lag = [0, 0.42, -0.47, -0.23, 0.16][i]
      bird.lift = [0, 1.1, 0.7, 1.9, 2.6][i]
    }
    if (dove) {
      bird.lag = bellStrokes[i % 3 ? 0 : 1] + rand() * 0.34
      bird.span = 0.41 + 0.14 * rand()
      bird.depth = 9.7 + 7.2 * rand()
      bird.lift = rand() * 1.92
    }
    return bird
  })
  g.setAttribute('position', pos)
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  g.setIndex(indices)
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.name = 'Flight · ' + kind
  mesh.castShadow = !small && !software
  mesh.frustumCulled = false
  mesh.visible = false
  group.add(mesh)
  let previousStation, p
  return (cue, station, side, age, camera, scale = 1) => {
    mesh.visible = cue === (dove ? 'bells' : kind) && age >= (dove ? bellStrokes[0] : 0) && age < 5
    if (!mesh.visible) return
    if (station !== previousStation) {
      p = track.sample(station)
      previousStation = station
    }
    if (camera && camera.position.distanceToSquared(p) > 260 * 260) {
      mesh.visible = false
      return
    }
    mesh.position.set(p.x, p.y, p.z)
    mesh.rotation.y = -p.heading
    const active = scale < 0.8 && (small || (dove && !software)) ? Math.ceil(count * 0.7) : count
    const fade = min(1, age * 3, (5 - age) * 2)
    let k = 0
    for (let i = 0; i < active; i++) {
      const { phase, span, depth, pace, lag, lift } = birds[i]
      const t = age - (condor ? 1.36 : 1.48) - lag
      let x, y, z, yaw, pitch, roll
      if (dove) {
        // Dive from the two tower cornices into a crossing stream.
        // Turn into the street, then climb away above the approach.
        const bank = i % 2 ? -1 : 1
        // A trailing group lifts from the second bay 23 m into the
        // nave. Keep its crossing between the piers around the bend.
        const inside = i % 3 === 0
        const a = max(0, age - lag) * pace
        const arc = min(a * 1.49 + 0.44, Math.PI)
        const dip = min(a * 1.88, Math.PI * 0.5)
        const climb = max(a - 1.08, 0)
        const vx = -bank * (inside ? 12.36 : 16.15) * sin(arc) + (inside ? -0.72 : 1.22 * a)
        const vy = -1.88 * (2.05 - lift) * sin(2 * dip) + 4.32 * climb
        x = inside
          ? bank * (8.3 * cos(arc) + 0.48 * sin(phase)) + 1.51 - 0.72 * a
          : bank * (10.84 * cos(arc) + 1.42 + sin(phase)) + 0.61 * a * a
        z = (inside ? -22.8 : 3.7) + depth * a
        y = 4.96 - (2.05 - lift) * sin(dip) ** 2 + 2.16 * climb * climb + (inside ? 0.33 : 0)
        yaw = atan2(vx, depth)
        pitch = atan2(vy, hypot(vx, depth))
        roll = bank * (0.47 * sin(2.7 * a) + 0.31 * cos(phase + a))
      } else {
        const speed = (small ? 13 : 11) * pace
        const lateral = -side * speed
        x = lateral * t
        const forward = condor ? 13 : 5.5
        z = depth - forward * t + 1.9 * sin(1.63 * t + phase)
        // A travelling wave passes through the murmuration as it wheels.
        const wave = 3.2 * t + phase * 0.23 + depth * 0.12
        y = 3.9 + lift - p.pitch * z + (t < 0 ? 2.9 : 3.6) * t * t + (small ? 1.81 * sin(wave) : 0)
        yaw = atan2(lateral, -forward + 3.097 * cos(1.63 * t + phase))
        pitch = atan2((t < 0 ? 5.8 : 7.2) * t + (small ? 5.79 * cos(wave) : 0), hypot(speed, forward))
        roll = side * ((condor ? 0.6 : 0.37) * sin(t * 1.93 + phase) + 0.26 * min(1, t))
      }
      const sy = sin(yaw),
        cy = cos(yaw),
        sp = sin(pitch),
        cp = cos(pitch)
      const sr = sin(roll),
        cr = cos(roll)
      const beat = phase + age * pace * (dove ? 35 : small ? 46 : condor ? 8 : 17)
      const amplitude = dove ? 1.09 : small ? 0.68 : condor ? 0.085 + 0.29 * max(0, -t) : 0.47
      const size = span * (dove ? min(fade, max(0, (age - lag) * 6)) : fade)
      for (let j = 0; j < vertices.length; j++) {
        const row = vertices[j]
        const u = row[0],
          h = row[1],
          v = row[2],
          reach = row[3]
        const flex = reach ? amplitude * sin(beat - reach * 1.05) + (condor ? 0.105 : 0.07) : 0
        const sweep = u * cos(flex)
        const height = h + reach * sin(flex)
        const r = sweep * cr - height * sr
        const up = sweep * sr + height * cr
        const f = v * cp - up * sp
        pos.setXYZ(
          k++,
          x + size * (r * cy + f * sy),
          y + size * (up * cp + v * sp),
          z + size * (f * cy - r * sy)
        )
      }
    }
    g.setDrawRange(0, index.length * active)
    pos.clearUpdateRanges()
    pos.addUpdateRange(0, k * 3)
    pos.needsUpdate = true
  }
}
