# Falco S first body study

This records the earlier design. See the [current shape and references](coachwork.md#falco-s) for the lower roof, new engine shoulders and two-tone body.

The Falco is the high-speed car. From behind, the identifying features are a narrow arched beacon, long engine glass and three illuminated blades inside each red lamp. The rear wing rises clear of the deck so the driver can still see the engine through that glass. The modelling changes preserve the existing wheelbase, collision envelope, acceleration and boost rules.

## Shape and light

- In the [Temerario front three-quarter view][front] the height difference between the fender and the middle of the nose carries the shape even in flat daylight. The Falco has a long central valley, two raised shoulders and separate light guides with three optical cells per side. The dark surfaces above the splitter turn back into the cooling ducts.
- The [Sián flank][side] concentrates the deepest shadow just ahead of the rear tyre. A forged rim like the [SF90 wheel][wheel] leaves openings for the caliper. On the Falco the door curves into an open duct with a rolled rim, six vertical vanes and a diagonal blade. Five forked spokes leave space for the stationary brake hardware. The door print ends forward of the opening.
- The [C8 engine bay][engine] shows the importance of dark space around metallic pipes. The [GT cross-members][stays] explain where structural braces terminate. In the player car the two panes of lift glass reveal ten intake runners, paired castings, hoses and two braces attached to the rear cross-member.
- The [Revuelto rear][rear] and [765LT outlet cluster][high] place the hot components high enough to leave room for a diffuser. The Falco uses two faceted outlets with heat-coloured rings. Separate rails carry the number plate below and the brake lamps above. The reflected lights, flame centres and plate share the same tail dimensions.
- The [Jesko Absolut model][fins] illustrates how a pair of tips can change the skyline without covering the entire deck. The Falco’s optional fins have a swept slot and a light at each trailing edge. Sport adds a concave wing with a separate stop lamp. Sky uses the shared airfoil and probes the actual deck for its mounts.

[All 190 photographic references](falco-refs.md) · [Vehicle survey](car-references.md) · [Race and environment references](lido-refs.md)

## What the close views caught

At chase height the original lip and upper lamp edge looked like a single red band. Raising the airfoil separated the two and left the engine visible. Early prototypes also had a flat radiator face, a plate cut off by its lower frame and a brace that crossed the lift glass. The current model sets the grille behind its painted surround, recesses the bores independently of the plate and places the braces below the glass.

An underbody sweep on the three-wheeler found the central mudguard intersecting the innermost pair of diffuser fins. The three-wheeler omits that pair. A close view from behind the rear tyre also showed paint in the rival's intake. The lower-detail door spans the concavity with longer triangles. Its duct now stands farther out near the door tip. A 201 × 57 grid sampled each opening on both chassis variants. Measured along the lateral axis, the smallest gap was about 2.5 mm on the player car and 4.2 mm on a nearby rival.

## Cost and checks

The player model carries the engine, transparent hatch, fine trim and fully machined rim surfaces. On the street chassis with Sport fitted the assembled player model contains 63,598 triangles including effect meshes. The equivalent rival uses a reflective opaque hatch and simpler wheels. Its paint, trim and carbon panels switch to shorter index lists at distance. The lamps and door vertices retain their positions.

| Rival panels     | Near triangles | Distant triangles |
| ---------------- | -------------: | ----------------: |
| Standard tail    |         11,054 |             4,799 |
| Three-wheel tail |         10,644 |             4,354 |

These counts describe geometry. Real-time performance also depends on screen coverage, reflections and the GPU. The visual inspection used staged racing and workshop cameras in Chromium with software graphics. Separate fixed studio views made small changes to seams, clearance and projected markings easier to compare.

Run these checks after changing a panel or attachment.

```sh
node scripts/bake-distance.mjs
node --test test/pursuit.test.js test/custom-cars.test.js test/sky-wing.test.js test/traffic.test.js test/workshop.test.js
```

Inspect both standard and three-wheel tails with Sport and Fins fitted. The posts should enter the rear deck, each brake light should respond with its counterpart, and both boost jets should emerge through the metal lips. In a second pass, sight along the door from the rear wheel and check the inside of the intake on a rival car as well as the player.

[front]: https://commons.wikimedia.org/wiki/File:Lamborghini_Temerario_IMG_5361.jpg
[side]: https://commons.wikimedia.org/wiki/File:Lamborghini_Sian_at_IAA_2019_IMG_0325.jpg
[wheel]: https://commons.wikimedia.org/wiki/File:Ferrari_SF90_carbon_wheels.jpg
[engine]: https://commons.wikimedia.org/wiki/File:Chevrolet_Corvette_C8_IAA_2021_1X7A0182.jpg
[stays]: https://commons.wikimedia.org/wiki/File:2005_Ford_GT_coupe_%288452005269%29.jpg
[rear]: https://commons.wikimedia.org/wiki/File:Lamborghini_Revuelto_DSC_6987.jpg
[high]: https://commons.wikimedia.org/wiki/File:McLaren_765LT_IMG_3931.jpg
[fins]: https://commons.wikimedia.org/wiki/File:Koenigsegg_Jesko_Absolut_mock-up_%2820220401%29_02.jpg
