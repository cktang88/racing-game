# TODO and work in progress

Updated 2026-12-30. The performance results below use `166051c` as their reference. **Start with the live race retest.** The goal is twice the frame rate and fewer long gaps on low-spec machines across all six circuits. The live results still fall short.

## Next steps

- [ ] **Repeat the six live starts on current main.** Compare against `4cf24cc` with the same harness, browser, adapter, CPU allocation and viewport. Record worker throughput, p95 and longest frame gap, page timer gaps, metres, shader links and time to GO. Run again on a low-end hardware GPU with `NATIVE=1` and check the reported adapter. The [archived runs](performance.md#what-happened-in-live-races) used SwiftShader and an older timer that included the click delay.
- [ ] **Finish the equal-resolution comparison.** Via Imperia (`delta`, 90 m) was interrupted after one of four runs. Use [the paired test procedure](performance.md#reproducing-the-fixed-view-comparison) with `QUALITY=auto`, 960 × 540 in both builds. The five completed comparisons of `4cf24cc` and `675b58a` gave Lido 1.02×, Caldera 0.99×, Nami 1.00×, Spire 1.13× and Bellfort 1.19×. Rerun all six if the host changes.
- [ ] **Trace stalls after the start.** Check a full lap including scripted events, boosts and rival detail changes. Compare shader links with worker gaps and page timers. Spire still had a 5.2 s gap on an overloaded single core with zero new links. Check [event locations and replay shots](course-action.md).
- [ ] **Make the loading meter describe the work behind light 4.** [Grid progress](../client/load-progress.js) can say “Rendering grid 2/2” while the worker is compiling shaders and may reuse the first picture. Keep progress monotonic. Test pause, resize, camera changes, late textures and the full final three seconds.
- [ ] **Check visuals in motion.** Watch thin Spire bridge cables, Nami signs and the Vespro badge at 640 × 360. Verify smoke, petals and jousting remain timed to each local driver, including sound, in two clients. Use the [chase views](chase-review.md) and [joust notes](bellfort-joust.md).

## Experiments left open

- **Scenery filtering.** A software-only trial of `LinearMipmapNearestFilter` on opaque, vertex-coloured scenery reduced pooled CPU time by about 9% across Caldera, Via Imperia and Bellfort. A stricter repeat-wrap trial was inconclusive on Via Imperia. Check moving views near walls before changing [course filtering](../client/course-filter.js). Exclude road wear, signs, character atlases, cutouts and shared transparent textures.
- **Adaptive lighting.** Compare the existing [vertex lighting](../client/dry-surface-light.js) on plain Lambert surfaces with the current low-end Adaptive path. Keep resolution fixed. Compare canopy light, shadows and wet reflections. The trial stopped before a verdict.
- **Upload batching.** Extra worker slices reduced page round trips but gave no consistent load-time win. Keep the current schedule unless a new trace identifies a bottleneck.

## Already on main

- [Four marching columns](roman-procession.md#marching-columns) and [both Bellfort jousts](bellfort-joust.md) have chase checks for landscape and portrait. Retest the uphill column at 3,208 m, then Bellfort at 2,870 and 3,280 m. `CIRCUIT=vale npm run test:replay` checks both rail cameras. The two fields share one animated pair and skip animation outside the view.

- The [Performance comparison](performance.md#performance-mode-across-six-circuits) measured 2.04–2.22× faster fixed views, including the change from 883 × 496 to 640 × 360. Live starts improved 1.22–1.69× on the software driver.
- Slow solo starts can overlap lights 5 and 4 with preparation. A clean, stationary grid can be reused after shader warmup (`3d763bf`). The final 3, 2, 1 remain protected.
- Rally lamps, Roman petals and fountains, gate signals and Bellfort siege colours are prepared earlier. Spire and Via Imperia each recorded zero new links in a 384-tick start retest after the lamp and petal fixes. The revised Vespro trim and rebuilt rival meshes shipped in `6c5cfc4`.

## Resume locally

After `npm ci` with Chromium available, run these from the repository root. Omit `LINKS=1` for a normal cold-load run because the probe changes browser caching.

```sh
npm run build
QUALITY=speed FRAMES=32 RAW=1 LINKS=1 npm run perf:race
PROFILE=four-core LAPTOP=1 QUALITY=auto STATION=90 WARM=4 FRAMES=8 npm run perf -- delta
npm run test:startup
npm run test:loading
```
