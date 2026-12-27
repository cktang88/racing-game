import * as T from 'three'
import { texture } from './textures.js'
import { roadSections } from './ribbons.js'
const flat = map => new T.MeshBasicMaterial({ map, side: T.DoubleSide })
const colorMat = color => new T.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.2 })
export function signs(scene, track, strip) {
  const { sample, length: LENGTH } = track
  const night = track.id === 'nami',
    desert = track.id === 'caldera'
  const primary = night ? '#fe498e' : desert ? '#ef6e17' : '#fa383c'
  const accent = night ? '#adf9fa' : desert ? '#fff174' : '#ffed42'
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
  }
  const legs = (mat, s, x, h, d, route) => prop(mat, s, x, h / 2, d, h, d, 0, 0, route)
  const navy = colorMat('#172334'),
    red = colorMat(primary),
    silver = colorMat('#dde4ea')
  const pennants = [primary, '#142030'].map(col =>
    flat(
      texture(128, 512, (c, w, h) => {
        c.fillStyle = col
        c.fillRect(0, 0, w, h)
        c.translate(0, h)
        c.rotate(-Math.PI / 2)
        c.fillStyle = 'white'
        c.font = 'italic 900 76px Arial'
        c.fillText('TURBOLIDO', 25, 90, 440)
      })
    )
  )
  for (const s of [10, 22, 34, 534, 546, 558, 815, 827, 839, 1260, 1272, 1284, LENGTH - 16]) {
    for (const sign of [1, -1]) {
      if (track.branch(s)?.side === sign) continue
      prop(navy, s, 10 * sign, 3, 0.08, 6, 0.08, 0, -sign * 0.16)
      prop(pennants[s % 3 === 1 ? 1 : 0], s, sign * 10.66, 4.6, 1.1, 4.2, 0.05, -sign * 0.6, -sign * 0.16)
    }
  }
  for (const sign of [1, -1]) {
    const arrow = flat(
      texture(128, 128, (c, w, h) => {
        c.fillStyle = '#182032'
        c.fillRect(0, 0, w, h)
        c.lineWidth = 4
        c.strokeStyle = '#b8c6d5'
        c.strokeRect(2, 2, 124, 124)
        c.strokeStyle = accent
        c.lineWidth = 32
        if (sign < 0) {
          c.translate(w, 0)
          c.scale(-1, 1)
        }
        c.beginPath()
        c.moveTo(36, 11)
        c.lineTo(92, 64)
        c.lineTo(36, 117)
        c.stroke()
      })
    )
    for (let s = 24; s < LENGTH - 50; s += 6) {
      if ((sample(s - 8).curvature + sample(s).curvature + sample(s + 8).curvature) * sign < 0.036) continue
      if (track.branch(s)?.side === -sign) continue
      prop(arrow, s, -sign * 10.6, 2, 2.35, 2.1, 0.15, sign * 0.78)
      prop(navy, s, -sign * 10.6, 0.32, 0.18, 1.25, 0.18)
    }

    prop(navy, 0, 10 * sign, 3.6, 0.95, 7.2, 1.35)
    prop(red, 0, 9.5 * sign, 3.2, 0.13, 6.5, 1.46)
  }
  const reflectors = new T.MeshBasicMaterial({ color: night ? '#ff3d7b' : '#ffbd47' })
  for (const { edge, start, end, route } of roadSections(track)) {
    for (const side of [-1, 1]) {
      const offset = edge(side, 0.36)
      for (let s = start; s < end; s += 4.7) {
        const x = typeof offset === 'number' ? offset : offset(s)
        legs(silver, s, x, 0.79, 0.17, route)
        prop(reflectors, s, x, 0.78, 0.14, 0.09, 0.16, 0, 0, route)
      }
    }
  }
  // The inset arrows mark a cut before the driver must commit. The grid
  // sign includes a legible destination and the actual distance saved.
  const invitation = new T.MeshBasicMaterial({ color: night ? '#ff62c5' : '#abff65', side: T.DoubleSide })
  const lens = new T.MeshBasicMaterial({ color: 0xffc53c })
  const cushion = flat(
    texture(256, 384, (c, w, h) => {
      c.fillStyle = '#26313b'
      c.fillRect(0, 0, w, h)
      for (let j = 0; j < 6; j++) {
        c.fillStyle = j % 2 ? '#ffe353' : '#ff762d'
        c.beginPath()
        c.moveTo(8, j * 64 + 73)
        c.lineTo(128, j * 64 - 18)
        c.lineTo(w - 8, j * 64 + 73)
        c.lineTo(w - 8, j * 64 + 105)
        c.lineTo(128, j * 64 + 14)
        c.lineTo(8, j * 64 + 105)
        c.fill()
      }
      c.fillStyle = '#effcfa'
      c.fillRect(0, 9, w, 12)
      c.fillRect(0, h - 20, w, 12)
    })
  )
  for (const cut of track.cuts) {
    const { side, start, end, name, length } = cut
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
    const at = start - 41
    prop(cushion, start, 2.5 * side, 0.5, 0.69, 1.02, 0.6)
    prop(navy, start, 2.5 * side, 1.065, 0.72, 0.09, 0.64)
    prop(lens, start, 2.5 * side, 1.18, 0.32, 0.15, 0.25)
    prop(sign, at, 6.6 * side, 6.9, 7.1, 2.2, 0.14)
    prop(navy, at + 0.22, 6.6 * side, 6.9, 7.29, 2.4, 0.24)
    legs(navy, at + 0.18, 9.63 * side, 7.55, 0.32)
    for (let n = 0; n < 3; n++) {
      const s = start - 23 + n * 7,
        x = side * 5.74
      const z = t => x + (2 * t - 1) * side
      strip(
        invitation,
        t => z((t - s) / 3) - 0.29,
        t => z((t - s) / 3) + 0.29,
        0.047,
        0.047,
        s,
        s + 3
      )
      strip(
        invitation,
        side > 0 ? x + 1.03 : x - 1.28,
        side > 0 ? x + 1.28 : x - 1.03,
        0.049,
        0.049,
        s + 0.78,
        s + 3
      )
      strip(
        invitation,
        side > 0 ? x - 0.43 : x - 1.29,
        side > 0 ? x + 1.29 : x + 0.43,
        0.051,
        0.051,
        s + 2.54,
        s + 3
      )
    }
  }
  const start = flat(
    texture(2048, 256, (c, w, h) => {
      c.fillStyle = '#10202f'
      c.fillRect(0, 0, w, h)
      c.fillStyle = 'white'
      c.font = 'italic 900 188px Arial'
      c.textAlign = 'center'
      c.fillText('TURBOLIDO', w / 2, 190, 1330)
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++)
          if ((i + j) % 2 === 0) {
            c.fillRect(64 * i, 64 * j, 64, 64)
            c.fillRect(w - 64 * (i + 1), 64 * j, 64, 64)
          }
    })
  )
  prop(start, 0, 0, 6.65, 21, 2.45, 1.6)
  prop(red, 0, 0, 5.4, 21, 0.12, 1.61)
  // Tubular overhead truss and luminaires.
  for (const z of [-0.86, 0.86]) {
    prop(silver, z, 0, 7.98, 21.25, 0.09, 0.095)
    prop(silver, z, 0, 5.28, 21.25, 0.09, 0.095)
    for (let k = -10; k <= 10; k++) prop(silver, z, k, 8.12, 0.075, 0.46, 0.09, 0, k % 2 ? 0.45 : -0.45)
  }
  const lamps = new T.MeshBasicMaterial({ color: night ? '#77cfff' : '#fff6c7' })
  for (let x = -8; x <= 8; x += 2) {
    prop(navy, -0.62, x, 5.23, 0.93, 0.15, 0.35)
    prop(lamps, -0.62, x, 5.15, 0.8, 0.035, 0.24)
  }
  for (const [mat, matrices] of batches) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, matrices.length)
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.castShadow = mat === navy || mat === start || mat === red
    scene.add(mesh)
  }
}
