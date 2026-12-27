# Vehicle art review

## What changed

Matching the paint, chassis and camera made the old similarities easier to see. All three rear views had the same glass hatch, shallow lamp slot, cooling grille and four small pipes. The head-on shots showed the same twin scoops and floating intake braces. At chase distance the roof beacon and wing were doing nearly all of the work. Swapping to the clean aero option removed one of those cues.

The revised cars have individual longitudinal body sections, glass profiles, door recesses, front openings and rear light housings. The wheel centres and suspension attachments stay fixed. The model identifiers in the renderer are separate from the selected driver trait.

| View | Vespro GT | Falco S | Sirena R |
| --- | --- | --- | --- |
| Profile | A low mid-engine deck and a scooped door lead into high rounded shoulders. | A forward screen meets a roof 1.21 m above the floor. A blade divides the deep side duct. | A longer bonnet, a 1.38 m roof and a rear quarter window lead into a short boot. The intake moves forward of the door. |
| Chase | A transparent engine cover shows the intake banks. A long red strip and four close-set pipes frame the central grille. | A central keel separates the cooling vanes. A kicked-up deck follows the rear corners above paired folded lamps and high, flared titanium outlets. | Rear glass with demister traces sits above four circular lamps, a painted bumper and two low, heat-tinted exhaust rims. |
| Head-on | A curved central grille, bonnet ducts and two light guides per side. | A low split intake, three swept light elements per side, fender vents and a shallow beacon. | A deep radiator grille, paired projectors, carbon dive planes and riveted arch extensions. |

## Close-up checks

The comparison used a fixed 800 × 450 camera, Lido lighting, gloss finish, factory decals, street chassis, sport aero and the same yellow paint. A 9.4° vertical field of view on one rear quarter gives twice the magnification of the 18.8° rear elevation. The angled lens view exposes the depth of the reflectors, bezels, louvers and exhaust tips. These are isolated model studies. Track shadows, fog and speed effects change their appearance in play.

- A ray through the dark triangle on the first Falco bonnet hit the inner wheel lining ahead of the paint. The lining now slopes below the bonnet. At the same pixel the first hit is painted bodywork.
- The first side inlet doubled back on itself and protruded beyond the body. Its stations now progress in one direction. The new vane tapers into the intake, and the width stays within the old street model.
- Early Sirena reflectors clipped through the bumper. The recess, bezel and lens now follow the corner in separate layers. The rings have stepped metal rims, dark inner cylinders and discrete reflector facets.
- The brake glow, boost plumes and road light use the same model-specific tail coordinate system as the outlets. The trike scales and raises the rear assembly together.
- Each door decal uses normals from the curved panel it sits on. All models share the five decal textures. The six door meshes represent the left and right skins of three cars.

## Geometry budget

These counts sum visible mesh indices with boost off in the isolated street setup. They exclude offscreen passes and shadow draws. Counts describe geometry cost and do not predict frame rate.

| Model | Detailed triangles, before → after | Reduced triangles, before → after | Visible meshes, detailed | Visible meshes, reduced |
| --- | ---: | ---: | ---: | ---: |
| Vespro GT | 54,228 → 52,626 | 17,624 → 16,024 | 21 → 21 | 18 → 18 |
| Falco S | 53,384 → 48,636 | 17,384 → 15,226 | 21 → 20 | 18 → 17 |
| Sirena R | 54,068 → 51,590 | 17,968 → 16,082 | 21 → 20 | 18 → 17 |

Across the five chassis and three models with factory trim, the revised detailed meshes total 5.7% fewer triangles. Reduced meshes total 10.5% fewer. The builder drops zero-area triangles from converging rings and panel fans, spends fewer subdivisions on long smooth surfaces and keeps the fine samples near the wheel arches. Geometry, paint patterns, carbon weave, decal materials and exhaust templates are cached. No new runtime asset requests or postprocessing passes are required.

## Validation and limits

