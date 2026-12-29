// node scripts/bake-spire-sky.mjs the_sky_is_on_fire_4k.hdr
// CC0 sunset radiance, cropped above the rooftops. Orient the seaward
// gap in the cloud deck to the road's downhill tangent.
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { SPIRE_SUN } from '../client/daylight.js'

const { data, width, height } = new HDRLoader().setDataType(FloatType)
  .parse(new Uint8Array(await readFile(process.argv[2])).buffer)
if (width !== 4096 || height !== 2048) throw Error('Use the 4k Radiance file')
const bearing = Math.atan2(SPIRE_SUN[0], -SPIRE_SUN[2])
const rotate = Math.round(2650 - 4096 * (0.25 + bearing / (2 * Math.PI)))
const clamp = t => Math.max(0, Math.min(1, t))
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const color = Buffer.alloc(4096 * 1024 * 3)
for (let i = 0; i < 1024; i++) {
  const horizon = i / 1024
  for (let j = 0; j < width; j++) {
    const x = (j + rotate + width) % width
    // The open horizon lies between the last roofs and the quay lamp.
    // Blend two level crops. Varying the vertical scale with azimuth
    // pinched the clouds into a V at the right edge of the descent.
    const sea = ease((x - 1920) / 334) * ease((3520 - x) / 390)
    const landward = (Math.floor(i * 0.65) * width + x) * 4
    const seaward = (Math.floor(i * 0.992) * width + x) * 4
    const bearingGap = Math.abs(x - 2650)
    const glare = Math.max(0, 1 - Math.min(bearingGap, width - bearingGap) / 1800)
    for (let c = 0; c < 3; c++) {
      const gain = [0.55, 0.5, 0.54][c] * (0.48 + 0.52 * horizon)
      const light = data[landward + c] * (1 - sea) + data[seaward + c] * sea
      const linear = Math.max(0, light - 0.26) * gain
      const mist = ease((horizon - 0.86) / 0.14) * (1 - sea * 0.71)
      const raw = linear / (linear + 0.95)
      const haze = [0.53 + 0.42 * glare, 0.35 + 0.05 * glare, 0.32][c]
      color[(i * width + j) * 3 + c] = 255 * Math.pow(raw * (1 - mist) + haze * mist, 1 / 2.2)
    }
  }
}
function bake(file, ...args) {
  execFileSync('convert', ['-size', '4096x1024', '-depth', '8', 'rgb:-', ...args, '-quality', '91', 'public/' + file + '.webp'], { input: color })
}
bake('spire/sunset')
bake('light/spire-horizon', '-resize', '2048x512')
bake('light/spire-sky', '-resize', '1024x256', '-background', '#554139', '-gravity', 'North', '-extent', '1024x512')
