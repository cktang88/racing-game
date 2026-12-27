// Stream the score independently of the short, latency-sensitive effects.
// At most two elements exist, even while the host is changing circuits.
const levels = { 'Lido-Days': 0.33, Sunbreak: 0.23, Cinder: 0.267, Nightshift: 0.273 }
export function createScore() {
  let ctx,
    menu,
    race,
    selection,
    active,
    volume = 0.85,
    silent = false
  function voice(name) {
    const source = new Audio()
    source.loop = true
    source.preload = 'auto'
    source.src = '/' + name + '.mp3'
    const gain = ctx?.createGain()
    let input
    if (gain) {
      input = ctx.createMediaElementSource(source)
      input.connect(gain).connect(ctx.destination)
      gain.gain.value = 0
    } else source.volume = 0
    return { source, gain, input, name }
  }
  function release(v) {
    if (!v) return
    clearTimeout(v.stop)
    v.source.pause()
    v.input?.disconnect()
    v.gain?.disconnect()
    v.source.removeAttribute('src')
    v.source.load()
  }
  function mix(v, play) {
    if (!v) return
    clearTimeout(v.stop)
    const audible = play && !silent && volume > 0 && !document.hidden
    const level = audible ? levels[v.name] * volume : 0
    if (v.gain) v.gain.gain.setTargetAtTime(level, ctx.currentTime, silent ? 0.012 : 0.067)
    else v.source.volume = level
    if (audible) {
      if (v.source.paused) v.source.play().catch(() => {})
    } else if (silent || document.hidden || !volume) v.source.pause()
    else if (!v.source.paused) v.stop = setTimeout(() => v.source.pause(), 420)
  }
  function refresh() {
    mix(menu, active === menu)
    mix(race, active === race)
  }
  function unlock(context) {
    if (!menu) {
      ctx = context
      menu = voice('Lido-Days')
      active = menu
      if (selection) prepare(selection)
    }
    if (active?.source.paused) refresh()
  }
  function prepare(name) {
    if (!Object.hasOwn(levels, name) || name === 'Lido-Days') return
    selection = name
    if (!menu || race?.name === name) return
    release(race)
    race = voice(name)
  }
  function sync(playing, muted, musicVolume) {
    silent = muted
    volume = musicVolume
    const desired = playing ? race : menu
    if (active !== desired && desired && playing) {
      // The breakbeat's saxophone enters with the second lap of a
      // standard port race. Full track remains in the loop on long races.
      desired.source.currentTime = desired.name === 'Nightshift' ? 11.16 : 0
    }
    active = desired
    refresh()
  }
  return { unlock, prepare, sync }
}
