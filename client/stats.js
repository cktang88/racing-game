// "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)" says
// one useful thing to a player. Keep the chip and drop the plumbing.
export function gpuName(raw = '') {
  const angle = /^ANGLE \([^,]*, (.+?)(?:, [^,]*)?\)$/.exec(raw)
  return (angle ? angle[1] : raw)
    .replace(/^ANGLE Metal Renderer: /, '')
    .replace(/^Vulkan [\d.]+ \((.+)\)$/, '$1')
    .replace(/\s*\(0x[\da-f]+\)/gi, '')
    .replace(/ (?:Direct3D|OpenGL|vs_\d).*$/, '')
    .trim()
    .slice(0, 48)
}

// Frames count finished pictures, not page refreshes. A still menu stops
// drawing on purpose, so it reads as idle instead of zero.
export function frameStats(every = 500) {
  let start, last, frames = 0, worst = 0, drawn = false
  return {
    draw() {
      drawn = true
    },
    tick(now) {
      if (drawn) {
        drawn = false
        if (last !== undefined) worst = Math.max(worst, now - last)
        last = now
        frames++
      }
      start ??= now
      const elapsed = now - start
      if (elapsed < every) return null
      const sample = { fps: frames ? (1000 * frames) / elapsed : 0, worst }
      start = now
      frames = worst = 0
      if (!sample.fps) last = undefined
      return sample
    }
  }
}

export function statsLine({ fps, worst }, { renderer, name, resolution, ping }) {
  const line = [fps ? Math.round(fps) + ' FPS' : 'Idle']
  if (fps) line.push(Math.round(worst) + ' ms slowest')
  if (renderer) line.push(renderer === 'webgpu' ? 'WebGPU' : 'WebGL')
  if (name) line.push(name)
  if (resolution) {
    const [scene, output] = [resolution.scene, resolution.output].map(size => size.join('×'))
    line.push(scene === output ? scene : scene + ' → ' + output)
  }
  if (Number.isFinite(ping)) line.push(Math.round(ping) + ' ms ping')
  return line.join(' · ')
}
