// Inject only in the test tab. Count links, including those started
// between requests, without querying shader status or forcing a flush.
export function countPrograms() {
  const api = WebGL2RenderingContext.prototype
  const link = api.linkProgram, send = self.postMessage
  let count = 0
  api.linkProgram = function (program) {
    count++
    return link.call(this, program)
  }
  self.postMessage = function (message, ...rest) {
    if (message?.op === 'frame') message = { ...message, links: count }
    return send.call(this, message, ...rest)
  }
}
