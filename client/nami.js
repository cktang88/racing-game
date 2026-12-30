import { harborMapSteps } from './nami-paint.js'
import { finishBuild } from './build-steps.js'
import { shipyardLights } from './nami-shipyard.js'
import { foundry } from './nami-foundry.js'
import { pierExpress } from './nami-express.js'
import { heavyLift } from './nami-lift.js'
import { engineWorks } from './nami-power.js'
import { packetTerminal } from './nami-ferries.js'
import { southSpan } from './nami-span.js'
import { steam } from './nami-steam.js'
import { nightWheel, lanternTower, interchange } from './nami-landmarks.js'
import { skyline, residential } from './nami-city.js'
import { onQuay, quay, promenade } from './nami-quay.js'
import { port } from './nami-docks.js'
import { frame, at, shipyard, clearance, seeded } from './nami-batch.js'
import { harbourLighting } from './nami-light.js'
import { signUV } from './nami-graphics.js'
import { pedestrians } from './nami-pedestrians.js'
import { ferryLanding, pierStop } from './nami-wharf.js'

const aqua = 0x5eeaff,
  pink = 0xff3579,
  amber = 0xff904e
const silver = 0xb4c8e1,
  ink = 0x26334b

function* piers(b, track) {
  b.zone('Viaduct')
  const { box, beam, halo, reflect } = b
  function pier(s, route = 0) {
    const p = track.sample(s, 0, route)
    const h = p.heading,
      y = p.y
    const yard = onQuay(p.x, p.z, 3)
    const floor = yard ? quay.y : 0
    const f = frame([p.x, floor, p.z], h)
    const w = route ? 1.3 : 2,
      top = y - 1.12 - floor
    const color = route ? pink : aqua
    if (yard) {
      box(f(0, 0.28, 0), w * 2.72, 0.65, w * 2.03, 0x424862, h)
      box(f(0, 0.64, 0), w * 2.74, 0.123, w * 2.05, 0xe99b52, h)
      box(f(0, 0.86, 0), w * 2.61, 0.355, w * 1.92, 0x677183, h)
      for (const sign of [-1, 1]) {
        box(f(0, 1.01, sign * w * 0.721), w * 1.55, 0.08, 0.45, 0x1f2736, h)
        box(f(0, 1.16, sign * w * 0.695), w * 1.09, 0.22, 0.24, 0xffdb9b, h, 'flat', 2.05)
        halo(f(0, 1.19, sign * w * 0.75), w * 4.35, 3.1, amber, sign === 1 ? h : h + Math.PI, 0.65)
      }
    } else {
      box(f(0, 0.52, 0), w * 3.9, 2, w * 3, 0x394259, h)
      box(f(0, 1.38, 0), w * 3.5, 0.44, w * 2.85, 0x8090a2, h)
    }
    box(f(0, (top + 1) / 2, 0), w * 1.68, top - 0.86, w, 0x70849b, h)
    for (const side of [-1, 1]) {
      const x = side * (route ? 1.96 : 5.2)
      beam(f(side * w * 0.52, top - 2.3, 0), f(x, top - 0.23, 0), w * 0.85, 0x758495, 'steel', 1.05)
      box(f(side * w * 0.7, (top + 1) / 2, 0), 0.34, top - 0.9, w * 1.17, ink, h)
      box(f(side * w * 0.89, 1.65, 0), 0.23, 0.12, w * 1.02, color, h, 'flat', 1.6)
      halo(f(side * w * 0.96, 1.65, 0), 6, 4, color, h + (side * Math.PI) / 2, 0.6)
      reflect(
        f(side * w * (yard ? 1.38 : 1.7), 0.06, 0),
        4,
        yard ? 5.2 : 12,
        color,
        h - (side * Math.PI) / 2,
        yard ? 0.16 : 0.36
      )
    }
    // The rising Slipway converges against the high shoulder. Keep
    // the bearing and its two diagonal braces behind the guard rail.
    const width = route === 3 ? 4.4 : route ? 5.7 : 12.4
    box(f(0, top - 0.31, 0), width, 0.86, w * 1.11, 0x8891a7, h)
  }
  for (let s = 5; s < track.length; s += 24) {
    if ((s - 5) % 192 === 0) yield
    // Open the entire lower road beneath the figure-eight crossover.
    if ((s < 44 || s > 182) && (s < 1834 || s > 2292)) pier(s)
  }
  for (const cut of track.cuts) {
    const spacing = cut.route === 3 ? 24 : 26
    for (let s = cut.start + 52; s < cut.end - 44; s += spacing) pier(s, cut.route)
  }
}

