import * as T from 'three'

// scripts/bake-coursers.py packs two resolutions of the same rig. The
// shared pose samples are in saddle space, including the joint pivots.
export const stride = 0.45
export const chargeSpeed = 9.1
export const strikes = [0.47, 0.26, 0.23, 0]
const toeJoints = [33, 44, 38, 49]
const scale = 1.58 / 1.313
const joints = 52
const samples = 54

export function readCoursers(bytes, compact) {
  const data = new DataView(bytes)
  if (
    data.getUint32(0) !== 0x42563031 ||
    data.getUint16(4, true) !== joints ||
    data.getUint16(6, true) !== samples
  )
    throw new Error('Invalid Bellfort courser rig')
  let p = 8
  const frames = new Float32Array(joints * samples * 4)
  for (let i = 0; i < frames.length; i++, p += 2) frames[i] = data.getInt16(p, true) / 8192
  // Both versions use the same 20 byte interleaved layout. Skip the
  // higher detail unconditionally on phones, including its colour pass.
  if (compact) p += 4 + 20 * data.getUint16(p, true) + 6 * data.getUint16(p + 2, true)
  const n = data.getUint16(p, true)
  const faces = data.getUint16(p + 2, true)
  p += 4
  const position = new T.BufferAttribute(new Float32Array(n * 3), 3)
  const normal = new T.BufferAttribute(new Float32Array(n * 3), 3)
  const index = new T.BufferAttribute(new Uint16Array(n * 4), 4)
  const weight = new T.BufferAttribute(new Float32Array(n * 4), 4)
  const colors = [new Float32Array(n * 3), new Float32Array(n * 3)]
  const c = new T.Color()
  for (let i = 0; i < n; i++, p += 20) {
    position.setXYZ(
      i,
      data.getInt16(p, true) / 10000,
      data.getInt16(p + 2, true) / 10000,
      data.getInt16(p + 4, true) / 10000
    )
    normal.setXYZ(i, data.getInt8(p + 6) / 127, data.getInt8(p + 7) / 127, data.getInt8(p + 8) / 127)
    for (let j = 0; j < 2; j++) {
      const q = p + 9 + 3 * j
      c.setRGB(
        data.getUint8(q) / 255,
        data.getUint8(q + 1) / 255,
        data.getUint8(q + 2) / 255,
        T.SRGBColorSpace
      ).toArray(colors[j], 3 * i)
    }
    const a = data.getUint8(p + 18),
      b = data.getUint8(p + 19)
    index.setXYZW(i, data.getUint8(p + 15), data.getUint8(p + 16), data.getUint8(p + 17), 0)
    weight.setXYZW(i, a / 255, b / 255, (255 - a - b) / 255, 0)
  }
  const triangles = new T.BufferAttribute(new Uint16Array(bytes, p, faces * 3), 1)
  const coats = colors.map(color => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', position)
    g.setAttribute('normal', normal)
    g.setAttribute('skinIndex', index)
    g.setAttribute('skinWeight', weight)
    g.setAttribute('color', new T.BufferAttribute(color, 3))
    g.setIndex(triangles)
    return g
  })
  return { frames, coats, compact }
}

export function courser({ frames, coats, compact }, grey) {
  const root = new T.Group()
  const coat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.69 })
  const body = new T.SkinnedMesh(coats[grey ? 1 : 0], coat)
  body.name = grey ? 'Bellfort · dapple grey' : 'Bellfort · bay'
  body.frustumCulled = false
  body.receiveShadow = body.castShadow = !compact
  root.add(body)
  const bones = Array.from({ length: joints }, () => {
    const joint = new T.Bone()
    joint.matrixAutoUpdate = false
    body.add(joint)
    return joint
  })
  body.bind(new T.Skeleton(bones))
  const seat = new T.Vector3()
  const toes = strikes.map(() => new T.Vector3())
  // Blend the two adjacent rotations along the short arc. The constant
  // world speed and the toe's reverse motion cancel during stance.
  function gait(phase) {
    const u = (phase - Math.floor(phase)) * samples
    const frame = Math.floor(u)
    const f = u - frame
    for (let i = 0; i < joints; i++) {
      const a = (frame * joints + i) * 4,
        b = (((frame + 1) % samples) * joints + i) * 4
      let c = frames[a] * (1 - f) + frames[b] * f,
        s = frames[a + 1] * (1 - f) + frames[b + 1] * f
      const norm = 1 / Math.sqrt(c * c + s * s)
      c *= norm
      s *= norm
      const y = frames[a + 2] * (1 - f) + frames[b + 2] * f,
        z = frames[a + 3] * (1 - f) + frames[b + 3] * f
      bones[i].matrix.set(1, 0, 0, 0, 0, c, s, y, 0, -s, c, z, 0, 0, 0, 1)
      bones[i].matrixWorldNeedsUpdate = true
    }
    seat.set(0, 1.58, 0).applyMatrix4(bones[0].matrix)
    for (let i = 0; i < 4; i++)
      toes[i]
        .set((i % 2 ? -1 : 1) * 0.107 * scale, 0, (i < 2 ? -0.527 : 0.552) * scale)
        .applyMatrix4(bones[toeJoints[i]].matrix)
  }
  gait(0)
  return { root, body, bones, gait, seat, toes }
}
