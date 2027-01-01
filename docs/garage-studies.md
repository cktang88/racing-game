# Garage controls and car comparison

A driver picking between Sirena R and Falco S needs to see what happens in a corner before committing to a model. A driver fitting a wing needs a clear view of the tail and a way to undo a change. Both should be able to change paint without backing out through a parts catalogue.

## Reference screens

These links open the source screenshots. Gran Turismo’s images come from the publisher’s manual. The Forza and Need for Speed captures come from player guides. The screenshots are reference material and stay outside the game.

| Screen | What to inspect | Decision for Turbolido |
| --- | --- | --- |
| Gran Turismo 7 · [GT Auto manual](https://www.gran-turismo.com/us/gt7/manual/gtauto/02) · [customization screen](https://www.gran-turismo.com/images/c/i1rGLzyLb8JMv7c.jpg) | The car sits above eight named destinations. The selected wheel tile is yellow. Save and load appear alongside the tools. | Give model, parts, artwork and saved cars identifiable destinations in one place. Keep the exit separate from the saved builds. |
| Gran Turismo 7 · [paint](https://www.gran-turismo.com/us/gt7/manual/liveryeditor/02) · [colour palette](https://www.gran-turismo.com/images/c/i1HeMuL2EftKRhB.jpg) · [finish](https://www.gran-turismo.com/images/c/i1rXIRE4yJxMqSB.jpg) | A broad side view makes changes to hue and reflected light easy to see. Colour history sits above the swatches. | Show the current colour on each paint target. Keep the target visible during colour changes and label any finish that applies to the whole body. |
| Gran Turismo 7 · [applying decals](https://www.gran-turismo.com/us/gt7/manual/liveryeditor/03) · [placement](https://www.gran-turismo.com/images/c/i1CKhXhLFfQk6z.jpg) | A bright target on the left and the corresponding surface of the car remain visible at once. Layer controls occupy the opposite edge. | Frame the door when choosing a sticker. A single sticker needs no layer manager. Give it its own destination alongside the livery. |
| Forza Horizon 5 · [tuning guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3291422282) · [part selection](https://images.steamusercontent.com/ugc/2462990283982426478/6512C6E51EEED53F059B6E111280C028EFE7D91D/) · [performance readout](https://images.steamusercontent.com/ugc/2462990283992117312/63E6FFA14A8646BAF9B6BA499D7316060F684986/) | Installed equipment has a label, focus has a bright outline and the comparison uses directional markers. The tuning view keeps braking and lateral grip beside acceleration and speed. | Distinguish focus from the selected option. Give handling equal weight with straight-line pace. Show stock numbers with units and identify cosmetic options. |
| Forza Horizon 5 · [design management](https://steamcommunity.com/sharedfiles/filedetails/?id=2653861106) · [vinyl grid](https://images.steamusercontent.com/ugc/1827893507508656791/1D68F95DC2885066F6EFEA6663F3FE3B2403024B/) | The image dominates each tile and the short name has a consistent position. | Use actual part or saved-car previews. Keep slot names stable when a preview is loading. |
| Need for Speed Heat · [player walkthrough](https://steamcommunity.com/sharedfiles/filedetails/?id=2553556825) · [paint studio](https://images.steamusercontent.com/ugc/1820017796652256209/5AA521A851D3A309ABCA42F4ADA8DAB8144A8AEB/) · [spoiler target](https://images.steamusercontent.com/ugc/1820017796653445875/8576E4EFA5F54E021E46DB889BA95214EA40AFDF/) | The paint controls occupy about 37% of the frame. The purple body catches long ceiling reflections beside the material and gloss controls. The spoiler marker names a physical part. | Keep the 3D car large. Prefer names a driver can locate on the car. Show the relevant angle without covering the model in overlapping targets on a phone. |

## Review against the original garage

In [the previous editor](https://github.com/cktang88/racing-game/blob/0f5707b/client/garage-menu.js), the opening panel gave two of three figures to speed and the third to acceleration. Grip appeared inside the model picker. Drift recharge required opening Compare. Graphics offered two selectors for the same decision, then a third grid for the actual design. Changing a part could require returning to Build first.

Use these checks when reviewing changes.

- **Choose a car.** Compare Sirena R and Falco S on the first model screen. Sirena’s tyre grip rating is 115% versus Falco’s 93%. Sirena reaches 90% of a steering command in roughly 92 ms against Falco’s 219 ms. Brina RS has the highest grip rating at 138%.
- **Read the numbers.** Grip uses 100% as the neutral rating. The [tyre model](../shared/vehicle.js) makes corner speed depend on curvature, surface and load. A 15% increase in the grip rating does not mean a 15% increase in corner speed. Sirena adds up to 15.25 percentage points of tank charge per second of clean drifting before powers, versus 9.25 for Falco. This is the drift contribution alone. The [simulation](../shared/sim.js) handles passive recharge and the Flow power separately.
- **See the change.** Fit a wing, change wheels, paint the rims and add a sticker. Each selection should update the visible car and leave a clear way to undo the edit. Check the hover chassis for fan-specific labels.
- **Keep context.** Inspect the rear plate, return to editing, load a saved car and return to the same multiplayer room. Repeat at phone width and with a keyboard. Check that the selected tool, selected part and exit stay reachable.

For camera geometry, material references and the photography harness see [Building the workshop](workshop.md).

## In the garage

Choose **Model → Race builds** for 20 editable combinations. See the first four in the [gallery](racing-graphics.md#four-ways-to-read-a-car). Pick **Undo** to return to the preceding car in one step. To keep the car and match just the paint, choose **Livery → Match**. On a direct first visit with a stock car, the first screen downloads just the eight model photos from the parts catalogue. The other trays request their own images when opened.

[![The 20 race builds with Lido Sport selected on the Corsa T24](racing/garage/sport-ui.webp)](racing/garage/sport-ui.webp)

Choose **Models** for the eight-car comparison. The six readings use the stock car before driver powers. Sirena R has the quickest steering response and earns the most boost from a clean drift. Its grip ranks third behind Brina RS and Corsa T24. Pick **Compare** to see all twelve figures. The camera follows each part selection. Select **Tail** to [see the driver plate](racing/garage/tail.jpg).

### Saved paint and keyboard controls

Press **Z** to undo a change while editing. When a long livery or sticker list scrolls back, the keyboard follows the restored tile. **Enter** keeps that selection. If you were using the step arrows or **Match**, focus stays on that control.

Saved cars keep their parts independently of the picture. When an older picture no longer matches the current artwork, selecting **Load** for that car makes a fresh thumbnail. A matching race build can show its catalogue image immediately. Loading one slot leaves the other cars alone. If a car changes before a cold save can take its picture, the next load can try again.

## Lighting review

These are fixed views from the WebGL renderer. The cockpit glass and wheel surfaces are easiest to compare at full size. On [Via Imperia](via-imperia.md), compare the silhouettes above the launch ramp and the reflected sunlight on the pavers. The pine canopies still have repeated shapes at close range, and the roadside hedges lose definition at speed.

| Subject | Before | After |
| --- | --- | --- |
| Sirena R under fixed lighting | ![Original finish](racing/garage/paint-before.jpg) | ![Metallic paint and clear coat](racing/garage/paint-after.jpg) |
| Via Imperia at 555 m | ![Bright hedge edges](racing/garage/pines-before.jpg) | ![Warmer foliage with deeper shadows](racing/garage/pines-after.jpg) |
| Via Imperia at 2,260 m | ![Flat horizon](racing/garage/sky-before.jpg) | ![Distant ridges and atmospheric haze](racing/garage/sky-after.jpg) |
