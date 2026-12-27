# Sky wing

Sport uses a low blade or a ducktail. Sky wing has two separate foils above the roof, with room to see through the structure. Both are cosmetic. Grip, acceleration and the collision envelope still come from the [driving model](../shared/models.js).

## From the workshop to the chase camera

| Reference | What to look for | What changed |
| --- | --- | --- |
| [APR GT-250 on the FL5][gt250] | Two bright fasteners at the top of a dark bracket locate the blade. | The old uprights ended below the painted flap. One tapered yoke now supports both elements on each side. A recessed socket pin runs through each joint. |
| [APR GTC-500 on the C7][c7] | Each upright has its own foot where it meets the deck. | Each shoe follows the slope of the finished boot. The trike gets a narrower mounting pattern to clear its engine cover. |
| [APR GTC-500 on the R35][r35] and [SF90 XX Stradale][sf90] | Open braces leave a clean view of the car through the wing. Small areas of colour and reflected sky define the tips. | Two slim struts rise from each shoe. A single bevelled carbon plate joins the blades at each tip. The coloured bands have side-facing UVs so the paint flakes and wrap keep their scale. |
| [Forza Motorsport][forza] and [The Crew Motorfest][motorfest] | A thin silhouette preserves the approaching line and the space between cars. | The upper edge sits 46 mm lower on the street chassis. The light follows the brakes and spans the middle third of the flap. Both outer thirds stay dark. |

The [hardware](../client/car-aero.js) uses the existing material palette. Silver socket rims have roughness 0.239 and metalness 0.835. The woven carbon values are 0.35 and 0.47. A rubber gasket under each shoe has roughness 0.842. The source photos and game captures are for visual study. The mesh, profiles and surface patterns are procedural.

## Verification

Run `node --test test/sky-wing.test.js test/chase-camera.test.js test/workshop.test.js`. The geometry tests cover three bodies, five chassis and both detail levels. They probe the deck after shaping, the two yokes, the pin shanks, the slot between the blades and the painted UVs. At 350 mm from centre and 2.097 m aft of the origin, the detailed foils leave about 64 mm of open air in wing coordinates.

For a visual check, orbit the Vespro GT from below the rear lamp to directly above the engine. Check the trike with Dazzle vinyl, then approach the right turn at 495 m on Lido with a Raised Sirena R and the close camera. The pickups and the outer kerb should stay visible over the wing.

| Wing geometry with stock paint | Earlier triangles | Current triangles | Earlier meshes | Current meshes | Current vertex and index bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Player and workshop | 1,312 | 3,976 | 3 | 4 | 127,220 |
| Rival | 800 | 740 | 3 | 3 | 28,166 |

The game builds a wing once per distinct deck shape and detail level. The full set of twelve variants takes 932,316 bytes of typed geometry buffers. The detailed model adds one woven carbon mesh. Rivals share the trim material for the same silhouette and omit the socket hardware. A custom wrap can draw the painted surfaces again on both versions. Refresh the garage and rival images after changes with `node scripts/bake-parts.mjs aero` and `node scripts/bake-rivals.mjs`.

[gt250]: https://shop.aprperformance.com/products/honda-fl5-civic-type-r-gt-250-swan-neck-wing-67-2023-current
[c7]: https://shop.aprperformance.com/products/chevrolet-corvette-c7-z06-grand-sport-gtc-500-chassis-mount-adjustable-wing-2015-2019
[r35]: https://shop.aprperformance.com/products/nissan-gtr-r35-gtc-500-adjustable-wing-2008-up
[sf90]: https://www.ferrari.com/en-EN/auto/sf90-xx-stradale
[forza]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2440510/ss_8d19968033a24877a0b8a97a28f9a243eac1a848.1920x1080.jpg?t=1747073895
[motorfest]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.1920x1080.jpg?t=1791551745
