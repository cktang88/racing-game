import * as T from 'three'
import { HALF_WIDTH } from '../shared/track.js'
import { clamp, randomSource } from './lido-batch.js'
import { cloudSheet } from './caldera-clouds.js'
import { courseTextures } from './textures.js'
import { arc, fallingStone } from './stone-flight.js'
import { cues, slideBeats } from './course-cues.js'
import { finishBuild } from './build-steps.js'

const { min, max, sin, cos, sqrt, abs } = Math
const station = cues.spire.find(c => c[0] === 'slide')[2]
const slabs = 16,
  lite = 78,
  full = 186
const spalls = compact => (compact ? 6 : 18)

// Measure the rock face, the ditch and the final seat while the temporary
// soil index is still available. Do not retain that index with the show.
export function* slideSteps(track, soil, software) {
  const rand = randomSource(812)
  const rake = randomSource(593)
  const falls = []
  function point(s, x, lift) {
    const p = track.sample(s, x)
    // A standalone show preview can be built without any scenery.
    const h = soil ? soil(p.x, p.z) : p.y + max(-1, (x - 18) * 3.3)
    return new T.Vector3(p.x, h + lift, p.z)
  }
  function split(offset, ledge, foot, radius, start, impact) {
    const s = station + offset
    const height = radius * (0.54 + 0.43 * rand())
    const width = radius * (0.69 + 0.47 * rand())
    const dz = rand() * 2 - 1
    const release = point(s, ledge, 0)
    const hit = point(s + dz * 2.4, foot, 0.81 * height)
    const stop = impact ? HALF_WIDTH + 0.48 + 1.51 * radius : 11.2 + radius
    const seat = point(s + dz * 3.5, max(stop, foot - 0.9 - rand()), 0.88 * height)
    const duration = sqrt((2 * (release.y - hit.y)) / 9.81)
    const strike = impact ?? start + duration
    const bounce = duration * (0.26 + 0.18 * rand())
    const spin = ((rand() < 0.5 ? -1 : 1) * (2.4 + 4.1 * rand())) / (0.57 + radius)
    const shade = 0.54 + 0.78 * rand()
    const color = new T.Color(0x9fa5a7).multiplyScalar(shade)
    const { heading, y } = track.sample(s)
    // The largest impacts fan chips out from the actual point of
    // contact. Only the fine, wind-borne dust passes over the barrier.
    const spray = []
    if (impact) {
      for (let i = 0; i < spalls(software); i++) {
        const size = 0.044 + 0.102 * rake()
        const end = point(s + 11 * rake() - 5.5, 9.8 + 3.7 * rake(), size * 0.69)
        spray.push({ size, end, duration: 0.65 + 0.81 * rake(), spin: 11 * rake() + 7 })
      }
    }
    falls.push({
      spray,
      foot,
      grade: y,
      release,
      hit,
      seat,
      radius,
      height,
      width,
      start,
      strike,
      bounce,
      spin,
      color,
      yaw: rand() * 6.28,
      along: sin(heading),
      across: cos(heading)
    })
  }

  // The fracture travels up and along the seam. Low stones arrive
  // first, followed by the main slab, then the broken lip above it.
  split(-6, 20.9, 12.06, 1.06, slideBeats[0], slideBeats[2])
  split(0, 22.5, 12.45, 1.87, 0.12, slideBeats[3])
  split(7.6, 23.2, 13.08, 1.46, 0.31, slideBeats[4])
  split(12.8, 23.8, 13.88, 1.22, slideBeats[1], slideBeats[5])
  for (let i = falls.length; i < (software ? lite : full); i++) {
    if (i % 16 === 0) yield
    const offset = 27 * rand() - 11
    const ledge = 20.1 + 4.7 * rand()
    const radius = i < slabs ? 0.41 + 0.56 * rand() : 0.065 + 0.34 * rand() ** 2
    const onset = 0.025 * abs(offset + 4) + 0.6 * rand()
    split(offset, ledge, 12.7 + 3.5 * rand(), radius, onset)
  }
  return falls
}

