# Renderer performance checks

Run `npm run perf` after `npm ci` with Chromium installed. Set `CHROMIUM` to the executable path if needed. For one course, run `FRAMES=30 npm run perf -- lido`. Set `NATIVE=1` to ask the local Chromium installation to choose its own WebGL driver. Check the reported driver before interpreting results.

The test launches an isolated tab per course, draws the same eight-driver field near the first pickups, warms four frames and advances the cars by a metre per sample. The output includes the browser version, driver and actual drawing buffer size. The default is 12 samples. The scene is rendered with the game modules, independent of networking, menus and physics timing.

- **Submit** measures the wall time to issue commands and includes pending frame waits. It can reflect GPU back pressure.
- **Complete** includes a synchronous one-pixel read to finish the frame. The game never makes this read. It serializes work and overstates normal pipeline latency.
- **CPU** sums browser process CPU time, including SwiftShader workers, divided by the frame count. Four cores running simultaneously can contribute four CPU seconds in a wall second.
- **Calls and triangles** cover all rendering passes. Compare matched graphics paths, cameras and pixel counts. Driver timings on shared machines vary considerably.

## December 27 pass

At a fixed initial pack before the first pickups, the cell culler reduced submitted triangles without splitting the road into more draws. The camera test checks 54 views on each course including both cuts, crests, and portrait orientations. The visual test uses a static 658 × 394 buffer and the software path. Further scenery changes can move these counts.

| Circuit     |  Before | After culling | Reduction |
| ----------- | ------: | ------------: | --------: |
| Costa Lido  | 373,175 |       330,289 |     11.5% |
| Caldera Run | 475,429 |       426,111 |     10.4% |
| Nami        | 459,490 |       427,858 |      6.9% |

Two blocks of six warmed renders per build at 513 × 307 on four shared virtual CPUs measured lower total browser CPU time with the culler, converted textures and software terrain materials. The reductions averaged 21% on Lido, 43% on Caldera and 32% on Nami in this sample. These observations are noisy. In particular Nami uses the same scenery materials in both builds. Only the reductions in submitted geometry are deterministic. Software rendering remains much too slow for a competitive race in this environment. Use a hardware-accelerated browser for play.

Six 1K asphalt and gravel JPEGs were replaced with WebP at the original resolution. Road assets fell from 7,702,992 to 4,913,639 bytes. Each converted image measured over 39 dB PSNR. The mud normal map lost too much detail in the trial, so the mud set retains the original encoding. Static response compression reduced a measured 1,848,843 bytes of text to 519,672 bytes with Brotli and 560,337 with gzip. These counts cover all eligible files including deferred scripts. The initial page fetches a subset.

For WebGPU validation, use `npm run test:webgpu` and the [graphics notes](gpu.md). For server and multiplayer timing, see [network checks](network-review.md).

## Street reflections

The cubemap at the camera is refreshed as the car moves between lighting stations. Two small lookup tables for the current blend replace the per-channel multiplications. All 65 tables together use 65 KiB across all circuits. Each face from the offline bake has opaque alpha, so the road sampler also skips that calculation. No reflection resolution or roughness levels changed.

Run `node scripts/probe-perf.mjs` with Node 22.19 or later to time CPU work in isolation. To compare revisions, write the earlier module to a local `.mjs` file under the checkout and pass both paths. The script compares all 24 mip faces at 26 positions including the lap seam and rotates the trial order over 13 blocks of 440 updates. The unit tests also check every blend position against the sRGB transfer functions.

A paired run on December 27 measured median main-thread CPU per update of 0.961 ms before this change and 0.715 ms afterwards. This measures only the blend and texture invalidation. The result excludes the GPU upload and drawing the scene, and there is appreciable variance between samples on the shared test machine.

## When the car is parked

The hardware title camera now eases into place over 1.35 s, then the same accumulator as the garage takes four exposures on Auto or eight on Ultra. Each uses a different subpixel projection and the stationary shadow map. The camera then holds the result. Speed, reduced motion and software rendering skip the opening move. Speed and software skip automatic exposures too. Resizing, selecting another circuit, changing paint or finishing a texture batch wakes the camera. Driving or leaving the editor releases the two RGBA8 colour targets. Input and lobby messages remain live throughout.

Run `node scripts/idle.mjs` to count full scene submissions. This test drives the real scene using a counting renderer inside Chromium. A fixed sequence of 60 Hz callbacks in a single browser task isolates the camera from network completions. Before the change (`c529b24`), 600 idle callbacks submitted 600 frames. After it, the same callbacks submit zero. The 120 callbacks at entry submit 85 including the final four exposures. Repainting and resizing each submit five. Both builds submit all 60 requested driving frames. This measures work requested, without estimating device battery life or racing FPS.
