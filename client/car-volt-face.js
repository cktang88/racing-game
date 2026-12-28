import { black, carbon, deep, steel, range, mix, profile, loft, tau, deckRail } from './car-curves.js'
import { pinch, edge, hoodPoint, closeEnds, crest } from './car-volt-rails.js'

const { sin, cos, PI, max } = Math

// A pair of folded eyebrows above four recessed projectors per side.
// The low centre of the nose contains the battery heat exchanger.
// Its outer wall separates the brake duct from the primary inlet.
const depth = x => -2.385 + 0.039 * x * x + 0.022 * pinch(x, 0.78, 0.904) ** 2

export function bow(m, s, fine, skin) {
  const n = fine ? 3 : 1
  const stops = [
    // X, bonnet lip, glass top and bottom, cooler roof, floor
    [0, 0.561, 0.508, 0.434, 0.34, 0.156],
    [0.131, 0.558, 0.509, 0.435, 0.341, 0.154],
    [0.282, 0.553, 0.511, 0.437, 0.338, 0.153],
    [0.372, 0.56, 0.516, 0.441, 0.324, 0.153],
    [0.422, 0.571, 0.526, 0.443, 0.305, 0.153],
    [0.485, 0.582, 0.54, 0.448, 0.257, 0.154],
    [0.592, 0.601, 0.557, 0.45, 0.181, 0.157],
    [0.643, 0.611, 0.564, 0.442, 0.169, 0.161],
    [0.707, 0.619, 0.576, 0.407, 0.175, 0.164],
    [0.773, 0.62, 0.579, 0.35, 0.189, 0.168],
    [0.825, 0.611, 0.574, 0.299, 0.208, 0.174],
    [0.852, 0.595, 0.561, 0.294, 0.229, 0.175],
    [0.878, 0.561, 0.523, 0.387, 0.243, 0.171],
    [0.89, 0.542, 0.495, 0.458, 0.253, 0.168],
    [0.904, 0.482, 0.45, 0.406, 0.269, 0.168]
  ]
  const rows = loft(stops, n).map(([x, top, lip, chin, roof, base]) => {
    const z = depth(x) - 0.024 * pinch(x, 0.873, 0.904)
    const taper = pinch(x, 0.57, 0.904) ** 2
    const p = (h, d) => {
      const width = x - 0.064 * pinch(0.479 - h, 0, 0.313) * taper
      return [s * width, h, z + d * (1 - 0.933 * pinch(x, 0.867, 0.904))]
    }
    const open = 1 - pinch(x, 0.549, 0.634)
    const mask = (0.043 + 0.043 * pinch(x, 0.411, 0.614)) * (1 - pinch(x, 0.819, 0.889))
    return [
      p(top, 0.033 - 0.033 * pinch(x, 0.826, 0.879)),
      p(mix(top, lip, 0.374), 0.01),
      p(lip + 0.009, -0.003),
      p(lip, -0.002),
      p(lip - 0.006, 0.014 - 0.007 * taper),
      p(mix(lip, chin, 0.32), mask + 0.008),
      p(mix(lip, chin, 0.73), mask + 0.012),
      p(chin + 0.006, 0.012 - 0.007 * taper),
      p(chin, 0.003),
      p(chin - 0.009, 0.003),
      p(mix(chin, roof, 0.57), 0.025),
      p(roof + 0.005, 0.02),
      p(roof, 0.02),
      p(mix(roof, base, 0.108), 0.018 + 0.033 * open),
      p(mix(roof, base, 0.245), 0.014 + 0.105 * open),
      p(mix(roof, base, 0.716), 0.009 + 0.114 * open),
      p(mix(roof, base, 0.913), 0.006 + 0.02 * open),
      p(base, -0.006),
      [s * (x + 0.015 * taper), base - 0.017, z - 0.034],
      [s * (x + 0.021 * taper), 0.114, z - 0.041],
      [s * (x + 0.008 * taper), 0.097, z - 0.023],
      p(0.116, 0.314)
    ]
  })
  const band = closeEnds(m, skin[0], fine, rows, 17)
  band('paint', 0, 3)
  const lens = rows.slice(0, 13 * n + 1)
  band('trim', 3, 4, black, lens)
  band('glass', 4, 7, deep, lens)
  band('trim', 7, 8, carbon, lens)
  band('paint', 3, 8, carbon, rows.slice(13 * n))
  band('paint', 8, 12)
  band('weave', 12, 13, carbon, rows.slice(0, 7 * n + 1))
  band('trim', 13, 17, black, rows.slice(0, 7 * n + 1))
  band('paint', 12, 17, carbon, rows.slice(7 * n))
  band('weave', 17, 21)
  // Broad air blade under each headlamp. A narrow polished edge
  // continues into the cheek without crossing the brake slots.
  const vane = rows.slice(5 * n, 12 * n + 1).map(row => {
    const u = pinch(row[0][0] * s, 0.485, 0.876)
    const a = edge(row[3], row[8], 0.799 - 0.424 * u)
    const x = s * a[0]
    a[1] -= 0.026 * (1 - pinch(x, 0.624, 0.824))
    const p = (h, d) => [a[0], a[1] + h, a[2] + d]
    return [p(0.006, 0.094), p(0.006, 0.013), p(-0.003, 0.011), p(-0.016, 0.067)]
  })
  m.patch('trim', vane, carbon)
  m.patch('trim', vane.map(v => v.slice(1, 3).map(([x, y, z]) => [x, y, z - 0.001])), steel)
  if (fine) {
    // The three undercut fins inside each brake duct stand behind the
    // aerodynamic blade and descend towards the corner of the bumper.
    for (const v of [0.224, 0.447, 0.713]) {
      const slats = rows.slice(8 * n, 12 * n + 1).map((row, i) => {
        const a = edge(row[8], vane[i + 3 * n][1], v)
        const p = (h, d) => [a[0], a[1] + h, a[2] + d]
        return [p(-0.009, 0.071), p(-0.004, 0.029), p(0.001, 0.025), p(0.005, 0.065)]
      })
      m.patch('trim', slats, 0x343945)
    }
    const lip = rows.slice(0, 10 * n + 1)
    m.patch('trim', lip.map(row => [
      row[4], edge(row[4], row[5], 0.134)
    ]), steel)
    crest(m, s, 0.442, () => -2.359, -1)
  }
  cooler(m, s, fine)
  splitter(m, s, fine, rows, n)
  eyebrows(m, s, fine, skin)
  projectors(m, s, fine)
}

