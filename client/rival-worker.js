import { prepareBody } from './car.js'
import { bodyTransfer } from './rival-body.js'

// The main thread requests each key only once. Transfer its backing
// buffers and release the worker when the roster is complete.
self.onmessage = ({ data: { id, trike, detailed } }) => {
  const kit = prepareBody(id, trike, detailed)
  self.postMessage({ id, trike, detailed, kit }, bodyTransfer(kit))
}
