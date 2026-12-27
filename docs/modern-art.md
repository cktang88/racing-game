# Race camera and material studies

The [second visual index](modern-refs.json) keeps the original 336 full-size screenshot links from 16 publisher galleries. Each entry includes the game’s store and API links to make the source easy to find if a CDN address changes. The [first notebook](references.md) also includes driving, shader and course design sources. Some galleries overlap. A gallery can include concept art, cinematics and promotional photos. Use HUD shots to judge what a driver can see, and close-ups to study materials. There are no third-party game assets in the build.

## Look at the part of the image the player uses

Use the same position, visibility, field of view and car on repeat passes. Inspect a full frame first. Then compare a 200% crop of the road and the rear quarter panel, followed by a phone-sized frame. Check that the effect still holds in motion. Numbers below identify images in the index, in publisher order.

| Study | What to inspect | Test in Turbolido |
| --- | --- | --- |
| [The Crew Motorfest][2698940-01], 01 | The car is about 31% of the frame width. Sunlit grass and ground streak past the sides. The rear plate stays sharp. Open metalwork over the line lets the skyline through. | Compare launch and high-speed crops. Keep the third-person target sharp and apply more travel to close ground than distant hills. A wing should leave the next lane change visible. |
| [The Crew Motorfest][2698940-02], 02 | A bank of blue and magenta lights changes the hue of the paint and road underneath each car. | Brake in the rain. The light on the road should move with the light source, break up on aggregate and disappear before a dry stretch. |
| [Forza Horizon 6][2483190-08], 08 | Dark shapes from foliage drift across the curved, pale rear fenders. Small moving petals and the tire contact shadow put the vehicle on the ground. | Watch the roof highlight, glass edge, wheel contact and shadow under the diffuser as the car crosses between sun and shade. Check that the distant horizon stays quiet. |
| [Forza Horizon 6][2483190-02], 02 | Ground glints in the sun, protruding utility boxes cast shadows and the skyline fades behind a narrow street. Bright accents sit in a mostly neutral frame. | Inspect the coast buildings against the distant hillside. Keep windows recessed, separate the storeys and break up the cadence of the trees. |
| [Asphalt Legends][1815780-05], 05 | Four distinct scales of light appear around the two cars. A narrow tail lamp, a white-hot exhaust, a wider colored flare and sunlight over the distant curve. | Compare a boost launch and a normal lap. The flame must start at the exhaust, leave the body color intact and keep the next pickup visible. |
| [Screamer][2814990-01], 01 | The rear truss, separate exhaust tips and black underside form a strong dark mass. Sharp reflections occupy only a fraction of the concrete. | Compare wet paint, glazing, tires and metal. The corresponding roughness and reflection strength should remain distinguishable at phone size. |
| [Need for Speed Unbound][1846380-09], 09 | Different sizes of loose gravel, opaque dust and patterned graphics leave the center of the action legible. | Check tire spray in a drift. Particles should start at a wheel, inherit travel direction and fade before hiding a corner. |
| [Forza Horizon 5][1551360-02], 02 | Suspension stays connected at full droop. Dust varies in density and size as it leaves tire contact. | Inspect the lifted kit over a ramp. Check full travel and compare with the six-wheeler, trike and hover chassis. |
| [Forza Motorsport][2440510-05], 05 | A tall thin aerofoil sits on rigid stanchions. Worn curb paint and a thin strip of ground reflection convey speed below the red lamps. | Orbit the high wing. Look for unsupported pieces, flipped normals, tires poking through bodywork, flat undersides and highlight clipping. |

## Reproduction

The camera in the showroom orbits a parked car. The race uses a different lens and object velocities. Use a live race or the repeatable poses in [the renderer test](../scripts/webgpu.mjs) when evaluating chase shots. Compare the same quality setting at matching canvas pixel dimensions. If a screenshot uses software rasterization, say so when reporting performance.

[2698940-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.1920x1080.jpg?t=1791551745
[2698940-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/404d4a443efc6ff31eab3902e932f836ee83ec94/ss_404d4a443efc6ff31eab3902e932f836ee83ec94.1920x1080.jpg?t=1791551745
[2483190-08]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/ffea3efe4e67b24ceb6f9bd0919b1ebac344b61b/ss_ffea3efe4e67b24ceb6f9bd0919b1ebac344b61b.1920x1080.jpg?t=1797379308
[2483190-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/383ace7815eaa8f8f5128a58fd8ca7df911d3e14/ss_383ace7815eaa8f8f5128a58fd8ca7df911d3e14.1920x1080.jpg?t=1797379308
[1815780-05]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/f735058b6ef51246f03c8518a46fe5ce06f6e60d/ss_f735058b6ef51246f03c8518a46fe5ce06f6e60d.1920x1080.jpg?t=1797347796
[2814990-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2814990/e81365f581f688d3608b5110d0b3766173629571/ss_e81365f581f688d3608b5110d0b3766173629571.1920x1080.jpg?t=1790691364
[1846380-09]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1846380/ss_53d4bd33f312727fc12bf21496d839478a4f5489.1920x1080.jpg?t=1777394467
[1551360-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1551360/ss_00f0090174380eeaf8753bd3d1028b6772c3aebf.1920x1080.jpg?t=1788546569
[2440510-05]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2440510/ss_8d19968033a24877a0b8a97a28f9a243eac1a848.1920x1080.jpg?t=1747073895
