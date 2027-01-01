# TODO and work in progress

Updated 2027-01-01. The current [loading and first-use checks](grid-warmup.md) cover all six circuits. The open performance goal is twice the throughput in live driving, including fewer long frame gaps. A fixed-camera result or a clean shader trace alone cannot establish that.

## Next steps

- [ ] **Measure a low-end hardware GPU.** Run the [live starts](performance.md#measuring-the-start-of-a-live-race) with `NATIVE=1` and check that the reported adapter really is hardware. Compare with `4cf24cc` on the same browser, CPU allocation and viewport. Include page timers, worker p95, maximum gap, time to GO and distance covered. This workspace exposes only a software adapter.
- [ ] **Locate the remaining long frames.** Repeat a crowded start, a detail transition and a scripted event on hardware. When a gap has no new link or first program bind, compare the CPU submission against the GPU queue, texture writes and the page heartbeat. Use the [event stations](course-action.md) and current chase camera.
- [ ] **Repeat the fixed-camera comparison at 720p.** The [live starts](grid-warmup.md#matching-output-sizes) now cover all six courses at equal output sizes. The separate fixed-camera comparison stopped after one of four Via Imperia runs. Since the resolution floor changed, pin an identical viewport and verify the actual rendered sizes for both builds. Keep the same CPU allocation across [all six pairs](performance.md#reproducing-the-fixed-view-comparison).
- [ ] **Check visuals in motion.** Watch thin Spire bridge cables, Nami signs and the Vespro badge at 720p. In two clients, check overlapping and staggered passes for smoke, petals and jousting, including sound. Use the [chase views](chase-review.md) and [joust notes](bellfort-joust.md).
- [ ] **Try a saved custom build on a phone.** Start with a custom sticker, cycle the [competition liveries](racing-graphics.md) and test Match, Undo, reloading and joining a room. Browser layout and pinch tests run here. Repeat in mobile Safari with a real touch display.

## Experiments left open

- **Scenery filtering.** A software-only trial of `LinearMipmapNearestFilter` on opaque, vertex-coloured scenery reduced pooled CPU time by about 9% across Caldera, Via Imperia and Bellfort. A stricter repeat-wrap trial was inconclusive on Via Imperia. Check moving views near walls before changing [course filtering](../client/course-filter.js). Exclude road wear, signs, character atlases, cutouts and shared transparent textures.
- **Adaptive lighting.** Compare the existing [vertex lighting](../client/dry-surface-light.js) on plain Lambert surfaces with the current low-end Adaptive path. Keep resolution fixed. Compare canopy light, shadows and wet reflections. The trial stopped before a verdict.
- **Upload batching.** Extra worker slices reduced page round trips but gave no consistent load-time win. Keep the current schedule unless a new trace identifies a bottleneck.

## Already on main

- The [January live starts](grid-warmup.md#live-starts) improved from 1.89 to 3.49 worker frames/s at the same small size. The new resolution floor increased the software workload at default size, where the rate dropped from 1.96 to 1.58. Keep the matched and default measurements separate.
- The garage has eight cars, 20 editable race builds, 28 [race liveries](racing-graphics.md), 41 stickers, 16 wheel or fan kits and 12 tail options. The [384-race comparison](race-pace.md#eight-car-field) covers stock handling and factory powers.
- Direct garage entry skips rival transfers. The loading meter uses actual program counts or pipeline completion callbacks, shows elapsed time when it cannot predict completion and avoids announcing a second grid draw on reuse.
- The full-lap WebGL check on all six circuits recorded [zero new program links and first binds](grid-warmup.md#webgl-lap-checks) after GO. The WebGPU tier check also exercises large buffers and hidden variants.

- [Four marching columns](roman-procession.md#marching-columns) and [both Bellfort jousts](bellfort-joust.md) have chase checks for landscape and portrait. Retest the uphill column at 3,208 m, then Bellfort at 2,870 and 3,280 m. `CIRCUIT=vale npm run test:replay` checks both rail cameras. The two fields share one animated pair and skip animation outside the view.

- The [archived Performance comparison](performance.md#performance-mode-across-six-circuits) measured 2.04–2.22× faster fixed views, including the change from 883 × 496 to 640 × 360. Live starts improved 1.22–1.69× on the software driver.
- Slow solo starts can overlap lights 5 and 4 with preparation. A clean, stationary grid can be reused after shader warmup (`3d763bf`). The final 3, 2, 1 remain protected.
- Rally lamps, Roman petals and fountains, gate signals and Bellfort siege colours are prepared earlier. Spire and Via Imperia each recorded zero new links in a 384-tick start retest after the lamp and petal fixes. The revised Vespro trim and rebuilt rival meshes shipped in `6c5cfc4`.

## Resume locally

After `npm ci` with Chromium available, run these from the repository root. Omit `LINKS=1` for a normal cold-load run because the probe changes browser caching.

```sh
npm run build
npm run verify:build
npm run perf:lap
TIERS=1 node scripts/first-use.mjs delta 120 24
RUNS=2 node scripts/garage-start.mjs
QUALITY=speed FRAMES=32 RAW=1 LINKS=1 npm run perf:race
PROFILE=four-core LAPTOP=1 QUALITY=auto STATION=90 WARM=4 FRAMES=8 npm run perf -- delta
npm run test:startup
npm run test:loading
```
