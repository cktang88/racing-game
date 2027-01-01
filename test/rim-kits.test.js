import test from 'node:test'
import assert from 'node:assert/strict'
import { Triangle, Vector3 } from 'three'
import { radius, range, tau } from '../client/car-curves.js'
import { forge, projectRim, rotor } from '../client/car-rims.js'
import { WHEELS } from '../shared/styles.js'

const kits = Object.keys(WHEELS).filter(id => id !== 'factory')

// Probe openings well inside the common tyre and hub. Compare actual
// projected metal, independent of material, vertex ordering or finish.
const samples = [0.111, 0.156, 0.198, 0.228, 0.252].flatMap(r =>
  range(72, 0, tau)
    .slice(1)
    .map(a => new Vector3(r * Math.sin(a), r * Math.cos(a)))
)

function inspect(style, level) {
  const mask = new Uint8Array(samples.length)
  let triangles = 0,
    painted = 0
  const project = (r, a, x) => {
    if (level === 'fan') {
      assert.ok(r <= 0.345 && x >= 1.132 && x <= 1.219, style + ' leaves the inlet')
    } else {
      assert.ok(r < 0.294 && x <= 0.0131, style + ' crosses the sidewall')
      if (r > 0.15 && r < 0.26) assert.ok(x >= -0.0271, style + ' clips the brake')
    }
    return new Vector3(r * Math.sin(a), r * Math.cos(a))
  }
  const triangle = (a, b, c) => {
    triangles++
    if (level === 'small') return
    for (let i = 0; i < samples.length; i++) {
      if (!mask[i] && Triangle.containsPoint(samples[i], a, b, c)) mask[i] = 1
    }
  }
  const surface = (rows, colour, tone) => {
    if (tone) painted++
    for (let i = 1; i < rows.length; i++)
      for (let j = 1; j < rows[i].length; j++) {
        triangle(rows[i - 1][j - 1], rows[i - 1][j], rows[i][j])
        triangle(rows[i - 1][j - 1], rows[i][j], rows[i][j - 1])
      }
  }
  const mesh = { rim: surface, patch: (_, rows) => surface(rows) }
  if (level === 'fan') rotor(mesh, project, style, true)
  else if (level === 'small') projectRim(mesh, (q, a, x) => project(q * radius, a, x), style, level)
  else {
    const turn = (profile, colour, n, _, tone) =>
      surface(
        range(n, 0, tau).map(a => profile.map(([x, r]) => project(r, a, x))),
        colour,
        tone
      )
    forge(mesh, (x, r, a) => project(r, a, x), style, turn)
  }
  assert.ok(painted > 0, style + ' loses its paint at ' + level)
  return { mask, triangles }
}

for (const level of ['wheel', 'fan']) {
  test('each ' + level + ' kit has distinct openings and fits the original mounting envelope', () => {
    const shapes = new Map()
    for (const style of kits) {
      const { mask } = inspect(style, level)
      for (const [other, previous] of shapes) {
        const differences = mask.reduce((n, value, i) => n + (value !== previous[i]), 0)
        assert.ok(differences > samples.length * 0.06, style + ' resembles ' + other)
      }
      shapes.set(style, mask)
    }
  })
}

test('even a tiny disc keeps its colour within the two-triangles-per-spoke traffic budget', () => {
  for (const style of kits) assert.ok(inspect(style, 'small').triangles <= 64, style)
})

test('moon covers stay flush while exposed centre locks retain their metal under paint', () => {
  function hub(style, level) {
    const fixed = new Set()
    let painted = false
    const record = (rows, colour, tone) => {
      if (!rows.some(row => row.some(Boolean))) return
      if (tone) painted = true
      else fixed.add(colour)
    }
    const mesh = { rim: record, patch: (_, rows, colour) => record(rows, colour) }
    const inside = (r, x) => r < 0.045 && x >= 0
    if (level === 'full') {
      forge(
        mesh,
        (x, r) => inside(r, x),
        style,
        (rows, colour, n, uv, tone) => record([rows.map(([x, r]) => inside(r, x))], colour, tone)
      )
    } else projectRim(mesh, (q, a, x) => inside(q * radius, x), style, level)
    return { painted, fixed }
  }
  for (const level of ['full', 'near', 'far']) {
    assert.deepEqual(hub('moon', level), { painted: true, fixed: new Set() })
    assert.ok(hub('rally', level).fixed.has(0xd31a0e))
    assert.ok(hub('baja', level).fixed.has(0xe2ad4d))
    assert.ok(hub('clover', level).fixed.has(0xbbc6ce))
  }
})
