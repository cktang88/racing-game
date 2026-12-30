// OUT=/tmp/spire-before node scripts/spire-tour.mjs [stations in metres]
// PARTICLES=1 TRACK=nami node scripts/spire-tour.mjs [station, default 555]
// writes rail, blue, violet and rainbow frames plus a 2×2 comparison to
// /tmp/nami-particles (or OUT). Pick a station away from ramps or forks.
// HD=1 for 1600 × 900 detail crops.
// SPEED=72 for a boosted pace in m/s, CALM=1 for the reduced-motion view.
// PHONE=1 for the smaller software scenery pools at 640 × 360.
// PORTRAIT=1 for those pools at 390 × 844 with the phone's cue timing.
// ROME_DETAIL=1 on delta uses road-edge lenses at 87, 106, 124, 131, 135,
// 139, 4075, 4093 and 6058 m. Other stations retain the chase camera.
// This mode saves individual frames as PNG to preserve subpixel detail.
// SIEGE_DETAIL=1 on vale uses inspection lenses at 1035 and 1071 m.
// TILT_DETAIL=1 TRACK=vale uses the spectator rail. At SPEED=40 the
// lances meet at 2864.8 m and 3274.8 m. Use 2860 2865 2869 2880 2888 2896
// for the first fall, or add 410 m for the return bout.
// SIEGE_BASELINE=1 restores only the two launch and breach modules from c1fb021.
// SHADOW=road or SHADOW=contact to compare lightweight car shadows.
// TRACK=delta OUT=/tmp/delta-after node scripts/spire-tour.mjs
// TRACK=vale OUT=/tmp/siege node scripts/spire-tour.mjs 820 945 1080
// Render the same centre-line chase shots at 40 m/s, including the full WebGL
// film and shadows. A fixed race pose avoids driver changes moving the camera.
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

// Source photos stay on Commons. Write their links alongside each review sheet.
const id = process.env.TRACK || 'spire'
const speed = Number(process.env.SPEED ?? 40)
if (!(speed > 0 && speed <= 88)) throw new Error('Expected a speed in (0, 88] m/s')
const tours = {
  lido: [110, 635, 1220],
  caldera: [140, 640, 1240],
  nami: [100, 630, 1430],
  spire: [50, 550, 1110, 1610, 1930, 2130, 2415, 2480, 2610, 2945, 3065, 3160, 3260, 3410, 3900],
  delta: [10, 95, 555, 855, 1320, 1670, 1820, 2260, 2754, 2980, 3208, 4040, 4690, 5100, 5791],
  vale: [50, 280, 565, 780, 895, 945, 1010, 1240, 1490, 1880, 2230, 2540, 2870, 3280, 3834]
}
if (!Object.hasOwn(tours, id)) throw new Error('Unknown track ' + id)
const particles = process.env.PARTICLES === '1'
const rome = !particles && id === 'delta' && process.env.ROME_DETAIL === '1'
const takes = [
  { name: 'rail', bank: 0 },
  { name: 'blue', bank: 0.45 },
  { name: 'violet', bank: 1.1 },
  { name: 'rainbow', bank: 1.7 }
]
if (particles && process.argv.length > 3) throw new Error('PARTICLES=1 expects a single station')
const stations = particles
  ? takes.map(() => Number(process.argv[2] ?? 555))
  : process.argv.length > 2 ? process.argv.slice(2).map(Number) : tours[id]
if (!stations.every(s => Number.isFinite(s) && s >= 0))
  throw new Error('Expected nonnegative road stations in metres')
const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const out = process.env.OUT || '/tmp/' + id + (particles ? '-particles' : '-tour')
await mkdir(out, { recursive: true })
const sources = ['spire', 'delta', 'vale'].includes(id)
  ? 'racing/tour/' + id + '-sources.md'
  : 'photo-review.md'
await copyFile(new URL('../docs/' + sources, import.meta.url), out + '/references.md')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})

