import { paintCanvas, webpPortrait } from './paint-source.js'
import * as T from 'three'
import { aimBay, bayPose, carOutline } from './bay-camera.js'

// Save a small transparent, consistently framed portrait, even if the editor
// is zoomed into the brakes. Borrow the car only for the synchronous draw.
// No second renderer, model or high-resolution framebuffer survives a save.
export async function carPortrait(renderer, gpu, car, probe) {
  const w = 384,
    h = 192
  const target = new T.WebGLRenderTarget(w, h, { colorSpace: T.SRGBColorSpace })
  const scene = new T.Scene()
  scene.environment = probe
  scene.environmentIntensity = 1.52
  const key = new T.DirectionalLight(0xfff1d8, 2.8)
  const edge = new T.DirectionalLight(0xa5ccff, 3.4)
  key.position.set(-5, 6, -3)
  edge.position.set(3, 3, 4)
  scene.add(key, edge, new T.HemisphereLight(0xe5f1ff, 0xccc2d1, 1.2))
  const camera = new T.PerspectiveCamera(26, 2, 0.16, 36)
  const pose = {
    ...bayPose({ view: 'nose', full: true }, w, h),
    yaw: -2.168,
    height: 2.218,
    width: 0.955,
    heightLimit: 0.93
  }
  const parent = car.parent,
    position = car.position.clone(),
    rotation = car.quaternion.clone()
  const shadow = car.userData.shadow
  const previous = renderer.getRenderTarget(),
    alpha = renderer.getClearAlpha()
  const contact = shadow.visible,
    visible = car.visible
  try {
    try {
      scene.add(car)
      shadow.visible = false
      car.visible = true
      car.position.set(0, 0, 0)
      car.quaternion.identity()
      aimBay(camera, pose, carOutline(car), w, h)
      if (gpu) car.traverse(gpu.prepare)
      renderer.setRenderTarget(target)
      renderer.setClearAlpha(0)
      renderer.render(scene, camera)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.setClearAlpha(alpha)
      parent.add(car)
      car.visible = visible
      shadow.visible = contact
      car.position.copy(position)
      car.quaternion.copy(rotation)
      car.updateMatrixWorld()
    }
    const bytes = gpu
      ? await renderer.readRenderTargetPixelsAsync(target, 0, 0, w, h)
      : await renderer.readRenderTargetPixelsAsync(target, 0, 0, w, h, new Uint8Array(w * h * 4))
    const frame = paintCanvas()
    frame.width = w
    frame.height = h
    const ctx = frame.getContext('2d')
    const page = ctx.createImageData(w, h)
    const stride = w * 4
    for (let y = 0; y < h; y++) {
      const from = (gpu ? y : h - 1 - y) * stride
      page.data.set(bytes.subarray(from, from + stride), y * stride)
    }
    ctx.putImageData(page, 0, 0)
    const thumb = paintCanvas()
    thumb.width = w / 2
    thumb.height = h / 2
    thumb.getContext('2d').drawImage(frame, 0, 0, w / 2, h / 2)
    return webpPortrait(thumb)
  } finally {
    target.dispose()
  }
}
