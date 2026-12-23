# Challenge Dice v0.1

[Play or resume](../isometric-challenge.html) · [Tune the experiment](../isometric-challenge.html?setup=1)

The question for this build is whether one more room is worth the risk. Exploring lowers the Sanity target at the boss door, but an unknown room might cost you health or dice. Try the same seed twice, changing the point at which you commit to the boss.

## First run

1. Click on the floor to walk. Drag to pan, scroll or use + and − to zoom, and use the crosshair to recenter. Tap any of the ten residents for a placeholder line.
2. Visit the mannequin vendor. All fifteen Tier 1 utility dice are free and can be taken more than once. Pick up to three. Fire, Heal and Hammer let you try both mysteries. Swap Hammer for an arcane die to try for the best campfire result.
3. Choose three character dice and depart. You control one mannequin. Character dice each have two matching attribute faces and four blanks. Hunter and Ryan use Constitution. Attribute matches are reserved for later encounters.
4. Tap a question mark to enter an unknown room. Footprints lead back to visited rooms. **Floor map** lets you return to any visited room for free. A plus indicates an available crate.
5. Find the crowned door at least five crossings from the entrance. You can attempt it as soon as you find it. Reaching a new ordinary room reduces the target by one, down to zero. Revisits have no cost or effect.
6. Beat the boss to enter the next act. HP, Luck and remaining dice carry over. Finish Act III to win. Losing all HP or all Sanity dice ends the run.

## Reading a check

Skill checks roll your three characters and all remaining utility dice. A Tier 1 utility die has one icon and five blanks. The first roll is free. Spend one Luck to reroll all unheld dice. The freeze allowance defaults to zero. Raise it in the menu to try holding dice.

Choose a highlighted card to commit. Only the utility dice matching that card are consumed. Choosing a lesser reward can save a die. A check already rolled must be resolved, even after reloading.

- **Abandoned Campfire** offers a choice of rest with Fire and Heal, or both forms of rest if you add any arcane icon. The fallback is a Sanity check of 3.
- **Infernal Forge** lets you leave or select a preview card. Hammer upgrades the card. The fallback curses it.
- **Supply crates** show their seeded requirements and Tier 1 preview rewards before the roll. The first listed face earns the first reward. Both faces earn both rewards. Two identical requirements need separate dice. Walking away before rolling leaves the crate available.
- **Sanity checks** total your remaining numeric dice. Each has faces 0, 0, 1, 1, 2, 2. A failed check costs one die. Failing at the boss leaves the door closed. Retry or keep exploring. A target of zero skips the roll.
- **Rest** restores one missing Sanity die or one third of maximum HP, rounded up.

## Tuning and placeholders

Open **☰ → Tune experiment**. The initial seed is `first-bell`. Use **New seed** to try another layout or **Restart same seed** to repeat. **Apply & reset** clears this experiment’s current run and loadout after confirmation. Blank act overrides inherit the shared setting. **Restore defaults** fills the form and only takes effect when applied.

| Setting | Starting value |
| --- | --- |
| HP / Sanity dice / Luck | 48 / 4 / 6 |
| Rooms per act | 15 plus entrance and boss |
| Encounters | 5 combat, 3 mystery, 1 treasure, 2 rest, 1 shop, 3 empty |
| Supply crates | 3 distributed across ordinary rooms |
| Campfire share | 50%, rounded to a seeded whole count |
| Boss target | 8, dropping by 1 per new room |
| Combat HP cost | 4 / 6 / 8 |
| Boss HP cost | 8 / 10 / 12 |

The room budget includes encounters and empty rooms. A crate can share a room with an encounter. The generator reserves a connected path to the boss and may add loops. Settings must allow the boss target to reach 2 or less after full exploration, so a single remaining Sanity die can still succeed.

Fights use fixed HP costs. Cards, shop services and crate resources are previews. Skipped treasure is gone for that run. There is no deck mutation, currency, character progression or permanent reward yet. Character selection is retained in the run for future card pools. Riso artwork is temporary.

## Reproduction and tests

Use Node 22. The browser and CLI share the same rules. The browser stores its own versioned save under `hell-prom.experiments.challenge.v1`. Settings and the seed survive returning to the lobby. Record the revision, seed, settings and loadout when comparing runs.

```sh
node tools/playtest.mjs play --experiment challenge --seed first-bell --trace out/playtest/challenge.json
node tools/playtest.mjs replay out/playtest/challenge.json
node --test test/challenge.test.mjs
node test/challenge-browser.mjs
```

Use the [direct playtest protocol](playtest.md). Choose individual actions from each response. For example, send `{"op":"act","seq":0,"action":{"type":"buy","value":"Fire"}}` from a fresh lobby. The CLI accepts optional `--party Holleigh,Wendy,Hunter` and `--settings '{"loadout":["Hammer"],"freeze":1}'`. Browser tests use the existing Chromium harness with `CHROME_BIN` and `PLAYWRIGHT_CORE` as needed. Fixed test routes exercise functionality only.

For the next design revision, compare the new rules against this version’s behavior, separate placeholder replacements from tuning changes, and update reproducible fixtures. Bump or migrate the save version when a pending check or floor can no longer be resumed safely.
