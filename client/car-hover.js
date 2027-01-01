import { DynamicDrawUsage, InstancedMesh, Matrix4 } from 'three'
import { axles, black, carbon, deep, range, silver, steel, tau } from './car-curves.js'
import { turbine } from './car-chassis.js'
import { rotor } from './car-rims.js'

// The intake and thrust axes run vertically. Keep the outboard lips inside
// the approach to the next door and the tips clear of the wheel arch.
const fanCentre = 1.15
const inlet = 0.45

// A hollow machined shroud, ceramic exhaust skirt and two structural webs
// share the body's existing material batches. No additional racing draws.
export function hoverPods(m, sign, detailed, style, moving) {
  const p = (x, y, z) => [sign * x, y, z]
  for (const z of axles) {
    const polar = (r, q, y) => p(fanCentre + Math.sin(q) * r, y, z + Math.cos(q) * r)
    // The fan kits use radial coordinates with depth relative to their
    // machined lip. Counter-rotate the handedness on the opposite bank.
    const at = (r, q, depth) => polar(r, q, inlet + depth - 1.18)
    const ring = (finish, section, tint, n = detailed ? 40 : 20) =>
      m.patch(finish, range(n, 0, tau).map(q => section.map(([r, y]) => polar(r, q, y))), tint)
    // Inlet bevel, pressure casing, thermal break and tapered outlet.
    ring('paint', [[0.339, 0.444], [0.353, 0.453], [0.373, 0.448], [0.384, 0.421], [0.381, 0.351], [0.372, 0.338]])
    ring('trim', [[0.372, 0.338], [0.362, 0.332], [0.354, 0.244], [0.334, 0.202]], carbon)
    ring('trim', [[0.334, 0.202], [0.332, 0.181], [0.312, 0.167], [0.29, 0.158]], steel)
    ring('blue', [[0.29, 0.158], [0.275, 0.133], [0.234, 0.127], [0.213, 0.161]])
    ring('trim', [[0.213, 0.161], [0, 0.195]], deep, 16)
    ring('blue', [[0.361, 0.321], [0.359, 0.298]])
    ring('trim', [[0.344, 0.447], [0.317, 0.456], [0.304, 0.438], [0.299, 0.409]], deep)
    ring('blue', [[0.309, 0.447], [0.295, 0.45], [0.278, 0.44]])
    ring('light', [[0.296, 0.452], [0.288, 0.45]])
    ring('trim', [[0.28, 0.441], [0.273, 0.391], [0, 0.391]], black)
    // Moving, paintable blades share one axis-local casting. Keep the
    // stationary guide vanes and illuminated rings in the fixed batches.
    const kit = moving ? {
      patch: m.patch.bind(m),
      rim(rows, color, tone) {
        if (sign !== 1 || z !== axles[0]) return
        const local = rows.map(row => row.map(([x, y, d]) => [x - fanCentre, y, d - z]))
        moving.rim(local, color, tone)
      }
    } : m
    if (style !== 'factory') rotor(kit, at, style, detailed)
    else if (detailed) turbine(kit, at)
    else {
      ring('trim', [[0.346, 0.448], [0.326, 0.457]], steel)
      ring('paint', [[0.134, 0.399], [0.091, 0.475], [0, 0.485]])
      ring('blue', [[0.082, 0.48], [0.06, 0.489], [0, 0.492]])
      for (const a of range(12, 0, tau).slice(1))
        m.rim([
          [at(0.125, a, 1.163), at(0.119, a + 0.168, 1.155)],
          [at(0.278, a + 0.29, 1.169), at(0.278, a + 0.517, 1.141)]
        ], steel, 0.88)
    }

    // Close the former wheelhouse and run two load-bearing sponsons out
    // to the casing. The open centre of the fan remains visible from above.
    m.patch('trim', range(detailed ? 14 : 8, -0.405, 0.405).map(d => {
      const top = 0.375 + Math.sqrt(Math.max(0, 0.405 ** 2 - d * d))
      return [p(0.69, top, z + d), p(0.84, top - 0.015, z + d), p(0.85, 0.165, z + d)]
    }), deep)
    // A flush, body-coloured upper fairing turns the open circular
    // wheel well into a slanted cooling slot over the horizontal inlet.
    const width = z < 0 ? 1.036 : 1.071
    const opening = range(detailed ? 20 : 12, -0.402, 0.402).map(d => {
      const top = 0.37 + Math.sqrt(Math.max(0, 0.407 ** 2 - d * d))
      const edge = Math.min(top - 0.018, 0.594 - d * 0.128 - d * d * 0.198)
      const x = width - 0.235 * d * d
      return { d, top, edge, x }
    })
    m.patch('paint', opening.map(({ d, top, edge, x }) => [
      p(x - 0.027, top, z + d),
      p(x, top * 0.64 + edge * 0.36, z + d),
      p(x + 0.006, edge + 0.016, z + d),
      p(x - 0.008, edge, z + d),
      p(x - 0.108, edge - 0.015, z + d)
    ]))
    m.patch('trim', opening.map(({ d, edge, x }) => [
      p(x - 0.014, edge + 0.004, z + d),
      p(x - 0.066, edge - 0.018, z + d),
      p(x - 0.098, 0.462, z + d)
    ]), deep)
    for (const side of [-1, 1]) {
      const arm = (x, y, d) => p(x, y, z + side * d)
      m.solid('paint', [
        arm(0.79, 0.317, 0.542), arm(0.954, 0.317, 0.456), arm(1.164, 0.317, 0.357),
        arm(1.069, 0.317, 0.319), arm(0.79, 0.317, 0.232)
      ], [0, -0.117, 0])
      m.patch('paint', [
        [arm(width - 0.108, 0.313, 0.47), arm(width - 0.03, 0.461, 0.389), arm(width, 0.512, 0.335)],
        [arm(1.07, 0.307, 0.403), arm(1.084, 0.399, 0.387), arm(1.094, 0.443, 0.351)],
        [arm(1.191, 0.313, 0.362), arm(1.223, 0.365, 0.36), arm(1.253, 0.391, 0.34)]
      ])
    }
    if (!detailed) continue
    // Interrupted bands and heat shield ribs make the duct wall read
    // from low side and rear cameras without a wheel-shaped side cap.
    for (let i = 0; i < 18; i++) {
      const q = i * tau / 18
      m.patch('trim', [
        [polar(0.359, q, 0.289), polar(0.359, q + 0.073, 0.289)],
        [polar(0.36, q + 0.12, 0.253), polar(0.36, q + 0.193, 0.253)],
        [polar(0.338, q + 0.15, 0.2), polar(0.338, q + 0.223, 0.2)]
      ], steel)
      if (i % 3) continue
      m.patch('trim', range(3, q, q + 0.18).map(a =>
        [polar(0.38, a, 0.434), polar(0.386, a, 0.417), polar(0.384, a, 0.362)]
      ), deep)
    }
    ring('trim', [[0.383, 0.355], [0.381, 0.346]], silver)
    // A thin grille runs with the slope of the inlet rather than
    // crossing the fan or continuing the old wheel opening.
    for (let j = 0; j < 2; j++) {
      m.patch('trim', opening.slice(2, -2).map(({ d, edge, x }) => {
        const y = 0.462 + (edge - 0.462) * (j ? 0.62 : 0.31)
        return [p(x - 0.112, y, z + d), p(x - 0.032, y - 0.012, z + d),
          p(x - 0.033, y - 0.021, z + d)]
      }), steel)
    }
  }

  // A slim continuous keel unifies the front and rear pressure housings.
  m.solid('trim', [
    p(1.077, 0.162, -1.153), p(1.116, 0.217, -0.865),
    p(1.128, 0.269, 0.78), p(1.083, 0.184, 1.163)
  ], [-sign * 0.282, 0, 0], deep)
  m.patch('blue', [
    [p(1.094, 0.17, -1.075), p(1.105, 0.187, -1.075)],
    [p(1.122, 0.18, -0.809), p(1.125, 0.207, -0.809)],
    [p(1.137, 0.21, 0.737), p(1.139, 0.242, 0.737)],
    [p(1.112, 0.174, 1.062), p(1.112, 0.192, 1.062)]
  ])
}

// One draw for four rotors. Opposite diagonals turn together to cancel
// torque. The traffic version keeps its fans in the stationary trim mesh.
export function liftFans(geometry, material) {
  const fans = new InstancedMesh(geometry, material, 4)
  fans.name = 'Lift fans'
  fans.instanceMatrix.setUsage(DynamicDrawUsage)
  const matrix = new Matrix4()
  let spin = 0
  fans.userData.advance = (dt, speed, boosting) => {
    spin = (spin + dt * (3.6 + Math.abs(speed) * 0.25 + (boosting ? 6 : 0))) % tau
    let i = 0
    for (const z of axles) {
      for (const side of [-1, 1]) {
        matrix.makeRotationY(side * Math.sign(z) * spin)
        matrix.setPosition(side * fanCentre, 0, z)
        fans.setMatrixAt(i++, matrix)
      }
    }
    fans.instanceMatrix.needsUpdate = true
  }
  fans.userData.advance(0, 0, false)
  return fans
}
