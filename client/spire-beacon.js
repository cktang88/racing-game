import * as T from 'three'

const { abs, cos, sin, max, hypot } = Math
const { smoothstep } = T.MathUtils

// Sample a transverse slice through the haze around the rotating optic.
// Keep both falloffs in the vertex colours, so neither renderer needs
// a new shader or a texture fetch. Both surfaces still test scene depth.
function scatter(group, name, shaft) {
  const g = new T.PlaneGeometry(2, 2, 24, shaft ? 14 : 24)
  const p = g.attributes.position
  const colour = new T.BufferAttribute(new Float32Array(3 * p.count), 3)
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getY(i)
    let gain
    if (shaft) {
      // Concentrate samples near the glass. The return beam is fainter.
      const x = u * abs(u) * 185
      const width = 2.8 + abs(x) * 0.092
      const density = (1 - v * v) ** 3 / (1 + 9 * v * v)
      gain = ((u < 0 ? 0.36 : 1) * density * (1 - u * u)) / (1 + 0.044 * abs(x))
      p.setXYZ(i, x, width * v, 0)
    } else {
      const r2 = u * u + v * v
      gain = max(0, 1 - r2) ** 3 / (1 + 48 * r2)
      p.setXYZ(i, 17 * u, 17 * v, 0)
    }
    colour.setXYZ(i, gain, gain * 0.68, gain * 0.31)
  }
  g.setAttribute('color', colour)
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      fog: false
    })
  )
  mesh.name = 'Spire · ' + name
  mesh.visible = false
  group.add(mesh)
  return mesh
}

export function stationBeacon(group, track, lamp, centre) {
  const shaft = scatter(group, 'lantern sweep', true)
  const halo = scatter(group, 'Fresnel glow', false)
  const target = track.sample(3138)
  const facing = Math.atan2(target.z - centre.z, target.x - centre.x)
  const base = lamp.color.clone()
  const eye = new T.Vector3(),
    axis = new T.Vector3(),
    across = new T.Vector3(),
    normal = new T.Vector3(),
    basis = new T.Matrix4()
  shaft.position.copy(centre)
  return (kind, station, _side, age, camera) => {
    lamp.color.copy(base)
    // Share the condors' race clock. A seek, a different encounter or
    // reduced motion must drop both passes and restore the steady lamp.
    const live =
      kind === 'condors' &&
      station === 3170 &&
      age > 0 &&
      age < 2.85 &&
      camera?.position.distanceToSquared(centre) < 270 * 270
    shaft.visible = halo.visible = live
    if (!live) return
    const angle = facing + 1.15 * (age - 1.24)
    const strength = smoothstep(age, 0, 0.36) * (1 - smoothstep(age, 1.93, 2.85))
    eye.subVectors(camera.position, centre).normalize()
    axis.set(cos(angle), -0.073, sin(angle)).normalize()
    across.crossVectors(eye, axis)
    // A replay camera can look exactly along the beam.
    if (across.lengthSq() < 1e-8) across.set(-axis.z, 0, axis.x)
    across.normalize()
    normal.crossVectors(axis, across)
    shaft.quaternion.setFromRotationMatrix(basis.makeBasis(axis, across, normal))
    // The headland is higher than the car. A grazing glint peaks as the
    // optic crosses the bearing of the camera, never as a screen overlay.
    const alignment = (eye.x * cos(angle) + eye.z * sin(angle)) / max(0.01, hypot(eye.x, eye.z))
    const glint = max(0, alignment) ** 80
    shaft.material.opacity = strength * (0.99 - 0.6 * glint)
    halo.material.opacity = strength * (0.54 + 3.6 * glint)
    halo.position.copy(centre).addScaledVector(eye, 2.65)
    halo.lookAt(camera.position)
    lamp.color.multiplyScalar(1 + 3.4 * strength * glint)
  }
}
