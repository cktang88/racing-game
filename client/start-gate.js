import * as T from 'three'
import { dyes } from './waymarks.js'
import { textureSteps } from './textures.js'
import { gateFrame } from './gate-frame.js'
import { lapLegend, pageSelector } from './timing-board.js'

const hex = tint => '#' + tint.toString(16).padStart(6, '0')
const row = 120

// One small atlas carries the title, lap notices and a mottled wash for
// the surrounding structure. The frame and all messages share the upload.
function* gatePrint(track, setting, laps) {
  const { trim, field, paint } = dyes[setting]
  const stone = setting === 'roman'
  const map = yield* textureSteps(768, row * (laps + 1) + 144, function* (c, w, h) {
    const bottom = (laps + 1) * row
    c.fillStyle = '#fff'
    c.fillRect(0, bottom, w, h - bottom)
    for (let n = 0; n <= laps; n++) {
      const label = n ? lapLegend(n, laps) : track.name.toUpperCase()
      c.save()
      c.translate(0, row * n)
      c.fillStyle = hex(field)
      c.fillRect(0, 0, w, row)
      const shade = c.createLinearGradient(0, 0, 0, row)
      shade.addColorStop(0, '#21090397')
      shade.addColorStop(0.48, '#ffca7d0b')
      shade.addColorStop(1, '#11051059')
      c.fillStyle = shade
      c.fillRect(0, 0, w, row)
      c.fillStyle = hex(trim)
      for (const y of [7, row - 11]) c.fillRect(7, y, w - 14, 3)
      for (const x of [26, w - 26]) {
        c.save()
        c.translate(x, row / 2)
        c.scale(0.57, 1.45)
        c.rotate(Math.PI / 4)
        c.fillRect(-15, -15, 30, 30)
        c.restore()
      }
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold ' + (n ? 104 : 92) + 'px Georgia, "Liberation Serif", serif'
      c.fillStyle = '#2f160e'
      c.fillText(label, w / 2 + 1, row / 2 + 9, w - 116)
      c.fillStyle = n && n === laps - 1 ? '#ffcb5a' : hex(paint)
      c.fillText(label, w / 2, row / 2 + 5, w - 116)
      c.restore()
    }
    let seed = 1793
    const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
    for (let i = 0; i < 10400; i++) {
      if (i % 768 === 0) yield
      const onSign = i < 3500
      c.fillStyle = onSign ? '#18061726' : i % 2 ? '#350e0321' : '#66251613'
      const grain = onSign || stone ? 3 : 28
      c.fillRect(
        w * rand(),
        onSign ? bottom * rand() : bottom + 144 * rand(),
        0.6 + rand() * grain,
        0.75 + rand() * 1.9
      )
    }
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

function lettering(root, sheet, map, laps) {
  const pages = [null]
  const position = [],
    uv = []
  const h = map.image.height
  // The title belongs to the frame. On a flying lap the appropriate
  // notice replaces just those six vertices without rebuilding the sign.
  const permanent = sheet.count
  const left = [-5.05, 5.79, 1.206],
    right = [5.05, 5.79, 1.206]
  const top = [5.05, 7.21, 1.206],
    end = [-5.05, 7.21, 1.206]
  sheet.quad(left, right, top, end, 0xffffff)
  const frame = sheet.assemble(root, 'Timing bridge', false)
  const geo = frame.geometry
  const p = geo.attributes.position
  const ink = []
  const rowUV = (array, n) => {
    const b = 1 - ((n + 1) * row - 3) / h
    const t = 1 - (n * row + 3) / h
    array.push(0, b, 1, b, 1, t, 1, t, 0, t, 0, b)
  }
  for (let i = 0; i < permanent; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    ink.push(0.5 + (x + z) / 30, (22 + 10.8 * y + 5 * z) / h)
  }
  rowUV(ink, 0)
  geo.setAttribute('uv', new T.Float32BufferAttribute(ink, 2))
  frame.material.map = map
  frame.material.metalness = 0
  frame.material.roughness = 0.94
  for (let n = 1; n <= laps; n++) {
    pages.push([position.length / 3, 6, lapLegend(n, laps)])
    position.push(...left, ...right, ...top, ...top, ...end, ...left)
    rowUV(uv, n)
  }
  const notice = new T.BufferGeometry()
  notice.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  notice.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const display = new T.Mesh(notice, new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
  display.name = 'Lap indicator'
  root.add(display)
  const clock = pageSelector(display, pages)
  return { bridge: [frame], permanent: [permanent], clock }
}

// Six little cloth points cut from the same bolt. Their folded profiles
// and light-coloured hems remain visible after the start signal goes away.
function pendants(root, setting) {
  const geometry = new T.BufferGeometry()
  const p = [],
    dye = [],
    index = []
  for (let i = 0; i <= 8; i++) {
    const u = i / 8,
      x = 2 * u - 1,
      z = 0.051 * Math.sin(9 * u)
    const hem = setting === 'medieval' ? -0.4 + 0.28 * (1 - Math.abs(x)) : -0.44 + 0.197 * Math.abs(x)
    for (const [y, v] of [
      [0.481, 0.75],
      [0.366, 1],
      [hem + 0.064, 1],
      [hem + 0.032, 0.52],
      [hem, 1]
    ]) {
      p.push(0.392 * x, y, z)
      const value = v * (0.84 + 0.16 * Math.cos(9 * u))
      dye.push(value, value, value)
    }
    if (i)
      for (let k = 0; k < 4; k++) {
        const a = (i - 1) * 5 + k
        index.push(a, a + 1, a + 5, a + 5, a + 1, a + 6)
      }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(dye, 3))
  geometry.setIndex(index)
  const flags = new T.InstancedMesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    6
  )
  flags.name = 'Start lights'
  const m = new T.Matrix4()
  for (let i = 0; i < 6; i++) flags.setMatrixAt(i, m.makeTranslation((i - 2.5) * 1.04, 5.17, 1.236))
  root.add(flags)
  return flags
}

export function* ceremonialGate(root, track, setting, laps, sheet) {
  yield* gateFrame(sheet, setting)
  const map = yield* gatePrint(track, setting, laps)
  const board = lettering(root, sheet, map, laps)
  yield
  return { ...board, lamps: pendants(root, setting), cloth: true }
}
