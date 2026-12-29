# Bellfort projectile inspection

Left shows the siege effects from `c1fb021`. Right shows the revised stone and fire in `bccea86` at the same position and instant. Both use the game’s WebGL scene, materials and lighting. The two inspection cameras disable chase motion blur.

![The incoming projectile and the first fragments of the wall, original on the left](racing/field/stone.jpg)

**Across the road at 1,035 m.** The original reads as a black block attached to a solid orange tube. The flat sides, streaks of reflected light and repeated corners are especially visible 0.625 seconds before impact. Compare [the surviving stone shot at Edinburgh Castle](https://commons.wikimedia.org/wiki/File:Mons_Meg_cannonballs%2C_Edinburgh_Castle_Scotland.jpg). The closest stone has a rounded edge, fine pits and occasional broad flakes. This photograph shows ammunition for a medieval bombard. It informs the stone surface only. Bellfort’s oversize burning projectiles are fictional.

The first revision [pinched glowing cracks into a star at the texture pole](racing/field/stone-pole.jpg). In the final inspection the cracks break up before the pole and the tower shows through the smoky trail. A small patch of grain still converges near the lower right edge. The glowing seams suggest lava more strongly than scorched stone.

**Wall at 1,071 m.** At 275 ms after contact, the old yellow polygons compete with the flying masonry. Smaller streaks leave the grey chips visible. The dust still forms a few distinct round puffs, and the larger falling blocks stay remarkably intact.

![Chase camera at the incoming volley and the wall collapse](racing/field/projectiles.jpg)

**Driver’s view at 40 m/s.** At 1,240 m look above the blue roof on the right. The nearest projectile retains a dark edge inside the flame. At 1,078 m look left of the round tower for the breach, then upper right for the next volley. At greater distances, smoke and the trail convey more of the movement than surface detail.

## Repeat the check

Run `scripts/bellfort-shots.sh` from the repository root with Chromium, ImageMagick, installed project dependencies and commit `c1fb021` available locally. The script routes only the two siege modules to the old revision in the baseline browser. It leaves the checkout untouched. Open `/tmp/bellfort-shots/inspection.jpg` and `/tmp/bellfort-shots/chase.jpg`. The original 800 × 450 frames remain alongside them, including an extra chase frame at 1,043 m. The intermediate pole defect is an archived development crop.
