# Via Imperia procession

Two adult portraits use the [MakeHuman community repository](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data). The three input files explicitly dedicate their data to [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The mesh credits Data Collection AB, Joel Palmius and Jonas Hauquier. The targets credit Manuel Bastioni. The game ships clipped, blended and simplified head and neck geometry only. The costumes, bodies, shield decoration and poses are original to this project.

To reproduce from the repository root, install NumPy and fast-simplification in a Python environment and run the following.

```sh
source_dir=$(mktemp -d)
base=https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data
curl -fL "$base/3dobjs/base.obj" -o "$source_dir/base.obj"
for type in caucasian african
do
  file="$type-male-young.target"
  curl -fL "$base/targets/macrodetails/$file" -o "$source_dir/$file"
done
python3 scripts/bake-portraits.py "$source_dir"
```

The gallery uses repeated shield formations, individually timed sidesteps and waving spectators. The distance from the chase car drives the retreat. Cloth, limbs, shields, stone steps and bodies use six batches. Reduced motion keeps the ranks still. The lower graphics tier halves the ranks, draws them closer to the camera and skips their dynamic shadows. The costumes combine visual cues from different periods of imperial Rome. The scene is fictional.