A construction check used Three.js with a stubbed canvas in Node. It created, recoloured, updated and disposed 20,160 combinations of three bodies, two detail levels, five chassis, four aero kits, four paint finishes, six liveries and seven decal selections. The checks found no non-finite vertex attributes, invalid geometry indices or non-finite world matrices. Each detailed car had the expected number of moving wheels. That check exercises assembly and caches. It cannot judge images.

A separate Chromium harness rendered all three factory cars in WebGL and direct WebGPU. It also sampled the raised chassis with clean aero in night lighting, a six-wheel Falco with the sky wing, a finned Sirena trike and a hover Vespro. The close-ups still reveal sharp joins at some corners of the splitter. Tint and reflections stand in for a detailed cabin interior. The sample covers the car renderer and does not measure an eight-car race, test hardware GPUs or validate every custom combination visually.

## Design studies

The [first vehicle study](car-references.md) covers the Ferrari shoulder line, layered rear deck, cast engine components and side channels. Additional manufacturer photographs informed the following decisions. All car geometry, light signatures and markings are original.

- [Aston Martin Valhalla profile](https://www.astonmartin.com/-/media/models---valhalla/2026-redesign/valhalla-side-carousel-tile.jpg?mw=1080&rev=233151442dfd402c936e59f419514e31&sc_lang=en&hash=316A9E80639412A36059CA399C1290A3) — The roof and the air path below the side mirror form two continuous arcs. Falco uses separate roof, sill and intake curves.
- [Valhalla rear](https://www.astonmartin.com/-/media/models---valhalla/2026-redesign/valhalla-rear-carousel-tile.jpg?mw=1080&rev=bd25a261e743442ca2ebac5e7fe4a503&sc_lang=en&hash=0D68CEACB53154BC5B97EEDFF3BC87A9) — A wing and an open pressure outlet occupy separate depths. Falco carries its lamps above the recess and moves the outlets inboard.
- [Valhalla front](https://www.astonmartin.com/-/media/models---valhalla/2026-redesign/valhalla-front-carousel-tile.jpg?mw=1080&rev=32761917ab9e4f059f61866d313c7ebd&sc_lang=en&hash=E566CCB104D73B35512F474ACA2AE8DA) — Small lens elements sit in dark sculpted housings. The revised headlights follow the rounded fenders.
- [Valhalla underbody](https://www.astonmartin.com/-/media/models---valhalla/2026-redesign/valhalla-underbody-carousel-tile.jpg?mw=1080&rev=2c3f3ce761e1413496dc4070230cfe42&sc_lang=en&hash=E372F2929B6BD6F80BFD3ABD4FBDFD33) — The diffuser has long fences and a rounded outer lip. The tail sections turn down into the floor.
- [Nissan Z rear](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/nissan-z/2027/overview/mosaic/2027-nissan-z-rear-view-t.jpg) — A painted mass under a dark transverse lighting panel keeps the boot readable at distance.
- [Nissan Z profile](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/nissan-z/2027/overview/mosaic/2027-nissan-z-parked-side-view-d-t.jpg) — The bonnet is long relative to the side glass. Sirena’s windshield starts farther behind the front axle. A slim pillar divides the side windows.
- [Nissan Z rear quarter](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/nissan-z/2027/overview/2027-nissan-z-two-tone-solid-red-rear-t.jpg) — The lower reflectors sit in the curvature of the bumper above widely spaced pipes.
- [Nissan GT-R profile](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/gtr/2024/site-simp/overview/pfa/2024-nissan-gt-r-sports-car-light-green-side-profile-view-t.jpg) — The higher belt line carries into the rear wheel opening and short boot.
- [GT-R lamp detail](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/gtr/2024/overview/gallery/exterior/lightbox/2024-nissan-gt-r-iconic-taillights.jpg) — A lens, bezel and reflector return light differently. The paired rings on Sirena use different diameters and depths.
- [GT-R wheel detail](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/gtr/2024/overview/gallery/exterior/lightbox/2024-nissan-gtr-detail-forged-aluminum-wheel.jpg) — Bright narrow faces and darker sides let the spokes read against the brake disc.
