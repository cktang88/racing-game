import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('garage and course GGX atlases retain six 256px faces and lossless mips', () => {
  for (const id of ['garage', 'lido', 'caldera', 'nami']) {
    const atlas = readFileSync(new URL('../public/light/' + id + '.webp', import.meta.url))
    assert.equal(atlas.toString('ascii', 8, 16), 'WEBPVP8L', id)
    assert.equal(atlas.readUInt32LE(4) + 8, atlas.length, id)
    // A VP8L header packs width - 1 and height - 1 into adjacent 14-bit fields.
    const dimensions = atlas.readUInt32LE(21)
    assert.equal((dimensions & 0x3fff) + 1, 6 * 256, id)
    assert.equal(((dimensions >>> 14) & 0x3fff) + 1, 2 * 256, id)
  }
})
