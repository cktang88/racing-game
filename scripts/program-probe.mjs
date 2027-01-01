// Inject only in the test tab. Count links, including those started
// between requests, without querying shader status or forcing a flush.
export function countPrograms() {
  const api = WebGL2RenderingContext.prototype
  const link = api.linkProgram, use = api.useProgram, send = self.postMessage
  const used = new WeakSet()
  let count = 0, firstUses = 0, canvas
  api.linkProgram = function (program) {
    canvas = this.canvas
    count++
    return link.call(this, program)
  }
  // A driver can defer work until an already linked program is used.
  // Count the first bind separately, including programs linked on the grid.
  api.useProgram = function (program) {
    if (program && !used.has(program)) {
      used.add(program)
      firstUses++
    }
    return use.call(this, program)
  }
  self.postMessage = function (message, ...rest) {
    if (message?.op === 'frame') {
      message = { ...message, links: count, firstUses }
      // Older builds predate the scene-size readout. Canvas dimensions
      // still give the actual output without a synchronous GL readback.
      if (!message.resolution && canvas) message.resolution = { output: [canvas.width, canvas.height] }
    }
    return send.call(this, message, ...rest)
  }
}
