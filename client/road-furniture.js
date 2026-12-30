import { districtSetting, forkSetting, roadSetting } from './road-setting.js'
import { finishInlay } from './finish-inlay.js'
import { deckJointSteps } from './deck-joints.js'
import { finishBuild } from './build-steps.js'
import { courseKit } from './course-kit.js'
import * as T from 'three'
import { launcherSteps } from './launchers.js'
import { streetMarkings } from './street-paint.js'
import { bankStone, crashRail, railProfile, railing, trailTimber } from './barriers.js'
import { HALF_WIDTH } from '../shared/track.js'
import { gridSlots, shoulders, shoulderWidth } from '../shared/surfaces.js'
import { textureSteps } from './textures.js'
import { roadSections } from './ribbons.js'
import { junctionSteps, medianBand } from './median.js'
import { looseSurfaceSteps } from './loose-surface.js'
import { spillMaterial, stoneJoinSteps } from './stone-joins.js'
import { paving, pavingSteps } from './pavement.js'
import { shoulderBed, splitStreets } from './districts.js'
import { pool, standingWaterSteps } from './wet-surface.js'

function* grain(c, w, h, n, salt = 1) {
  let seed = 38228 * salt
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (let i = 0; i < n; i++) {
    if (i && i % 768 === 0) yield
    c.fillStyle = i % 2 ? '#eeebe42e' : '#221c2742'
    c.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 5)
  }
}
const lit = (map, roughness = 0.68, metalness = 0.05, emission = 0) =>
  new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness,
    metalness,
    emissiveMap: emission ? map : null,
    emissive: new T.Color().setScalar(emission)
  })
const flat = map => new T.MeshBasicMaterial({ map, side: T.DoubleSide })
function* foundation(track, loader, light) {
  if (track.id === 'vale') {
    // The lower lane looks directly at the side of each raised fork.
    // Its retaining wall and the castle share the same limestone scans.
    const tile = name => {
      const t = loader.load('/vale/' + name + '.webp')
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      return t
    }
    const map = tile('rubble')
    map.colorSpace = T.SRGBColorSpace
    const common = { name: 'Bellfort retaining wall', map, side: T.DoubleSide, color: 0xc1af96 }
    const wall = light
      ? new T.MeshLambertMaterial(common)
      : new T.MeshStandardMaterial({
          ...common,
          normalMap: tile('rubble-normal'),
          normalScale: new T.Vector2(0.82, 0.82),
          roughness: 0.94
        })
    wall.userData.wallScale = 0.216
    return wall
  }
  const wet = track.id === 'nami',
    desert = courseKit(track.id) === 'caldera'
  const wall = lit(
    yield* textureSteps(
      256,
      1024,
      function* (c, w, h) {
        c.fillStyle = desert ? '#745447' : wet ? '#333c4e' : '#aa9985'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#090e2666'
        c.fillRect(0, 0, 48, h)
        c.fillStyle = '#11142449'
        c.fillRect(w - 52, 0, 30, h)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = '#16141b80'
          c.fillRect(0, j * h * 0.25, w, 5)
          c.fillStyle = '#eef6ff47'
          c.fillRect(0, j * h * 0.25 + 5, w, 2)
          c.fillStyle = '#1313207f'
          for (let x = 36; x < 220; x += 50)
            for (let y = 35; y < 256; y += 80) {
              c.beginPath()
              c.arc(x, j * h * 0.25 + y, 3, 0, Math.PI * 2)
              c.fill()
            }
        }
        yield* grain(c, w, h, 11040)
      },
      'foundation-' + courseKit(track.id)
    ),
    0.89,
    0.01
  )
  wall.name = 'Quay retaining wall'
  return wall
}

export function buildDeck(track, strip, light, loader) {
  return finishBuild(buildDeckSteps(track, strip, light, loader))
}

