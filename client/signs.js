import { vergePosts } from './verge-posts.js'
import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { brakeBoards } from './brake-boards.js'
import { sightlines } from './sightlines.js'
import { railProfile } from './barriers.js'
import { splitStreets } from './districts.js'
import { texture } from './textures.js'
import { roadSetting } from './road-setting.js'
import { shortcutSign } from './shortcut-sign.js'
import { medianProfile } from './median.js'
import { attenuators } from './attenuators.js'
import { gantrySteps, sailSteps, chevronSteps, raceColours } from './festival.js'
import { flagFall } from './flag-fall.js'
import { nearbyInstances } from './instances.js'
import { dividerRoom, roadSections } from './ribbons.js'
const flat = map => new T.MeshBasicMaterial({ map, side: T.DoubleSide })
const colorMat = color => new T.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.2 })
export function signs(scene, track) {
  return finishBuild(signSteps(scene, track))
}

export function* signSteps(scene, track, timber) {
  const { sample } = track
  const night = track.id === 'nami'
  const { mark, reserve } = sightlines()
  scene.userData.reserveSigns = reserve
  const cull = [yield* chevronSteps(scene, track, mark)]
  yield
  cull.push(brakeBoards(scene, track, mark))
  yield
  const signal = yield* gantrySteps(scene, track, mark)
  yield
  const flags = yield* sailSteps(scene, track)
  yield
  const salute = flagFall(scene, track, raceColours(track.id))
  scene.userData.signals = (ticks, camera, time, me, raceTime, calm, frustum, sunMap) => {
    signal(ticks, camera, me)
    salute(me, raceTime, calm)
    flags(time, camera)
    for (const update of cull) update(camera, frustum, sunMap)
  }
  yield
  const batches = new Map()
  function prop(mat, s, x, h, w, y, d, yaw = 0, lean = 0, route = 0) {
    const p = sample(s, x, route),
      obj = new T.Object3D()
    obj.position.set(p.x, p.y + h, p.z)
    obj.rotation.set(0, -p.heading + yaw, lean, 'YXZ')
    obj.scale.set(w, y, d)
    obj.updateMatrix()
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(obj.matrix)
    return obj.matrix
  }
  const legs = (mat, s, x, h, d, route) => prop(mat, s, x, h / 2, d, h, d, 0, 0, route)
  const navy = colorMat('#172334'),
    uprights = colorMat('#ffffff')
  const reflectors = new T.MeshBasicMaterial()
  const steel = [],
    wood = [],
    lenses = []
  const verge = vergePosts(scene, track, timber, cull)
  for (const section of splitStreets(track, roadSections(track))) {
    const { rail, id, edge, divider, cut, start, end, route } = section
    yield
    const profile = railProfile(track, rail, id)
    if (profile.dune) continue
    if (profile.stone || profile.split || profile.rock) {
      if (id !== 'catch' || route) verge.place(section, profile)
      continue
    }
    const { pitch, top, colour, lens, leg } = profile
    const post = new T.Color(colour)
    const glow = new T.Color(lens).multiplyScalar(night ? 1.91 : 1.04)
    const count = Math.ceil((end - start) / pitch)
    for (const side of [-1, 1]) {
      if (profile.dividerOnly && !divider(side)) continue
      const offset = edge(side, profile.wood ? 0.224 : 0.34)
      for (let i = 0; i < count; i++) {
        const s = start + ((end - start) * i) / count
        const median = divider(side)
        if (median && medianProfile(cut, s).rail < 0.96) continue
        const x = typeof offset === 'number' ? offset : offset(s)
        const width = median ? Math.min(leg, dividerRoom(cut, s) * 0.25) : leg
        const height = top + 0.045
        if (profile.wood) {
          const phase = s * 3.71 + side
          const sway = width / leg
          const h = height + 0.047 * Math.sin(phase) + 0.061
          const foot = median ? 0.018 : -0.45
          const material = timber || uprights
          prop(
            material,
            s,
            x,
            (h + foot) / 2,
            width,
            h - foot,
            leg,
            0.14 * sway * Math.sin(phase * 1.3),
            0.033 * sway * Math.cos(phase),
            route
          )
          const tone = post.clone().multiplyScalar(0.84 + 0.16 * Math.cos(2.42 * s))
          ;(timber ? wood : steel).push(tone)
          continue
        }
        prop(uprights, s, x, height / 2, width, height, leg, 0, 0, route)
        steel.push(post)
        prop(reflectors, s, x - 0.018 * side, height - 0.03, width * 1.05, 0.078, leg + 0.02, 0, 0, route)
        lenses.push(glow)
      }
    }
  }
  verge.flush()
  // The inset arrows mark a cut before the driver must commit. The grid
  // sign includes a legible destination and the actual distance saved.
  cull.push(attenuators(scene, track))
  for (const cut of track.cuts) {
    yield
    const { side, start, end, name, length } = cut
    // Give the driver the Belfry choice before the market joust.
    // A post beside the middle of the field hides the falling rider.
    const at = start - (track.id === 'vale' && name === 'Belfry' ? 70 : 41)
    const setting = roadSetting(track, at)
    if (setting) {
      cull.push(shortcutSign(scene, track, cut, at, setting, mark, prop))
      continue
    }
    const sign = flat(
      texture(1024, 320, (c, w, h) => {
        c.fillStyle = '#172738'
        c.fillRect(0, 0, w, h)
        c.fillStyle = night ? '#ff79cf' : '#b0fa66'
        c.fillRect(0, 0, w, 92)
        c.fillStyle = '#122037'
        c.font = 'italic 900 67px Arial'
        c.fillText('SHORTCUT    −' + Math.round(end - start - length) + ' m', 32, 69, 934)
        c.fillStyle = '#f9faf8'
        c.font = 'italic 900 136px Arial'
        c.fillText(name.toUpperCase(), side > 0 ? 34 : 234, 250, 748)
        c.translate(side > 0 ? 890 : 135, 196)
        c.scale(side, 1)
        c.strokeStyle = night ? '#ff99d1' : '#b0fa66'
        c.lineWidth = 25
        c.beginPath()
        c.moveTo(-54, 62)
        c.lineTo(54, -46)
        c.lineTo(-55, -46)
        c.moveTo(54, -46)
        c.lineTo(54, 55)
        c.stroke()
      })
    )
    mark(prop(sign, at, 6.6 * side, 6.9, 7.1, 2.2, 0.14))
    prop(navy, at + 0.22, 6.6 * side, 6.9, 7.29, 2.4, 0.24)
    legs(navy, at + 0.18, 9.63 * side, 7.55, 0.32)
  }
  for (const [mat, matrices] of batches) {
    const shape = mat === timber ? new T.CylinderGeometry(0.47, 0.53, 1, 9) : new T.BoxGeometry()
    const mesh = new T.InstancedMesh(shape, mat, matrices.length)
    const tints = mat === reflectors ? lenses : mat === uprights ? steel : mat === timber ? wood : null
    if (tints) mesh.setColorAt(0, tints[0])
    cull.push(nearbyInstances(mesh, matrices, mat === reflectors ? 158 : 245, tints))
    mesh.castShadow = mat === navy || mat === timber
    mesh.receiveShadow = mat === timber
    scene.add(mesh)
  }
}
