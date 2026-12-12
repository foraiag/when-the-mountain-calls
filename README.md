# When the Mountain Calls — an ASCII roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/foraiag/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/foraiag/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

Entry for the make.fun bounty: https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890

One adventurer (`@`) crosses a seeded mountain pass of **nine connected regions**,
one keyboard turn at a time. Each seed sets exactly one quest — recover the Sun
Bell, break the Hollow Curse, or drive out the Pale Beast. A true clue at the
trailhead points the way, the gear you find gates the danger, and once the quest
is settled **the pass changes behind you**: an avalanche buries the old path, the
rope crossing snaps, snow deepens, wolves hunt the return trail, and the wind
turns against you. Death ends the run, and the run reports its outcome.

## The tactical choice in an ordinary encounter

Every foe telegraphs its intent **on the map**: a wolf's lunge lane is drawn
red (your tile included), a goat's knockback tile is amber, Wind Gap gust
lanes stream `»»` past green-ringed shelter, and quest chevrons point the way
east — then home. The panel repeats it in words with foe HP pips. Wolves
lunge, goats butt you backwards, bandits steal supplies,
marmots snatch rations, wraiths are untouchable without lantern light. Your
answers: bump to strike, **shove** a foe onto black ice, into deep snow or off a
chasm, throw a stone to stun, ring the Storm Bell, slick oil behind you and
retreat, shelter from Wind Gap gusts beside trees, or take the long way round.

## Gear that opens the way

- ⌁ **Snowshoes** (region 2) — deep snow costs no stamina
- † **Pitons** (region 3) — climb the scree wall in region 4
- ☼ **Storm Lantern** (region 5) — light for Dark Pines; wraiths fear it
- § **Climbing Rope** (region 6) — cross the chasm in region 7
- ♪ **Storm Bell** (region 7) — stun every foe beside you
- ⚒ **Ice Axe** (region 8) — strikes hit for 3

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser — no network, no build step.
Add `?seed=7` for a specific pass. Move with arrows/WASD and diagonals QEZC;
bump = strike, `X` shove, `F` throw stone, `B` bell, `O` oil, `Enter` use the
shrine, `R` rest at a campfire, `.` wait, `Shift+N` new seed.

## Layout

- `game/` — the static browser game (`src/rng.js`, `data.js`, `world.js`,
  `game.js`, `render.js`, `shots.js`, `main.js`, one clear job each)
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
- `screenshots/` — cover (lantern vs wraiths, wolf mid-lunge), Wind Gap
  encounter, changed return pass, death with its outcome
- `tests/run.mjs` — headless tests and a bot playthrough (`node tests/run.mjs`):
  determinism, gear-before-gate on 60 seeds, all three quests, telegraph
  rendering, and full bot runs over 200 seeds (`BOT_SEEDS=n` to resize)

Original ASCII art and code, drawn for this game. No external assets or libraries.
MIT licensed.
