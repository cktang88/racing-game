// Percentile of a list of frame times by nearest rank.
export function percentile(values, p) {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))]
}
export function summarize(times) {
  if (!times.length) return null
  const mean = times.reduce((a, b) => a + b, 0) / times.length
  const round = n => Math.round(n * 100) / 100
  // One percent low: the average rate over the slowest hundredth.
  const slowest = times.toSorted((a, b) => b - a).slice(0, Math.max(1, Math.ceil(times.length / 100)))
  return {
    frames: times.length,
    ms: round(mean),
    median: round(percentile(times, 0.5)),
    p95: round(percentile(times, 0.95)),
    fps: round(1000 / mean),
    low: round((1000 * slowest.length) / slowest.reduce((a, b) => a + b, 0))
  }
}
// The same tests in both directions, so a laptop that heats up during a run
// does not flatter whichever test happens to come first.
export const TIERS = [
  { key: 'rescue', label: '720p, scenery reduced, plain stretch', pin: { scale: 0.6, lean: true } },
  { key: 'plain', label: '720p, plain stretch', pin: { scale: 0.6, upscale: false } },
  { key: 'upscaled', label: '720p, FSR upscaled', pin: { scale: 0.6 } },
  { key: 'full', label: 'Adaptive at full size', pin: { scale: 1 } },
  { key: 'maximum', label: 'Maximum', quality: 'ultra' }
]
export const schedule = () => [...TIERS, ...TIERS.toReversed()]
