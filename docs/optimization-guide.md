# Optimization guide

What made Turbolido faster and more responsive, what Safari needed, and what didn't work. Read this before touching the renderer, the render worker, the build or the netcode.

[Rules](#rules-to-keep) · [Safari](#safari) · [WebGPU](#webgpu) · [Adaptive graphics](#adaptive-graphics) · [Upscaling](#upscaling) · [Network feel](#network-feel) · [Measuring](#measure-it) · [Dead ends](#what-didnt-work) · [Shipping](#shipping)

## Rules to keep

1. **Never import a worker's entry file from another chunk.** Safari runs the worker twice. `npm run verify:build` fails if it happens.
2. **Keep `client/render-worker.js` free of static imports.** The real worker lives in `client/render-core.js`.
3. **Never race below 1280 × 720.** Anything smaller is unreadable at speed. The floor is `MIN_SCENE_PIXELS` in `client/frame-budget.js`.
4. **Only lower graphics when drawing is slow.** Judge drawing time, not the gap between frames.
5. **Warm it before GO.** A shader or texture first used in a bend is a freeze in that bend.
6. **Compare on the same device, with the page in front.** Use [`/benchmark`](#measure-it).
7. **A new root file has to be listed in both `Dockerfile` and `.dockerignore`.**

## Safari

### The worker that ran twice

**Symptom.** Safari on WebGPU stopped with "Game interrupted" and `TypeError: Object.assign requires that input parameter not be null or undefined` in the render worker. Chrome was fine. Safari on WebGL was fine. The benchmark page was fine too, since it draws on the page instead of in a worker.

**Cause.** The bundler put Three.js and other shared code in the render worker's entry file. The WebGPU code loads later as its own chunk, and that chunk imported the shared code back from the entry. Safari then evaluates the entry [a second time](https://bugs.webkit.org/show_bug.cgi?id=324459). The new copy replaced `self.onmessage` but had never received `start`, so the first `resize` hit an empty state.

**Fix.** The entry only queues messages and calls `import('./render-core.js')`. Shared code now lands in the core chunk, which is safe to import. The build check looks at every chunk for an import of a worker entry.

**Status.** The cause was traced in the deployed files and matches the WebKit report. The fixed build was tested in Chromium. Add a note here once it has been confirmed in Safari.

### Other Safari differences

| Difference | Effect here | What we do |
| --- | --- | --- |
| Copying a canvas into a WebGPU texture [can be very slow](https://bugs.webkit.org/show_bug.cgi?id=294602) | Suspected in slow loading and late stutter | On WebGPU, the worker uploads decoded `ImageBitmap`s directly |
| WebGL ignores the vertical flip for an `ImageBitmap` (every browser) | Direct images would be upside down | WebGL keeps the canvas, which adopts the bitmap |
| `KHR_parallel_shader_compile` [was reported to block anyway](https://bugs.webkit.org/show_bug.cgi?id=251514) (2023) | Shader work may freeze on WebGL | Warm shaders on the grid. We don't know if WebKit has fixed it |
| Low Power Mode [limits animation to 30 fps](https://bugs.webkit.org/show_bug.cgi?id=215745) on iOS, possibly macOS | Looks like a slow GPU | Adaptive times the drawing, so the cap doesn't lower graphics |
| `requestIdleCallback` is [missing or unreliable](https://caniuse.com/requestidlecallback) | Audio can't open early, so the first click may hitch | Fall back to timers for the later audio work |
| No `scheduler.yield()` | Long tasks can't yield that way | Check for it before use |

### First Safari numbers

M2 Air, Safari 27.2, a 1470 × 923 window at 2×, before the warm-up fix. Median milliseconds per frame, without the display's refresh limit:

| Test | Lido WebGPU | Lido WebGL | Vale WebGPU | Vale WebGL |
| --- | ---: | ---: | ---: | ---: |
| 720p, plain stretch | 1.5 | 6.0 | 2.75 | 7.0 |
| 720p, upscaled | 4.25 | 8.75 | 2.75 | 10.25 |
| Adaptive at full size, 1975 × 1240 | 4.5 | 12.5 | 4.75 | 12.25 |
| Maximum, 2616 × 1643 | 6.5 | 13.25 | 6.75 | 14.25 |

WebGPU was much faster and had plenty of room at 60 fps (16.7 ms). Its problem was freezes. In normal play the slowest 1% of frames averaged about 0.3 s on both circuits. The page was hidden at some point in this run, which can also cause gaps, so treat it as a first look.

## WebGPU

**Who gets it.** `client/graphics.js` picks WebGPU when the browser offers it, reports at least 6 CPU cores, and the GPU supports BC textures and 8 colour attachments. Everyone else gets WebGL. Settings gives the reason. Add `?gpu=0` to force WebGL or `?gpu=1` to skip the hardware checks.

**Warm-up.** WebGL prepared textures and shaders on the grid, but WebGPU skipped all of it. Now, after the first grid picture, `client/warm-grid.js` uploads the textures and `revealShaders()` shows the renderer one example of each material and vertex layout, including hidden effects. Then it draws the cheaper tier and the upscaler once, because Adaptive may need them mid-race.

- In a 24-second Lido race that also stepped through the graphics tiers, **pipelines built after GO fell from 91 to 12**.
- Loading took longer, 25 seconds instead of 19. That was on a CPU renderer. Expect less on a real GPU. The shader wait stops after 6 seconds.
- Lights keep their visibility during the reveal. Their number is part of every lit shader, so changing it would build the wrong ones.
- Shadows are switched for a whole draw, never halfway, for the same reason.

## Adaptive graphics

- **Range.** Adaptive draws between 720p and 2.45 million pixels. Performance and phones stay at 720p.
- **Drawing time only.** `client/render-cost.js` measures from the first command until the GPU finishes. Network stalls, a busy page or a 30 fps cap no longer lower the graphics. Tests cover both directions.
- **Rescue tier.** If 720p still can't hold 34 fps, scenery ranges shrink and the browser stretches the picture instead of the upscaler.
- **No pumping.** A size that proves too slow is retried after twice the wait each time. Every change reallocates buffers and can show as a hitch.
- **Lights last.** Pixels come back before shadows, so shaders don't switch back and forth in a turn.
- **No GPU at all.** Software rendering also stays at 720p. It managed about 4 fps in our container.

## Upscaling

The race can draw at 720p while the canvas stays at display size. The HUD is separate and always sharp.

- **WebGL** uses one pass in `client/film.js`, a port of the edge-adaptive part (EASU) of [AMD FSR 1](https://gpuopen.com/fidelityfx-superresolution/). It reads 12 nearby pixels, finds the edge and blends along it. Flat areas take one cheap blend.
- **WebGPU** uses Three's `FSR1Node`, which adds sharpening. It looks clearly better there, since the picture also has better edge smoothing before it is enlarged.
- It is spatial only. It can't restore detail that 720p never had, and jagged input stays partly jagged.
- On SwiftShader with the hardware path forced, one Lido view at 1080p took 481 ms at 720p, 551 ms upscaled and 1,358 ms at full size with full lighting. Use these only as relative costs.

## Network feel

Players without the lowest ping felt laggy and seemed to start late. The server treated everyone alike. **Ping was the difference.**

- **Our car reacts at once.** The browser predicts it and replays every control the server hasn't confirmed. The server still decides the result. At 200 ms ping, the steering visible 0.2 s after a press went from 41% to full.
- **Everyone starts on the same green.** GO appears early by the time a press takes to travel, so launching on GO reaches the server at green.
- **Slow loaders get 30 seconds**, up from 15. A hidden tab reports ready at once.
- **Everyone's ping** shows in the lobby.
- **Trade-off.** Rivals are forecast further ahead at a high ping, so a sudden swerve needs a slightly larger correction.

These figures come from a deterministic model, not field measurements. See the [network review](network-review.md#same-start-and-same-response-at-any-ping) for the full table. The server runs in one region (`iad`), so distant players still have more lag.

## Measure it

**Benchmark page.** Open `/benchmark` on any deployed or local server and choose **Run benchmark**. It tests WebGPU and WebGL without the display's refresh limit, times loading, and drives the same road twice. Freezes that disappear on the second drive came from first use. **Copy results** gives JSON to paste into an issue. The optional heat test suits fanless laptops.

**In the game.** Turn on **Settings → Show stats** for FPS, the slowest recent frame, WebGPU or WebGL, the GPU, drawn → shown resolution and ping.

**Comparing browsers.** Check that both use the same renderer, turn off Low Power Mode, use the same window size and keep the page in front.

**Limits of our own tests.** Most development ran on a CPU renderer in Chromium. That is good for correctness, relative shader cost and counting pipelines. It says nothing about real frame rates or Safari.

## What didn't work

| Idea | Result |
| --- | --- |
| 480 × 270 rescue picture | Halved frame time on a CPU renderer, but too jagged to play. Replaced by the 720p floor |
| Shorter draw distance (350 m and 700 m) | Usually saved nothing, up to about 20% in one place, and left gaps. The horizon is already a flat panorama |
| Skipping tiny distant objects | Negligible saving |
| Plain sharpening | Made jagged edges worse. FSR has to find the edges first |
| 4× MSAA in the rescue tier | About 50% slower on a CPU renderer |
| Judging speed by the gap between frames | Lowered graphics for problems that fewer pixels can't fix |

## Shipping

- Run `npm test`, `npm run build` and `npm run verify:build`.
- The Docker build sees only files that are named. `benchmark.html` once broke a deploy because it was missing from `Dockerfile` and `.dockerignore`.
- Check `/build.json` or the build ID in Settings before testing a fix. We spent time on a crash that was still running the previous build.
- Ask for the console error first. One line from Safari's console located the worker bug.

More detail: [frame times and memory](performance.md) · [GPU notes](gpu.md) · [network review](network-review.md) · [hosting](hosting.md)
