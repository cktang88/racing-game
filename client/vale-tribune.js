import * as T from 'three'
import { bystanderSteps } from './gallery-people.js'
import { MID, randomSource } from './lido-batch.js'
import { bench, blazon, gold, joinery } from './vale-tilt.js'
import { chargeSpeed } from './canter.js'
import { cues, joustCue, joustStrike } from './course-cues.js'

const { abs, min, max, sin, cos, PI } = Math
const wine = 0x972032,
  red = 0xb12525,
  oak = 0x995333,
  sawn = 0xc7925e,
  pitch = 0x47261c

// A pair of ridge poles tensions the awning over the raised dais. The
// broad blue field stays quiet above the impact. Madder gores frame
// the corners. A narrow gold braid follows the seams and the hem.
function* canopy(b, f, software) {
  const px = -7.77,
    length = 6.64,
    width = 2.99,
    eave = 4.07
  for (const side of [-1, 1]) {
    for (const end of [false, true]) {
      yield
      const n = end ? 4 : 8
      const cloth = (s, t) => {
        const at = 2 * s - 1
        const x = end ? at * width : side * width
        // Place the middle seams over the posts at 0 and ±3 m.
        // The outside gores take the extra cloth beyond the corner posts.
        const overhang = Math.sign(at) * max(0, 4 * abs(at) - 3)
        const z = end ? side * length : at * 6 + overhang * (length - 6)
        const peak = end ? side * 4.15 : at * 4.15
        const gutter = min(1, (1 - t) * 5)
        const ridge = 6.73 - 0.38 * (1 - (peak / 4.15) ** 2)
        // Two sewn panels per timber bay. Through each run, the eave
        // drops under its own weight between the braced supports.
        const seams = 0.023 * (1 - cos(s * n * 2 * PI))
        const sag = 0.119 * sin(s * n * PI * 0.5) ** 2
        const y = eave + (ridge - eave) * t - sin(PI * t) * 0.46 - (seams + sag) * gutter
        return f(px + x * (1 - t), y, z + (peak - z) * t)
      }
      for (let i = 0; i < n; i++) {
        const panels = software ? 3 : 5
        const corner = i === 0 || i === n - 1
        const dye = end || corner ? wine : 0x344758
        const braid = []
        const drop = 0.098 + 0.022 * cos(2.53 * i + side)
        const rows = []
        const border = [[], [], [], [], []]
        for (let j = 0; j <= panels; j++) {
          const t = j / panels
          const row = []
          for (let k = 0; k <= 4; k++) {
            const s = (i + k / 4) / n
            const pt = cloth(s, t)
            const tone = (0.89 + 0.1 * cos(PI * k * 0.5 + 0.4)) * (0.68 + 0.32 * t)
            row.push([...pt, s, t, tone])
            if (j) continue
            const drape = drop * sin((PI * k) / 4)
            for (const [h, depth] of [0, 0.037, 0.205 + drape, 0.231 + drape, 0.26 + drape].entries()) {
              border[h].push([pt[0], pt[1] - depth, pt[2], s, depth, tone])
            }
          }
          if (!end && corner) {
            // The braid shares its edges with both cloth colours.
            const k = i === 0 ? 4 : 0
            const edge = row[k]
            const adjacent = row[i === 0 ? 3 : 1]
            row[k] = edge.map((v, j) => v + (adjacent[j] - v) * 0.09)
            braid.push(i === 0 ? [row[k], edge] : [edge, row[k]])
          }
          rows.push(row)
        }
        b.sheet(rows, dye, 'canvas')
        if (braid.length) b.sheet(braid, 0xae7f3a, 'canvas')
        for (let j = 0; j < 4; j++)
          b.sheet([border[j], border[j + 1]], [0xc2863c, red, 0xeeb258, wine][j], 'trim')
      }
    }
    const z = side * 4.15
    b.beam(f(px, 1.29, z), f(px, 7.87, z), 0.101, 0.059, pitch)
    b.beam(f(px, 6.54, z), f(px, 6.99, z), 0.26, 0.04, gold, 9)
    b.beam(f(px, 7.76, z), f(px, 8.18, z), 0.13, 0, gold, 8)
  }
  b.beam(f(px, 6.3, -4.15), f(px, 6.3, 4.15), 0.089, 0.089, oak)
}

