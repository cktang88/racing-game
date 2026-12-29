// node scripts/bake-armour.mjs path/to/cc0-inputs
// Supply AmbientCG's Metal009, Metal015 and Leather004 1K-JPG archives
// as Metal009.zip etc., and Poly Haven's rough_linen-{diff,nor_gl,arm}.jpg.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const src = process.argv[2]
if (!src) throw Error('Expected the directory of CC0 costume scans')
const size = 256
function read(material, channel) {
  const input =
    material === 'rough_linen'
      ? readFileSync(join(src, material + '-' + channel + '.jpg'))
      : execFileSync('unzip', ['-p', join(src, material + '.zip'), '*_' + channel + '.jpg'], {
          maxBuffer: 4 << 20
        })
  return execFileSync('convert', ['jpeg:-', '-resize', size + 'x' + size + '!', '-depth', '8', 'rgb:-'], {
    input
  })
}
function scan(id) {
  const linen = id === 'rough_linen'
  const colour = read(id, linen ? 'diff' : 'Color')
  const relief = read(id, linen ? 'nor_gl' : 'NormalGL')
  const gloss = read(id, linen ? 'arm' : 'Roughness')
  const grey = i => 0.25 * colour[i] + 0.6 * colour[i + 1] + 0.15 * colour[i + 2]
  let mean = 0
  for (let i = 0; i < colour.length; i += 3) mean += grey(i) / (size * size)
  return k => {
    const i = 3 * k
    return [grey(i) - mean, relief[i] - 128, relief[i + 1] - 128, gloss[i + 1]]
  }
}

const steel = scan('Metal009'),
  wear = scan('Metal015'),
  hide = scan('Leather004'),
  linen = scan('rough_linen')
const width = size * 2
const maps = [0, 1, 2].map(() => new Uint8ClampedArray(width * width * 3))
function pixel(k, x, y, value, dx, dy, roughness, metalness) {
  const j = 3 * (x * size + (k % size) + (y * size + Math.floor(k / size)) * width)
  maps[0].set([value, value, value], j)
  const unit = 127 / Math.hypot(dx, dy, 127)
  maps[1].set([128 + dx * unit, 128 + dy * unit, 128 + 127 * unit], j)
  maps[2].set([255, roughness, metalness], j)
}
for (let k = 0; k < size * size; k++) {
  // Row 0 sits at the top of the images. Keep the response of the worn
  // steel below a mirror, and use low-frequency tarnish under the brushing.
  const [s, nx, ny, r] = steel(k)
  const [w, vx, vy, g] = wear(k)
  const patina = Math.max(0, 2 - w)
  pixel(
    k,
    0,
    0,
    233 + 2 * s + w * 1.6,
    2 * nx + vx,
    2 * ny + vy,
    79 + 0.35 * (r - 117) + 0.58 * (g - 124) + patina,
    193 - patina
  )
  const [l, lx, ly, lr] = linen(k)
  pixel(k, 1, 0, 229 + 2.2 * l, 0.69 * lx, 0.69 * ly, 183 + 0.26 * lr, 0)
  const [h, hx, hy, hr] = hide(k)
  pixel(k, 0, 1, 226 + 3 * h + w * 0.75, 1.11 * hx, 1.11 * hy, 94 + 0.41 * hr, 0)
  pixel(k, 1, 1, 230, 0, 0, 207, 0)
}
for (const [i, name] of ['dye', 'relief', 'orm'].entries())
  execFileSync(
    'convert',
    [
      '-size',
      width + 'x' + width,
      '-depth',
      '8',
      'rgb:-',
      '-strip',
      '-quality',
      i === 1 ? '87' : '83',
      'public/people/armour-' + name + '.webp'
    ],
    { input: maps[i] }
  )
