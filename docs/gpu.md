# WebGPU lighting

Turbolido normally chooses a renderer in [graphics.js](../client/graphics.js). Open `/?gpu=1` on localhost or HTTPS to request WebGPU on a supported adapter. Open `/?gpu=0` to compare the WebGL path. Check `document.body.dataset.renderer` in the developer console to see which renderer actually started. The WebGPU module loads dynamically so WebGL clients avoid its download.

In automatic mode, a browser reporting fewer than six logical cores skips the adapter request and starts WebGL directly. Otherwise the adapter check, lighting module download and device request share a four-second limit. If any step stalls, WebGL starts on the original canvas. The game releases a device that arrives after the timeout. It uses the same adapter for the capability check and the race.

## Visual target

Aim for photorealistic daylight, wet surfaces, vegetation and car finishes while keeping input responsive. Use [real-world photographs and matched chase frames](photo-review.md) to check scale, material response, sky, shadow direction and contact with the ground. Repeat the same camera positions after changes. Check [road wear](surface-photo-study.md) and [lighting](lighting-photo-study.md) on the performance setting as well as maximum quality. Measure draw calls, triangles, texture cost and frame time separately. Keep reference files outside the shipped assets.

## Handheld race check

On a hardware browser with a coarse primary pointer and a short screen dimension up to 600 CSS pixels, Adaptive and Performance fix the racing scene at the pixel count of 1280 × 720. The HUD and parked editor are independent. Adaptive checks slow frames after 22 submissions, reacts early after four consecutive frames slower than 16 FPS and waits for four good windows before raising resolution. Maximum stays at the requested quality.