// Pressed folds in the livery cloth interrupt the highlights. The woven
// gold follows the sag of the cloth between its lash points.
function railDrape(b, f, z, blue) {
  // Tapestry below the overhang sits in shade. Keep the bright heraldry
  // on the passing horses readable against the older dyed backing.
  const cloth = blue ? 0x183466 : 0x682837
  const edge = blue ? 0xb18639 : 0xd2b992
  let previous
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const fall = sin(t * PI)
    const column = [0, 0.061, 0.72, 0.785, 0.86, 0.893, 1.08].map(d => {
      const twist = t * 11 * PI + 0.64 * d
      const x = -5.246 + (sin(twist) + 0.29 * sin(twist * 2 + 0.1)) * 0.051 + fall * (1 - d) * 0.08
      const y = 1.89 - d - fall * (0.15 + 0.13 * d)
      return [...f(x, y, z + 3 * (t - 0.5)), t, d, 0.72 + 0.21 * cos(twist)]
    })
    if (previous)
      for (let j = 0; j < 6; j++) {
        const color = j === 0 || j === 2 || j === 4 ? edge : cloth
        b.sheet([previous.slice(j, j + 2), column.slice(j, j + 2)], color, 'trim')
      }
    previous = column
  }
  blazon(b, f, -5.125, 1.88, z, 1.03, blue)
}

function* dais(b, f, yaw, software) {
  const board = joinery(b, f, yaw)
  // Oak decking on a low stone foundation. The short return staircase
  // opens onto the back tier, leaving an aisle behind both rows.
  b.box(f(-7.7, 0.32, 0), 4.22, 0.69, 12.05, 0xa58664, -yaw, 'ashlar')
  board(-7.7, 0.736, 0, 4.73, 0.168, 12.66, pitch)
  board(-8.75, 1.087, 0, 2.27, 0.54, 12.32, oak)
  for (let side of [-1, 1]) {
    board(-5.52, 1.855, side * 3, 0.282, 0.132, 6.21, sawn)
    board(-5.52, 1.761, side * 3, 0.172, 0.085, 6.2, pitch)
    board(-7.72, 3.83, side * 6, 4.58, 0.164, 0.17, oak)
    for (let x of [-5.52, -9.92]) board(x, 3.94, side * 3, 0.172, 0.226, 6.23, pitch)
    for (let z of [1.5, 4.5]) railDrape(b, f, z * side, side < 0)
  }
  for (let j = 0; j < 8; j++) {
    const height = 1.357 * (1 - j / 8)
    board(-8.75, height / 2, 6.32 + 0.29 * j, 1.38, height, 0.293, j % 2 ? oak : sawn, MID)
  }
  yield
  for (let i = -2; i <= 2; i++) {
    const z = 3 * i
    for (let x of [-5.52, -9.92]) {
      board(x, 2.024, z, 0.21, 4.192, 0.22, oak)
      board(x, 3.71, z, 0.29, 0.17, 0.29, pitch, MID)
      board(x, 3.81, z, 0.31, 0.065, 0.31, gold, MID)
      board(x, 1.968, z, 0.28, 0.209, 0.28, sawn, MID)
      board(x, 2.11, z, 0.17, 0.107, 0.17, gold, MID)
      for (const side of [-1, 1]) {
        if (abs(i + side) > 2) continue
        b.beam(f(x, 3.03, z), f(x, 3.91, z + side * 0.79), 0.104, 0.095, oak, 4)
      }
    }
    if (i === 2) continue
    // Dense shade and a pleated backdrop separate the living gallery
    // silhouettes from the high-contrast foliage across the valley.
    const rows = [[], [], []]
    for (let k = 0; k <= 18; k++) {
      for (const [j, y] of [1.3, 2.9, 4.16].entries()) {
        const phase = 2.24 * k + j * 0.31
        rows[j].push([...f(-9.9 + 0.13 * sin(phase), y, z + k / 6), k / 6, y, 0.58 + 0.22 * cos(phase)])
      }
    }
    b.sheet(rows, 0x34202b, 'canvas')
  }
  yield* canopy(b, f, software)
}

