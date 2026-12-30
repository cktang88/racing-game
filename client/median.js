import * as T from 'three'
import { FORK_X } from '../shared/track.js'
import { texture, textureSteps } from './textures.js'
import { forkSetting, roadSetting } from './road-setting.js'

// At a junction the leading axle may have committed to its new lane
// before the rear bumper has crossed the line. Only the painted wedge
// continues under that overhang. The metal rail rolls into a low shoe.
export function medianProfile(cut, s) {
  const d = Math.min(s - cut.start, cut.end - s)
  const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
  return {
    stripe: smooth(d / 5.5),
    shoe: smooth((d - 2.6) / 4.5),
    rail: smooth((d - 5) / 5.7)
  }
}

export function medianBand(strip, section, mat, a, b, h1, h2, size = 8, part, panel, baseHeight = 0.54) {
  const { start, end, route, cut, edge } = section
  const side = route ? -cut.side : cut.side
  const repeat = Math.max(1, Math.round((route ? cut.length : end - start) / size))
  // Restrain the part of the rumble strip that lies on the racing surface.
  // Positive offsets already taper within the gap between the splines.
  const boundary = edge(side)
  const left =
    a < 0
      ? s => {
          const at = typeof boundary === 'number' ? boundary : boundary(s)
          return at + side * a * medianProfile(cut, s).stripe
        }
      : edge(side, a)
  const right = edge(side, b)
  const height = h => (_, s) => {
    const { stripe, shoe, rail } = medianProfile(cut, s)
    if (part === 'stripe') return 0.009 + (h - 0.009) * stripe
    if (part === 'shoe') return 0.024 + (h - 0.024) * shoe
    const y = 0.024 + (baseHeight - 0.024) * shoe
    return y + (h - baseHeight) * rail
  }
  strip(mat, left, right, height(h1), height(h2), start, end, repeat, 0.85, route, false, panel)
}

// Decal on the shared deck leading up to the route decision.
function* roadPaint(track, arrow) {
  const night = track.id === 'nami'
  const map = yield* textureSteps(
    256,
    arrow ? 512 : 1536,
    function* (c, w, h) {
      let state = 2307
      const rand = () => ((state = Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
      if (arrow) {
        c.fillStyle = night ? '#ff73c9' : '#bbff64'
        c.beginPath()
        c.moveTo(7, 428)
        c.lineTo(166, 87)
        c.lineTo(68, 87)
        c.lineTo(90, 18)
        c.lineTo(241, 18)
        c.lineTo(241, 286)
        c.lineTo(202, 333)
        c.lineTo(202, 154)
        c.lineTo(53, 482)
        c.fill()
      } else {
        const middle = w / 2
        const span = y => 14 + (1 - y / h) * 111
        c.save()
        c.beginPath()
        c.moveTo(middle - span(0), 0)
        c.lineTo(middle + span(0), 0)
        c.lineTo(middle + span(h), h)
        c.lineTo(middle - span(h), h)
        c.closePath()
        c.clip()
        c.fillStyle = night ? '#202733' : '#49484a'
        c.fillRect(0, 0, w, h)
        c.lineWidth = 42
        c.strokeStyle = night ? '#ade6f6' : '#eee9d7'
        c.beginPath()
        for (const side of [-1, 1]) {
          c.moveTo(middle + side * span(0), 0)
          c.lineTo(middle + side * span(h), h)
        }
        c.stroke()
        c.lineWidth = 31
        for (let y = 48; y < h; y += 176) {
          c.beginPath()
          c.moveTo(0, y - 68)
          c.lineTo(middle, y)
          c.lineTo(w, y - 68)
          c.stroke()
        }
        c.restore()
      }
      c.globalCompositeOperation = 'source-atop'
      for (let i = 0; i < (arrow ? 4700 : 20600); i++) {
        if (i && i % 512 === 0) yield
        c.fillStyle = rand() < 0.8 ? '#28242e58' : '#fff8de55'
        c.fillRect(w * rand(), h * rand(), 0.3 + rand() * 3, 0.3 + rand() * 4)
      }
      c.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < (arrow ? 790 : 2810); i++) {
        if (i && i % 512 === 0) yield
        c.fillStyle = '#000'
        c.fillRect(w * rand(), h * rand(), 0.6 + rand() ** 2 * 5, 0.4 + rand() ** 2 * 10)
      }
    },
    `fork-${night}-${arrow}`
  )
  const mat = new T.MeshStandardMaterial({
    name: arrow ? 'Shortcut paint' : 'Diverging lanes',
    map,
    side: T.DoubleSide,
    alphaTest: 0.32,
    roughness: night ? 0.38 : 0.75,
    emissiveMap: map,
    emissive: new T.Color().setScalar(arrow ? (night ? 0.98 : 0.35) : night ? 0.27 : 0.09)
  })
  return mat
}

export function* junctionSteps(track, strip) {
  const paved = track.cuts.filter(cut => !forkSetting(track, cut))
  if (!paved.length) return
  const arrows = yield* roadPaint(track, true),
    lines = yield* roadPaint(track, false)
  for (const { start, end, side } of paved) {
    // Split the worn centre dash into a pair of edge lines. The two
    // sides continue alongside the kerbs on independent lane splines.
    const draw = (s, direction, span) => {
      const lane = at => side * (FORK_X - 0.11 + (0.31 * Math.abs(s - at)) / span)
      const a = s - direction * span
      strip(
        lines,
        at => lane(at) - 0.754,
        at => lane(at) + 0.754,
        0.021,
        0.021,
        Math.min(a, s),
        Math.max(a, s),
        direction,
        0.56
      )
    }
    draw(start, 1, 16)
    // Marina Cut pitches straight onto the unmarked waterfront at the merge.
    if (!roadSetting(track, end)) draw(end, -1, 12)
    for (let n = 0; n < 3; n++) {
      const at = start - 23 + 7 * n,
        center = side * 5.74
      strip(arrows, center - 1.32 * side, center + 1.32 * side, 0.021, 0.021, at, at + 3.94, 1, 0.74)
    }
  }
  const edge = lines.clone()
  edge.name = 'Kerb paint'
  edge.map = texture(24, 512, (c, w, h) => {
    c.fillStyle = track.id === 'nami' ? '#a4cdd6' : '#dbd8c8'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 660; i++) {
      c.fillStyle = i % 2 ? '#24222965' : '#08091335'
      c.fillRect((i * 47 + (i % 9)) % w, (i * 53) % h, 0.8 + (i % 2), 1 + (i % 7))
    }
  })
  edge.emissiveMap = edge.map
  return edge
}