// Two high, open rhombi with twin fans of stays. The blue lips and painted
// bases are readable at deck level, and form a single silhouette from afar.
function* mirrorBridge(b, track) {
  b.zone('Mirror Bridge')
  const { box, beam, cable, drum, halo, panel, reflect } = b
  const strut = 0xc1d5ea
  for (const station of [57, 162]) {
    yield
    const t = track.sample(station),
      f = frame([t.x, t.y, t.z], t.heading)
    const front = t.heading
    for (const sign of [-1, 1]) {
      const edge = sign === 1 ? aqua : 0x9491ff
      const p = (x, y, z = 0) => f(x * sign, y, z)
      const shaft = [
        [13.1, -2],
        [13.1, 5],
        [10.95, 15.6],
        [5.75, 31.5],
        [8.6, 39.7]
      ]
      for (let j = 1; j < shaft.length; j++) {
        const [x, y] = shaft[j - 1],
          [u, v] = shaft[j]
        beam(p(x, y), p(u, v), 4.1, strut, 'steel', 2.21)
        for (const z of [-2.13, 2.13]) {
          beam(p(x, y, z), p(u, v, z), 0.31, ink, 'steel', 1.5)
          beam(p(x, y, z * 1.09), p(u, v, z * 1.09), 0.18, edge, 'flat', 0.61, 2)
          if (z > 0)
            beam(p(x + 0.53, y, z * 1.09), p(u + 0.53, v, z * 1.09), 0.22, 0xebffff, 'flat', 0.1, 1.6)
        }
      }
      for (const y of [0, 2.8, 5]) {
        box(p(13.1, y, 0), 3.23, 0.38, 5.12, 0x5e7597, front)
        box(p(13.1, y + 0.22, 0), 3.26, 0.13, 5.16, edge, front, 'flat', 1.2)
      }
      const base = frame(p(13.1, -t.y, 0), front)
      box(base(0, 1.3, 0), 9.3, 3.7, 11, ink, front)
      box(base(0, 3.1, 0), 8, 0.7, 10, 0x8c9db2, front)
      box(base(0, t.y / 2 + 1, 0), 4.2, t.y - 2, 6, 0x7691ad, front)
      for (const side of [-1, 1]) {
        box(base(side * 2.2, t.y * 0.5 + 1, 0), 0.24, t.y - 2, 1.4, edge, front, 'flat', 2)
        reflect(base(side * 4.6, 0.065, 0), 14, 22, edge, front - (side * Math.PI) / 2, 0.57)
        halo(base(side * 2.5, 4, 0), 15, 17, edge, front + Math.PI / 2, 0.8)
      }
      // Ribs anchoring the road to the main bearings.
      for (const z of [-1.7, 1.7]) {
        beam(p(4, -1.98, z), p(13, -4.3, z), 0.86, strut, 'steel', 1.47)
      }
      box(p(8.6, 39.6, 0), 3.1, 0.8, 4.33, ink, front)
      box(p(8.6, 40.28, 0), 2.6, 0.46, 4.23, edge, front, 'flat', 2)
      drum(p(8.6, 40.5), 0.17, 2.21, 0.13, silver, 7)
      drum(p(8.6, 42.73), 0.31, 0.58, 0.26, 0xff463a, 8, 'pulse0', 3)
      halo(p(8.6, 43), 6, 6, 0xff3427, front, 1.1)
      // Alternate lit carrier cables with unlit duplicates. Their landing
      // points follow the curved road, avoiding a cut across either lane.
      for (const side of [-1, 1])
        for (let i = 0; i < 11; i++) {
          const u = i / 10
          // The exit curves sharply away. Keep the last fan short so the
          // diagonal cables clear even a jump off the outside edge.
          const span = station === 162 && side === 1 ? 21 : 39
          const anchor = station + side * (10 + span * u)
          const y = 14.3 + 16.5 * u
          const x = 11.19 - 5.19 * u
          const start = p(x, y, side * 1.88)
          const end = at(track, anchor, sign * 12.3, 0.27)
          cable(start, end, 0.135, i % 2 === 0 ? edge : 0xb0cde9, 'flat', i % 2 === 0 ? 1.25 : 0.55)
          cable(p(x + 0.51, y, side * 1.83), at(track, anchor, sign * 12.73, 0.12), 0.11, 0xadc6da)
          box(end, 1.05, 0.78, 1.1, silver, track.sample(anchor).heading)
          box(
            at(track, anchor, sign * 12.3, 0.68),
            1.07,
            0.15,
            1.17,
            edge,
            track.sample(anchor).heading,
            'pulse' + (i % 4),
            1.6
          )
        }
      for (const z of [-1.13, 1.13]) {
        beam(p(10.6, 15.2, z), p(0, 22.5, z), 0.9, silver, 'steel', 1.56)
        beam(p(6.3, 31, z), p(0, 22.5, z), 1.35, silver, 'steel', 1.5)
        beam(p(6.2, 31, z * 1.66), p(0, 22.5, z * 1.66), 0.16, pink, 'flat', 0.32, 2)
        beam(p(10.8, 15.2, z * 1.66), p(0, 22.5, z * 1.66), 0.16, edge, 'flat', 0.29, 2)
      }
      halo(p(11.6, 14.9, 2.8), 10, 10, edge, front, 1.1)
      halo(p(13, 2, 2.8), 8, 10, edge, front, 0.76)
    }
    for (const y of [13.3, 15.62]) {
      box(f(0, y, 0), 21.6, 0.45, 3.51, 0x94a4c3, front)
      box(f(0, y, 1.81), 21.6, 0.18, 0.08, aqua, front, 'flat', 1.9)
    }
    for (let i = 0; i < 12; i++) {
      const x = i * 1.8 - 10.8
      beam(f(x, 13.3 + (i % 2) * 2.32, 0), f(x + 1.8, 15.62 - (i % 2) * 2.32, 0), 0.61, ink, 'steel', 0.31)
    }
    box(f(0, 14.52, 1.92), 11.44, 3.16, 0.35, ink, front)
    panel(f(0, 14.52, 2.119), 11.17, 2.9, front, 'signs', signUV('bridge'), 0xffffff, 1.3)
    halo(f(0, 22.3, 2.6), 24, 18, aqua, front, 0.22)
  }
  for (const sign of [-1, 1])
    for (let s = 7; s < 213; s += 4) {
      const a = at(track, s, sign * 11.34, -0.4),
        end = at(track, s + 4, sign * 11.34, -0.4)
      beam(a, end, 3.63, ink, 'steel', 1.06)
      beam(
        at(track, s, sign * 13.17, -0.26),
        at(track, s + 4, sign * 13.17, -0.26),
        0.09,
        aqua,
        'flat',
        0.19,
        1.6
      )
    }
}