function court(group, f, yaw, software, station) {
  const index = cues.vale.findIndex(cue => cue[0] === 'joust' && cue[2] === station)
  const previous = group.userData.fillBystanders
  let crowd
  group.userData.fillBystanders = function* (cast, material) {
    delete group.userData.fillBystanders
    if (previous) yield* previous(cast, material)
    const seats = []
    const rand = randomSource(83421 + station)
    const rows = [
      ['wave', 'watch', 'clap', 'lean', 'watch', 'clap', 'shade', 'wave', 'watch', 'clap'],
      ['watch', 'clap', 'shade', 'talk', 'listen', 'wave']
    ]
    for (const [i, poses] of rows.entries()) {
      for (const [j, pose] of poses.entries()) {
        const x = (j - (poses.length - 1) * 0.5) * (i ? 1.91 : 1.1) + (rand() - 0.5) * 0.18
        const z = i ? -1.98 : pose === 'lean' ? 0.46 : rand() * 0.34
        const gaze = -0.79 * Math.atan2(x - bench, 6.4 - z)
        const turn = gaze * 0.64 + 0.2 * (rand() - 0.5)
        // The rear tier sits under the ridge. Low sunlight reaches the
        // front row where people lean out from under the eave.
        const light = i ? 0.26 : 0.48 + z * 0.4
        const slot = (j * 3 + 5 * i + station) % 8
        seats.push({ x, z, slot, pose, gaze, turn, light, floor: i ? 1.357 : 0.82 })
      }
    }
    crowd = yield* bystanderSteps(seats, 'vale', material, cast, 5712)
    crowd.position.set(...f(-6.45, 0))
    crowd.rotation.y = yaw + PI * 0.5
    crowd.name = 'Bellfort · judges and guests'
    crowd.receiveShadow = true
    group.add(crowd)
    crowd.updateMatrixWorld()
  }
  return (camera, scale, frustum, ages) => {
    if (!crowd) return
    const small = software || scale < 0.8
    const distance = camera.position.distanceTo(crowd.position)
    crowd.visible =
      distance < (small ? 94 : 143) &&
      !crowd.material.map.userData.wardrobePending &&
      (!frustum || frustum.intersectsObject(crowd))
    if (!crowd.visible) return
    const tier = distance < (small ? 10 : 22) ? 0 : distance < (small ? 24 : 45) ? 1 : 2
    const g = crowd.geometry
    g.setDrawRange(...g.userData.ranges[tier])
    const pose = crowd.morphTargetInfluences
    const age = ages?.[index]
    if (!(age > 0 && age < 7)) {
      pose.fill(0)
      return
    }
    const d = age - joustStrike
    const follow = T.MathUtils.smoothstep(age, 0, 0.6) * (1 - T.MathUtils.smoothstep(age, 5.6, 7))
    const cheers = T.MathUtils.smoothstep(d, 0.08, 0.41) * (1 - T.MathUtils.smoothstep(d, 2, 4))
    const sway = 0.14 * follow + 0.86 * cheers
    pose[0] = sway * sin(age * 2.83)
    pose[1] = sway * cos(age * 2.83)
    pose[2] = cheers * sin(d * 8.9)
    pose[3] = cheers * cos(d * 8.9)
    const turn = follow * min(0.52, max(-0.31, Math.atan2(chargeSpeed * d, 6.45)))
    pose[4] = sin(turn)
    pose[5] = cos(turn) - 1
  }
}

export function* tribune(group, b, f, yaw, software, station = joustCue[2]) {
  const daisFrame = (x, y, z = 0) => f(x, y, z + bench)
  yield* dais(b, daisFrame, yaw, software)
  return court(group, daisFrame, yaw, software, station)
}
