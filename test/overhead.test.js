import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, ShaderLib } from 'three'
import { Batch } from '../client/caldera-batch.js'
import { spanWire, wireMaterial } from '../client/overhead.js'

test('wires follow the insulators at each end even across a change in grade', () => {
  const batch = new Batch()
  const points = [
    [41, 19, -87],
    [54, 21, -63],
    [70, 18, -52]
  ]
  spanWire(batch, ...points)
  spanWire(batch, points[1], points[2])
  const mat = wireMaterial()
  const { geometry: g } = batch.build(new Group(), mat, 'strand', false)
  const { position, uv } = g.attributes
  assert.equal(position.count, 36)
  assert.equal(g.index.count, 96)
  assert.ok(mat.transparent && mat.forceSinglePass && !mat.depthWrite)
  for (let i = 0; i < 2; i++) {
    const a = points[i],
      b = points[i + 1]
    for (let k = 0; k <= 8; k++) {
      const t = k / 8
      for (let side = 0; side < 2; side++) {
        const j = i * 18 + k * 2 + side
        assert.equal(uv.getY(j), t)
        assert.ok(uv.getX(j) * (2 * side - 1) > 0.67)
        assert.ok(Math.abs(position.getX(j) - ((1 - t) * a[0] + t * b[0])) < 1e-5)
        assert.ok(Math.abs(position.getZ(j) - ((1 - t) * a[2] + t * b[2])) < 1e-5)
        const y = position.getY(j) - uv.getX(j)
        assert.ok(Math.abs(y - ((1 - t) * a[1] + t * b[1] - 6 * t * (1 - t))) < 1e-5)
      }
    }
  }
  const shader = { ...ShaderLib.basic }
  mat.onBeforeCompile(shader)
  assert.match(shader.vertexShader, /rise = uv.x/)
  assert.match(shader.fragmentShader, /diffuseColor.a \*= integratedTent/)
})

test('subpixel opacity tracks wire width as the camera shifts', () => {
  // Integrate the triangular reconstruction filter across the core.
  // Neighbouring pixel weights partition the wire with no gaps at .5.
  function integrated(x) {
    const u = Math.min(1, Math.max(-1, x))
    return 0.5 + u * (1 - 0.5 * Math.abs(u))
  }
  for (const width of [0.11, 0.27, 0.3, 0.38, 0.5, 1, 1.25, 2.4]) {
    for (let i = -32; i <= 32; i++) {
      let sum = 0
      for (let px = -4; px <= 4; px++) {
        const offset = px + i / 64
        const alpha = integrated(offset + width / 2) - integrated(offset - width / 2)
        assert.ok(alpha >= 0 && alpha <= 1)
        sum += alpha
      }
      assert.ok(Math.abs(sum - width) < 1e-9)
    }
  }
})
