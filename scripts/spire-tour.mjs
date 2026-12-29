// OUT=/tmp/spire-before node scripts/spire-tour.mjs [stations in metres]
// Render the same centre-line chase shots at 40 m/s, including the full WebGL
// film and shadows. A fixed race pose avoids driver changes moving the camera.
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

// Source photos stay on Commons. Write their links alongside each review sheet.
const studies = [
  'Headland spacing and coastal haze — https://commons.wikimedia.org/wiki/File:Central_Californian_Coastline%2C_Big_Sur_-_May_2013.jpg',
  'Gorda road and tree shadows — https://commons.wikimedia.org/wiki/File:Gorda%2C_California_2013-12-22_%28a%29.jpg',
  'Kelp, shoals and breakers — https://commons.wikimedia.org/wiki/File:Big_sur_ocean_coastlines.jpg',
  'Point Sur shoreline — https://commons.wikimedia.org/wiki/File:Point_Sur_from_the_north.JPG',
  'Backlit scrub — https://commons.wikimedia.org/wiki/File:Big_Sur_Coast_California.JPG',
  'Bixby approach — https://commons.wikimedia.org/wiki/File:Bixby_Creek_Bridge%2C_California%2C_USA_-_May_2013.jpg',
  'Bixby rim light — https://commons.wikimedia.org/wiki/File:Bixby_Bridge_%28Unsplash_lsOy-suy2-g%29.jpg',
  'Bridge silhouettes in mist — https://commons.wikimedia.org/wiki/File:Morning_Fog%2C_Bixby_Creek_Bridge%2C_CA_%2811781983615%29.jpg',
  'Sea glare and headland shadow — https://commons.wikimedia.org/wiki/File:Pacific_Coast_at_Bixby_Creek_Bridge_2013.jpg',
  'Bridge spans against the ravine — https://commons.wikimedia.org/wiki/File:Bixby_Bridge_Big_Sur_drone.jpg'
]
const stations = process.argv.slice(2).map(Number)
if (!stations.length)
  stations.push(50, 550, 1110, 1610, 1930, 2130, 2415, 2480, 2610, 2945, 3065, 3160, 3260, 3410, 3900)
if (!stations.every(s => Number.isFinite(s) && s >= 0))
  throw new Error('Expected nonnegative road stations in metres')
const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const out = process.env.OUT || '/tmp/spire-tour'
await mkdir(out, { recursive: true })
await writeFile(out + '/references.txt', studies.join('\n') + '\n')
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
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(async stations => {
    const id = 'spire'
    const { createFilm } = await import('/client/film.js')
    const { lens } = await import('/client/lens.js')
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
    const { createRace, DT } = await import('/shared/sim.js')
    const track = trackFor(id)
    const race = createRace([{ id: 'me', model: 'pack', power: 'pack' }], id, 'tour', 0, false)
    const me = race.cars[0]
    me.x = 0
    me.v = 40
    const paint = roadLight(() => {})
    await paint.select(track)
    const r = new T.WebGLRenderer({ antialias: false })
    r.setSize(800, 450)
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
    r.shadowMap.enabled = true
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
      race.time = me.s / me.v
      const t = stage.tick(race, 5 * DT)
      rig.reset()
      rig.aim(track, me, DT, race.time, 1000, false, 'chase')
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
      stage.update(5 * DT, focus, camera, race, me, 1, false, true)

      paint.update(model, me.s)
      optics.update(camera, sun, model, track, me, false, [model], race, rig)
      optics.focusDevices(bays, camera)
      film(scene, camera, optics, 1)
      const x = (i % cols) * 480,
        y = Math.floor(i / cols) * 296
      ctx.drawImage(r.domElement, x, y, 480, 270)
      ctx.fillText(me.s + ' m', x + 8, y + 288)
      return [
        r.domElement.toDataURL('image/jpeg', 0.95).split(',')[1],
        r.info.render.calls,
        r.info.render.triangles
      ]
    }
    window.sheet = () => sheet.toDataURL('image/jpeg', 0.94).split(',')[1]
  }, stations)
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