function cooler(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  // Two rows of alternating vanes in front of the cooling matrix.
  for (const [y, span] of [[0.211, 0.534], [0.28, 0.447]]) {
    const shelf = range(fine ? 10 : 4, 0, span).map(x => {
      const z = depth(x) + 0.074
      return [p(x, y - 0.009, z + 0.026), p(x, y, z), p(x, y + 0.005, z), p(x, y + 0.012, z + 0.034)]
    })
    m.patch('trim', shelf, deep)
  }
  if (!fine) return
  for (const x of range(6, 0.041, 0.492)) {
    const f = pinch(x, 0.32, 0.545)
    const h = 0.309 - 0.098 * f
    const vane = (y, dx, off) => {
      const z = depth(x) + off
      return [p(x + dx - 0.005, y, z + 0.064), p(x + dx, y, z),
        p(x + dx + 0.006, y, z), p(x + dx + 0.011, y, z + 0.051)]
    }
    const blade = [
      vane(0.157, -0.029, 0.044),
      vane(0.188, -0.022, 0.043),
      vane(h - 0.016, 0.02, 0.048),
      vane(h + 0.041, 0.028, 0.066)
    ]
    m.patch('trim', blade, black)
    m.patch('trim', blade.map(row => row.slice(1, 3).map(([x, y, z]) => [x, y, z - 0.001])), 0x494e5b)
  }

  // A spanning lower beam captures the outermost fins. Chamfer the
  // lip to pick up a thin highlight from the sky as the car turns.
  const sill = range(13, 0, 0.623).map(x => {
    const z = depth(x) + 0.022
    const y = 0.17 + 0.009 * x
    return [
      p(x, 0.125, z + 0.021),
      p(x, y - 0.008, z - 0.009),
      p(x, y, z),
      p(x, y - 0.003, z + 0.068)
    ]
  })
  m.patch('trim', sill, carbon)
  for (const [y, span] of [[0.197, 0.551], [0.23, 0.511], [0.249, 0.476], [0.303, 0.409]]) {
    const strip = range(8, 0, span).map(x => {
      const z = depth(x) + 0.099
      return [p(x, y - 0.003, z + 0.007), p(x, y, z), p(x, y + 0.002, z + 0.013)]
    })
    m.patch('trim', strip, 0x22242c)
  }
}

