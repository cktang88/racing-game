# What loads before GO

The first view of a circuit can look finished while the graphics driver is still preparing the next corner. The loading meter follows the work in the [render worker](../client/world.js). The percentage reserves space for each stage. A fraction beside a label counts completed work within that stage. Neither is a promise about elapsed time.

| What you see | What the game is waiting for |
| --- | --- |
| Compiling shaders | The renderer is building its programs. On WebGPU the count comes from [pipeline completion callbacks](../client/webgpu.js). There is no count until the renderer supplies a total. |
| Preparing shaders | The WebGL worker checks each live program for readiness and caches its uniform locations. A program can still be waiting after a different program on the same material is ready. |
| Preparing effects | On software WebGL, previously hidden effects get a small trial draw. Waving pennons and marching legs have different animation data even when they use the same material. |
| Preparing shadows, upscaling or adaptive shaders | A WebGPU draw exercises the relevant output target. Switching resolution, disabling shadows and changing the final output can all require different pipelines. |
| Finishing GPU work | The WebGPU command queue is still draining. |
| Updating textures | Full-resolution scans or detailed cars arrived during preparation. The worker checks for replacements before handing off the grid. |
| Rendering or finishing grid | The renderer requested or submitted a grid picture. It can reuse an unchanged picture without claiming a second draw. |

**Solo countdown.** Preparation can overlap lights 5 and 4. The last three seconds run in full. Open Settings while loading and the worker keeps going. [Load estimates](../client/load-progress.js) use observed progress for scenery, switch to elapsed time during compilation and stop extrapolating during a stall. The garage builds the room and car concurrently, so its early milestones also show elapsed time.

**Limits.** A silent initial WebGPU request falls back to WebGL after four seconds. Once a renderer is running, the [grid wait](../client/warm-grid.js) has a separate budget of 2.2 seconds for WebGL, or 15 seconds without WebGPU progress and 30 seconds overall for that WebGPU wait. These are limits on waiting between yields. They cannot interrupt a blocking native call. If preparation times out, first use can still happen on the road. Preparing more effects also costs time before the start.

## Direct garage entry

The [garage probe](../scripts/garage-start.mjs) opens a stock Vespro as soon as the first menu accepts a click. It records the appearance of the controls separately from the completed 3D car. These are medians of four fresh pages per build in Chromium 156 with SwiftShader, 1,240 × 740. There were two pages per browser launch, in old, new, new, old order.

| From click | Earlier build `792f8b4` | Build `8948190` |
| --- | ---: | ---: |
| Model controls in the document | 40.5 ms | 51.5 ms |
| Two animation callbacks later | 125.5 ms | 114 ms |
| Car ready and meter hidden | 4,274.5 ms | 4,047 ms |
| Model thumbnails requested | 8 | 8 |
| Rival binary requests | 2 | 0 |

These few samples do not establish a reliable difference in UI latency. The repeatable change is that a direct garage visit skips race traffic downloads. The first screen already requested only model photos in the earlier build. The other parts load when their tray opens. An equipped preset can also request its own photo. In the first cold run the earlier meter predicted 14 seconds left while fitting the body. The new meter showed elapsed time at that step and gave its first estimate while rendering the car.

## What moved off the racing line

- Hardware WebGL can start linking before the grid. Software WebGL in the worker and WebGPU draw one picture first. The [software pass](../client/warm-grid.js) tries one triangle per selected mesh in a 2 × 2 scissor, at most ten samples per slice. It restores visibility, instance counts, draw ranges and the target before returning.
- The [WebGPU pass](../client/warm-webgpu.js) includes the large vertex and index buffers for distant pieces, hidden effects and alternate car detail levels. A solid body and its vinyl can share geometry, but only a textured draw reads the UVs. The pass checks that case separately.
- The game keeps the driver's own event clock running during the race. Warming a flag, a dust effect or a rival body does not trigger its cue or play sound.

## WebGL lap checks

The [production worker probe](../scripts/lap.mjs) drove one complete lap per circuit at `df9b52d` with the eight-car field and the default chase camera. It sampled every 24 simulation ticks with Adaptive graphics on Chromium 156 and SwiftShader. The probe records the first call to `useProgram` for each WebGL program. The tiny viewport and accelerated drive are for finding first use. They do not measure live frame rate.