export function rockslide(group, track, software) {
  const faces = group.getObjectByName('Spire · north face')
  const material = faces?.material || new T.MeshStandardMaterial({ vertexColors: true })
  const atlas = faces && courseTextures(group).load('/caldera/dust.webp')
  if (atlas) atlas.colorSpace = T.SRGBColorSpace
  const clouds = cloudSheet(
    group,
    'Spire · rock dust',
    144,
    new T.MeshBasicMaterial({
      map: atlas || null,
      transparent: true,
      depthWrite: false,
      vertexColors: true
    })
  )
  const falls =
    group.userData.spireSlide || finishBuild(slideSteps(track, group.userData.spireSoil, software))
  const stones = fallingStone(
    group,
    'Spire · rockfall',
    material,
    slabs,
    falls.length - slabs + 4 * spalls(software)
  )
  const { pose } = stones
  const site = track.sample(station)

  function dust(rock, layer, time, impact) {
    if (time <= 0 || time >= 2.9) return
    const p = impact ? rock.hit : rock.release
    const fade = clamp(time * 7) * clamp((2.9 - time) * 0.6)
    const a = rock.yaw + layer * 2.4
    const f = time / (0.45 + time)
    const drift = f * (1.7 + 3.4 * sin(a)) + 0.6 * time
    const spread = impact ? f * (2.3 + 1.7 * cos(a)) : f * (1.8 + cos(a))
    const w = (0.58 + rock.radius) * (0.56 + 2.3 * f + 0.72 * time)
    const h = w * (impact ? 0.62 : 0.92)
    const k = 0.32 + 0.14 * sin(2 * a) + 0.12 * f
    clouds.puff(
      layer,
      p.x - spread * rock.across + drift * rock.along,
      p.y + (impact ? h * 0.43 : -1.8 * f * time) + f * sin(a),
      p.z - spread * rock.along - drift * rock.across,
      w,
      h,
      a + sin(a) * time * 0.36,
      k,
      k * 0.59,
      k * 0.35,
      fade * (impact ? 0.56 : 0.31)
    )
    if (!impact || !rock.spray.length) return
    const reach = ((rock.foot - 5.7 + 2.6 * sin(a)) * time) / (0.28 + time)
    const wake = (1.3 + 2.1 * cos(a)) * f + 2.7 * time
    clouds.puff(
      layer + 1,
      p.x - reach * rock.across - wake * rock.along,
      p.y + (rock.grade + 1.2 + 0.57 * sin(a) - p.y) * clamp(2.7 * time),
      p.z - reach * rock.along + wake * rock.across,
      0.56 * w,
      0.29 * w,
      0.19 * sin(a + time),
      k * 1.2,
      k * 0.79,
      k * 0.52,
      fade * 0.24
    )
  }

  return (kind, _s, _side, age, camera, scale) => {
    stones.reset()
    clouds.mesh.visible = false
    if (kind !== 'slide' || !camera || camera.position.distanceToSquared(site) > 270 ** 2) return
    const compact = software || scale < 0.8
    const n = compact ? lite : full
    const fade = clamp((5 - age) * 2)
    clouds.begin(camera)
    for (let i = 0; i < n; i++) {
      const rock = falls[i]
      const { release, hit, seat, height, width, radius, start, strike, bounce, spin, yaw } = rock
      const t = age - start
      if (t < 0) continue
      const since = age - strike
      const rest = min(0, since - bounce)
      if (since < 0) arc(pose.position, release, hit, t, strike - start)
      else arc(pose.position, hit, seat, min(since, bounce), bounce)
      const tilt = spin * (min(since, 0) + 0.36 * (rest - min(since, 0)))
      pose.rotation.set(tilt * 0.68, yaw + tilt * 0.42, tilt, 'YXZ')
      pose.scale.set(width, height, radius).multiplyScalar(fade * clamp(t * 8))
      stones.add(i < slabs, rock.color)
      if (i >= slabs) continue
      if (since > 0 && rock.spray.length) {
        for (let j = 0; j < spalls(compact); j++) {
          const chip = rock.spray[j]
          if (since >= chip.duration) continue
          arc(pose.position, hit, chip.end, since, chip.duration)
          const spin = chip.spin * since
          pose.rotation.set(spin, spin * 0.81, yaw)
          pose.scale.set(1, 0.66, 1.49).multiplyScalar(chip.size * clamp((chip.duration - since) * 5))
          stones.add(false, rock.color)
        }
      }
      for (let j = 0; j < (compact ? 2 : 4); j++) {
        dust(rock, j, t - 0.071 * j, false)
        dust(rock, j, since - 0.043 * j, true)
      }
    }
    stones.finish()
    clouds.finish()
  }
}