// Match the lip around both outer corners to the turn-in at the tyre.
function splitter(m, s, fine, rows, n) {
  const p = (x, y, z) => [s * x, y, z]
  const side = range(fine ? 17 : 8, -2.329, -1.823).map(z => {
    const t = pinch(z, -2.329, -1.823)
    const u = t * t * (3 - 2 * t)
    const w = profile(m.body, max(z, -2.315))[0]
    const flare = 0.031 * pinch(t, 0.528, 1) ** 4
    const end = rows.at(-1)
    const targets = [
      p(w - 0.102, 0.165 + flare, z),
      p(w - 0.043, 0.159 + flare, z),
      p(w + 0.009, 0.147 + flare, z),
      p(w + 0.002, 0.116 + flare, z),
      p(w - 0.078, 0.113 + flare, z)
    ]
    const lip = end.slice(17)
    return lip.map((point, i) => {
      const v = edge(point, targets[i], pinch(1.7 * t, 0, 1))
      v[2] = mix(point[2] + t * 0.389, z, u)
      return v
    })
  })
  m.patch('weave', side)
  m.patch('trim', side.map(r => [r[0], r[4]]), black)
  const cap = side.at(-1)
  m.patch('trim', [cap, cap.map(() => cap[0])], carbon)
  const trim = side.map(r =>
    [0.203, 0.579].map(t => {
      const point = edge(r[1], r[2], t)
      point[0] += s * 0.002
      return point
    })
  )
  m.patch('trim', trim, steel)
  const leading = rows.slice(5 * n).map(row =>
    [0.203, 0.579].map(t => {
      const [x, y, z] = edge(row[18], row[19], t)
      return [x, y, z - 0.002]
    })
  )
  m.patch('trim', leading, steel)
}

function projectors(m, s, fine) {
  const p = (x, y, d) => [s * x, y, depth(x) + d]
  const span = range(fine ? 24 : 7, 0.44, 0.874)
  const y = x => 0.48 + 0.047 * pinch(x, 0.42, 0.796) - 0.029 * pinch(x, 0.79, 0.874)
  const pack = span.map(x => {
    const h = 0.007 + 0.037 * sin(PI * pinch(x, 0.44, 0.874)) ** 0.397
    return [p(x, y(x) - h, 0.081), p(x, y(x) - h, 0.017),
      p(x, y(x) + h, 0.018), p(x, y(x) + h, 0.08)]
  })
  m.patch('glass', pack)
  if (fine) {
    for (const x of range(3, 0.541, 0.785)) {
      const round = t => Math.sign(t) * Math.abs(t) ** 0.651
      const cup = (q, r, d) => {
        const u = x + 0.032 * r * round(cos(q))
        return p(u, y(u) + 0.022 * r * round(sin(q)), d)
      }
      const angles = range(18, 0, tau)
      m.patch('trim', angles.map(t => [
        cup(t, 1.186, 0.023), cup(t, 1.105, 0.007), cup(t, 1.018, 0.004), cup(t, 0.891, 0.015)
      ]), steel)
      m.patch('trim', angles.map(t => [cup(t, 1.071, 0.004), cup(t, 1.002, 0.003)]), 0x91a1b2)
      m.patch('glass', angles.map(t => [cup(t, 0.912, 0.015), cup(t, 0.694, 0.01), cup(t, 0, 0.005)]))
      m.patch('light', angles.map(t => [cup(t, 0.47, 0.006), cup(t, 0, 0.001)]))
    }
    // Low-iron headlamp glass transmits more of the projector than
    // the tinted panoramic roof, in the same transparent batch.
    const tint = m.batches.get('canopy').colors
    const start = tint.length
    m.patch('canopy', span.map(x => {
      const h = 0.006 + 0.035 * sin(PI * pinch(x, 0.44, 0.874)) ** 0.446
      return [p(x, y(x) - h, -0.001), p(x, y(x), -0.009), p(x, y(x) + h, -0.003)]
    }))
    for (let i = start + 3; i < tint.length; i += 4) tint[i] = 0.218
  } else {
    m.patch('light', span.slice(2, -1).map(x => [p(x, y(x) - 0.01, 0.003), p(x, y(x) + 0.01, 0.003)]))
  }
}