function* lamps(b, track, source) {
  const { beam, drum, box, halo } = b
  b.zone('Harbour lights')
  for (const side of [-1, 1])
    for (let s = 15; s < track.length; s += 32) {
      if ((s - 15) % 512 === 0) yield
      const cut = track.branch(s)
      if (cut?.side === side) continue
      if (s > 1827 && s < 2300 && (Math.abs(s - 1932) < 13 || Math.abs(s - 2192) < 13 || s % 64 > 32))
        continue
      if (s < 212 && (Math.abs(s - 57) < 10 || Math.abs(s - 162) < 10)) continue
      const p = track.sample(s, side * 10.42)
      const f = frame([p.x, p.y, p.z], p.heading)
      const y = s < 212 ? 10.9 : 10.29
      const x = -side * 2.95
      const accent = (s > 235 && s < 613) || s > 1010 ? amber : aqua
      const light = accent === amber ? 0xffedb8 : 0xc4ecff
      // Keep the collar at +0.45 and seat it 65 mm into the cantilever.
      // Away from the quays there is open water under this footing.
      box(f(0, -0.11, 0), 1.4, 1.12, 1.25, ink, p.heading)
      box(f(-side * 1.2, -0.89, 0), 3.74, 0.57, 1.34, 0x6b7590, p.heading)
      drum(f(0, 0.23, 0), 0.27, 0.89, 0.22, silver, 6)
      drum(f(0, 1.08, 0), 0.165, y - 1.13, 0.09, 0x768b9e, 6)
      drum(f(0, 1.6, 0), 0.188, 1.29, 0.16, accent, 6, 'flat', 1.45)
      beam(f(0, y - 0.21, 0), f(x * 0.51, y + 0.78, 0), 0.17, 0x8191a0)
      beam(f(x * 0.51, y + 0.78, 0), f(x, y + 0.78, 0), 0.28, 0x8998a9)
      box(f(x, y + 0.76, 0), 1.7, 0.29, 0.63, 0x4a5064, p.heading)
      box(f(x, y + 0.56, 0), 1.52, 0.17, 0.59, light, p.heading, 'flat', 3.2)
      source?.(f(x, y + 0.56, 0), accent === amber ? 0xffc77f : 0x9bd6ff, 1.33, 1.86)
      halo(f(x, y + 0.56, 0.38), 11, 13, accent, p.heading, 0.54)
      halo(f(x, y + 0.56, 0.4), 10, 0.51, light, p.heading, 0.72)
    }
}

