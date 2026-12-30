// Load independently of the main bundle, so a stale asset URL after a
// release can still present a useful recovery action.
;(() => {
  const root = document.getElementById('loading')
  const retry = document.getElementById('retry')
  const compatibility = document.getElementById('compatibility')
  const message = root.querySelector('p')
  const title = root.querySelector('strong')
  const bar = root.querySelector('progress')
  const clock = document.getElementById('boot-time')
  const start = performance.now()
  function elapsed() {
    clock.textContent =
      (bar.value ? 'Step ' + bar.value + ' of ' + bar.max + ' · ' : '') +
      Math.floor((performance.now() - start) / 1000) +
      ' s elapsed'
  }
  const timer = setInterval(elapsed, 1000)
  const nav = root.querySelector('nav')
  retry.href = location.href
  retry.onclick = e => {
    // A same-URL link with a room code would otherwise navigate within the document.
    e.preventDefault()
    location.reload()
  }
  const path = new URL(location.href)
  path.searchParams.set('gpu', '0')
  compatibility.href = path.href
  function failed(reason) {
    if (root.dataset.failed) return
    const gpu = document.body.dataset.renderer === 'webgpu'
    root.dataset.failed = 'true'
    for (const el of document.body.children) if (el !== root) el.inert = true
    root.hidden = nav.hidden = message.hidden = false
    bar.hidden = true
    clock.hidden = true
    clearInterval(timer)
    compatibility.hidden = !gpu
    title.textContent =
      reason === 'download'
        ? 'Couldn’t load the game'
        : reason === 'game'
          ? 'Game interrupted'
          : reason === 'device'
            ? 'Graphics interrupted'
            : 'Graphics unavailable'
    message.textContent =
      reason === 'download'
        ? 'Check your connection and retry to load the latest version.'
        : reason === 'game'
          ? 'Restart the game to try again. Your saved cars and records will be kept.'
          : gpu
            ? 'The graphics device stopped responding. Switch to WebGL to reopen the game.'
            : 'Use a browser with WebGL 2 and hardware acceleration enabled, then try again.'
    root.setAttribute('role', 'alert')
    retry.focus()
  }
  window.addEventListener(
    'error',
    e => {
      if (root.hidden) return
      const sheet = e.target instanceof HTMLLinkElement && e.target.rel === 'stylesheet'
      if (e.target instanceof HTMLScriptElement || sheet) failed('download')
      else if (e.error) failed('game')
    },
    true
  )
  window.addEventListener('unhandledrejection', e => {
    if (!root.hidden) failed(/WebGL context|GPUDevice/.test(e.reason?.message) ? 'graphics' : 'game')
  })
  root.addEventListener('stalled', e => failed(e.detail))
  root.addEventListener('loadingstage', e => {
    if (root.dataset.failed) return
    bar.value = e.detail.step
    title.textContent = e.detail.label
    elapsed()
    if (bar.value === bar.max) clearInterval(timer)
  })
})()