// Two bent daylight guides pass through the fender. Remove the cells
// beneath them and bridge the new pressing back to the exact perimeter.
// A common width coordinate lets both slots turn sharply towards the
// wheel while keeping a continuous ribbon of paint between them.
function eyebrows(m, s, fine, skin) {
  const paint = m.batches.get('paint')
  const { offset, width } = paint.lofts.find(l => l.deck === s)
  const deck = deckRail(skin[0], fine)
  const col = n => deck.findIndex(v => Math.abs(skin[0].arc[n][0] - v[0]) < 0.00001)
  const left = col(1),
    right = col(10),
    end = skin.findIndex(row => row.z >= -1.66)
  const faces = paint.faces
  let next = 0
  for (let j = 0; j < faces.length; j += 3) {
    const i = faces[j] - offset
    if (i >= 0 && i < width * end && i % width >= left && i % width < right) continue
    faces[next++] = faces[j]
    faces[next++] = faces[j + 1]
    faces[next++] = faces[j + 2]
  }
  faces.length = next

  // Normalised width, then the leading and trailing lamp centres and
  // half-lengths. Outside their own apertures the two lips meet exactly.
  const sweep = [
    [0.342, -2.265, 0, -2.113, 0],
    [0.393, -2.265, 0, -2.113, 0],
    [0.459, -2.256, 0.018, -2.113, 0],
    [0.555, -2.245, 0.031, -2.093, 0.026],
    [0.662, -2.224, 0.043, -2.071, 0.041],
    [0.744, -2.201, 0.051, -2.05, 0.047],
    [0.788, -2.182, 0.056, -2.034, 0.048],
    [0.822, -2.156, 0.059, -2.008, 0.05],
    [0.849, -2.103, 0.057, -1.96, 0.051],
    [0.876, -2.046, 0.045, -1.895, 0.037],
    [0.898, -1.997, 0.026, -1.834, 0],
    [0.917, -1.939, 0, -1.812, 0],
    [0.94, -1.89, 0, -1.796, 0]
  ]
  const ribs = loft(sweep, fine ? 2 : 1).map(([u, z1, w1, z2, w2]) => {
    const p = (z, d = 0) => {
      const [w] = profile(m.body, z)
      const point = hoodPoint(m, s, w * u, z, fine)
      point[1] += d
      return point
    }
    const slot = (z, span) => {
      const length = max(0, span)
      const lift = pinch(length, 0, 0.014)
      return {
        begin: z - length,
        finish: z + length,
        lift,
        at: (t, d) => p(z + t * length, d * lift)
      }
    }
    return { p, a: slot(z1, w1), b: slot(z2, w2) }
  })
  const sheet = (n, bounds) => {
    const start = paint.points.length / 3
    const grid = ribs.map(({ p, a, b }) => {
      const [z, q, h, k] = bounds(a, b)
      return range(n).map(t => p(mix(z, q, t), 0.002 * (h * (1 - t) ** 5 + k * t ** 5)))
    })
    m.patch('paint', grid, carbon, true)
    const id = (i, j) => start + i * (n + 1) + j
    return {
      front: grid.map((_, i) => id(i, 0)),
      back: grid.map((_, i) => id(i, n)),
      side: i => grid[i].map((_, j) => id(i, j))
    }
  }
  const nose = sheet(fine ? 5 : 2, a => [-2.303, a.begin, 0, a.lift])
  const centre = sheet(fine ? 3 : 2, (a, b) => [a.finish, b.begin, a.lift, b.lift])
  const tail = sheet(fine ? 6 : 3, (a, b) => [b.finish, -1.692, b.lift, 0])
  const join = (source, dest, key) => {
    const point = i => paint.points.slice(3 * i, 3 * i + 3)
    const base = m.bridge(source.map(point), dest.map(point), key)
    source.forEach((i, j) => m.stitch(i, base + j))
    dest.forEach((i, j) => m.stitch(i, base + source.length + j))
  }
  const rail = j => deck.slice(left, right + 1).map((_, k) => offset + j * width + left + k)
  join(rail(0), nose.front)
  join(rail(end), tail.back)
  for (const [idx, column] of [[0, left], [ribs.length - 1, right]]) {
    const side = skin.slice(0, end + 1).map((_, i) => offset + i * width + column)
    const edge = nose.side(idx).concat(centre.side(idx).slice(1), tail.side(idx).slice(1))
    join(side, edge, p => p[2])
  }
  for (const [name, first, last, before, after] of [
    ['a', 1, 11, nose.back, centre.front],
    ['b', 2, 10, centre.back, tail.front]
  ]) {
    const n = fine ? 2 : 1
    const lit = ribs.slice(first * n, last * n + 1).map(row => row[name])
    for (let i = 0; i < ribs.length; i++) if (!ribs[i][name].lift) m.stitch(before[i], after[i])
    const strip = (kind, col, ...layers) =>
      m.patch(kind, lit.map(r => layers.map(([t, d]) => r.at(t, d))), col)
    // Rolled shoulders, smoked cavity and a stepped white guide.
    if (fine) {
      strip('paint', carbon, [-1, 0.002], [-0.964, 0.001], [-0.9, -0.005])
      strip('paint', carbon, [0.9, -0.005], [0.964, 0.001], [1, 0.002])
      strip('trim', black, [-0.9, -0.005], [-0.799, -0.022], [0.831, -0.023], [0.9, -0.005])
      strip('glass', carbon, [-0.819, -0.008], [-0.516, -0.014], [0.698, -0.016], [0.821, -0.008])
    } else {
      strip('glass', carbon, [-1, 0.002], [-0.733, -0.015], [0.776, -0.015], [1, 0.002])
    }
    strip('light', carbon, [-0.588, 0.006], [-0.281, 0.007], [0.031, 0.005])
    if (!fine) continue
    strip('trim', 0x8292a0, [0.591, -0.009], [0.752, -0.01])
    for (let j = 2; j < lit.length - 2; j++) {
      const tooth = t => {
        const a = lit[j].at(t, -0.011), b = lit[j + 1].at(t, -0.011)
        return [a, edge(a, b, 0.624)]
      }
      m.patch('trim', [tooth(0.042), tooth(0.441)], steel)
    }
    const tint = m.batches.get('canopy').colors
    const start = tint.length
    strip('canopy', carbon, [-0.941, 0.001], [-0.493, 0.014], [0.317, 0.013], [0.939, 0.001])
    for (let i = start + 3; i < tint.length; i += 4) tint[i] = 0.179
  }

  // The stamping curves into the back of the two cut-outs.
  const line = range(fine ? 19 : 8, 0, 1).map(t => {
    const z = -2.269 + 1.122 * t
    const x = 0.329 + 0.294 * t ** 0.76
    return [x, x + 0.006].map(u => {
      const p = hoodPoint(m, s, u, z, fine)
      p[1] += 0.004
      return p
    })
  })
  m.patch('trim', line, deep)
}
