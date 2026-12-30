# Building the workshop

## Camera and lighting studies

| Reference | Point to inspect | Application |
| --- | --- | --- |
| [Apex Point][apex], 07 | The bright stripe on the shoulder breaks around the rear arch. The lower quarter is nearly black against the bright floor. | Run the camera close to the side and check how the long ceiling panels move over the door, fuel cap and arch. Keep black trim legible against the platform. |
| [Car Mechanic Simulator 2021][cms], 06 and 09 | A level side view aligns wheel prototypes with their axle. Angled paint-booth lights put several bright bars across the top of the hood. | Keep the driver’s colour selection and the part in view together. Check different finishes at the same angle and distance. |
| [Car Mechanic Simulator 2021][cms], 15, 22 and 30 | The service area has painted bays, hoses and equipment close to the walls. Each fixture casts a narrow contact shadow on the floor. | Check scale against a wheel, a drawer handle, a rolling cabinet and a column base. Leave the car clear on a full orbit. |
| [Need for Speed][nfs], 02 and 04 | The camera stays low. The darkest bodywork catches the light just at its edges and the tail light appears much brighter than the bay. | Check black and dark blue paint, undertray, light bars and number plate. Watch highlights in the rear glass. |

[apex]: https://store.steampowered.com/app/2102520/
[cms]: https://store.steampowered.com/app/1190000/
[nfs]: https://store.steampowered.com/app/1262540/

See the [source index](workshop-refs.json) for the full-size stills and [material credits](../public/garage/credits.txt) for the surface scans. The game uses original models. No screenshots from these games are included in the renderer.

## Pit 03

The bay is in metres. The room uses the same geometry when generating lighting, capturing the reflection probe and inspecting a car. Each box face, cylinder, cap and ring has a chart in the shared 2048² indirect light atlas. The concrete, wall and cladding retain separate tiled base colour, roughness and tangent space normals. The offline ray pass estimates ambient visibility, short-range colour bounce and area-light visibility. It does not trace the moving car. A runtime contact shadow, local lights and a second view reflected through the floor handle that part. The mirror reuses its last frame until its camera, car or lighting changes.

The inspection camera measures a set of narrow slices along the vehicle and projects the corners into the space left by the menus. The overview, side, roof and front views reserve room for the tallest actual spoiler in the selected build. The wheel and tail shots allow a closer crop. Taking the furthest point in the car as the focus limit keeps a bright rack behind a dark wing from bleeding into the silhouette. Returning to a circuit switches off this depth filter and restores its lighting and rolling reflection probe.

### Rebuild the light maps

With dependencies installed, Chromium available and Python packages NumPy, SciPy, Pillow and embreex on the build machine, run these commands at the project root. The binary intermediate in `artifacts` stays out of the game and repository.

```sh
node scripts/garage-geometry.mjs
python3 scripts/bake-workshop.py
# Requires ImageMagick 7 with WebP support
node scripts/bake-light.mjs garage
node --test test/workshop.test.js test/road-light.test.js
```

Repeat the bake if an object's position, size, UV allocation, lighting or material changes in the workshop. Updating a player car, camera or the menu alone needs no rebake. The inspection tests project all combinations of the three models, five platforms and four rear aero kits at six screen sizes from 320 × 700 to 3440 × 1440. A separate test follows each cut between the six presets, including a pass at maximum tilt. These are framing and clearance checks. Inspect specular highlights, glass, occlusion and transitions on both renderers as well.

## Photographing a build

Enter the full view and press **P** or use the camera button to export a clean PNG. The picture uses the current drawing buffer dimensions. Saving a build also takes a separate transparent front-quarter portrait, with consistent framing even if the inspection lens is pointed at a wheel.

On Adaptive or Maximum graphics a stationary editor view takes four or eight subpixel exposures and then stops submitting frames. Software and Performance modes do this only on an explicit export. Each exposure shifts the projection by at most 3/8 of a pixel, keeps the editor crop, and reuses the fixed shadow and floor reflection. The optical passes develop the image before it goes into the running average. Two RGBA8 buffers live only in the editor. A change to the car, camera, lighting or resolution discards the old samples. Leaving cancels a pending request and releases the buffers.

`npm run test:garage` exercises the download and loadout portraits on WebGL, including persistence and blocked storage. `npm run test:webgpu` takes the same types of picture through the WebGPU renderer. Both check colour, highlights and opacity. The latter advances the renderer's frame explicitly between exposures and checks that the editor stops rendering once it has settled.