For the original load check, run `PHONE=1 STATION=2540 FRAMES=14 node scripts/performance.mjs vale` and substitute the circuit and station below. This places eight cars in the chase scene at an 844 × 390 CSS viewport. The test host used Chromium 156 and SwiftShader at a 749 × 346 drawing buffer. That test used a 260,000 pixel limit. The [current software path](performance.md#adaptive-race-passes) uses 165,000 pixels during races. These are median submission counts against `bc956c6` with the new scenery. They do not measure physical phone FPS, thermal throttling or the cost of the extra lighting arithmetic.

| Course and start | Previous draws | New draws | Previous triangles | New triangles |
| --- | ---: | ---: | ---: | ---: |
| Bellfort orchard, 2,540 m | 260 | 259 | 412,227 | 402,557 |
| Bellfort gatehouse, 945 m | 227 | 225 | 447,048 | 434,422 |
| Via Imperia, 3,400 m | 300.5 | 308.5 | 378,984 | 386,152 |
| Spire Pass, 550 m | 205 | 205 | 373,369 | 373,246 |
| Costa Lido, 610 m | 286 | 286 | 383,381 | 383,427 |

The largest increase came from the new umbrella pines and scrub on Via Imperia, up eight draws and 1.9% in triangles. Bellfort’s shorter vegetation batches allow more of the orchard to be culled. See the [matching camera crops](field-judge.md) and [leaf coverage checks](foliage-research.md).

## Chase camera render cost

These WebGL counts are in the same order as the three [matched frames per course](photo-review.md). The first run uses `b7c22b2`. Both runs use 800 × 450, one car and the same camera, shadows and post-processing. Run `TRACK=lido node scripts/spire-tour.mjs` for the first row. The console prints distance in metres, draw calls and triangles. The comparisons measure geometry and submission counts. Shader time, frame pacing and battery use depend on the device.

Across the 18 frames, draw calls rose from 2,788 to 2,798 (+0.36%). Triangles fell from 7,746,739 to 7,733,927 (−0.17%).

| Circuit | Draws before | Draws after | Triangles before | Triangles after |
| --- | --- | --- | --- | --- |
| Costa Lido | 161 / 195 / 145 | 161 / 196 / 146 | 322,242 / 443,554 / 356,355 | 321,690 / 443,326 / 356,055 |
| Caldera Run | 170 / 109 / 136 | 170 / 109 / 137 | 393,445 / 346,560 / 397,895 | 393,445 / 346,560 / 398,123 |
| Nami Crossing | 141 / 132 / 95 | 142 / 133 / 96 | 302,588 / 533,017 / 322,010 | 302,588 / 533,017 / 322,010 |
| Spire Pass | 130 / 76 / 79 | 132 / 76 / 78 | 440,250 / 429,230 / 401,468 | 440,466 / 427,562 / 399,710 |
| Via Imperia | 307 / 268 / 193 | 307 / 269 / 193 | 470,571 / 510,074 / 422,166 | 468,619 / 508,460 / 419,568 |
| Bellfort Vale | 198 / 120 / 133 | 198 / 122 / 133 | 619,108 / 570,042 / 466,164 | 617,644 / 570,288 / 464,796 |

## Render passes

[webgpu.js](../client/webgpu.js) uses Three.js r188 and its node shading language, TSL. The first frame initializes the directional light's shadow map. The subsequent lighting pipeline uses one geometry pass for HDR colour, depth and a packed RGBA8 buffer with view normals and a reflection weight.

- **Ambient occlusion and bounced light.** SSGI samples the current frame around each visible point and returns both visibility and nearby reflected colour. This darkens crevices and transfers some colour between objects. Fixed sampling directions avoid relying on the previous frame during camera cuts and rapid passes. Adapters lacking the `rg11b10ufloat-renderable` feature use GTAO for occlusion and keep the panorama's indirect lighting.
- **Specular reflections.** Standard and physical materials retain environment highlights. A reduced-resolution SSR trace adds the reflections of visible geometry to glossy surfaces. A roughness and metalness mask skips unlit graphics, matte materials and transparent effects. The mix accounts for hit coverage so the environment remains visible on misses.
- **Sun rays.** A short volume march through the directional light's shadow map gives a warm cast to sunlit air. Capping the contribution preserves legibility of the road. The shafts depend on viewing direction and intervening geometry.
- **Edges and effects.** FXAA runs after conversion to display colour. The panorama, shield rim and five exhaust glow quads have TSL materials. [WebGPU clearcoat](../client/coat.js) and the [WebGL body finish](../client/car-finish.js) supplement the circuit probe with the same reflected bands at the horizon. The strips stay fixed in world space and widen with pixel footprint on a curved fender. The open canopy reflects more sky at grazing angles. Metallic flakes, clearcoat normals, iridescence and the matte and chrome settings remain separate. WebGPU scales the bands by the final lit surface colour, WebGL by its indirect specular term.

## Capturing motion

The shutter uses the chase camera’s vanishing point and depth. A volume around the car excludes its body, with smaller exposure corrections over nearby rivals and the three nearest items. Normal driving uses seven colour samples from one to twelve pixels of travel and thirteen beyond that. In WebGL, the long exposure reuses the budget for diagonal edge reads, since the streak already smooths small jagged edges. WebGPU keeps the display filter. The performance path uses a three-point shutter. Reduced motion switches it off.

A WebGL comparison sampled the same HDR buffer three ways, using the previous shader, the new shader and a 63-point reference. We used 1184 × 710 frames at 55 m/s on Costa Lido, at 36, 190, 495, 748 and 1412 m, with traffic, a drift and a boost run among the views. The mean of 15 grayscale RMS errors in the lower corners and outer verge fell from 1.414 to 0.847 levels out of 255. In the centre rear window region it moved from 0.092 to 0.108. This is spatial error in still frames with a moving shutter. It does not measure temporal stability or frame rate.

## Adaptive cost

Performance loads a 2,048-pixel panorama on each circuit. Adaptive does the same when running under software WebGL. Both keep the lighting map and full resolution of the track surface and cars. Selecting Maximum replaces a smaller sky in the current view. Changing back applies the smaller image on the next circuit load. A slow or missing image falls back to the embedded starter until the requested file arrives. Run `node scripts/bake-sky-compact.mjs` after editing the master panoramas, then `npm run test:stream` to check the transition.

| Circuit       | Maximum       | Performance | WebP bytes saved at load | RGBA8 texture storage saved |
| ------------- | ------------- | ----------- | -----------------------: | --------------------------: |
| Costa Lido    | 4,096 × 1,408 | 2,048 × 704 |                  330,058 |                    16.5 MiB |
| Nami Crossing | 4,096 × 1,536 | 2,048 × 768 |                  431,860 |                      18 MiB |
| Caldera Run   | 4,096 × 1,152 | 2,048 × 576 |                  172,978 |                    13.5 MiB |

The table covers the visible sky at mip zero. Each circuit has a single panorama with no generated mip chain. The starter and reflection images are the same at both settings. The portable build bundles both sizes so its benefit is lower texture storage when playing. The three smaller WebPs together add 670,042 bytes before base64 encoding.

The world changes the main drawing resolution with measured frame time. The following pass resolutions are fractions of the current width and height. Half resolution therefore means one quarter as many traced pixels.

| Renderer scale | Indirect light | Reflections | Sun rays |
| --- | --- | --- | --- |
| 0.90–1.00 | 50%, 2 slices × 6 steps | 50%, quality 0.40 | 35%, 24 base steps |
| Above 0.70 and below 0.90 | 35%, 1 slice × 4 steps | 35%, quality 0.23 | 25%, 12 base steps |
| 0.70 or lower, or when shadows are off | Direct scene rendering with environment lighting | Environment only | Off |

These are real-time approximations. Reflections and colour bounce can disappear at the edge of the frame or when their source is hidden. The shadow camera bounds the volume receiving light shafts. The renderer avoids previous-frame accumulation, so narrow reflections may shimmer on fast corners. The renderer has no effect on server physics or standings.

### Reading the WebGPU sample report

Run `npm run test:webgpu` to capture the garage and race sequence. Use `CIRCUIT=nami npm run test:webgpu` for the harbour. Each sample reports `calls` and `triangles` for the captured frame, including shadow and post-processing draws. These fields correspond to `renderer.info.render.drawCalls` and `renderer.info.render.triangles` in [Three.js r188](https://github.com/mrdoob/three.js/blob/r188/src/renderers/common/Info.js). Earlier reports used `render.calls`, which accumulates render invocations since startup. Repeat old captures before comparing draw counts.

## Review checklist

1. Check a stationary garage orbit and a race on both renderer paths. Compare shoulder highlights, tyre contact, guardrail reflections and the legibility of pickup icons.
2. Start a full grid, activate a shield and boost, then cross a ramp. Check that the shield rim and exhaust remain aligned with the cars.
3. Resize between landscape and portrait, start another race, then inspect the browser console for shader or validation errors.
4. Profile on the target hardware. Headless software rendering can verify shader compilation and images, but its timing does not predict a desktop GPU's frame rate.

## Implementation references

- Three.js r188 [SSGI example](https://github.com/mrdoob/three.js/blob/r188/examples/webgpu_postprocessing_ssgi.html), [SSGINode](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/SSGINode.js) and [GTAONode](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/GTAONode.js)
- [SSRNode options and coverage](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/SSRNode.js)
- [God rays example](https://github.com/mrdoob/three.js/blob/r188/examples/webgpu_postprocessing_godrays.html) and [GodraysNode](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/GodraysNode.js)
- [Multiple render targets](https://github.com/mrdoob/three.js/blob/r188/src/nodes/core/MRTNode.js), [RenderPipeline](https://github.com/mrdoob/three.js/blob/r188/src/renderers/common/RenderPipeline.js) and [FXAA input colour space](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/FXAANode.js)

### Shadow reconstruction

One 2,048 × 2,048 directional map covers a 48 m square near the driver. The caster and receiver lists include the opaque parts of each car, so the engine bay, intakes, brake hardware and sill undersides darken next to the rest of the body. The road and barriers receive the same light. The edge of the directional map blends out over the last four metres. The far field uses baked shading and local contact textures.

Both renderers reconstruct a tent with four bilinear hardware depth comparisons. For a fractional offset `t` between texel centres, the one-dimensional weights of a shifted 1–2–1 kernel are `1−t, 2−t, 1+t, t`. The sum is four. Each adjacent pair evaluates with one linear sample, giving two positions per axis for a total of four comparisons and no per-pixel random rotation. See [the WebGL implementation](../client/tent-shadow.js), the matching TSL in [webgpu.js](../client/webgpu.js), and the related [discussion of bilinear PCF by Ignacio Castaño](https://www.ludicon.com/castano/blog/articles/shadow-mapping-summary-part-1/).

When the quality budget disables directional shadows, the contact textures, course occlusion and captured environment remain. The [dry-road scan](pavement.md) averages 0.83 on its green roughness channel. Multipliers of 0.92 for Costa Lido and 0.81 for Caldera keep the road glint broad so tyre tracks survive low, direct sunlight. [Costa Lido](lido.md#daylight-and-shore) and [Caldera Run](caldera.md#eastern-fins-and-the-western-vent) each sample one wrapped sky texture with a separate lower-resolution reflection map. The additional local reflection probes remain separate from the general environment.

### Ultra in motion

We compared the same seven frames through a coastal bend under the default display filter, four-sample MSAA, SMAA, five temporal settings and two larger geometry buffers. Inspect thin spoiler tips, roof stripes, rear lamps, changing occlusion at the bumper and a hard camera cut. The temporal variants traded edge instability for softer lettering and streaks over fast-moving silhouettes. Extra spatial samples gave the clearest thin highlights through the cut. This comparison used WebGPU through SwiftShader and measures image quality only.

The [Ultra budget](../client/frame-budget.js) allows up to 4.8 million pixels for the world pass. The game resolves directly into the drawing buffer through the existing filtered colour taps. A 1280 × 720 race uses a 2560 × 1440 world pass and a 1920 × 1080 race uses 2880 × 1620. Larger targets can step down to 1.25× or native resolution. Lens effects, AO, reflections, rays and interface pixels remain tied to the display buffer. Auto, Speed and the stationary accumulators retain their previous resolution. Expect extra fill and memory use in Ultra.

For the comparison, see Three.js r188 [PassNode](https://github.com/mrdoob/three.js/blob/r188/src/nodes/display/PassNode.js), [TRAANode](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/TRAANode.js), [TAAUNode](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/TAAUNode.js) and [SMAANode](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/tsl/display/SMAANode.js). Run `npm run test:webgpu` for a sequence including an Ultra race, a portrait resize, a restart and an isolated garage photograph.

## Passing cars

At 6.067 seconds in the replay from [the graphics check](../scripts/render.js), the yellow car enters Tideway at 64.30 m/s. Enzo is slowing down at 37.44 m/s, angled across the lane at about 14.5°. An axis-aligned box in view space let the left pair of tailpipes leave the motion lock while the right pair stayed legible.

The film now transforms a visible point into each rival’s local coordinates. The box follows actual yaw, road pitch and lift, and feathers above the contact patch. The transform uses its last row for the speed difference, so its xyz output must be used without a perspective divide. Travelling side by side leaves the body sharp. A larger speed difference lets the paint blur slightly, with a maximum travel of 0.78% of the radius from the vanishing point. Full-strength motion resumes on the asphalt and scenery. This remains a depth-based exposure model. It does not reconstruct motion for transparent glass or reflections individually.

Use `node --test test/lens.test.js` to verify the paired calculation, or inspect the Ultra image on Costa Lido with `npm run test:webgpu`. The real-race shutter is disabled by reduced motion.
