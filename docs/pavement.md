# Dry-road material and light

## Rebuild the three tiles

Get the 1K JPEGs for `Diffuse`, `arm` and `nor_gl` from the [Asphalt Pit Lane manifest](https://api.polyhaven.com/files/asphalt_pit_lane). The [original two-metre scan](https://polyhaven.com/a/asphalt_pit_lane) is by Dimitrios Savva, [CC0](https://polyhaven.com/license). With ImageMagick 6 and the original filenames, run these commands from a directory containing the JPEGs.

```sh
convert asphalt_pit_lane_diff_1k.jpg -resize 192x192 -modulate 100,12,100 -channel RGB -evaluate Subtract 16.5% -evaluate Multiply 6.2 -quality 94 aggregate.webp
convert asphalt_pit_lane_arm_1k.jpg -resize 512x512 -quality 93 aggregate-arm.webp
convert asphalt_pit_lane_nor_gl_1k.jpg -resize 512x512 -quality 94 aggregate-nor_gl.webp
```

Place the three outputs in `public/road`. The color layer has an intentional contrast adjustment. Its midtones modulate a painted canvas in overlay mode. The painted base sets the color of the binder, while the stones remain legible through mip filtering and motion blur. Leave the other two tiles in data space. The green channel encodes roughness. The red channel provides ambient occlusion.

Eight tiles span 18 m on the straight. Each 2.25 m tile covers exactly 192 pixels on the 1536-pixel color canvas. The normal and occlusion tiles keep extra resolution for low viewing angles. The wet circuit uses the original projection and separate drainage map.

## Wear over a complete lap

Run `node scripts/bake-wear.mjs lido caldera` after editing a dry spline or the source of the tyre paths. Add the circuit name `nami` when changing the wet track. The offline pass follows the contact widths, wheel spacing and launch grid. It adds broad abrasion, resurfacing bands and a deposit of grit that extends farther into Caldera than Costa Lido. Frequent tyre contact clears loose grit. Loose banks damp the adjacent road over the actual mud or sand footprint. The shader reads the same single packed texture for tint, roughness and shoulder dust on each renderer.

## Compare the chase camera

Inspect full frames and 200% crops of the road beside the rear tyres. Use the same car, speed and camera in each pass. The gallery stills are visual references. They use different exposures, resolutions and scene lighting.

| Reference | Driving test | Check |
| --- | --- | --- |
| [The Crew Motorfest, 01][2698940-01] | Costa Lido at 1412 m | Look for the palm shadow and paint breaking up the sun path at the lighthouse. |
| [Assetto Corsa EVO, 15][3058630-15] | Costa Lido at 36 m and 704 m | Look for rough aggregate in shade and darker curved deposits at the apex. |
| [Need for Speed Heat, 02][1222680-02] | Costa Lido at 190 m and 220 m | Check the edge of the approaching ramp and the darker bank of mud after it. |
| [Asphalt Legends, 03][1815780-03] | Caldera Run at 108 m, 480 m and 514 m | Check that the orange sand reads clearly against road in sun and shade. |
| [The Crew Motorfest, 02][2698940-02] | Nami Crossing at 788 m | Compare the wet material with reflected tail lights and the harbour wall. |

[2698940-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.1920x1080.jpg?t=1791551745
[3058630-15]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3058630/12003fa72186e5f969b049907eca2ef848054b36/ss_12003fa72186e5f969b049907eca2ef848054b36.1920x1080.jpg?t=1797852484
[1222680-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1222680/ss_6994870577a41882c458cd00d852d8092116c81c.1920x1080.jpg?t=1777414224
[1815780-03]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/c7c127df23ae3eeec23fc8fbcc3e00cda47017c9/ss_c7c127df23ae3eeec23fc8fbcc3e00cda47017c9.1920x1080.jpg?t=1797347796
[2698940-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/404d4a443efc6ff31eab3902e932f836ee83ec94/ss_404d4a443efc6ff31eab3902e932f836ee83ec94.1920x1080.jpg?t=1791551745
