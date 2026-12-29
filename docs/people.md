# Circuit spectators

The eight adults come from [Meridian 2050’s character library](https://github.com/cktang88/meridian-2050/tree/68dad5e0b098b6f1e871dcd913f7ba4fe7547546/public/people). The original characters and movement clips are [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) by way of [rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs/releases/tag/v0.1.3). The [Microsoft licence](../public/people/LICENSE-ROCKETBOX.txt) and [conversion licence](../public/people/LICENSE-rocketbox-threejs.txt) travel with the game.

The face bake reads the bound pose and centres each head on its own rig joint. Up close it retains the original face, eye and hair coordinates, including a separate cutout section for fine hair. A 188-triangle version shares the same pivot and skin at a distance. All eight fit on one 1,024 × 512 texture.

With the Meridian checkout next to this project, run the following after `npm ci`. The texture step uses ImageMagick 6 with WebP support.

```sh
node scripts/bake-faces.mjs ../meridian-2050/public/people
node --test test/faces.test.js
```

The game runs entirely from the baked data. Playing and building the game require no access to the source repository.
