# Road hardware and crash animation

## What to look for

These are original Three.js models. The dimensions come from the shared obstacle layout. The collision code lives in [the contact solver](contacts.md). The four silhouettes communicate different risks at race speed.

| Object    | Close inspection on Costa Lido                                                                                               | Reaction                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Cone      | At 146 m, look for the hollow orange neck, two reflective collars and weighted square foot.                                  | The foot carries the centre of mass low. The tip swings over it when hit.                                     |
| Tyre pack | At 177 m, inspect four columns of four tyres, grooved shoulders, stamped sidewalls and buckles on the two yellow restraints. | The anchors stay in place as the pack compresses, then relaxes over 440 ms.                                   |
| Barricade | Along Tideway at 366 m, look behind the three reflective slats for steel uprights and bracing.                               | Three slats and two weighted legs tumble independently, each with its own angular velocity and landing shape. |
| Drum      | At 481 m, inspect the moulded hoops, lifting handle, two recessed closures, red jacket and broad rubber lip.                 | The heavier base limits launch speed and rebound.                                                             |

The client applies gravity in the road frame at impact and samples the grade ahead. Each flying piece has a shape-dependent support distance for landing. The pieces are cosmetic, last up to 1.55 seconds and can pass through each other or a rail. They do not cause secondary hits. The server controls removal and respawn. A change to the cleared bit can trigger a launch even when another hit has already consumed the sound cue. Joining with an obstacle already cleared keeps it absent.

## Artwork and rendering

The original 1024 × 1024 colour atlas includes directional grooves, ribbing, paint wear, road dust and a stippled reflective film. A second linear atlas stores bump height, roughness and metalness. Only the reflective panels and markers receive an extra low-light contribution. The maps have mipmaps and use 4× anisotropy. Each intact prop has one indexed body and a separate baked contact patch. The latter keeps the feet grounded when sun shadows are unavailable.

The first close-up review caught an overly dark spot between the barricade feet and texture pinching at the centre of the drum lid. The revised contact patch follows each foot. The lid has a planar UV projection. A separate night pass increased the contrast of the reflective film on Nami Crossing. The grain and film are drawn with small repeating patterns to avoid reading two full-size canvases back during setup.

| Body      | Near triangles | Distant triangles |
| --------- | -------------: | ----------------: |
| Cone      |          1,676 |               142 |
| Tyre pack |          9,832 |             2,000 |
| Barricade |          2,820 |               108 |
| Drum      |          4,028 |               325 |

At 36 m, static models switch to a lighter mesh. Contact patches stop at 48 m and hardware disappears at a world distance of 150 m. The visibility check interpolates precomputed positions on both the main road and the shortcuts. Only nearby hardware casts live sun shadows.

## Review method

A local Chromium harness rendered close-ups and impacts through Three.js WebGL and WebGPU with software adapters. It also checked cooldown-only launches, resumed snapshots, reappearance, five separate barricade pieces, tyre recovery, finite transforms and scene cleanup. The WebGL review included the Costa Lido course deck and the WebGPU review used a neutral road to isolate the models under night lighting.

For the geometry budget, sweep each road at half-metre progress intervals with lateral offsets of 0 and ±7 m on the main circuit or 0 and ±2 m on a shortcut. Count visible mesh bodies and contact patches before camera culling. These counts exclude sun shadow passes, the road, scenery, vehicles, temporary flying fragments and postprocessing. They measure the obstacle layer alone.

| Track         | Positions tested | Peak visible draws | Peak visible triangles |
| ------------- | ---------------: | -----------------: | ---------------------: |
| Costa Lido    |           10,983 |                  9 |                 14,868 |
| Caldera Run   |           14,220 |                 10 |                 14,297 |
| Nami Crossing |           10,692 |                 16 |                 20,082 |

Counts include objects behind the camera. The review compared visibility at each position against the exact world distance from the road sample. A first pass with nearest-metre lookup displaced the visibility boundary by as much as 52 cm. After interpolating between samples there were no mismatches in this sweep.

An immediate restart reuses any surviving CPU artwork while each scene owns its GPU resources. In one instrumented Lido run, initial construction took 231 ms and an immediate rebuild took 54 ms. These timings exclude shader compilation and drawing. CPU contention in the shared test environment caused substantial variation across runs.

## References consulted

- The [Traffic Safety Store cone catalogue](https://www.trafficsafetystore.com/traffic-cones) shows the collar and weighted foot proportions.
- Its [drum catalogue](https://www.trafficsafetystore.com/traffic-drums) describes reflective sheeting and ballast. The red game version helps separate drums from orange cones.
- Its [barricade catalogue](https://www.trafficsafetystore.com/traffic-barricades) shows modular reflective rails and breakaway uprights.
- The [FIA circuit safety overview](https://www.fia.com/circuit-safety) and [FIA 3501-2017 barrier standard](https://www.fia.com/sites/default/files/fia_standard_3501-2017_safety_barrier_1.pdf), sections 8.1.3 and 8.1.4, discuss barrier displacement and debris.
- [TecPro's overview of circuit barriers](https://www.tecprobarriers.com/en/) illustrates compact modular restraints and impact absorption. The strapped tyre pack is a fictional game design with no safety certification.