export function* buildDeckSteps(track, strip, light, loader, timber = trailTimber(track, loader, light), fans) {
  const barriers = crashRail(track, loader, light)
  yield
  const masonry = track.id === 'lido' || track.id === 'delta'
    ? bankStone(loader, light, 'lido/ashlar', 'Travertine abutment', track.id === 'delta' ? 0xb4a28a : 0xd9c099, 0.245)
    : null
  const skirt = track.id === 'delta' ? masonry : track.id === 'spire' || track.id === 'caldera'
    ? barriers : yield* foundation(track, loader, light)
  yield
  const pavement = yield* pavingSteps(track, light, loader)
  yield
  const join = yield* stoneJoinSteps(track, strip, pavement, barriers)
  yield
  const markings = streetMarkings(track, strip, loader)
  yield
  const isNami = track.id === 'nami'
  const trim = new T.MeshBasicMaterial({ color: isNami ? '#bfdfff' : '#f7e2c3', side: T.DoubleSide })
  if (isNami) trim.name = 'Nami reflector'
  const inside = new T.MeshLambertMaterial({ name: 'Road underside', color: '#303746', side: T.DoubleSide })
  const line = yield* junctionSteps(track, strip)
  yield
  let joint
  for (const section of splitStreets(track, roadSections(track))) {
    const { start, end, route, edge, cut, divider } = section
    const lido = track.id === 'lido' && !route
    const setting = districtSetting(track.id, section.id)
    const footing = setting === 'beach' ? masonry : skirt
    const length = route ? cut.length : end - start
    // The ocean projects onto y=0 in the sky shader, with no water depth
    // buffer to hide a retaining wall that extends below the shoreline.
    const depth = lido ? (_, s) => -Math.min(27, track.sample(s).y) : track.id === 'vale' ? -14 : -1.17
    const mesh = (mat, left, right, h1, h2, size = 8, step = 1.72, road = false, panel) =>
      strip(
        mat,
        left,
        right,
        h1,
        h2,
        start,
        end,
        Math.max(1, Math.round(length / size)),
        step,
        route,
        road,
        panel
      )
    if (section.surface === 'steel' && (setting === 'volcanic' || setting === 'wild')) {
      joint ??= yield* deckJointSteps(light)
      joint(strip, section)
    }
    // Timber thresholds at both ends of the coast deck.
    if (track.id === 'spire' && !route && section.id === 'works') {
      for (const s of [start, end]) {
        if (s !== 2420 && s !== 2710) continue
        const seal = (mat, a, b) => strip(mat, edge(-1), edge(1), 0.013, 0.013, s + a, s + b)
        seal(timber, -0.105, 0.105)
        seal(skirt, -0.17, -0.105)
        seal(skirt, 0.105, 0.17)
      }
    }
    // The leap spans a deep break in the arcade. Slatted timber at
    // grade catches a crawl or a mistimed hop without trapping a car.
    if (section.id === 'catch' && !route) {
      for (let i = 0; i < 16; i++) {
        const a = start + i
        strip(pavement('pier'), -9, 9, 0, 0, a, a + 0.78, 1, 0.39, 0, true)
      }
      for (const x of [-8, -4, 0, 4, 8]) mesh(skirt, x - 0.22, x + 0.22, -0.13, -0.13)
      continue
    }
    const fan = join?.(section)
    if (fan) fans?.push(fan)
    markings(section)
    mesh(pavement(section.surface, section.id === 'haul'), edge(-1), edge(1), 0, 0, 18, 1.2, true)
    if (!lido) mesh(inside, edge(-1, 0.53), edge(1, 0.53), depth, depth, 1, 2.4)
    for (const side of [-1, 1]) {
      const x = d => edge(side, d)
      const taper = divider(side)
      const profile = railProfile(track, section.rail, section.id)
      const band = (mat, a, b, h1, h2, size, part, panel, step = 1.72) => {
        if (!taper || !part) return mesh(mat, x(a), x(b), h1, h2, size, step, false, panel)
        medianBand(strip, section, mat, a, b, h1, h2, size, part, panel, profile.wall)
      }
      if (line && taper && !setting && !forkSetting(track, cut)) {
        const inset = route ? -0.34 : -0.57
        mesh(line, x(inset - 0.18), x(inset - 0.065), 0.023, 0.023, 5.66, 0.89)
      }
      const width = lido ? 1.46 : 0.61
      const loose = profile.wood || profile.dune
      if (loose) {
        const shoulder = pavement(profile.dune ? 'beach' : 'forest')
        // These materials are front-facing. Walk left to right on both
        // banks, including the side that falls away to the sea.
        const step = profile.dune ? 0.8 : 1.2
        if (side < 0) mesh(shoulder, x(width), x(0), -0.15, 0.004, 18, step, profile.dune ?? true)
        else mesh(shoulder, x(0), x(width), 0.004, -0.15, 18, step, profile.dune ?? true)
      } else band(footing, 0, width, 0.029, 0.005)
      band(footing, width, lido ? width : 0.55, loose ? -0.15 : 0.005, depth, 10.5)
      railing(track, section, band, setting === 'beach' ? masonry : barriers, trim, taper, timber)
    }
    yield
  }
  // The arch alone marks the line on the unsealed grids. There are
  // no painted boxes or chequers on a trail or in the two old towns.
  const start = roadSetting(track, 0)
  if (start) {
    if (start === 'roman' || start === 'medieval') yield* finishInlay(start, strip)
    return pavement
  }
  const booth = lit(
    yield* textureSteps(
      256,
      600,
      function* (c, w, h) {
        // A worn pair of stop bars. Their open sides keep lane markings visible.
        c.fillStyle = '#edf2e8'
        for (const i of [0, 1]) {
          c.fillRect(5 + i * 233, 10, 13, 105)
          c.fillRect(5 + i * 233, h - 114, 13, 103)
          c.fillRect(5, 11 + i * (h - 35), w - 10, 13)
          c.fillStyle = isNami ? '#76fcff' : '#ffdc76'
          c.fillRect(5 + i * 233, 302, 13, 39)
          c.fillStyle = '#edf2e8'
        }
        c.globalCompositeOperation = 'destination-out'
        let seed = 713
        const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
        for (let i = 0; i < 5100; i++) {
          if (i && i % 512 === 0) yield
          c.globalAlpha = rand()
          c.fillRect(rand() * w, rand() * h, rand() * 3, 1 + rand() * 6)
        }
      },
      isNami ? 'night-grid' : 'day-grid'
    ),
    isNami ? 0.44 : 0.77,
    0.02,
    0.17
  )
  booth.name = 'Grid paint'
  booth.alphaTest = 0.31
  for (const [x, d] of gridSlots(track))
    strip(booth, x - 1.17, x + 1.17, 0.026, 0.026, -d - 2.86, -d + 2.86, 1, 0.68)
  const check = flat(
    yield* textureSteps(
      256,
      128,
      function* (c, w, h) {
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 2; j++) {
            c.fillStyle = (i + j) % 2 === 0 ? '#f4f4ef' : '#141820'
            c.fillRect(i * 64, j * 64, 64, 64)
          }
        yield* grain(c, w, h, 2200)
      },
      'finish'
    )
  )
  check.name = 'Finish paint'
  check.map.repeat.x = 8
  strip(check, -8.54, 8.54, 0.025, 0.025, -0.6, 0.6)
  return pavement
}
// Keep the inner lip on the exact physics contour, including lap-local
// tapers. Segment long banks so UVs stay at the same scale as the ruts.
export function shoulderStrips(track, strip, material, width, length, inlay, pavement) {
  let bank
  for (const span of shoulders[track.id]) {
    const [start, end, side] = span
    const depth = Math.max(span[3], span[4], span[5])
    const inner = s => side * (HALF_WIDTH - shoulderWidth(span, s))
    const outer = side * HALF_WIDTH
    const left = side < 0 ? outer : inner
    const right = side < 0 ? inner : outer
    if (inlay && start === 3580 && track.id === 'vale') {
      // Slippery polished setts in the cloister follow the exact shoulder.
      strip(inlay, left, right, 0.039, 0.039, start, end, 1, 0.55, 0, true)
      continue
    }
    const wet = track.id === 'nami'
    const bed = pavement && shoulderBed(track, span)
    if (bed) {
      bank ??= spillMaterial(track, pavement(bed), true)
      const repeat = Math.max(1, Math.round((end - start) / 15.8))
      const raised = (_, s) => 0.041 + 0.008 * Math.sin(s * 3.7)
      const panel = side < 0 ? [0, 1, 0, repeat] : [1, 0, 0, repeat]
      strip(bank, left, right, raised, raised, start, end, 1, 0.48, 0, true, panel)
      continue
    }
    const n = Math.ceil((end - start) / length)
    for (let i = 0; i < n; i++) {
      const a = start + ((end - start) * i) / n
      const b = start + ((end - start) * (i + 1)) / n
      // Keep the deep water against the wall. Only the driving side
      // samples the broken shoreline, feathering the grip boundary.
      const panel = wet
        ? [side < 0 ? 0.17 : 0.025, side < 0 ? 0.975 : 0.83, i % 2 ? 0.82 : 0.18, i % 2 ? 0.18 : 0.82]
        : [0, depth / width, (a - start) / length, (b - start) / length]
      const raised = (_, s) => 0.041 + 0.008 * Math.sin(s * 3.7)
      strip(material, left, right, wet ? 0.024 : raised, wet ? 0.024 : raised, a, b, 1, 0.55, 0, false, panel)
    }
  }
}

