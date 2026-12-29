# Judging the race instruments

A driver at 198 km/h travels 55 metres in a second. A cue is useful if it helps decide which lane to take, when to release a drift or how to answer an attack. The center of the chase image belongs to the road, other cars and pickups.

## Comparison against publisher captures

The image numbers match the [publisher gallery index](modern-refs.json). They are visual references only. The sprint used fixed WebGL 2 poses from revision `3296e92`. The paired captures render the actual HUD over the same frame with scripted combinations of lap, item, attack and drift state. Dimensions below are rounded CSS pixels, measured before image compression.

| Situation | What failed the first inspection | Revision and trade-off |
| --- | --- | --- |
| Costa Lido at 1015 m, 1280 × 720 | [Sonic Racing: CrossWorlds 11][cross] keeps held power symbols distinct over water. Our 68 px keyboard prompt was wider than the 49 px pickup. The lap cue covered the green Marina Cut board. | The key is 29 px wide and the icon is 72 px. Moving the notice up 32 px clears the sign in this pose. The map uses a vector turn symbol that survives missing fonts. |
| Caldera Run at 753 m, 1280 × 720 | [The Crew Motorfest 01][crew] groups gear, revs and speed. The old speed readout gave no shift feedback under braking or after an impact. | The dial uses the motor’s shift ratios, hysteresis and wheel slip. The number is smaller. The needle measures a normalized sweep from idle to redline. Hovercraft display H and a continuous scale. |
| Nami Crossing at 538 m, 844 × 390 | [JDM: Japanese Drift Master 04][jdm] has a dedicated drift cue. Our text switched at the charge threshold, with no way to see how close the driver was before reaching it. | The line measures stored thrust through the full arc. The gauge says “Drift charged” at 0.35 seconds of accumulated charge and “Max drift” at the cap. [Tyre sparks](stone-review.md) now shift through amber to an iridescent fan. The driver still needs a clean release. Braking, hits and rail contact can prevent the burst. |
| Costa Lido at 495 m, 390 × 844 and 844 × 390 | A rival fills a rear corner in [The Crew Motorfest 02][night]. In our portrait view a car 1.6 m behind and 4.1 m to the left disappears entirely. On the full-lap map it overlaps the player pointer, a limitation also visible in [CrossWorlds 10][pack]. | An amber marker shows each occupied rear quarter. Nearby cars update at the display rate. The circuit overview samples at 30 Hz. Neither cue alters collisions, steering or boost. |
| Caldera Run at 181 m, 568 × 320 | The rear volley warning hid the Red Vein Mine board. Brake and drift left only 28 px between their bounding boxes, covering much of the bumper. | The warning moves beneath position, replacing a lower-priority notice. The gap grows to 154 px. The item ribbon can still touch the upper edge of this sign. Its name and direction remain visible. |
| Costa Lido grid, 390 × 844 | The countdown crossed the start lights. Keys and touch controls gave little indication of empty inventory or pressed state. | The countdown’s top moves from 221 to 91 px. Held pads invert independently. The item button lights when loaded. A paired boost setting labels the gauge and touch button consistently. |

## Regression checks

Run `node scripts/hud.mjs` with the same Chromium setup as `scripts/menus.mjs`. The script mounts the production interface with its fonts and icons, without a graphics context. It exercises 29 viewport sizes with and without touch, plus portrait and landscape safe-area insets. It checks notices against threats, timing, long pickup names, 44 px targets, edges of the touch hit boxes, controller bindings, both motion preferences, the six current pickups, the older item fixtures and the 16 selectable powers.

The gesture checks send real browser touch events for steering plus boost, release, cancellation, interruption, a thumb crossing from one steering arrow to the other and two pointers sharing a steering button. Run `node --test test/instruments.test.js test/drive-audio.test.js test/threat.test.js` for the motor, side markers and incoming attacks. A browser emulation pass leaves physical phone ergonomics, controller hardware and screen-reader narration for device testing.

[crew]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.1920x1080.jpg?t=1791551745
[night]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/404d4a443efc6ff31eab3902e932f836ee83ec94/ss_404d4a443efc6ff31eab3902e932f836ee83ec94.1920x1080.jpg?t=1791551745
[cross]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2486820/10bd6db8995132d5316b5e14f379a2fc4fe6aca9/ss_10bd6db8995132d5316b5e14f379a2fc4fe6aca9.1920x1080.jpg?t=1797974667
[pack]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2486820/b65b0ccb468851692c21e5811446bebbcc267721/ss_b65b0ccb468851692c21e5811446bebbcc267721.1920x1080.jpg?t=1797974667
[jdm]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1153410/f24971a878cfd4f337d55a6e5608e52bafcc2198/ss_f24971a878cfd4f337d55a6e5608e52bafcc2198.1920x1080.jpg?t=1795510428
