# Shared catch-up for human drivers and bots

> Superseded: bots no longer receive any catch-up assistance. These figures record the earlier shared rule.

The bot-only median finish spread fell 46% from 20.55 s to 11.17 s. In the six-bot field, the skilled scripted player finished ahead of the novice in all 24 matchups both before and after. The same skilled player won every race on Tour and Sport in both the six-bot and seven-bot grids. Pro and Legend got harder.

The main risk is the novice experience. Against seven bots on Tour, the novice script's mean place dropped from 2.50 to 4.67. On Sport, it fell from 4.00 to 8.00. Tour remains the recommended starting tier. A larger sample of players should inform any difficulty changes. No planner or difficulty tuning is included.

## Paired fields

All values show the baseline followed by the shared catch-up rule. Each tier covers the six circuits once per field and version. The last row pools all 24 races per field and version.

| Tier | All bots, median first-to-last gap (s) | All bots, median winning time (s) | Mixed, expert beats novice | Mixed, expert wins | Mixed, novice wins | Expert alone vs seven bots, wins | Novice alone vs seven bots, wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tour | 51.90 → 24.83 | 221.94 → 217.03 | 6 → 6 | 6 → 6 | 0 → 0 | 6 → 6 | 0 → 0 |
| Sport | 28.93 → 12.01 | 207.50 → 207.06 | 6 → 6 | 6 → 6 | 0 → 0 | 6 → 6 | 0 → 0 |
| Pro | 15.82 → 8.06 | 199.67 → 199.41 | 6 → 6 | 2 → 0 | 0 → 0 | 3 → 2 | 0 → 0 |
| Legend | 17.96 → 8.42 | 195.81 → 194.30 | 6 → 6 | 0 → 0 | 0 → 0 | 1 → 0 | 0 → 0 |
| All | 20.55 → 11.17 | 206.31 → 204.04 | 24 → 24 | 14 → 12 | 0 → 0 | 16 → 14 | 0 → 0 |

Mean player place against seven bots was 1.83 → 2.46 for the expert and 5.62 → 7.17 for the novice. Median total recorded passes per all-bot race were 83.00 → 106.50.
All 1,536 entries finished within the six-minute clock across 192 full races.

## Method

The baseline uses revision `3ef0eb1`. The paired engine removes only the bot exclusion in `shared/sim.js`, as committed in `d4528e4`. The server, local simulation and network prediction already share that function. Every driver gets the same gap weighting, corner taper and steering and acceleration limits. The position allowance is zero in first place. Difficulty-based bot throttle budgets, reaction delays and error rates remain unchanged.

The [local comparison harness](bot-runs/paired.mjs) uses the game’s `scripts/drive-inputs.mjs` to send ordinary commands. Expert means the hunter script with seed 101. Novice uses seed 102. Mixed races put both scripts in identical cars alongside six bots, alternating their grid order by circuit. Solo fields compare each script in the first slot against seven bots. Bot fields run the full named roster. All powers, pickups, collisions and routes remain live.

The six plans 0–5 follow track order. The player cars by course were Vespro at Lido, Sirena at Caldera, Falco at Nami, Nivale at Spire, and Vespro at Bellfort. Via Imperia used Vespro in the mixed field and Brina in the solo fields. The comparison uses only one plan and seed per circuit and style. It measures the scripted controls and cannot estimate actual human win rates.

Run this from the repository root to recreate the paired fields in a temporary directory. The baseline differs only in the eligibility check in the simulation. The comparison below loads the two revisions separately.

```sh
work=$(mktemp -d)
mkdir -p "$work/docs/bot-runs/baseline"
git archive d4528e4 package.json shared scripts/drive-inputs.mjs | tar -x -C "$work"
git archive 3ef0eb1 shared | tar -x -C "$work/docs/bot-runs/baseline"
cp docs/bot-runs/{paired.mjs,report.py} "$work/docs/bot-runs/"
cd "$work/docs/bot-runs"
node paired.mjs bots mixed > data.jsonl
node paired.mjs novice hunter > solo.jsonl
python3 report.py
```

The [all-bot and mixed results](bot-runs/data.jsonl) and [solo results](bot-runs/solo.jsonl) include ranks, times and pass counts for each driver. Ranks are scored at the line.

All 87 targeted tests passed with `node --test --test-concurrency=1 test/{prediction,pace,rivals,sim}.test.js`, including full-field driver replacement and compact packet prediction of a distant bot on Tour and Legend.

## How much does the seed matter?

The first novice finished last in every Sport race, so we ran [60 more races](bot-runs/extra.jsonl) with five other novice seeds (203, 304, 405, 506, 607) on every circuit. Each seed also changes the grid plan. Tour averaged 4.90 with three last places in 30 races. Sport averaged 7.17 with 15 last places in 30 and 10.53 passes per race. These are repeated scripted trials, not player telemetry.

All three last places on Tour occurred on Caldera with the Sirena R, a drift specialist. The novice script never initiates a drift. [Ten paired runs with Vespro GT](bot-runs/caldera.jsonl) cut the average deficit on Tour from 27.60 to 11.75 seconds and improved mean rank from 7.6 to 4.4. On Sport the deficit narrowed from 32.16 to 15.35 seconds, with little change in rank.

A [six-race experiment](bot-runs/alt.jsonl) lowered two Sport pilots’ preset pace by 2.5 percentage points. The seed-203 novice averaged 7.33 against 6.50 under the normal settings. This small sample gave no reason to change the preset. The game keeps the regular difficulty settings and applies the same catch-up rule to everyone.
