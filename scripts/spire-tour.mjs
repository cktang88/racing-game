// OUT=/tmp/spire-before node scripts/spire-tour.mjs [stations in metres]
// HD=1 for 1600 × 900 detail crops.
// SIEGE_DETAIL=1 on vale uses inspection lenses at 1035 and 1071 m.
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
const tours = {
  lido: [110, 635, 1220],
  caldera: [140, 640, 1240],
  nami: [100, 630, 1430],
  spire: [50, 550, 1110, 1610, 1930, 2130, 2415, 2480, 2610, 2945, 3065, 3160, 3260, 3410, 3900],
  delta: [10, 95, 555, 960, 1320, 1670, 1820, 2260, 2690, 2980, 3400, 4040, 4690, 5100, 6010],
  vale: [50, 280, 565, 780, 895, 945, 1010, 1240, 1490, 1880, 2230, 2540, 2975, 3390, 3834]
}
if (!Object.hasOwn(tours, id)) throw new Error('Unknown track ' + id)
const stations = process.argv.length > 2 ? process.argv.slice(2).map(Number) : tours[id]
if (!stations.every(s => Number.isFinite(s) && s >= 0))
  throw new Error('Expected nonnegative road stations in metres')
const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const out = process.env.OUT || '/tmp/' + id + '-tour'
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
    async ({ id, stations, hd, shadow, siege }) => {
      const { createFilm } = await import('/client/film.js')
      const { lens } = await import('/client/lens.js')
      const { carSun } = await import('/client/car-sun.js')
      const { roadLight } = await import('/client/road-light.js')
      const T = await import('three')
      const { filterShadow } = await import('/client/tent-shadow.js')
      const { inPlay } = await import('/client/run-out.js')
      const { createStage } = await import('/client/stage.js')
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
      me.v = 40
      const paint = roadLight(() => {})
      await paint.select(track)
      const r = new T.WebGLRenderer({ antialias: false })
      r.setSize(hd ? 1600 : 800, hd ? 900 : 450)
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
      r.shadowMap.enabled = shadow !== 'contact' && shadow !== 'road'
      const stage = createStage(scene, sky, sun, false)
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
      const props = makeProps(scene, track, race.obstacles)
      const stands = collectibleStand()
      const bays = race.pickups.map(p => {
        const bay = stands.create(p, track.sample(p.s, p.x))
        scene.add(bay)
        return bay
      })
      await ready
      while (stage.pending) await new Promise(resolve => setTimeout(resolve, 20))
      const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720),
        focus = new T.Vector3(),
        rig = chaseCamera(camera, focus)

      const wall = siege && (await import('/client/breach.js')).siegePanels(track)[1]
      const sheet = document.createElement('canvas')
      const cols = Math.min(stations.length, 3)
      sheet.width = cols * 480
      sheet.height = Math.ceil(stations.length / cols) * 296
      const ctx = sheet.getContext('2d')
      ctx.fillStyle = '#101315'
      ctx.fillRect(0, 0, sheet.width, sheet.height)
      ctx.fillStyle = '#fff'
      ctx.font = '15px monospace'
      window.shot = i => {
        me.s = stations[i]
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
        rig.aim(track, me, DT, race.time, 1000, false, 'chase')
        const detail = siege && (me.s === 1035 || me.s === 1071)
        if (detail) {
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
        stage.update(5 * DT, focus, camera, race, me, 1, false, r.shadowMap.enabled)

        paint.update(model, me.s)
        if (shadow === 'road') projectSun(track, [model], [me], false, paint.exposure)
        optics.update(camera, sun, model, track, me, !!detail, [model], race, rig)
        optics.focusDevices(bays, camera)
        film(scene, camera, optics, 1)
        const x = (i % cols) * 480,
          y = Math.floor(i / cols) * 296
        ctx.drawImage(r.domElement, x, y, 480, 270)
        ctx.fillText(me.s + ' m' + (detail ? ' (inspection)' : ''), x + 8, y + 288)
        return [
          r.domElement.toDataURL('image/jpeg', hd ? 0.99 : 0.95).split(',')[1],
          r.info.render.calls,
          r.info.render.triangles
        ]
      }
      window.sheet = () => sheet.toDataURL('image/jpeg', 0.94).split(',')[1]
    },
    {
      id,
      stations,
      hd: process.env.HD === '1',
      shadow: process.env.SHADOW,
      siege: id === 'vale' && process.env.SIEGE_DETAIL === '1'
    }
  )
  for (const [i, s] of stations.entries()) {
    const [data, calls, tris] = await page.evaluate(i => window.shot(i), i)
    if (errors.length) throw new Error(errors.join('\n'))
    await writeFile(out + '/' + String(s).padStart(4, '0') + '.jpg', Buffer.from(data, 'base64'))
    console.log(s, calls, tris)
  }
  await writeFile(out + '/tour.jpg', Buffer.from(await page.evaluate(() => window.sheet()), 'base64'))
} finally {
  await browser.close()
  server.close()
}
