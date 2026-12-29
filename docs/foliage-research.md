# Trees, walls and moving shadows

[Inspect six matched chase views](field-judge.md) · [Render counts](gpu.md#handheld-race-check)

The December review covered projects and forks active between 29 November and 29 December 2026. The links below pin the revisions used for the study. The racing renderer has its own implementation. No source assets or shaders from those repositories ship with these changes.

## Lessons from eight repositories

| Source study | What mattered in a moving car |
| --- | --- |
| [3d-fps orchard lighting](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/src/world/maps/OrchardFoliage.js), [plant measurements](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/docs/maps/ORCHARD_FOLIAGE.md) and [orchard masonry](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/src/world/maps/OrchardMasonry.js) | Thin leaves transmit more sunlight than dense cypress sprays. The photo study measured cypress width at 13–25% of visible height. The wall shader ties deterioration to exposure and damp joints. Check openings, runoff and the sheltered strip below each coping separately. |
| [strada light placement](https://github.com/cktang88/strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/light.js) and [grove visibility](https://github.com/cktang88/strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/grove-view.js) | A moving orthographic shadow can resample every fixed object each frame. Quantize in light space. Cull by small groups of trees while retaining off-camera shadow casters. |
| [procthreetree branch filtering](https://github.com/cktang88/procthreetree/blob/92e229d5e1c177cd67829a6e06e11d113af7ec29/src/foliage-mips.js) and [bark charts](https://github.com/cktang88/procthreetree/blob/92e229d5e1c177cd67829a6e06e11d113af7ec29/src/trunk-base.js) | Check cutouts by species at each resolution. Keep grain aligned with the length of a limb through changes of diameter. |
| [englandrpg leaf coverage analysis](https://github.com/cktang88/englandrpg/blob/2d4a622644ac2e38969aa01e5fb52654dc294978/docs/engineering/foliage/leaf-signal.md) and [masonry observations](https://github.com/cktang88/englandrpg/blob/2d4a622644ac2e38969aa01e5fb52654dc294978/docs/engineering/holding/masonry.md) | Compare sky gaps, layered crowns and shaded bark separately. Inspect the sides of openings as well as the front of a wall. The archaeological evidence there concerns a different site from Bellfort. |
| [cdmx-eagle under-canopy transport](https://github.com/cktang88/cdmx-eagle/blob/fc648fd3307e3a8e2e44286209ea4e9998e01248/scripts/scenery/underleaf.mjs) and [daylight](https://github.com/cktang88/cdmx-eagle/blob/fc648fd3307e3a8e2e44286209ea4e9998e01248/scripts/scenery/daylight.mjs) | Tree-scale shade can be computed offline. Separate directional occlusion and sky exposure so dark interiors retain cool light. |
| [cafe-simulator leaf geometry](https://github.com/cktang88/cafe-simulator/blob/ec386e41fcffec8a66824b76b26b568acaf34198/src/world/leaflets.ts) | Connected vertices carry highlights through curved surfaces. At racing distance the exposed limbs justify that geometry more often than individual blades. |
| [tokyo-platform tree generation](https://github.com/cktang88/tokyo-platform/blob/7108fac20b84eff79ce883fa3d9161f4b738f5e5/src/wildTrees.ts) and [leaf atlas](https://github.com/cktang88/tokyo-platform/blob/7108fac20b84eff79ce883fa3d9161f4b738f5e5/src/leafAtlas.ts) | Use a few real forks to carry fine foliage. Check silhouettes against the sky from two positions so a convincing crown cannot hide detached branches. |
| [3d-world-objects street trees](https://github.com/cktang88/3d-world-objects/blob/07e19ad3cbe336215c865d0ea3fb50cef68270b1/src/nyc/streettrees.ts) | Branching height, spread and leader shape give species a distinctive outline even when the leaf texture is too small to resolve. |

## Changes and checks

**Shadow movement.** [The chase light](../client/sun-grid.js) moves both the target and the light source by the same correction. Its two steps come from camera zoom, orthographic extents and the current shadow map size. [The projection test](../test/sunlight.test.js) moves a camera target by 2 mm, 21 mm and 1.37 m. It checks that the projected coordinates of a fixed object change by whole pixels on each axis, including with a non-square map. The 48 m race map at 2,048 pixels has a 23.44 mm pitch.

**Light through a crown.** [The offline bake](../scripts/bake-groves.py) builds five cells of a shared atlas. The [WebGL](../client/leaf-edges.js) and [WebGPU](../client/webgpu.js) paths use view direction, the track sun and height within the spray to brighten backlit tips without a second texture fetch. Cypress gets 22% of the transmission term. Spire uses its own sunset atlas. This approximates scattered light and cannot tell when a building blocks the sun behind an individual leaf.

**Coverage.** Run `python3 scripts/check-grove-mips.py` with Pillow and NumPy. The table measures the percentage of pixels surviving the alpha threshold, filtering each 384 px cell down to 12 px in isolation. This comparison holds the new atlas fixed. The old threshold shown is the one used on Via Imperia and Costa Lido. Bellfort used 0.42 and 0.44.

| Cell | 0.36 at 384 px | 0.36 at 12 px | 0.50 at 384 px | 0.50 at 12 px |
| --- | ---: | ---: | ---: | ---: |
| 0 | 36.2% | 43.1% | 35.5% | 38.9% |
| 1 | 40.3% | 43.8% | 39.4% | 41.0% |
| 2 | 36.1% | 38.9% | 35.4% | 37.5% |
| 3, cypress | 51.4% | 52.8% | 50.8% | 50.7% |
| 4 | 39.5% | 45.1% | 38.7% | 39.6% |

The worst change across all six tested sizes fell from 6.9 to 3.4 percentage points. A single threshold keeps hardware mip generation and adds no runtime work. Grazing angles, anisotropy and motion still need a moving check.

**Geometry.** Via Imperia’s umbrella pines share vertex rings across bends. Bark UV distance follows the length of each branch. Rounded elbows, shorter offshoots and staggered orchard forks break up repeated silhouettes. The [bark scan](../public/spire/redwood-credits.txt) comes from dawn redwood and approximates the rough furrows of the pines. The Roman hillside still lacks the fine brush and irregular exposed rock seen in the [Appian Way references](field-judge.md#via-imperia). Bellfort uses scanned rubble, relief on the full lighting path and vertex shading at tower joints and drainage points. The repeated crenellations and uniformly cut edges remain conspicuous up close.
