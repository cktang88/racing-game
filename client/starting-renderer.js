// Bring the controls up before downloading Three.js, requesting an adapter
// or compiling shaders. Only commands survive startup. Each frame will be
// rendered from the latest simulation once the device becomes available.
export function startingRenderer(open, ready, fail) {
  let pending = [], selection = 0
  const api = {
    software: false,
    stale: true,
    render: () => false,
    drawComplete: () => false,
    loadingStatus: () => ['Starting graphics', 1],
    photograph: async () => null,
    // A player may save a car before 3D is available. Let the queued
    // commands run first and never capture a later edit for that slot.
    async portrait() {
      const requested = selection
      const renderer = await open
      return requested === selection ? renderer.portrait() : null
    }
  }
  for (const name of [
    'configure',
    'prepare',
    'select',
    'customize',
    'setup',
    'rewind',
    'rotate',
    'zoom',
    'inspect',
    'fullView',
    'shake',
    'impact',
    'event'
  ]) {
    api[name] = (...args) => {
      if (!pending) return
      if (name === 'customize' || name === 'setup') selection++
      // A held input may emit hundreds of camera increments while offline.
      const last = pending.at(-1)
      if (last?.name === name) {
        if (name === 'rotate' && args.length && last.args.length) {
          last.args[0] += args[0]
          last.args[1] = (last.args[1] || 0) + (args[1] || 0)
          return
        }
        if (name === 'zoom') {
          last.args[0] *= args[0]
          return
        }
        if (['prepare', 'configure', 'select', 'customize', 'inspect'].includes(name)) pending.pop()
      }
      pending.push({ name, args })
    }
  }
  open
    .then(renderer => {
      // The garage and lobby keep this object. Install the real methods and
      // live getters once, leaving no proxy on the racing hot path.
      Object.defineProperties(api, Object.getOwnPropertyDescriptors(renderer))
      const commands = pending
      pending = null
      ready(renderer)
      for (const { name, args } of commands) renderer[name]?.(...args)
    })
    .catch(error => {
      pending = null
      fail(error)
    })
  return api
}
