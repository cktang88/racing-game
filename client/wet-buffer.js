// Each weather batch writes a prefix of its reusable buffers. Keep the
// upload ranges too, so updating the visible part creates no new objects.
export function uploadPrefix(...attributes) {
  const ranges = attributes.map(a => ({ a, range: { start: 0, count: 0 } }))
  return function upload(count) {
    for (const { a, range } of ranges) {
      a.clearUpdateRanges()
      range.count = count * a.itemSize
      a.updateRanges.push(range)
      a.needsUpdate = true
    }
  }
}
