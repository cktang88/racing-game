// Exercise the production renderer without relying on browser screenshots
// of a discarded WebGPU back buffer. Each capture must have a visible car,
// a lit workshop, shades of grey and a distinct body colour.
export async function inspectPhoto(url) {
  const picture = new Image()
  picture.src = url
  await picture.decode()
  const w = 96,
    h = 64
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(picture, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)
  let brightness = 0,
    bright = 0,
    black = 0,
    red = 0,
    coloured = 0,
    clear = 0,
    opaque = 0
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    if (data[i + 3] < 40) {
      clear++
      continue
    }
    opaque++
    const y = (r + 2 * g + b) * 0.25
    brightness += y
    if (y > 145) bright++
    if (y < 50) black++
    if (Math.max(r, g, b) - Math.min(r, g, b) > 42) coloured++
    if (r > 112 && r > 1.22 * g && r > 1.52 * b) red++
  }
  return {
    w: picture.width,
    h: picture.height,
    brightness: Math.round(brightness / Math.max(1, opaque)),
    red,
    bright,
    black,
    coloured,
    clear,
    opaque
  }
}
