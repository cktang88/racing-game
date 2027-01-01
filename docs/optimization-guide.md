# Optimization guide

What made Turbolido faster and more responsive, what Safari needed, and what didn't work. It was put together from the full commit history and checked against the current code. Read it before touching the renderer, scenery, models, loading, the build or the netcode.

**Start:** [Rules](#rules-to-keep) · [What helped most](#what-helped-most) · [Safari](#safari) · [WebGPU](#webgpu)<br>
**Rendering:** [Culling](#culling) · [Batching and draw order](#batching-and-draw-order) · [Models and detail levels](#models-and-detail-levels) · [Backgrounds](#backgrounds-sky-and-water) · [Shaders and textures](#shaders-and-textures) · [Light and shadow](#light-and-shadow) · [Effects](#effects-and-crowds) · [Adaptive](#adaptive-graphics) · [Upscaling](#upscaling)<br>
**Everything else:** [Loading order](#loading-order) · [Downloads](#downloads) · [Threads and CPU](#threads-and-cpu) · [Network](#network-feel) · [Measuring](#measure-it) · [What didn't work](#what-didnt-work) · [Shipping](#shipping)

## Rules to keep

1. **Never import a worker's entry file from another chunk.** Safari runs the worker twice. `npm run verify:build` fails if it happens.
2. **Keep `client/render-worker.js` free of static imports.** The real worker lives in `client/render-core.js`.
3. **Never race below 1280 × 720.** Anything smaller is unreadable at speed. The floor is `MIN_SCENE_PIXELS` in `client/frame-budget.js`.
4. **Only lower graphics when drawing is slow.** Judge drawing time, not the gap between frames.
5. **Warm it before GO.** A shader or texture first used in a bend is a freeze in that bend.
6. **Compare on the same device, with the page in front.** Use [`/benchmark`](#measure-it).
7. **Hide things by moving index ranges, not by adding draws.** Never cull something whose shadow can still reach the road.
8. **Slice slow setup work.** Course builders are generators that `yield`, so menus keep responding.
9. **Don't change shaders mid-race.** Switching lights, defines or blending can trigger a compile in a corner.
10. **A new root file has to be listed in both `Dockerfile` and `.dockerignore`.**

## What helped most

- **Fewer pixels helped most.** In fixed views, Performance mode finished frames 2.0–2.2× as fast after [this round of work](performance.md#performance-mode-across-six-circuits), but that included cutting the picture from 883 × 496 to 640 × 360. We have since raised the floor to 720p, so **don't expect those speeds today**.
- **At the same resolution, the later culling and shader work gained far less.** Five circuits measured 1.02× (Lido), 0.99× (Caldera), 1.00× (Nami), 1.13× (Spire) and 1.19× (Bellfort). Via Imperia was never finished.
- **Geometry really did fall.** Over the project's biggest comparison, first-corner views went from 446,506 to 216,676 triangles on Lido and from 764,774 to 343,070 on Via Imperia. Draws fell from 337 to 219 and from 527 to 304. Those counts don't depend on the test machine, but they include simpler models chosen for a smaller picture.
- **Preparing shaders early removed most late builds.** Across six live WebGL starts, shader links after GO fell from 87 to 3.

Unless a section says otherwise, timings come from a CPU renderer (SwiftShader). They compare versions on one machine. **They are not frame rates you will see on a graphics chip.** Most techniques below were never timed on their own, so we only give a number where one exists.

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
- Loading took longer, 25 seconds instead of 19. That was on a CPU renderer. Expect less on a real GPU. The shader wait stops after 15 seconds. It was 6, and running out also skipped the lower graphics tier, which then had to be built mid-race.
- **A material is not a shader.** Three also writes the number of instances, the size of a morph target, mirrored winding and vertex strides into WebGPU shaders. Our first version treated those as duplicates, so crowds and props still compiled at first sight, several of them about a quarter of the way round Lido.
- **Look for what isn't in view or isn't there yet.** Distant scenery sits on a shadow-only layer, a rival's close body is detached until you approach, and wreckage gets a see-through material after a crash. Owners list such parts in `userData.spares`.
- **Shadows need a real draw.** `compileAsync` skips the shadow pass, so one revealed frame is drawn before GO.
- `node scripts/first-use.mjs lido 40` drives a lap and lists every shader built after GO, where, and its closest warmed match. `TIERS=1` also steps through the Adaptive levels. Run it after adding scenery or effects.
- Lights keep their visibility during the reveal. Their number is part of every lit shader, so changing it would build the wrong ones.
- Shadows are switched for a whole draw, never halfway, for the same reason.

## Culling

Three.js only skips whole objects. Our road and scenery are long merged meshes, so without extra work a glimpse of one end draws all of it.

| Technique | How it works | Code |
| --- | --- | --- |
| **Cells inside one draw** | Each merged mesh is split into small cells with a bounding box. Visible cells are packed into one stretch of its index buffer. Vertices never move, so seams and shading stay intact and the draw count doesn't grow | `road-culling.js` [`6ee2500`](https://github.com/cktang88/racing-game/commit/6ee2500) |
| **Whole spans first** | Eight neighbouring cells are rejected together, and children only test the camera planes their parent crosses | [`e330b31`](https://github.com/cktang88/racing-game/commit/e330b31) |
| **Upload only what changed** | Unchanged ranges stay on the GPU. This cut road index uploads by 42–49% | [`e3508a2`](https://github.com/cktang88/racing-game/commit/e3508a2) [`a04900e`](https://github.com/cktang88/racing-game/commit/a04900e) |
| **Hidden behind the road** | The opaque road acts as an occluder. Scenery that sits fully behind a crest or deck is skipped. It uses rectangles worked out on the CPU, so nothing is read back from the GPU | `deck-occlusion.js` [`9a44000`](https://github.com/cktang88/racing-game/commit/9a44000) |
| **Distance bands** | Small trim disappears early, big shapes don't. Lido uses about 90 m and 119 m for small details. Nami hides fittings at 172 m and most structures at 470 m, where fog lets through under 0.1% of the light | `lido-batch.js`, `nami-batch.js` [`75748cc`](https://github.com/cktang88/racing-game/commit/75748cc) |
| **Skylines stay** | Towers, piers and temples keep full range. A fogged silhouette still has to cover the bright sky behind it | [`723cb9b`](https://github.com/cktang88/racing-game/commit/723cb9b) [`590cc08`](https://github.com/cktang88/racing-game/commit/590cc08) |
| **Props along the lap** | Posts, signs and gravel are one instanced draw each. Runs of them are rejected before any single prop is checked | `instances.js` [`1bc1e05`](https://github.com/cktang88/racing-game/commit/1bc1e05) [`f6534de`](https://github.com/cktang88/racing-game/commit/f6534de) |
| **Shadow margin** | Things off screen but within 72 m can still shade the road, so they stay while sun shadows are on and go when they are off | [`9a9b81d`](https://github.com/cktang88/racing-game/commit/9a9b81d) [`698630b`](https://github.com/cktang88/racing-game/commit/698630b) |
| **Wheels** | Spokes and hubs are skipped only when the tyre is proven to cover them | `wheel-sight.js` [`201d1e7`](https://github.com/cktang88/racing-game/commit/201d1e7) |
| **Hidden objects** | Three normally updates the children of hidden objects. `VisibleGroup` skips them until they reappear. Fixed course tiles skip matrix updates completely | `visible-group.js` [`1fd686a`](https://github.com/cktang88/racing-game/commit/1fd686a) [`0fb04ff`](https://github.com/cktang88/racing-game/commit/0fb04ff) |
| **Effects** | Tyre strips, spray, grit and debris outside the view aren't uploaded. The physics of the debris keeps running | `particle-view.js` [`68932a0`](https://github.com/cktang88/racing-game/commit/68932a0) [`9007d07`](https://github.com/cktang88/racing-game/commit/9007d07) |

We also deleted faces nobody can see: buried basalt, capped mesa tops and garage-only trim ([`ac00ac0`](https://github.com/cktang88/racing-game/commit/ac00ac0) [`35232ed`](https://github.com/cktang88/racing-game/commit/35232ed)).

## Batching and draw order

- **Share draws.** Surfaces with the same material are merged across buildings and districts. Opaque scenery uses wide draws with 24 m visibility cells inside ([`7909c63`](https://github.com/cktang88/racing-game/commit/7909c63) [`73e8466`](https://github.com/cktang88/racing-game/commit/73e8466)).
- **Keep transparent things in smaller tiles.** They need correct back-to-front sorting ([`7909c63`](https://github.com/cktang88/racing-game/commit/7909c63)).
- **Draw what covers most first.** Car bodies go ahead of the road, Lido’s town goes ahead of the cliffs behind it, and Caldera’s pits and towers go ahead of the ground. Hidden pixels then fail the depth test before their shader runs ([`c1fb021`](https://github.com/cktang88/racing-game/commit/c1fb021) [`5c1712a`](https://github.com/cktang88/racing-game/commit/5c1712a) [`efb20c7`](https://github.com/cktang88/racing-game/commit/efb20c7)).
- **Fold small parts together.** A car's fixed lights and brakes are one draw ([`a7a2abd`](https://github.com/cktang88/racing-game/commit/a7a2abd)), door stickers are one draw ([`74d8a25`](https://github.com/cktang88/racing-game/commit/74d8a25)), and the nine lights on a Nami gate approach are one draw ([`47eec9b`](https://github.com/cktang88/racing-game/commit/47eec9b)).
- **Paint in one pass.** Rivals' vinyl is shaded with the paint instead of as a second layer. In one Lido view that took 560,172 triangles down to 483,064 ([`83f608f`](https://github.com/cktang88/racing-game/commit/83f608f)).
- **16-bit indices** where a batch allows it, and typed arrays from the start. Boxed JavaScript arrays caused a large memory spike.

Merging too much backfires, because a huge draw can't be skipped. Cells inside wide draws give you both.

## Models and detail levels

Detail depends on **projected size on screen**, not distance alone, so it stays right for wide lenses and small windows. Each switch has a gap between its two thresholds so cars don't flicker at the edge.

| Object | Rule | Code |
| --- | --- | --- |
| Rival bodies, far | Simplified below 30 pixels per metre, restored above 34. In a pack, 44 and 52. Error target 14 mm | `traffic.js` [`766e392`](https://github.com/cktang88/racing-game/commit/766e392) |
| Rival bodies, near | A 6 mm version below 78, restored above 94. In a pack, 112 and 147 | `traffic.js` [`799f670`](https://github.com/cktang88/racing-game/commit/799f670) |
| Rival tyres | Twelve tread sectors below 14 pixels per metre | `car-wheels.js` [`b6ac87e`](https://github.com/cktang88/racing-game/commit/b6ac87e) |
| Number plates | Hidden below 12, back at 14 | `trackside-car.js` [`10f06d1`](https://github.com/cktang88/racing-game/commit/10f06d1) |
| Road surface | Fewer rows beyond 118 m, scaled with the lens. Edge rows stay, so no cracks open | `road-detail.js` [`586b773`](https://github.com/cktang88/racing-game/commit/586b773) |
| Pickups | Lighter index lists at distance, same animation | `collectible-detail.js` [`ada77fa`](https://github.com/cktang88/racing-game/commit/ada77fa) |
| Spire cliffs and sea stacks | Far slopes are thinned, while ridges, seams, shorelines and tree lines stay | [`fb2ee32`](https://github.com/cktang88/racing-game/commit/fb2ee32) [`67389cb`](https://github.com/cktang88/racing-game/commit/67389cb) |
| Tyre tracks | Full ruts nearby and about a quarter of the indices farther out | `tyre-ruts.js` [`23f05fc`](https://github.com/cktang88/racing-game/commit/23f05fc) |

- **Simplified models reuse the original vertices.** Only a new index list is swapped in, so paint and lettering don't shift and there is little extra memory. The lists are made offline with meshoptimizer and packed. The far set went from 580,857 to 126,847 bytes, then smaller again ([`8826f6e`](https://github.com/cktang88/racing-game/commit/8826f6e) [`7f36e83`](https://github.com/cktang88/racing-game/commit/7f36e83)).
- **A missing or outdated list is safe.** Each one is checked against its model, and the full model stays if it doesn't match.
- **Your own car keeps its full look.** It can use the shorter lists only where the difference is under about a pixel.

## Backgrounds, sky and water

- **The horizon is a picture.** Distant hills and coast come from a panorama wrapped around the track, so far land costs one lookup rather than geometry ([`ad16b79`](https://github.com/cktang88/racing-game/commit/ad16b79) [`f6b697d`](https://github.com/cktang88/racing-game/commit/f6b697d)).
- **The sky is a box.** The shader works out the view direction per pixel, so a sphere of 1,824 triangles became a box of twelve ([`927ca1c`](https://github.com/cktang88/racing-game/commit/927ca1c)).
- **Smaller skies for lighter settings.** 2,048-pixel panoramas saved 13.5–18 MiB of texture memory on the three circuits measured ([`ca534a0`](https://github.com/cktang88/racing-game/commit/ca534a0)).
- **Waves share baked data.** One seamless height and slope texture drives the swell, shoreline and foam. Samples hidden by land or too far to see are skipped ([`ab9b199`](https://github.com/cktang88/racing-game/commit/ab9b199) [`7b013f7`](https://github.com/cktang88/racing-game/commit/7b013f7) [`675b58a`](https://github.com/cktang88/racing-game/commit/675b58a)).
- **Wet roads fake their reflections.** Nami's lights and signs are drawn again as clipped strips and panels on the asphalt, only where the camera sees them ([`7e39f76`](https://github.com/cktang88/racing-game/commit/7e39f76) [`0370b3f`](https://github.com/cktang88/racing-game/commit/0370b3f)). Merging edges and dim lanterns cut the worst case by 28% of its triangles.
- **Car reflections are captured in advance.** Baked roadside views are blended into one small cubemap, instead of drawing the scene six more times ([`0f0162d`](https://github.com/cktang88/racing-game/commit/0f0162d) [`aa19ffe`](https://github.com/cktang88/racing-game/commit/aa19ffe)).

## Shaders and textures

- **Few shader variants.** Dust, steam and eruptions share one. So do tyre grit and plumes, and solid and fading obstacles. Sharing avoids a compile when an effect first appears ([`6e15250`](https://github.com/cktang88/racing-game/commit/6e15250) [`9c6ddbd`](https://github.com/cktang88/racing-game/commit/9c6ddbd) [`1b22768`](https://github.com/cktang88/racing-game/commit/1b22768)).
- **Read each texture once.** Occlusion, roughness and metal are packed into one image, and paint layers reuse the sample ([`0059192`](https://github.com/cktang88/racing-game/commit/0059192) [`a7c094e`](https://github.com/cktang88/racing-game/commit/a7c094e) [`102e858`](https://github.com/cktang88/racing-game/commit/102e858)).
- **Discard empty pixels early.** Smoke, leaf shadows, spray and puddles skip pixels too faint to see, which saves blending. Fir cards are also cut to the shape of the tree ([`6906b74`](https://github.com/cktang88/racing-game/commit/6906b74) [`bef5997`](https://github.com/cktang88/racing-game/commit/bef5997) [`57dd4c5`](https://github.com/cktang88/racing-game/commit/57dd4c5)).
- **Cheaper dry surfaces on light settings.** Rough stone and road use a simpler highlight formula. Plain walls get their sky light per vertex instead of per pixel ([`f03cb23`](https://github.com/cktang88/racing-game/commit/f03cb23) [`3594a75`](https://github.com/cktang88/racing-game/commit/3594a75)).
- **Less filtering where it can't be seen.** Normal, roughness and occlusion maps drop to single-width filtering on light settings. Colour, signs and cutouts keep theirs ([`9ef170e`](https://github.com/cktang88/racing-game/commit/9ef170e)).
- **Same image, one copy.** Materials that use the same scan share its pixels. Full-size texture storage on Spire fell from 138.6 to 104.9 MiB ([`3d35cb1`](https://github.com/cktang88/racing-game/commit/3d35cb1)).

## Light and shadow

- **One small sun shadow.** The map covers 48 m around the car. It is 2,048 pixels wide, or 1,024 on phones and at lower scales. That is a quarter of the texels ([`10f06d1`](https://github.com/cktang88/racing-game/commit/10f06d1)).
- **Four lookups for a soft edge.** Pairing samples through the GPU's own filtering gives a 4 × 4 footprint without noise (`tent-shadow.js` [`af7342f`](https://github.com/cktang88/racing-game/commit/af7342f)).
- **A cheap stand-in.** With the shadow map off, all eight cars' silhouettes are projected on the road in one draw of at most 1,152 triangles ([`e18f5b7`](https://github.com/cktang88/racing-game/commit/e18f5b7)).
- **Baked wherever light doesn't move.** Road shade is one byte per vertex on four WebGL circuits, replacing an overlay ([`344e06e`](https://github.com/cktang88/racing-game/commit/344e06e)). Tyre wear, canyon shade and the garage bounce light are baked too.
- **Heavy light effects run at half size or less.** Ambient light, reflections and sun rays on WebGPU trace a smaller picture, and switch off first ([details](gpu.md#adaptive-cost)).

## Effects and crowds

- **Reuse pools.** Sparks, smoke and debris reuse fixed buffers, and only the live part is uploaded ([`e345a0c`](https://github.com/cktang88/racing-game/commit/e345a0c) [`bb0ca41`](https://github.com/cktang88/racing-game/commit/bb0ca41)).
- **Two ways to draw sprites.** Graphics chips get instancing. CPU renderers get one joined sheet, because hundreds of tiny instances were slow there ([`c8b9bd4`](https://github.com/cktang88/racing-game/commit/c8b9bd4) [`60e9d5e`](https://github.com/cktang88/racing-game/commit/60e9d5e)).
- **Crowds are shared.** Spectators, stallholders and legionaries use the same baked people. Distant ones use simpler meshes, and standing parts are placed once per race ([`3594b01`](https://github.com/cktang88/racing-game/commit/3594b01) [`cb06144`](https://github.com/cktang88/racing-game/commit/cb06144)).
- **Scripted scenes sleep off screen.** Both Bellfort jousts share one animated pair and skip animation outside the view.

## Adaptive graphics

- **Range.** Adaptive draws between 720p and 2.45 million pixels. Performance and phones stay at 720p.
- **Drawing time only.** `client/render-cost.js` measures from the first command until the GPU finishes. Network stalls, a busy page or a 30 fps cap no longer lower the graphics. Tests cover both directions.
- **Rescue tier.** If 720p still can't hold 34 fps, scenery ranges shrink and the browser stretches the picture instead of the upscaler.
- **No pumping.** A size that proves too slow is retried after twice the wait each time. Every change reallocates buffers and can show as a hitch.
- **Lights last.** Pixels come back before shadows, so shaders don't switch back and forth in a turn.
- **No shader rebuild on the way down.** When Adaptive drops the sun shadow on WebGL, it keeps the lighting shaders it already has instead of linking the scene again ([`d3b59a3`](https://github.com/cktang88/racing-game/commit/d3b59a3)).
- **Quick to react.** Four frames slower than 16 fps or eight slower than 22 fps lower the picture at once. Recovery takes longer on purpose ([`8555b5b`](https://github.com/cktang88/racing-game/commit/8555b5b)).
- **Weak devices start lighter.** With 4 or fewer cores, or 4 GB of memory or less, Adaptive starts at 720p with cheaper lighting ([`efc59a9`](https://github.com/cktang88/racing-game/commit/efc59a9)).
- **No GPU at all.** Software rendering also stays at 720p. It managed about 4 fps in our container.

## Upscaling

The race can draw at 720p while the canvas stays at display size. The HUD is separate and always sharp.

- **WebGL** uses one pass in `client/film.js`, a port of the edge-adaptive part (EASU) of [AMD FSR 1](https://gpuopen.com/fidelityfx-superresolution/). It reads 12 nearby pixels, finds the edge and blends along it. Flat areas take one cheap blend.
- **WebGPU** uses Three's `FSR1Node`, which adds sharpening. It looks clearly better there, since the picture also has better edge smoothing before it is enlarged.
- It is spatial only. It can't restore detail that 720p never had, and jagged input stays partly jagged.
- On SwiftShader with the hardware path forced, one Lido view at 1080p took 481 ms at 720p, 551 ms upscaled and 1,358 ms at full size with full lighting. Use these only as relative costs.

## Loading order

The aim is a usable menu at once, a believable picture soon after, and no surprises after GO.

1. **A splash in the HTML.** It ticks and offers a retry even if the stylesheet or game code is slow or missing ([`9b3f168`](https://github.com/cktang88/racing-game/commit/9b3f168)).
2. **Menus before 3D.** Controls work before Three.js is downloaded or a GPU is requested. Circuit cards are drawn from track data worked out at build time ([`c68076c`](https://github.com/cktang88/racing-game/commit/c68076c) [`a2d19dc`](https://github.com/cktang88/racing-game/commit/a2d19dc)).
3. **Pick the renderer with a deadline.** WebGPU gets four seconds in total to answer. A silent driver falls back to WebGL. Browsers reporting under six cores skip the question ([`531ed14`](https://github.com/cktang88/racing-game/commit/531ed14) [`a6da14b`](https://github.com/cktang88/racing-game/commit/a6da14b) [`555da04`](https://github.com/cktang88/racing-game/commit/555da04)).
4. **One small preview pack.** A single early request brings tiny versions of exactly the images that circuit needs (140–240 kB). The track is complete straight away and sharpens as full textures arrive ([`494d353`](https://github.com/cktang88/racing-game/commit/494d353) [`3ce5f70`](https://github.com/cktang88/racing-game/commit/3ce5f70)).
5. **Build in slices.** Terrain, roads, signs and crowds are generators that work for about 6 ms, then let input through ([`b1bd66e`](https://github.com/cktang88/racing-game/commit/b1bd66e) [`858562b`](https://github.com/cktang88/racing-game/commit/858562b)).
6. **Your car first.** Entering the garage directly gives the selected car priority. A stock car initially requests just eight model photos from the parts catalogue. Race traffic starts with light bodies and gets detailed replacements from a worker ([`1058182`](https://github.com/cktang88/racing-game/commit/1058182), [`7f2a529`](https://github.com/cktang88/racing-game/commit/7f2a529)).
7. **Upload textures in groups.** At most 12 images or 4 million pixels per step, so the GPU queue doesn't choke ([`83724d5`](https://github.com/cktang88/racing-game/commit/83724d5)).
8. **Warm the shaders.** Hardware WebGL can link before the first picture. Software WebGL in the worker and WebGPU draw the grid first. The [preparation pass](grid-warmup.md) also covers hidden effects, nearby rivals, animation layouts and alternate graphics settings. WebGPU primes distant geometry and mapped UV buffers.
9. **Protect the lights.** A slow solo start can use 5 and 4 for preparation. **3, 2, 1 always run in full** ([`77378a3`](https://github.com/cktang88/racing-game/commit/77378a3) [`ea14874`](https://github.com/cktang88/racing-game/commit/ea14874)).

Other things that helped:

- **Keep building between frames.** The render worker does up to four extra steps in 24 ms before reporting back. The first countdown arrived 1.7 seconds earlier on average, 12.3 → 10.6 s ([`bfccffc`](https://github.com/cktang88/racing-game/commit/bfccffc)).
- **Fewer long freezes while switching circuits.** Across all six, builder steps over 50 ms fell from 27 to 8 ([`c23ed88`](https://github.com/cktang88/racing-game/commit/c23ed88) [`3746fe9`](https://github.com/cktang88/racing-game/commit/3746fe9) [`284c423`](https://github.com/cktang88/racing-game/commit/284c423)).
- **Loading continues in Settings or Pause** ([`c0fca21`](https://github.com/cktang88/racing-game/commit/c0fca21)).
- **Reuse finished work.** Road stencils, ramp pixels and garage bodies are kept between circuits ([`9558f41`](https://github.com/cktang88/racing-game/commit/9558f41) [`858562b`](https://github.com/cktang88/racing-game/commit/858562b)).
- **An honest progress bar.** It reports actual pipeline or program completion counts where available and uses elapsed time during compilation or a stall ([`8365573`](https://github.com/cktang88/racing-game/commit/8365573) [`656cbef`](https://github.com/cktang88/racing-game/commit/656cbef)).

**Trade-off:** more preparation means a later start. In the six live WebGL starts, the first moving picture came 3.1 seconds later on average on the CPU renderer. We chose that over freezing in the first corner.

## Downloads

| Change | Result | Commit |
| --- | --- | --- |
| Road scans to WebP | 7.70 → 4.91 MB. Mud kept its original because detail suffered | [`07df379`](https://github.com/cktang88/racing-game/commit/07df379) |
| Lossless WebP for baked lighting | 2.44 → 1.06 MB, checked pixel for pixel | [`165d5fb`](https://github.com/cktang88/racing-game/commit/165d5fb) |
| Brotli and gzip prepared at server start | 1.85 MB of text → 520 kB | [`263681d`](https://github.com/cktang88/racing-game/commit/263681d) |
| Preview pack per circuit instead of shared | Spire 290 → 140 kB | [`3ce5f70`](https://github.com/cktang88/racing-game/commit/3ce5f70) |
| Unused images | Via Imperia skips ten coastal scans | [`a792181`](https://github.com/cktang88/racing-game/commit/a792181) |
| WebGPU code in its own file | WebGL players never fetch it | [`614cb73`](https://github.com/cktang88/racing-game/commit/614cb73) |

Built files have a hash in their name and are cached for a year. Everything else is checked again on each visit ([`fdbafb7`](https://github.com/cktang88/racing-game/commit/fdbafb7)). Large panoramas load only when chosen, and music streams.

## Threads and CPU

| Work | Where |
| --- | --- |
| Drawing the race | A render worker with an `OffscreenCanvas`, so a slow frame doesn't block steering or the HUD [`db2019d`](https://github.com/cktang88/racing-game/commit/db2019d) |
| Network traffic | Its own worker. At most one state update waits for the page, so old ones never pile up [`438c023`](https://github.com/cktang88/racing-game/commit/438c023) |
| Rival car bodies | A worker that builds one at a time and then closes `rival-worker.js` |
| Impact and tyre sounds | A worker makes the samples [`3a2d6ec`](https://github.com/cktang88/racing-game/commit/3a2d6ec) |

- **If the worker fails, the page draws instead.** It gets a fresh canvas, since a transferred one can't be taken back ([`91e2973`](https://github.com/cktang88/racing-game/commit/91e2973)).
- **Always draw the newest state.** When the worker finishes a slow frame, it gets the latest car positions rather than a backlog ([`8a7107f`](https://github.com/cktang88/racing-game/commit/8a7107f)).
- **Stop drawing when nothing moves.** A parked car or finished menu settles into a clean still. 600 idle frames went from 600 scene draws to 0. Input wakes it ([`206fc75`](https://github.com/cktang88/racing-game/commit/206fc75) [`39f8933`](https://github.com/cktang88/racing-game/commit/39f8933)).
- **Make less garbage.** Hot loops reuse arrays, buffers and HUD text nodes ([`73ba0f0`](https://github.com/cktang88/racing-game/commit/73ba0f0) [`0de80db`](https://github.com/cktang88/racing-game/commit/0de80db) [`e7549c4`](https://github.com/cktang88/racing-game/commit/e7549c4)).
- **Keep object shapes the same.** Giving every car the same fields in the same order took a mixed eight-car server tick on Lido from 48.9 to 18.8 µs ([`d1f3498`](https://github.com/cktang88/racing-game/commit/d1f3498)).
- **Skip far props in the forecast.** The client only checks obstacles near the cars ([`78dec95`](https://github.com/cktang88/racing-game/commit/78dec95)).
- **Small replays.** Six minutes of eight cars went from 8.2 to about 3.1 MB ([`3a3efee`](https://github.com/cktang88/racing-game/commit/3a3efee)).

## Network feel

Players without the lowest ping felt laggy and seemed to start late. The server treated everyone alike. **Ping was the difference.**

- **Our car reacts at once.** The browser predicts it and replays every control the server hasn't confirmed. The server still decides the result. At 200 ms ping, the steering visible 0.2 s after a press went from 41% to full.
- **Everyone starts on the same green.** GO appears early by the time a press takes to travel, so launching on GO reaches the server at green.
- **Slow loaders get 30 seconds**, up from 15. A hidden tab reports ready at once.
- **Everyone's ping** shows in the lobby.
- **Smooth between updates.** The server sends 20 updates a second and the browser runs the same physics at 60 in between. It also replays your recent steering, so a tap doesn't jump the car ([`8a8eaee`](https://github.com/cktang88/racing-game/commit/8a8eaee) [`60b7cdf`](https://github.com/cktang88/racing-game/commit/60b7cdf)).
- **Smaller updates.** Compact packets cut 22.6% of the data. From three players up, each update is encoded once and shared ([`3c10360`](https://github.com/cktang88/racing-game/commit/3c10360)).
- **No old news.** Late controls are rejected, and a slow player's waiting updates are capped at 16 KiB instead of 64.
- **A steadier server clock.** One deadline timer replaced an 8 ms poll. Typical lateness fell from 4.2 to 0.8 ms ([details](room-clock.md)).
- **Trade-off.** Rivals are forecast further ahead at a high ping, so a sudden swerve needs a slightly larger correction.

The steering figures come from a deterministic model, not field measurements. See the [network review](network-review.md#same-start-and-same-response-at-any-ping) for the full table. The server runs in one region (`iad`), so distant players still have more lag.

## Measure it

**Benchmark page.** Open `/benchmark` on any deployed or local server and choose **Run benchmark**. It tests WebGPU and WebGL without the display's refresh limit, times loading, and drives the same road twice. Freezes that disappear on the second drive came from first use. **Copy results** gives JSON to paste into an issue. The optional heat test suits fanless laptops.

**In the game.** Turn on **Settings → Show stats** for FPS, the slowest recent frame, WebGPU or WebGL, the GPU, drawn → shown resolution and ping.

**For developers.** These run in Chromium. Set `NATIVE=1` to use your own graphics chip, and check the driver it prints.

| Question | Command |
| --- | --- |
| Frame time, draws and triangles in a fixed view | `npm run perf -- lido` |
| Which pixels are drawn several times | `OVERDRAW=1 SHOTS=/tmp/lido QUALITY=speed npm run perf -- lido` |
| Real race start and frame gaps | `npm run build`, then `npm run perf:race -- lido` |
| Shaders built after GO | Add `LINKS=1` to `perf:race` |
| Slow steps while building circuits | `node scripts/course-build-profile.mjs` |
| Texture memory | `node scripts/scan-uploads.mjs lido` |
| Drawing while idle | `node scripts/idle.mjs` |
| Server and forecast cost | `scripts/authority-perf.mjs`, `scripts/prediction-perf.mjs` |

Compare two versions with the same view and the same drawn size, swap the order, and repeat. One Caldera view looked slower in a short run, then 23% faster in a longer one.

**Comparing browsers.** Check that both use the same renderer, turn off Low Power Mode, use the same window size and keep the page in front.

**Limits of our own tests.** Most development ran on a CPU renderer in Chromium. That is good for correctness, relative shader cost and counting pipelines. It says nothing about real frame rates or Safari.

## What didn't work

| Idea | Result |
| --- | --- |
| 480 × 270 rescue picture | Halved frame time on a CPU renderer, but too jagged to play. Replaced by the 720p floor |
| Shorter draw distance for everything (350 m and 700 m) | Usually saved nothing, up to about 20% in one place, and left gaps. The horizon is already a flat panorama |
| Skipping tiny distant objects | Negligible saving |
| Plain sharpening | Made jagged edges worse. FSR has to find the edges first |
| 4× MSAA in the rescue tier | About 50% slower on a CPU renderer |
| Occlusion by testing sample points | Could hide parts of a long bridge or a rival at a blind corner, so we only use tests that can't hide something visible |
| WebP for the mud normal map | Lost too much detail |
| Extra worker steps between texture uploads | Fewer round trips, no reliable loading gain |
| Counting on smaller network sends to fix long gaps | Sending got cheaper, but the longest gaps stayed. They came from the busy host |
| Temporal anti-aliasing | Smeared fast cars and softened lettering. Extra samples looked better |
| Judging speed by the gap between frames | Lowered graphics for problems that fewer pixels can't fix |

## Still open

The [performance to-do list](TODO.md) has the unfinished work. The main gaps are a full run on a low-end graphics chip, a freeze check over whole laps rather than just starts, and the missing Via Imperia comparison.

## Shipping

- Run `npm test`, `npm run build` and `npm run verify:build`.
- The Docker build sees only files that are named. `benchmark.html` once broke a deploy because it was missing from `Dockerfile` and `.dockerignore`.
- Check `/build.json` or the build ID in Settings before testing a fix. We spent time on a crash that was still running the previous build.
- Ask for the console error first. One line from Safari's console located the worker bug.

More detail: [frame times and memory](performance.md) · [GPU notes](gpu.md) · [network review](network-review.md) · [hosting](hosting.md)
