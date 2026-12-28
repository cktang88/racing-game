# TURBOLIDO design references

The [2026 visual study](modern-art.md) adds 16 publisher galleries, 336 source images and comparison criteria for the third-person camera, road, lighting, scenery and vehicles.

## Framing the Riviera

| Reference | Observation | Direction for TURBOLIDO |
| --- | --- | --- |
| [Asphalt Legends gallery](https://store.steampowered.com/app/1815780/) | The [coastal shot][coast] sets saturated paint against hazy buildings and sunlit clouds. A [desert shot][nitro] shows a bright core inside a long nitro plume. | Give the car dark glass, bright highlights and a clear silhouette. Keep the next corner visible during boost. |
| [The Crew Motorfest](https://store.steampowered.com/app/2698940/) | In the [daylight chase view][chase], the car spans about 30% of the frame width. Instruments occupy the lower corners. | Check the camera against the rear wing. Drivers should see the road beyond it even while cresting a hill. |
| [Horizon Chase Turbo](https://store.steampowered.com/app/389140/) | A [mountain][landmark] anchors the skyline while alternating curb blocks and repeated arrows mark a bend. Even the [split-screen shore view][shore] reads clearly. | Give each stretch a distinct landmark and use regularly spaced road markings for speed cues. Test the course on a phone. |
| [Need for Speed Hot Pursuit Remastered](https://store.steampowered.com/app/1328660/) | A [low rear view][low] emphasizes the spoiler, lamps and dark underside against distant layers of pale mountains. | Save the low three-quarter view for car selection. Raise the race camera enough to see hazards behind a rival. |

## Keeping a pack competitive

- [Gameloft’s Asphalt Legends overview](https://asphaltlegends.com/) pairs assisted driving with timed nitro. Automate basic forward motion so first-time drivers can spend attention on steering, boost and rivals.
- [Mario Kart 8 Deluxe](https://mariokart8.nintendo.com/) combines steering assistance with distinct forward attacks and track hazards. Offer visible choices in each lane so players can plan a pickup before collecting it.
- [Magical Athlete](https://www.cmyk.games/products/magical-athlete) gives each racer an individual rule that can change a race. Use predictable triggers such as driving close to rivals or recharging while trailing. Explain each trigger in one sentence before the start.
- [Hot Wheels Unleashed 2](https://store.steampowered.com/app/2051120/) rewards timing across a variety of maneuvers. Make the first advanced technique worth learning by returning boost for a good drift.
- [Mario Kart World](https://www.nintendo.com/en-gb/Games/Nintendo-Switch-2-games/Mario-Kart-World-2790000.html) puts up to 24 drivers on connecting courses. Test a crowded start at the smallest supported screen size. Labels, effects and scenery should leave room to spot an opening.

## Shader notes

- **Open sky.** Match the sun direction in the [sky](https://threejs.org/docs/pages/Sky.html), shadows and car reflections. Use [distance fog](https://threejs.org/docs/pages/FogExp2.html) to separate cliffs from the road. [Noise](https://thebookofshaders.com/11/) and [fractal Brownian motion](https://thebookofshaders.com/13/) explain how to layer cloud detail at several scales.
- **Sea.** [GPU Gems, chapter 1](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) separates broad swells from small ripples. Compare the [Three.js ocean example](https://threejs.org/examples/webgl_shaders_ocean.html) and [water material](https://threejs.org/docs/pages/Water.html) when balancing glints against the frame budget.
- **Road.** Compare [ambientCG’s asphalt maps](https://ambientcg.com/view?id=Asphalt012) to distinguish color variation from roughness. Keep the grain fine, with larger stripes of tire wear. Review [texture filtering](https://threejs.org/docs/pages/Texture.html) and [shader uniforms](https://threejs.org/docs/pages/ShaderMaterial.html) if distant detail flickers at speed.
- **Paint.** [Standard material](https://threejs.org/docs/pages/MeshStandardMaterial.html) and [physical material](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) describe the cost of clearcoat and other layers. A [prefiltered environment map](https://threejs.org/docs/pages/PMREMGenerator.html) gives curved surfaces smooth reflections at different roughness values.

The [source index](reference-urls.json) records the original links, including all 53 gallery thumbnails. If a thumbnail changes, follow the corresponding store link to see the current gallery. The game bundles no artwork, models, recordings or course layouts from these titles.

[coast]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/1800daf6243148aa542832fc7e89cc3244eabcd9/ss_1800daf6243148aa542832fc7e89cc3244eabcd9.600x338.jpg?t=1797347796
[nitro]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/c7c127df23ae3eeec23fc8fbcc3e00cda47017c9/ss_c7c127df23ae3eeec23fc8fbcc3e00cda47017c9.600x338.jpg?t=1797347796
[chase]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.600x338.jpg?t=1791551745
[landmark]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/389140/ss_16181d2ac2bbe7701009628254d3b85659b46fbe.600x338.jpg?t=1780329689
[shore]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/389140/ss_0a7f21ebe054e4a3e7f93990a4cd3f3ba0092aa5.600x338.jpg?t=1780329689
[low]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1328660/ss_ac6b43bb488664c12101dd0b7bf3b544b508abc1.600x338.jpg?t=1779987591

## Pavement material

[Road photographs, optics papers, scan files and nine racing references](pavement-sources.md) cover diffuse scattering, specular highlights and the different behaviour of water on porous asphalt and steel.

Costa Lido and Caldera use [Asphalt Pit Lane](https://polyhaven.com/a/asphalt_pit_lane). Nami keeps [Clean Asphalt](https://polyhaven.com/a/clean_asphalt). Dimitrios Savva made both scans, available from [Poly Haven under CC0](https://polyhaven.com/license). The [road material notes](pavement.md) cover the three source maps, projection, preparation and chase-camera checks.

Nami uses a 192-pixel colour tile and 512-pixel normal and occlusion–roughness maps derived from the 1K JPEGs in the [Clean Asphalt source manifest](https://api.polyhaven.com/files/clean_asphalt). Each tile spans 2.25 m under a separate water film. Runtime canvas compositing adds lane paint, skid marks and dark wheel paths before mip generation.

[Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01) by Rob Tuytel is the CC0 source for the joint and tyre arc mask baked into each route's wear map. [Rebuild instructions and lighting studies](pavement.md#wear-over-a-complete-lap) include the source JPEG and exact processing steps.

### Loose surfaces

The dry tracks have separate scanned surfaces. The sand on Caldera uses [Sandy Gravel 02 by Dario Barresi](https://polyhaven.com/a/sandy_gravel_02) and the mud on Costa Lido uses [Red Dirt Mud 01 by Rob Tuytel](https://polyhaven.com/a/red_dirt_mud_01). Both are [CC0](https://polyhaven.com/license). The 1K JPEGs come from the [sand](https://api.polyhaven.com/files/sandy_gravel_02) and [mud](https://api.polyhaven.com/files/red_dirt_mud_01) manifests. We kept the mud JPEGs at source quality and encoded the sand set as quality-93 WebP. Each material pairs a diffuse map with OpenGL normals and packed ambient occlusion, roughness and metalness. The simulation tests a 5 m by 18 m zone. The outer grains are loose scatter around it.

The selection also considered [Muddy Tracks](https://polyhaven.com/a/muddy_tracks), [Red Sand](https://polyhaven.com/a/red_sand), [Gravelly Sand](https://polyhaven.com/a/gravelly_sand), [Asphalt Track](https://polyhaven.com/a/asphalt_track), [Asphalt 05](https://polyhaven.com/a/asphalt_05) and [Asphalt 07](https://polyhaven.com/a/asphalt_07). The wheel paths and raised shoulders are generated along the spline to line up with the actual road on slopes.

## Tyre wear and tyre marks

[Forza Motorsport image 05](modern-art.md) shows distinct wear scales in the kerb paint, rubber and road grain. [The Crew Motorfest image 01](modern-art.md) keeps the road surface readable as the verges blur. Check the inside bend by the villas at 704 m on Costa Lido, Red Vein Mine at 354 m on Caldera and the harbour traffic under the fish mural at 788 m on Nami.

Run `node scripts/bake-wear.mjs` after changing the track splines or grid. The baker uses the same contact widths, wheel spacing and start slots as the live simulation. A set of paths from the braking zone to the exit of each bend produces unique rubber deposits. Each shortcut gets a separate section of the map. The RGB data carries roughness, diffuse intensity and excess dust. One read modifies the physically based scan on WebGL and WebGPU. Live drift marks fade over the baked surface.