export function roadFeatures(track, strip, owner, light, loader) {
  return finishBuild(roadFeatureSteps(track, strip, owner, light, loader))
}

export function* roadFeatureSteps(track, strip, owner, light, loader, pavement, fans) {
  owner.userData.runway = yield* launcherSteps(owner, track, strip, light)
  yield
  if (track.id !== 'nami') {
    let inlay
    if (track.id === 'vale') {
      const stone = (pavement || paving(track, light, loader))('piazza')
      inlay = stone.clone()
      inlay.name = 'Polished cloister border'
      inlay.color.multiply(new T.Color(0x927c6f))
      inlay.roughness = 0.59
    }
    owner.userData.gravel = yield* looseSurfaceSteps(
      owner,
      track,
      light,
      loader,
      (mat, width, length) => shoulderStrips(track, strip, mat, width, length, inlay, pavement),
      fans
    )
    return
  }
  const patch = yield* standingWaterSteps()
  yield
  // Shallow runoff exposes the grain and paint underneath. Deep pools
  // keep full reflections so they are still distinguishable at speed.
  const runoff = patch.clone()
  runoff.userData.runoff = true
  runoff.opacity = 0.61
  runoff.roughness = 0.21
  runoff.envMapIntensity = 0.93
  shoulderStrips(track, strip, runoff, 2 * pool.half, 1.2 * pool.span)
  for (const { s, x } of track.dirt) {
    const { half, span, step, orientation } = pool
    strip(patch, x - half, x + half, 0.019, 0.019, s - span, s + span, orientation(s), step)
  }
}
