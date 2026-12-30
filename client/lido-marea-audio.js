// Two four-bladed props turn at slightly different speeds. Their blade
// pulses beat against each other, with a wide rush below the prop note.
// Build only during a local pass and leave no idle voices on other maps.
export function mareaVoice(ctx, mix, layers) {
  let pulse, playing
  function start(time) {
    const engine = layers.pan(mix)
    const bus = layers.gain(engine)
    const wash = layers.gain(layers.pan(mix, -0.63))
    if (!pulse) {
      const partials = new Float32Array([0, 1, 0.69, 0.47, 0.31, 0.23, 0.22, 0.14, 0.05, 0.09, 0.06])
      pulse = ctx.createPeriodicWave(new Float32Array(partials.length), partials)
    }
    function prop() {
      const shaft = ctx.createOscillator()
      shaft.setPeriodicWave(pulse)
      shaft.connect(layers.gain(bus, 0.17))
      shaft.start(time)
      return shaft
    }
    const port = prop(),
      starboard = prop()
    const wind = layers.source(0.42)
    const rush = ctx.createBiquadFilter()
    rush.type = 'bandpass'
    rush.Q.value = 0.63
    wind.connect(rush).connect(layers.gain(bus, 0.46))
    // Spray breaks up over the bay and stays there as the engines cross.
    const water = ctx.createBiquadFilter()
    water.type = 'bandpass'
    water.Q.value = 0.71
    wind.connect(water).connect(wash)
    wind.onended = () => {
      bus.disconnect()
      wash.disconnect()
    }
    return {
      update(p, now, fresh) {
        const tune = (param, value) => layers.tune(param, value, now, 0.031, fresh)
        if (engine.pan) tune(engine.pan, p.pan)
        tune(port.frequency, 83.5 * p.rate)
        tune(starboard.frequency, 85.4 * p.rate)
        tune(rush.frequency, 523 * p.rate)
        bus.gain.setTargetAtTime(p.level, now, 0.025)
        const drop = Math.max(0, Math.min(1, (p.age - 1.1) * 2, (4.1 - p.age) * 0.97))
        tune(water.frequency, 2950 - 2030 * drop)
        wash.gain.setTargetAtTime(0.51 * drop * p.level, now, 0.061)
      },
      stop(now) {
        for (const out of [bus, wash]) out.gain.setTargetAtTime(0, now, 0.011)
        for (const source of [port, starboard, wind]) source.stop(now + 0.06)
      }
    }
  }
  return (p, now, fresh) => {
    if (!p || fresh) {
      playing?.stop(now)
      playing = null
    }
    if (!p) return
    const first = !playing
    playing ??= start(now)
    playing.update(p, now, first)
  }
}