| Circuit | Distance sampled | Frames | Programs linked on grid | Programs bound on grid | New links after GO | First binds after GO |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Lido | 2,805 m | 123 | 79 | 79 | 0 | 0 |
| Caldera | 2,934 m | 127 | 78 | 78 | 0 | 0 |
| Nami | 2,959 m | 139 | 80 | 80 | 0 | 0 |
| Spire | 4,229 m | 167 | 84 | 84 | 0 | 0 |
| Via Imperia | 6,120 m | 267 | 89 | 89 | 0 | 0 |
| Bellfort | 4,077 m | 170 | 83 | 83 | 0 | 0 |

Earlier WebGL runs showed zero new links but still used two programs for the first time in Via Imperia and one in Bellfort. Exercising the [animated meshes](https://github.com/cktang88/racing-game/commit/157830a) closed that gap. The probe samples discrete frames, so a short effect between samples can still be missed.

**Switching the upscaler.** At `fab75f1` the [Performance path](../client/film.js) prepares both its direct canvas output and its output for the upscaler. A WebGL2 test used one mesh with a 1,920 × 1,080 sizing input and a 256 × 144 test surface. Feeding the [frame budget](../client/frame-budget.js) 16 slow frames at 50 ms disabled upscaling. Then 3,000 frames at 60 Hz brought it back. Previously the program count rose from three to four at the first switch. With the fix, all four linked before the grid and the count stayed at four. This checks the hardware code path in SwiftShader. It does not time a physical GPU.

## WebGPU first use

The [WebGPU probe](../scripts/first-use.mjs) requests the laptop graphics path on Chromium's software adapter. It changes the rendering scale or the lighting tier every three simulated seconds. Each row compares the same driver, roster and course for 120 simulated seconds, with 24 ticks per sample. The test uses a 640 × 360 browser viewport at 0.25 device scale. A large buffer here means a `GPUDevice.createBuffer` request **over 65,536 bytes**. Counts cover calls after GO.

| Circuit | Large buffers at `0aba4d9` | Bytes requested | Pipelines at `0aba4d9` | Large buffers at `62fa95b` | Pipelines at `62fa95b` |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lido | 68 | 10,343,780 | 1 | 0 | 0 |
| Caldera | 67 | 7,333,428 | 1 | 0 | 0 |
| Nami | 51 | 11,534,628 | 1 | 0 | 0 |
| Spire | 44 | 8,281,348 | 1 | 0 | 0 |
| Via Imperia | 127 | 15,369,540 | 1 | 0 | 0 |
| Bellfort | 130 | 21,589,192 | 1 | 0 | 0 |
| **Total** | **487** | **74,451,916** | **6** | **0** | **0** |

The eight-model retest at `792f8b4` also recorded zero new large buffers and pipelines on all six circuits. The cost shifted to the grid. In the matched comparison the longest shader preparation rose from 16.3 to 25.1 seconds on this software adapter. Texture creation and small writes continue in motion. This result cannot rule out a pause from texture uploads, scene work, scheduling or a driver stall.

Repeating the tier test with the new racing liveries across six circuits gave the same zero counts. Shader preparation took 10.2–12.9 seconds and finished before GO on all six. The probe still saw 491 texture creations during 720 simulated seconds across the circuits, including render target changes. The largest measured gap including the GPU queue was 773 ms on Via Imperia.

## Reproduce

Use `npm ci` and set `CHROMIUM` to a compatible Chromium executable if needed. Run one probe at a time when comparing durations. The link counter intercepts worker requests and changes caching. Leave off `LINKS=1` for a normal cold start.

```sh
npm run build
npm run verify:build
npm run test:startup
npm run test:loading
RUNS=2 node scripts/garage-start.mjs
npm run perf:lap
for course in spire vale delta nami caldera lido
do
  TIERS=1 node scripts/first-use.mjs "$course" 120 24
done
QUALITY=speed FRAMES=32 RAW=1 LINKS=1 npm run perf:race
```

[Live race method](performance.md#measuring-the-start-of-a-live-race) · [Remaining tests](TODO.md) · [Loading order](optimization-guide.md#loading-order)