export function addNami(group, track, source) {
  return finishBuild(addNamiSteps(group, track, source))
}

export function* addNamiSteps(group, track, source) {
  const sheets = yield* harborMapSteps()
  const b = shipyard(group, sheets)
  const people = pedestrians(group, track)
  b.people = people.place
  yield
  const clear = clearance(track)
  const rand = seeded(2418)
  yield* piers(b, track)
  yield
  yield* mirrorBridge(b, track)
  yield
  const spill = harbourLighting()
  const bounce = (p, color, size, gain, lamp = false) => {
    spill.add(p, color, size, gain, lamp)
    source?.(p, color, size, gain)
  }
  yield* lamps(b, track, (p, color, size, gain) => bounce(p, color, size, gain, true))
  // Reuse the city lights' positions as the districts are built. Skip
  // small beacons, lights at sea level and the lights on distant roofs.
  const halo = b.halo
  b.halo = (p, w, h, color, heading, gain = 1) => {
    halo(p, w, h, color, heading, gain)
    if (w >= 5 && p[1] > 6 && p[1] < 32) bounce(p, color, Math.min(4.6, w * 0.29), h > 9 ? 1.28 : 0.83 * gain)
  }
  for (const station of [57, 162]) {
    bounce(at(track, station, 0, 14), aqua, 5, 1.16)
    for (const sign of [-1, 1])
      bounce(at(track, station, sign * 10.9, 14), sign > 0 ? aqua : 0x8281ff, 1.42, 1.8)
  }
  yield
  yield* port(b, clear, rand)
  yield
  yield* promenade(b, track)
  yield
  ferryLanding(b, track)
  pierStop(b, track)
  yield
  yield* skyline(b, rand, clear)
  const sources = []
  yield
  yield* residential(b, track, seeded(1806546111), clear, sources)
  yield
  packetTerminal(b, sources)
  yield
  yield* shipyardLights(b, track, sources, bounce)
  yield
  yield* heavyLift(b)
  yield
  pierExpress(b)
  yield
  yield* engineWorks(b, sources)
  yield
  const sparks = foundry(group, b, sources, bounce)
  yield
  yield* southSpan(b, track, bounce)
  yield
  lanternTower(b)
  yield
  interchange(b, clear)
  yield
  const move = nightWheel(group, b)
  yield
  const lighting = yield* b.finishSteps()
  const rise = steam(group, sources)
  yield
  yield* spill.bakeSteps(group)
  return (t, dt, camera, scale, sunMap, live, driver) => {
    people.animate(t, camera, scale, live && driver)
    move(t)
    lighting(t, camera)
    rise(t, camera)
    sparks(t, camera)
  }
}
