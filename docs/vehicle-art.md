# Vehicle art review of the first three bodies

This page records the first design pass. See the [original five-car study](coachwork.md) and [the expanded field](car-references.md#racing-families) for the production bodywork, including the new Vespro exhausts.

## What changed

Matching the paint, chassis and camera made the old similarities easier to see. All three rear views had the same glass hatch, shallow lamp slot, cooling grille and four small pipes. The head-on shots showed the same twin scoops and floating intake braces. At chase distance the roof beacon and wing were doing nearly all of the work. Swapping to the clean aero option removed one of those cues.

The revised cars have individual longitudinal body sections, glass profiles, door recesses, front openings and rear light housings. The wheelbase and suspension anchors remain common to the three bodies. The latest street chassis widens the rear track by 56 mm for all three. The model identifiers in the renderer are separate from the selected driver trait.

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

## Finish and hardware review

The second comparison used the chase view and rear quarter in the first release of the new bodies. Opaque glass made the car look empty. The wheel faces, wing underside and tail lights looked flat, and the diffuser hid both rear tyres. These details matter most when the garage camera settles or the pack bunches up.

| Area | What the reference shows | Change in the car builder |
| --- | --- | --- |
| Glazing | The cabin remains visible through the blue reflected light in [Need for Speed Unbound][1846380-03]. The upper glass catches a separate highlight in [Motorfest][2698940-05]. | A fitted dark tub, contoured seats, harnesses, helmet, gloves and steering wheel sit behind transparent tinted glass. The screen has a dark perimeter, wipers, mirror and a recessed instrument binnacle. Sirena has crossing stays visible through the back window. |
| Wheels | The drilled brake face, caliper and lettering in [Motorfest][2698940-04] read as separate surfaces. | Split machined spokes wrap around recessed lugs. A shared 1024 × 1024 atlas contains original sidewall type, tread cuts, lathe marks and swept drillings. The rotor spins with the rim. The caliper follows steering and vertical travel. |
| Paint | [Forza Horizon 6 in the sun][2483190-08] and [its night lighting][2483190-01] show how a narrow bright reflection can define a much larger panel. | Two shared mipmapped tiles vary the base coat, metal response and surface normals. The clear layer uses a smaller normal perturbation. Gloss and glass in WebGL also reflect a simplified band of roadside highlights fixed in world space. The WebGPU path uses the standard Three.js material and environment. |
| Rear and lamps | The lit registration recess in [Forza Horizon 6][2483190-06], overlapping silhouettes in [Motorfest][2698940-10], strong boundaries in [Screamer][2814990-06] and bright strips in [Asphalt][1815780-04] stay legible in small views. | A luminous core sits beneath a curved smoked cover. A hood and metal fasteners frame the plate. The lower valance now turns inward beneath the lamps and exposes the rounded tyre shoulders. |
| Fittings | [Assetto Corsa EVO][3058630-15] keeps the bracing readable behind the engine cover. [Motorfest][2698940-07] shows a dark cabin with lighter structural details. | The wing has rounded endplates, lower returns, bolted mounts and tapered supports. Shut lines follow the shoulders. Raised builds and the trike show coil-over dampers. The hover pods contain swept turbine vanes. |

The builder estimates ambient visibility from an upper hemisphere once per body geometry. It uses twelve directions on the detailed car and six on the reduced car. The neighbouring vertices of each smooth panel share visibility estimates. Paint and trim respond differently to the resulting occlusion. This pass adds work while constructing a new body and requires no render target or per-frame sampling.

## Inspection record

- On the first transparent version, paint was visible inside the cockpit and the mirror support protruded above the roof. The tub now follows both the cabin section and the underlying body height. A second pass tucked the cowl under the glass at the front pillars.
- In the Sirena rear detail view, a ray through pixel (349, 122) went through the lip and first hit the front wheel lining at Z = −1.798 m. Joining the exact vertices of the two differently sampled edges changed that hit to the painted rear lip at Z = 2.282 m.
- An open sill showed a triangular glint in a close view of the rear wheel. The underside now returns into the wheel lining. The rear diffuser has a separate curved carbon return at each arch.
- A wheel motion check covered 200 frames on each of the four wheeled chassis. It applied different front steering angles, vertical travel and independent wheel rotation. Across 662,400 caliper vertex positions the largest coordinate error relative to the analytic transform was below 0.000001 m. Wheel spin alone left the caliper buffer unchanged. Parked instances kept their original geometry.
- Each tyre has a contact patch placed from its actual axle and tread width. The raised car and six-wheeler use the wider footprint. The single rear wheel uses a central patch and the hover chassis has no tyre patches.

The table counts visible rear tyre pixels in a software depth test of the opaque triangles. The 800 × 450 camera was at (0, 2.73, 7.2) looking at (0, 0.81, 0.95) with a 36° vertical field of view. The offset camera was at (1.57, 2.31, 7.135), looking at (0, 0.82, 0.925) with a 32° lens. The test excludes boost, shadows and film effects. An earlier treatment that only changed tyre detail still gave zero visible pixels from directly behind.

| Model | Centre camera, before → after | Offset camera, before → after |
| --- | ---: | ---: |
| Vespro GT | 0 → 596 | 282 → 1,440 |
| Falco S | 0 → 544 | 110 → 1,315 |
| Sirena R | 0 → 601 | 308 → 1,401 |

## Geometry and startup cost

The baseline here is the first release of the three distinct body shapes. Counts sum visible mesh indices with sport aero, factory trim and boost off. A mesh count excludes separate shadow and postprocessing passes.

| Model | Detailed triangles, before → after | Reduced triangles, before → after | Visible meshes, detailed | Visible meshes, reduced |
| --- | ---: | ---: | ---: | ---: |
| Vespro GT | 52,626 → 54,390 | 16,024 → 16,100 | 21 → 21 | 18 → 17 |
| Falco S | 48,636 → 49,408 | 15,226 → 15,150 | 20 → 20 | 17 → 16 |
| Sirena R | 51,590 → 54,354 | 16,082 → 16,218 | 20 → 20 | 17 → 16 |

Across fifteen combinations of body and chassis, detailed triangles increased by 5.4% and reduced triangles by 0.3%. Visible mesh counts fell from 347 to 335 and from 284 to 269. Buckets for trim share a metalness and roughness lookup. The stock stripes and dark glass share buffer storage and use different index ranges for optional liveries. Normals and non-emissive colours use normalized 16-bit storage. Position coordinates and bright lamp colours retain floating-point precision.

The mean typed-array footprint for a parked street car fell from 1.42 to 1.25 MB at full detail and from 0.56 to 0.46 MB at reduced detail. This measure counts each distinct visible geometry once per car. It excludes textures, GPU alignment and the private 25–88 kB chassis buffer allocated on the first change of steering or wheel travel. The wheel atlas alone occupies about 5.6 MB at RGBA8 with mipmaps, shared across all detailed cars.

In four alternating Node runs with stubbed canvas drawing, median thread CPU time for the first build of a detailed model increased from 89 to 188 ms. Reduced models went from 30 to 39 ms. Cached assembly remained under 0.4 ms at the median. These figures include JavaScript warm-up on a shared machine and varied considerably between runs. They do not measure browser frame rate.

## Validation and limits

A construction check created, recoloured, updated and disposed 20,160 combinations of three bodies, two detail levels, five chassis, four aero kits, four paint finishes, six liveries and seven decals. The checks covered finite attributes and transforms, valid indices and draw ranges, map UV channels, the expected number of moving wheels, five shared door textures and six door skins. A separate scan of the factory-trimmed chassis found no zero-area triangles.

Chromium with software graphics rendered the three factory bodies in both WebGL and WebGPU, plus selected custom combinations. The cockpit is designed for exterior cameras. Driver pose, suspension coils and turbine blades are static. Tyre grooves and disc drillings use artwork on curved geometry. Fine trim can shimmer at a low render scale. The WebGL glints approximate the roadside and cannot reproduce a particular passing car. The isolated studies do not validate every option visually or measure an eight-car race on physical GPUs.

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

## Cabin and brake studies

- [GT-R seats](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/gtr/2024/site-simp/gallery/interior/mosaic/lightbox/2024-nissan-gtr-interior-view-sport-seats-leather-appointments-t.jpg) — Different upholstery tones separate the bolsters from the insert.
- [GT-R dashboard](https://www.nissanusa.com/content/dam/Nissan/us/vehicles/gtr/2024/site-simp/gallery/interior/mosaic/lightbox/2024-nissan-gtr-interior-view-cockpit-style-instrument-panel-t.jpg) — The hooded cluster rises above the steering column.
- [Recaro Pro Racer](https://www.recaro-automotive.com/fileadmin/_processed_/0/7/csm_recaro-pro-racer-product_966de0ba5e.png) — The shoulder slots and head restraint sit inside the edges of the bucket.
- [Recaro dimension drawing](https://www.recaro-automotive.com/fileadmin/01-products/race/pro-racer/dimensions/us/recaro-pro-racer-fixed-dimensions-us.png) — The shell and upper supports change width at different heights.
- [Brembo two-piece brake disc](https://brem-p-001.sitecorecontenthub.cloud/api/public/content/0c660aa7450446eaac373b7cd53aedf5?v=00612957) — The mounting hardware forms a second ring inside the friction surface.

[2698940-04]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/737e29396443e6823bb281a4865a3a4fcd4febba/ss_737e29396443e6823bb281a4865a3a4fcd4febba.1920x1080.jpg?t=1791551745
[2698940-05]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_d88a7b6cf59355545b0a90a8254379edd423cc06.1920x1080.jpg?t=1791551745
[2698940-07]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_cc6671d73199ac2c8f7a9f0cf348ff1b42801812.1920x1080.jpg?t=1791551745
[2698940-10]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_d2d56e13c0ce8fd4d4950f71d706a6f4b14c5247.1920x1080.jpg?t=1791551745
[2483190-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/706eb79418b2a74192de059693ddcbfaa803108a/ss_706eb79418b2a74192de059693ddcbfaa803108a.1920x1080.jpg?t=1797379308
[2483190-06]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/0824558c70b2e5ed67fe239d577434929f157a26/ss_0824558c70b2e5ed67fe239d577434929f157a26.1920x1080.jpg?t=1797379308
[2483190-08]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/ffea3efe4e67b24ceb6f9bd0919b1ebac344b61b/ss_ffea3efe4e67b24ceb6f9bd0919b1ebac344b61b.1920x1080.jpg?t=1797379308
[2814990-06]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2814990/0eb8048e382ef907b6626af630a8ff152d3ccfe2/ss_0eb8048e382ef907b6626af630a8ff152d3ccfe2.1920x1080.jpg?t=1790691364
[1815780-04]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/1800daf6243148aa542832fc7e89cc3244eabcd9/ss_1800daf6243148aa542832fc7e89cc3244eabcd9.1920x1080.jpg?t=1797347796
[3058630-15]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3058630/12003fa72186e5f969b049907eca2ef848054b36/ss_12003fa72186e5f969b049907eca2ef848054b36.1920x1080.jpg?t=1797852484
[1846380-03]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1846380/ss_62104cb0a8f10f467f14976d3f042f7a97a1c1f9.1920x1080.jpg?t=1777394467
