import * as T from 'three'

// Machined to the same 72-unit cap height and 18° rake as the race wordmark.
// The counters are real holes. Neither the browser's typefaces nor texture
// filtering change the shape of a letter at an oblique angle.
const lettering = {
  A: [
    [0, 72, 0, 13, 13, 0, 48, 0, 61, 13, 61, 72, 42, 72, 42, 55, 19, 55, 19, 72],
    [19, 39, 42, 39, 42, 19, 39, 16, 22, 16, 19, 19]
  ],
  F: [[0, 0, 55, 0, 55, 16, 20, 16, 20, 30, 51, 30, 51, 46, 20, 46, 20, 72, 0, 72]],
  H: [[0, 0, 20, 0, 20, 28, 42, 28, 42, 0, 62, 0, 62, 72, 42, 72, 42, 44, 20, 44, 20, 72, 0, 72]],
  N: [[0, 0, 20, 0, 45, 39, 45, 0, 63, 0, 63, 72, 43, 72, 18, 33, 18, 72, 0, 72]],
  P: [
    [0, 0, 49, 0, 60, 11, 60, 36, 49, 47, 20, 47, 20, 72, 0, 72],
    [20, 16, 20, 31, 38, 31, 41, 28, 41, 19, 38, 16]
  ],
  S: [
    [
      11, 0, 58, 0, 58, 16, 22, 16, 19, 19, 19, 25, 22, 28, 49, 28, 60, 39, 60, 61, 49, 72, 1, 72, 1, 56, 38,
      56, 41, 53, 41, 47, 38, 44, 11, 44, 0, 33, 0, 11
    ]
  ],
  2: [
    [
      0, 0, 47, 0, 58, 11, 58, 33, 48, 43, 20, 47, 17, 50, 17, 56, 58, 56, 58, 72, 0, 72, 0, 42, 10, 32, 37,
      28, 40, 25, 40, 19, 37, 16, 0, 16
    ]
  ],
  3: [
    [
      1, 0, 48, 0, 59, 11, 59, 29, 52, 36, 59, 43, 59, 61, 48, 72, 1, 72, 1, 56, 38, 56, 41, 53, 41, 46, 38,
      43, 11, 43, 11, 29, 38, 29, 41, 26, 41, 19, 38, 16, 1, 16
    ]
  ],
  4: [
    [0, 0, 18, 0, 18, 36, 34, 36, 34, 0, 52, 0, 52, 36, 61, 36, 61, 52, 52, 52, 52, 72, 34, 72, 34, 52, 0, 52]
  ]
}

export function crossingNumber(ticks, car, length, laps) {
  if (ticks == null || ticks < 240 || !car || !Number.isFinite(car.s)) return 0
  // Keep the same cue on approach and through the line. Turn the sign over
  // halfway round, where it is out of sight, including on a replay seek.
  const crossing = T.MathUtils.clamp(Math.round(car.s / length), 0, laps)
  // The shared gantry already contains the finish page at its last index.
  return car.oneLap && crossing ? laps : crossing
}

export function lapLegend(n, laps) {
  return n === laps ? 'FINISH' : n === laps - 1 ? 'FINAL LAP' : 'LAP ' + String(n + 1).padStart(2, '0')
}

export function timingBoard(owner, panel, letters, cool, laps) {
  const glyphs = { ...lettering, I: letters[6], L: letters[5], 0: letters[4] }
  const white = new T.Color(0xf8ffff).multiplyScalar(1.84)
  const gold = new T.Color(0xffaa0b).multiplyScalar(2.25)
  const accent = new T.Color(cool).multiplyScalar(1.53)
  // All pages share one buffer. Selecting a range costs no font layout,
  // canvas update or new material at racing speed.
  const pages = [null]
  for (let n = 1; n <= laps; n++) {
    const start = panel.count
    const flag = n === laps,
      last = n === laps - 1
    const message = lapLegend(n, laps)
    const line = []
    let advance = 0,
      tint = last ? gold : white
    for (const key of message) {
      if (key === ' ') {
        advance += 24
        tint = last ? white : accent
        continue
      }
      const glyph = glyphs[key]
      line.push([advance, glyph, tint])
      advance += 7 + Math.max(...glyph[0].filter((_, i) => !(i % 2)))
    }
    const width = advance - 7
    const sx = Math.min(0.0205, (flag ? 6.48 : 8.98) / width)
    for (const [x, letter, ink] of line) {
      const shape = letter.map(ring => {
        const out = []
        for (let i = 0; i < ring.length; i += 2) {
          const y = (36 - ring[i + 1]) * 0.0175
          out.push(new T.Vector2((x + ring[i] - width / 2) * sx + y * 0.325, 6.5 + y))
        }
        return out
      })
      panel.plate(shape, 1.31, 0.205, ink, 0x53657b)
    }
    if (flag) {
      for (const side of [-1, 1])
        for (let r = 0; r < 4; r++)
          for (let j = r % 2; j < 4; j += 2) {
            const square = [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1]
            ].map(([a, b]) => {
              const y = (r - 2 + b) * 0.309
              return [side * (3.47 + (j + a) * 0.31) + y * 0.325, 6.5 + y]
            })
            panel.panel(square, 1.31, 0.18, white, 0x526b78)
          }
    }
    pages.push([start, panel.count - start, message])
  }
  return pageSelector(panel.assemble(owner, 'Lap indicator', true), pages)
}

export function pageSelector(display, pages) {
  display.visible = false
  return crossing => {
    display.visible = crossing > 0
    if (crossing) {
      const [first, count, legend] = pages[crossing]
      display.geometry.setDrawRange(first, count)
      display.userData.legend = legend
    }
  }
}
