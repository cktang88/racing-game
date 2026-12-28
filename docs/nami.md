# Nami Crossing

Nami Crossing is a fictional Japanese harbour. A higher road crosses the water on the northbound leg. Half a lap later the driver passes beneath that same bridge, swings through a crowded shopping street and returns along the opposite shore.

## Reference notebook

These photographs informed the layout and construction details. The scenery, shop names and illustrated posters are original. Follow the links for source photographs and credits.

| Source photographs                                                                                                                                                                                                                                                                                                                                         | What carries into the circuit                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Rainbow Bridge at night](https://commons.wikimedia.org/wiki/File:Rainbow_Bridge_%28Tokyo%29_at_night_8.jpg)                                                                                                                                                                                                                                               | Lit piers stand out against the darker horizontal skyline. Blue light on the outer stays frames the uphill start.                                                       |
| [Daikoku Junction from above](https://commons.wikimedia.org/wiki/File:Aerial_view_of_Daikoku_Junction.jpg), [from the parking area](https://commons.wikimedia.org/wiki/File:Daikoku-PA.JPG) and [after dark](https://commons.wikimedia.org/wiki/File:Daikoku_Parking_Area_-01.jpg)                                                                         | The broad underside of a viaduct and repeated flared capitals make an elevated road feel heavy. The lower route gets a second, sweeping flyover with a warm edge light. |
| [Port of Kobe](https://commons.wikimedia.org/wiki/File:151229_Kobe_Port_Japan01bs.jpg) and [Yokohama container ship](https://commons.wikimedia.org/wiki/File:Maersk_container_ship_002.JPG)                                                                                                                                                                | Keep rectangular quays apart, leave water channels between them and stack the accommodation block aft of the cargo deck.                                                |
| [Bremerhaven gantries](https://commons.wikimedia.org/wiki/File:Cranes_in_the_Port_of_Bremerhaven.jpg) and [quayside loading](https://commons.wikimedia.org/wiki/File:Container_ship_loading-700px.jpg)                                                                                                                                                     | A parked boom, striped truss, suspended spreader, cable stays and maintenance rails break up the crane silhouettes.                                                     |
| [Dōtonbori from Tazaemonbashi](https://commons.wikimedia.org/wiki/File:Dotonbori_view_from_Tazaemonbashi_%28towards_east%29_2023-07-04.jpg), [Ebisu Bridge](https://commons.wikimedia.org/wiki/File:Osaka_Dotonbori_Ebisu_Bridge.jpg) and [the river at Namba](https://commons.wikimedia.org/wiki/File:Dotonburi_River_Namba_Japan_by_Don_Ramey_Logan.jpg) | Warm light close to the shopfronts, cooler glazing above them and a view down a strip of open water.                                                                    |
| [Daylight sign structures](https://commons.wikimedia.org/wiki/File:Neon_signs_in_Dotombori%2C_24th_October_2014_%281%29.JPG) and [neon at street level](https://commons.wikimedia.org/wiki/File:Dotonbori_Neon_Sign%2C_Osaka_20190415_1.jpg)                                                                                                               | Project business names out from the building on metal brackets. Reserve the largest surfaces for two illustrated works, a leaping koi and a late-night radio poster.    |
| [Minato Mirai at blue hour](https://commons.wikimedia.org/wiki/File:Minato_Mirai_In_Blue.jpg) and [Cosmo Clock at night](https://commons.wikimedia.org/wiki/File:Cosmo_Clock_21_at_night.jpg)                                                                                                                                                              | Look for the bright radial pattern from the elevated shortcut. At the exit it becomes a full wheel with moving cabins.                                                  |

## Reading the lap

| Distance from start | Visual cue                                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–210 m             | The two portals of 水鏡大橋 (Mizukagami Bridge) and the copper lattice of Lantern Tower frame the first jump.                                                          |
| 210–540 m           | The crane jibs mark the east quay. Container Row dives between stacks of ribbed freight boxes.                                                                         |
| 540–770 m           | Market stalls give way to the water and a broad view under the bridge. The next flyover curves across the lower deck.                                                  |
| 770–1080 m          | The koi and 波の音 (Sound of Waves) lead into the shopping street. The illustrated turntable for 深夜放送 (Late-night Broadcast) sits on the outside of the next bend. |
| 1080–1430 m | The raised Skyway looks back into the city. The exit drops toward the open quay. |
| 1430–1810 m | Freight yards and the shipyard flank Slipway. Aim left for the shortcut. |
| 1810–2300 m | Follow the suspended span between two illuminated towers. |
| 2300–2943 m | The road ducks under the viaduct and swings back toward the observation wheel and starting portals. |

## Close-up review

| Camera position                                   | Issue found during review                                                                                                                | Change                                                                                                                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 387 m on Container Row, looking at the right wall | Stacked containers repeated the same large wordmarks across whole rows. The four identical loading booms made the terminal hard to read. | Alternate the painted containers with quieter hire boxes. Give them corner plates, rib wear and locking bars. Raise one crane's jib above the rest.                         |
| 798 m, approaching the koi mural                  | The fish’s pale scales washed out around the nearest light.                                                                              | Lower the screen intensity and retain the darker outline around the eye and tail.                                                                                           |
| 898–950 m, looking across both pavements          | Every business showed the same shelf of bottles below a sign at the same height.                                                         | Vary the mounting height and thickness of the projecting signs. Introduce rice-paper screens, open kitchens, record sleeves and a vending machine against a closed shutter. |
| 1259 m, leaving the last row of shops             | The wheel spokes were thin enough to break into dots in the distance.                                                                    | Widen the lit outer rail and spokes and keep the cabins upright along the illuminated rim.                                                                                  |

## Implementation and checks

- The scene builds once per circuit selection. Geometry is grouped by district and material. Buildings have whole-window texture coordinates, darker lower floors and separate balconies, rails and rooftop equipment. Steel and corrugated cargo use standard PBR materials. Procedural maps use mipmaps and anisotropic filtering. Japanese typesetting uses the device's available CJK fonts.
- Four shared light phases drive the chases on the bridge, crane beacons, advertising strips and observation wheel. One instanced mesh moves all 32 upright cabins. Lamp halos and rippled reflections are translucent geometry. They add no shadow passes or per-lamp point lights.
- A camera-frustum sweep covered 891 positions, including the two alternate routes, in 2 m steps. At 54° vertical field of view and 16∶9, the median view contained 31 scenery batches and 94,926 triangles. The complete uncropped scene has 42 batches and 150,324 triangles, counting all cabin instances. These numbers exclude the road, racers, sky and post-processing. The sweep measures geometry submitted after frustum culling, without estimating pixel cost.
- During review I tested opaque scenery triangles against the road corridor at 0.5 m intervals, including both alternate routes. The check used the road heading and pitch, widths of 18 m and 6.5 m and clearance from 2 cm to 10 m above the deck. It caught diagonal stay cables grazing the upper corners at the bridge exit. Moving their anchor points outboard and shortening the final fan cleared the full corridor.
- A software WebGL chase-camera check covered the loading quay, both detours, underpass, market, last jump and return straight. The checks isolate scenery and road placement. They do not measure native GPU racing performance or cover all HUD states.

## Rain and reflections

At speed the player needs two distinct cues. Damp tarmac stretches a distant lamp into a long, broken highlight. Deeper water in a slow zone reflects sharper silhouettes. The simulation still uses the same 5 m by 18 m contact rectangle for each of the eight slow zones. The shallows have irregular edges, with a film broken along two wheel paths.

- The asphalt uses the road scan for relief and occlusion, plus a separate drainage and rubber pattern for roughness. Standing water gets a smoother normal map, a brighter reflection of the same sky and small expanding ripples.
- For each visible lamp, sign or taillight, the renderer projects the reflected light onto the local road tangent. The relative heights of the light and camera place the reflection. Low angles stretch its footprint along the sight line. A grain mask in world coordinates leaves bright flecks on individual pieces of aggregate. Braking strengthens the red reflections.
- The nearest puddles also reflect real window and sign geometry. The renderer clips the projected facades to the water, reuses the city artwork and bends each strip to the road. It approximates the reflection plane at the middle of a puddle. Reflections can shift slightly on a crest. Cars contribute their lights, and the WebGPU pipeline can contribute additional screen-space detail.
- A single particle batch draws fine rain, wheel spray and rings from rain strikes. Relative speed changes the apparent direction of rain. Airborne cars stop shedding water from the road. A trike leaves one central trail, and hover pods push wider fans of mist outwards. The bridge and North Market flyover shelter the lower crossing.
- WebGL and WebGPU share this implementation. Distant reflections, particle counts and mirror subdivisions scale down at lower rendering resolutions. No extra camera pass is required.

### Reviewing the wet road

| Chase camera                             | Problem                                                                                                  | Change                                                                                                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 183 m, lined up with the left ramp       | The first pass washed out the road markings. The puddle was hard to spot on the approach.                | Darken the porous surface. Give the water a silver edge and let it pick up the pink horizon above the quay.                                                |
| 184 m, looking past a group of four cars | The road stayed the same flat blue when a rival hit the brakes.                                          | Separate the two taillights. Move their reflections with body pitch, ride height and yaw. Use each car’s exhaust positions for the blue boost reflections. |
| 904 m, 32° field of view                 | The blue rectangle looked painted on. The buildings on the outside of the bend disappeared in the water. | Break up the edge and project the actual windows and signs into the puddle. Check again at 914 m to see the sky and lamps take the buildings’ place.       |

### Rendering cost

I checked the geometry with eight racers at 595 camera positions, spaced every three metres on the main road and both detours. The camera used a 54° vertical field of view at 16∶9. The two main batches handle the highlights and the weather. A nearby puddle can add a batch of windows and a batch of signs.

| Wet-weather geometry | Median triangles | 95th percentile |   Peak |
| -------------------- | ---------------: | --------------: | -----: |
| Full detail          |            9,960 |          15,549 | 17,218 |
| Reduced detail       |            7,618 |          12,250 | 13,382 |

These figures count the four dynamic meshes. They exclude the permanent road, scenery, cars and post-processing. Clipping the road rows to the camera before projecting lights, then sampling distant rows every metre, reduced the full-detail median from 15,547 triangles. A separate portrait sweep covered mixed chassis, jumps and boosts. A garage rotation checked 90 angles. Switching stages released all 24 geometry, material and texture resources referenced by the wet surfaces and effects exactly once.

I checked the road from the chase camera on Chromium’s software WebGL and WebGPU backends. The first WebGPU close-up caught missing shop reflections. Its opacity node sampled the red channel, while the WebGL shader used green. The water mask now carries identical coverage in both. The captures verify appearance and shader compatibility. Frame rates on desktop and mobile GPUs still depend on the full racing scene.

### Wet-weather references

Sébastien Lagarde’s [photographs of wet streets](https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/) show the differences between [rough surfaces](https://seblagarde.wordpress.com/wp-content/uploads/2012/11/nightreflectionrough.png), [moving headlights](https://seblagarde.wordpress.com/wp-content/uploads/2012/11/nightreflection1.png) and [changes in viewing angle](https://seblagarde.wordpress.com/wp-content/uploads/2012/12/anisotropicreflection.png). His notes on [rain](https://seblagarde.wordpress.com/2012/12/27/water-drop-2a-dynamic-rain-and-its-effects/), [ripples](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/), [wet materials](https://seblagarde.wordpress.com/2013/03/19/water-drop-3a-physically-based-wet-surfaces/), [surface controls](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/) and [reflection techniques](https://seblagarde.wordpress.com/2013/09/08/water-drop-4a-reflecting-wet-world/) informed the material and camera tests. The procedural surfaces use original code and the road textures already in the game.

## Under the Container Row shortcut

The blue area to the left at 391 m was a single steel face stretched over 186.5 × 159.5 m. The support lights and footings were buried in the loading apron. The new surface shares the road's tiling normals and wetness with a separate UV set for concrete, handling bays, service lanes, joints and apron lighting. See [the quay](../client/nami-quay.js) and [Hangar Concrete Floor credits](../public/garage/credits.txt). The four rails pass directly under the crane bogies. Fifteen columns have raised concrete and steel plinths with amber lamps on the leading faces.

For the offline light bake, export the geometry and run the following commands with the [workshop dependencies](workshop.md#rebuild-the-light-maps) and DejaVu Sans Condensed Bold installed. `QUAY_FONT` accepts a font file path. The deck, cranes, pier geometry and cargo cast shadows in the baked texture. The irradiance pass uses 40 samples per point, with separate visibility estimates for area lights. Moving traffic has no effect on this map.

```sh
node scripts/quay-geometry.mjs
python3 scripts/bake-quay.py
node --test test/quay.test.js
```

A clearance sweep found zero intrusions into the playable corridor at 3,564 samples. At eight 912 × 547 WebGL camera poses the change cost one draw call and 1,250 triangles per frame. A 1024 × 874 map costs 267,568 bytes in place of the initial 734,580. In the 391 m shortcut crop the average absolute channel change from that reduction was 2.11 on a 0–255 scale, measured where the initial change to the quay exceeded seven levels in any channel. The markings, concrete boundaries and plinth shadows remained visible in the driver view.
