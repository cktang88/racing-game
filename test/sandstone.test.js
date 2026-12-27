import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { Batch } from '../client/caldera-batch.js'

test('a split sandstone cap keeps its own grain without separating under displacement', () => {
  const rock = new Batch()
  const a = rock.vertex([0, 0, 0], 0xffffff, 1, 0, 2.91)
  const b = rock.vertex([1, 0, 0], 0xffffff)
  const c = rock.vertex([0, -1, 0], 0xffffff)
  const d = rock.vertex([0, 0, 1], 0xffffff)
  // The last face of the wall repeats its starting vertex, then the
  // cap copies each end again with a horizontal texture projection.
  const seam = rock.repeat(a, 5, 2.91)
  const start = rock.repeat(a, 0.23, 0.6)
  const end = rock.repeat(seam, 0.23, 0.6)
  rock.triangle(a, b, c)
  rock.triangle(seam, c, d)
  rock.triangle(start, d, b)
  const e = rock.vertex([1, 0, -1], 0xffffff)
  rock.triangle(end, b, e)
  const material = new T.MeshStandardMaterial({ displacementMap: new T.Texture() })
  const { geometry } = rock.build(new T.Group(), material, 'rock', false)
  const { normal, uv, uv1 } = geometry.attributes
  const direction = i => new T.Vector3().fromBufferAttribute(normal, i)
  assert.notEqual(uv.getX(a), uv.getX(start))
  assert.equal(material.displacementMap.channel, 1)
  for (const i of [seam, start, end]) {
    assert.ok(direction(i).distanceTo(direction(a)) < 1e-6)
    assert.ok(Math.abs(direction(i).length() - 1) < 1e-6)
    assert.equal(uv1.getX(i), uv.getX(a))
    assert.equal(uv1.getY(i), uv.getY(a))
  }
})
