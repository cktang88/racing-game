import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { NAMI_LENS } from '../client/nami-horizon.js'
import { shoreline } from '../scripts/nami-shore.mjs'
import { TRACKS } from '../shared/track.js'

const { radius, centerZ, water, buildings, sky, headroom, guard } = NAMI_LENS
const asset = name => readFileSync(new URL('../public/' + name, import.meta.url))

test('Nami streams an RGBA sky atlas and a separate full-sphere lighting map', () => {
  const starter = JSON.parse(asset('first/nami.json'))
  const visible = asset('nami.webp')
  const first = Buffer.from(starter['/nami.webp'], 'base64')
  const tinyHeight = first.readUIntLE(27, 3) + 1
  assert.equal(first.toString('ascii', 12, 16), 'VP8X')
  assert.ok(guard * tinyHeight >= 2 * (water + buildings + sky), 'reserve two starter texels')
  assert.equal(visible.toString('ascii', 12, 16), 'VP8X')
  assert.ok(visible[20] & 16, 'The foreground cutout needs alpha')
  assert.equal(visible.readUIntLE(24, 3) + 1, 4096)
  assert.equal(visible.readUIntLE(27, 3) + 1, water + buildings + sky)
  const env = asset('light/nami-sky.webp')
  assert.ok(starter['/light/nami-sky.webp'])
  assert.equal(env.toString('ascii', 12, 16), 'VP8 ')
  assert.equal(env.readUInt16LE(26), 1024)
  assert.equal(env.readUInt16LE(28), 512)
})

test('the near and far shores differ and the bridge leads into a low opening', () => {
  const w = 4096
  const rgb = shoreline(w, buildings)
  assert.ok(
    !rgb.subarray(w * (buildings - guard - 1) * 3).some(Boolean),
    'leave room above every tower for the atlas guard'
  )
  function top(heading, margin = 0.4) {
    const origin = w * (heading / 360 + 0.25)
    const half = (w * margin) / 360
    for (let y = buildings - 1; y >= 0; y--)
      for (let x = Math.round(origin - half); x <= Math.round(origin + half); x++) {
        if (rgb[(y * w + ((x + w) % w)) * 3 + 2]) return (y * headroom) / buildings
      }
    return 0
  }
  assert.ok(top(96.3) > 410, 'the lantern must be visible from the river')
  assert.ok(top(139, 2) > 225, 'the hotel must clear the blocks behind it')
  assert.ok(top(-83.7) < 145)
  assert.ok(top(-41, 2) < 145)
  assert.ok(top(115, 4) < 155, 'leave the centre of the bridge clear')
})

test('the shoreline stays outside every turn and both districts move apart on approach', () => {
  const track = TRACKS.nami
  function delta(s, bearing) {
    const p = track.sample(s)
    const a = (bearing * Math.PI) / 180
    return Math.atan2(radius * Math.sin(a) - p.x, radius * Math.cos(a) + p.z - centerZ)
  }
  for (let s = 0; s < track.length; s += 5) {
    const p = track.sample(s)
    assert.ok(Math.hypot(p.x, p.z - centerZ) + 350 < radius)
  }
  const width = s => delta(s, 139) - delta(s, 96.3)
  assert.ok(width(2210) - width(1945) > 0.08)
})