try {
  const errors = []
  const page = await browser.newPage()
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  if (id === 'vale' && process.env.SIEGE_BASELINE === '1') {
    for (const name of ['breach', 'vale-siege']) {
      const body = execFileSync('git', ['show', 'c1fb021:client/' + name + '.js'])
      await page.route('**/client/' + name + '.js', route =>
        route.fulfill({ contentType: 'application/javascript', body })
      )
    }
  }
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(
    async ({ id, stations, hd, phone, portrait, calm, speed, shadow, siege, tilt, rome, takes }) => {
      const { createFilm } = await import('/client/film.js')
      const { lens } = await import('/client/lens.js')
      const { carSun } = await import('/client/car-sun.js')
      const { roadLight } = await import('/client/road-light.js')
      const T = await import('three')
      const { filterShadow } = await import('/client/tent-shadow.js')
      const { inPlay } = await import('/client/run-out.js')
      const { createStage } = await import('/client/stage.js')
      const { driverShow, joustContact } = await import('/client/course-cues.js')
      const { createCar } = await import('/client/car.js')
      const { chaseCamera } = await import('/client/chase-camera.js')
      const { alignToRoad } = await import('/client/road-pose.js')
      const { makeProps } = await import('/client/obstacles.js')
      const { collectibleStand } = await import('/client/collectibles.js')
      const { trackFor } = await import('/shared/track.js')
      const { JUMP } = await import('/shared/surfaces.js')
      const { createRace, DT } = await import('/shared/sim.js')
      const track = trackFor(id)
      const race = createRace([{ id: 'me', model: 'pack', power: 'pack' }], id, 'tour', 0, false)
      const me = race.cars[0]
      me.x = 0
      me.v = speed
      const paint = roadLight(() => {})
      await paint.select(track)
      const r = new T.WebGLRenderer({ antialias: false })
      if (portrait) r.setSize(390, 844)
      else r.setSize(phone ? 640 : hd ? 1600 : 800, phone ? 360 : hd ? 900 : 450)
      const aspect = r.domElement.width / r.domElement.height
      const film = createFilm(r, false),
        optics = lens()
      const scene = new T.Scene(),
        sun = new T.DirectionalLight(),
        sky = new T.HemisphereLight()
      scene.add(sun, sky, sun.target)
      sun.castShadow = true
      sun.shadow.camera.layers.enable(1)
      sun.shadow.mapSize.set(2048, 2048)
      sun.shadow.radius = 0.95
      Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 4, far: 120 })
      sun.shadow.normalBias = 0.024
      sun.shadow.bias = -0.00012
      r.shadowMap.type = T.PCFShadowMap
      const projectSun = carSun(scene, sun, sky)
      r.shadowMap.enabled = !phone && shadow !== 'contact' && shadow !== 'road'
      const stage = createStage(scene, sky, sun, phone, driverShow(undefined, () => aspect))
      const ready = new Promise((ok, fail) => {
        T.DefaultLoadingManager.onLoad = ok
        T.DefaultLoadingManager.onError = u => fail(new Error(u))
      })
      stage.select(track)
      const model = createCar(
        me.color,
        true,
        me.model,
        me.chassis,
        me.aero,
        me.finishStyle,
        me.livery,
        me.decal,
        me
      )
      // Match the race car's shadow flags, excluding transparent trim and vinyl.
      model.traverse(mesh => {
        if (!mesh.isMesh || mesh.material.transparent) return
        mesh.castShadow = !mesh.material.polygonOffset
        mesh.receiveShadow = true
        filterShadow(mesh.material)
      })
      scene.add(model)
      const fx = takes && (await import('/client/effects.js')).tireEffects(scene)
      const props = makeProps(scene, track, race.obstacles)
      const stands = collectibleStand()
      const bays = race.pickups.map(p => {
        const bay = stands.create(p, track.sample(p.s, p.x))
        scene.add(bay)
        return bay
      })
      await ready
      while (stage.pending) await new Promise(resolve => setTimeout(resolve, 20))
      const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720),
        focus = new T.Vector3(),
        rig = chaseCamera(camera, focus)

      const wall = siege && (await import('/client/breach.js')).siegePanels(track)[1]
      const courts = tilt && (await import('/client/tournaments.js')).tournaments
      const listsFor = tilt && (await import('/client/vale-lists.js')).tiltFrame
      // Subject station, side, distance back, vertical field of view,
      // lens height and aim height. The camera stays inside the road.
      const procession = rome && {
        87: [92, -1, 2, 17, 2.24, 2.17],
        106: [111, 1, 3, 19, 2.1, 2.15],
        124: [139, -1, 6, 19, 2.01, 2.2],
        131: [135, -1, 4, 24, 1.96, 1.87],
        135: [135, -1, 3, 11, 2.1, 2.18],
        139: [139.6, -1, 4, 17, 1.95, 2.08],
        4075: [4093, 1, 3, 14, 2.24, 2.18],
        4093: [4097, 1, 6, 19, 2.02, 2.13],
        6058: [6065.2, -1, 3, 16, 1.85, 2.13]
      }
      const sheet = document.createElement('canvas')
      const cols = takes ? 2 : Math.min(stations.length, 3)
      const width = portrait ? 390 : takes ? 800 : 480
      const height = Math.round(width / aspect)
      sheet.width = cols * width
      sheet.height = Math.ceil(stations.length / cols) * (height + 26)
      const ctx = sheet.getContext('2d')
      ctx.fillStyle = '#101315'
      ctx.fillRect(0, 0, sheet.width, sheet.height)
      ctx.fillStyle = '#fff'
      ctx.font = '15px monospace'
      function trail(station) {
        // Build the trail without rendering 19 extra scenes. Hold charge
        // constant to isolate each tier. Only seed the particle simulation.
        const random = Math.random
        let seed = 73017
        fx.reset()
        try {
          Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
          for (let j = 19; j >= 0; j--) {
            me.s = station - j * me.v * DT
            alignToRoad(model, me, track.sample(me.s, me.x), track, DT)
            fx.tick(me, model, DT, false)
            fx.render(DT, camera)
          }
        } finally {
          Math.random = random
          me.s = station
        }
      }
      window.shot = i => {
        me.s = stations[i]
        const take = takes?.[i]
        if (take) {
          me.steer = -0.72
          me.driftTime = take.bank
          me.drifting = take.bank > 0
          me.grind = me.drifting ? 0 : -1
          me.x = me.grind ? 1.35 - track.edge(me.s, -1) : 0
          me.yaw = me.grind ? -0.035 : -0.265
        }
        // Fixed stations skip the simulation step that normally lifts the
        // wheels onto a ramp. Set the pose before aiming the chase lens.
        me.lift = me.tilt = 0
        for (const ramp of track.ramps) {
          const d = track.gap(ramp.s - me.s)
          if (d < 0 || d >= JUMP.run || Math.abs(ramp.x - me.x) > (ramp.width ?? JUMP.half)) continue
          me.lift = ((JUMP.run - d) * JUMP.height) / JUMP.run
          me.tilt = Math.atan(JUMP.height / JUMP.run)
          break
        }
        race.time = me.s / me.v
        const t = stage.tick(race, 5 * DT)
        rig.reset()
        rig.aim(track, me, DT, race.time, 1000, calm, 'chase')
        const shot = procession && procession[me.s]
        const detail = !!shot || tilt || (siege && (me.s === 1035 || me.s === 1071))
        if (tilt) {
          // The same moving horses, crowd, sun and effects as the chase
          // view. Place the photographer on the driver's side of the tilt.
          const { station } = courts.reduce((a, b) =>
            Math.abs(a.station - me.s) < Math.abs(b.station - me.s) ? a : b
          )
          const lists = listsFor(track, station)
          const age = (me.s - joustContact(speed, portrait ? 1 : 0, station)) / speed
          const p = (x, y, z) => new T.Vector3(
            lists.x + x * Math.cos(lists.yaw) + z * Math.sin(lists.yaw),
            lists.y + y,
            lists.z - x * Math.sin(lists.yaw) + z * Math.cos(lists.yaw)
          )
          const follow = T.MathUtils.smoothstep(age, 0.24, 1.03)
          camera.position.copy(p(7.4, 2.05, -3.4))
          camera.lookAt(p(2.48 * follow, 1.59 - 0.92 * follow, -2.63 * follow))
          camera.fov = portrait ? 104 : 32
          camera.updateProjectionMatrix()
        } else if (shot) {
          const [at, side, back, fov, height, aim] = shot
          const pos = track.sample(at - back, side * 5.8)
          const target = track.sample(at, side * (track.edge(at, side) + 1.41))
          camera.position.set(pos.x, pos.y + height, pos.z)
          camera.lookAt(target.x, target.y + aim, target.z)
          camera.fov = fov
          camera.updateProjectionMatrix()
        } else if (detail) {
          // A fixed broadside inspection lens, locked to the original
          // trajectory so even a change to the shell radius is visible.
          const u = me.s === 1035 ? 25 / 70 : 0
          const target = wall.center
            .clone()
            .addScaledVector(wall.axis, -53 * u)
            .addScaledVector(wall.inward, 77 * u)
          target.y += wall.height - 2.4 + 4 * u + 16 * u * (1 - u)
          camera.position
            .copy(target)
            .addScaledVector(wall.axis, u ? 6.8 : -3)
            .addScaledVector(wall.inward, u ? 3.1 : 13)
          camera.position.y += u ? 1.2 : 3
          if (u) target.addScaledVector(wall.inward, 1.8)
          camera.lookAt(target)
          camera.fov = u ? 43 : 40
          camera.updateProjectionMatrix()
        }
        camera.updateMatrixWorld()
        alignToRoad(model, me, track.sample(me.s, me.x, me.route), track, 5 * DT)
        model.userData.update(5 * DT, me.v, me.steer, me.boosting, false)
        props.update(5 * DT, race.obstacles, me, camera.position, race.time)
        for (const p of race.pickups) {
          const ds = track.gap(p.s - me.s),
            bay = bays[p.id]
          bay.visible = inPlay(me, track, ds)
          if (bay.visible) stands.update(bay, p, t, ds, camera.fov, 1)
        }
        stage.update(5 * DT, focus, camera, race, me, phone ? 0.7 : 1, calm, r.shadowMap.enabled)

        if (take) trail(me.s)
        paint.update(model, me.s)
        if (shadow === 'road' || (phone && !shadow)) projectSun(track, [model], [me], false, paint.exposure)
        optics.update(camera, sun, model, track, me, calm || !!detail, [model], race, rig)
        optics.focusDevices(bays, camera)
        film(scene, camera, optics, 1)
        const x = (i % cols) * width,
          y = Math.floor(i / cols) * (height + 26)
        ctx.drawImage(r.domElement, x, y, width, height)
        const label = take
          ? track.name + ' · ' + me.s + ' m · ' + take.name.toUpperCase() +
            (take.bank ? ' · ' + take.bank.toFixed(2) + ' s drift' : ' grind')
          : me.s + ' m' + (detail ? ' (inspection)' : '')
        ctx.fillText(label + (speed !== 40 ? ' · ' + speed + ' m/s' : '') +
          (phone ? ' · phone' : '') + (calm ? ' · reduced motion' : ''), x + 8, y + height + 18)
        return [
          r.domElement.toDataURL(rome ? 'image/png' : 'image/jpeg', hd ? 0.99 : 0.95).split(',')[1],
          r.info.render.calls,
          r.info.render.triangles
        ]
      }
      window.sheet = () => sheet.toDataURL('image/jpeg', 0.94).split(',')[1]
    },
    {
      id,
      stations,
      speed,
      calm: process.env.CALM === '1',
      phone: process.env.PHONE === '1' || process.env.PORTRAIT === '1',
      portrait: process.env.PORTRAIT === '1',
      hd: process.env.HD === '1',
      shadow: process.env.SHADOW,
      takes: particles ? takes : null,
      rome,
      tilt: !particles && id === 'vale' && process.env.TILT_DETAIL === '1',
      siege: !particles && id === 'vale' && process.env.SIEGE_DETAIL === '1'
    }
  )
  for (const [i, s] of stations.entries()) {
    const [data, calls, tris] = await page.evaluate(i => window.shot(i), i)
    if (errors.length) throw new Error(errors.join('\n'))
    const name = particles ? takes[i].name : String(s).padStart(4, '0')
    await writeFile(out + '/' + name + (rome ? '.png' : '.jpg'), Buffer.from(data, 'base64'))
    console.log(particles ? name : s, calls, tris)
  }
  await writeFile(out + '/tour.jpg', Buffer.from(await page.evaluate(() => window.sheet()), 'base64'))
} finally {
  await browser.close()
  server.close()
}
