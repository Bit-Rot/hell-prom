# Challenge Dice v0.1

[Play or resume](../isometric-challenge.html) · [Tune the experiment](../isometric-challenge.html?setup=1)

The question for this build is whether one more room is worth the risk. Exploring lowers the Sanity target at the boss door, but an unknown room might cost you health or dice. Try the same seed twice, changing the point at which you commit to the boss.

## First run

1. Click the floor to walk, drag to pan, and scroll or pinch to zoom. Tap a resident for a placeholder line.
2. Visit the mannequin marked **Vendor**. A fresh lobby starts with 2 supplies. Each navy Utility Die costs 1 supply. The satchel in the top right shows your balance. Tap **?** for help or tap a die to buy it. Stock is unlimited, duplicates are allowed and you can carry up to three Utility Dice. Purchases are final. Unspent dice stay with you until the run ends or you reset the experiment.
3. Choose **Depart** in the lobby. Select three different portraits. Tap a selected portrait again to deselect it. **Start run** adds the three yellow Character Dice and your lime Sanity Dice to the HUD. Each character has two matching attribute faces and four blanks. Hunter and Ryan use Constitution. Attribute matches are reserved for later encounters.
4. Hover, focus with the keyboard or press and hold a die to inspect the other three faces. Release to return to the preview. Reduced motion follows your device setting.
5. Follow arrows into unknown rooms. Zoom out to see the floor you have explored. Click any cleared floor, exit, marked crate, treasure chest or bed to walk there through open doors. Revisits are free. Resolve mandatory encounters before moving on.
6. Find the crowned door at least five crossings from the entrance. Each new ordinary room reduces the Sanity target by one, down to zero. Attempt the door whenever you like.
7. Beat the boss to enter the next act. HP, Luck, collected resources and remaining dice carry over. Finish Act III to win. Losing all HP or all Sanity Dice ends the run.

The top left shows HP beside the heart and Luck beside the rolling die. The top right shows supplies, Gold (the stack of coins during a run) and collected crate rewards. The flask represents Reagent, the leaf represents Greenery and the goblet represents Indulgence.

## Reading a check

Your Character Dice and remaining Utility Dice move from the HUD to the tray for skill checks. At a crate or boss door, inspect the unrolled dice and all outcomes before choosing to roll or walk away. Mystery checks roll automatically when you commit. Each die sold by the vendor or shop has three copies of its own symbol and three blank faces. Each loose die has a 50% chance of rolling its symbol. The five Arcane dice used in test loadouts still have one symbol each. The first roll is free.

Drag a die onto a matching symbol, or select the die and then the slot by tap, click or keyboard. Tap a slotted die to return it or drag it to another matching slot. Rerolling costs 1 Luck. Dice in slots keep their faces for free. If you raise the freeze allowance above zero in the menu, **Hold** also lets you keep loose dice.

Striped outcomes are impossible with your current dice or remaining Luck. The reason appears under the outcome both in the preview and after rolling. For example, two Heal slots need two different Heal dice. **Reroll** is disabled when rolling the loose dice cannot unlock another reward or pass a Sanity check. Check for matching faces you can move from another slot.

Choose a highlighted outcome to accept it. All of its slots must be filled. Only the Utility Dice in that outcome are spent, so you can save a die by taking a lesser reward. A choice with no requirements is always available. Spent Utility Dice and lost Sanity Dice rise from their slots, shake for half a second and burst into dust. Reduced motion skips this effect. Reloading preserves the roll and placements and cannot refund spent dice. Once a Mystery check starts, you must resolve it to move on.

- **Abandoned Campfire** offers a choice of rest with Fire and Heal, or both forms of rest if you add any arcane icon. The fallback is a Sanity check of 3.
- **Infernal Forge** lets you leave immediately or try smithing. Choosing to smith commits you to selecting one of ten sample cards. Slot a Hammer to upgrade the card or take the fallback to turn it into a curse. The sample deck shows the latest result for that card at later Forges in the run.
- **Supply crates** use a wooden packing crate. They show their seeded requirements and rewards before the roll. The first listed face earns the first reward. Both faces earn both rewards. Two identical requirements need separate dice. Walking away before rolling leaves the crate available. Choosing an outcome consumes the crate and adds any rewards directly to the resource HUD.
- **Sanity checks** total your remaining numeric dice. Each has two blank faces worth zero, two ones and two twos. A failed check costs one die. Failing at the boss leaves the door closed. Retry or keep exploring. A target of zero skips the roll.
- **Rest sites** are optional. Click a bed to recover one missing Sanity die or one third of maximum HP, rounded up. Walk away to save the bed for later. Using it removes it and returns you to the floor.
- **Treasure chests** are optional. Choose a sample card to use the chest or walk away and return later. A chest can share a room with both a supply crate and a bed.

## Gold and shops

Each fight you survive, including a boss, pays 12–18 Gold. You see the reward before resolving the fight. Gold carries over between acts and resets on return to the lobby.

- Shops offer four cards for 50–75 Gold apiece. Prices and combat rewards are seeded and stay the same on reload. Buying a card spends Gold and marks it sold at that shop. Neither shop nor treasure cards change the deck yet.
- Tap a Hammer, Fire or Heal die to buy it for 15 Gold. The lobby vendor’s three-die limit still applies.
- **Remove an Affliction** spends 15 Gold to lift the indicated Forge curse. This button is disabled if there are no cursed cards or you lack the Gold.

## Tuning and placeholders

Open **☰ → Tune experiment**. The initial seed is `first-bell`. Use **New seed** to try another layout or **Restart same seed** to repeat. **Apply & reset** clears this experiment’s current run and loadout after confirmation. Blank act overrides inherit the shared setting. **Restore defaults** fills the form and only takes effect when applied.

| Setting | Starting value |
| --- | --- |
| HP / Sanity dice / Luck | 48 / 4 / 3 |
| Starting supplies / price per Utility Die | 2 / 1 |
| Rooms per act | 15 plus entrance and boss |
| Encounters | 5 combat, 3 mystery, 1 shop, 6 rooms without encounters |
| Room features | 2 rest sites, 1 treasure chest and 3 supply crates |
| Campfire share | 50%, rounded to a seeded whole count |
| Boss target | 8, dropping by 1 per new room |
| Combat HP cost | 4 / 6 / 8 |
| Boss HP cost | 8 / 10 / 12 |

The room budget includes encounters and empty rooms. Treasure chests and beds favor rooms without encounters. All three features can share rooms with each other and with encounters. Each room fits up to one of each feature. The generator compares seeded layouts on an eight-unit grid, with square rooms, corridors and larger chambers. It checks footprint overlap, shared door positions, connectivity and shortest boss distance after adding loops. Settings must allow the boss target to reach 2 or less after full exploration, so a single remaining Sanity die can still succeed.

Fights use fixed HP costs. The Forge sample deck doesn’t affect combat. Crate resources are counted for the run and have no spending action yet. There is no character progression or permanent reward yet. Character selection is retained in the run for future card pools. Riso artwork is temporary.

## Reproduction and tests

Use Node 22. The browser and CLI share the same rules. The browser stores its own versioned save under `hell-prom.experiments.challenge.v1`. Version 6 upgrades existing vendor dice while preserving IDs, rolled values, slots and remaining Luck. Future runs use 3 Luck if the previous setting was the old default of 6. Other Luck settings are retained. Version 5 added Gold, shop inventory and available treasure chests. Runs from before version 5 start with zero Gold. Pending fights and shops gain rewards and prices. Unvisited or pending treasure becomes an optional chest. Previously resolved treasure stays spent. Older saves preserve current purchases, supplies, floors, rolls and placements. Saves from before supplies were introduced receive 2 supplies. Previously completed rest encounters remain spent. Unvisited or pending rest encounters become optional beds. The next act or reset uses the new layout generator. Settings and the seed survive returning to the lobby. Record the revision, seed, settings and loadout when comparing runs.

```sh
node tools/playtest.mjs play --experiment challenge --seed first-bell --trace out/playtest/challenge.json
node tools/playtest.mjs replay out/playtest/challenge.json
node --test test/challenge.test.mjs
node test/challenge-browser.mjs
```

The HUD uses seven illustrations in `assets/challenge/hud.webp`. The 3D dice and matching slots share `assets/challenge/marks.png`. Each 128-pixel cell in the mask sheet corresponds to an entry in `challenge/atlas.mjs`. The atlas adds the numeric row at runtime, with a common pip radius and a clear zero face.

Use the [direct playtest protocol](playtest.md). Choose individual actions from each response. For example, send `{"op":"act","seq":0,"action":{"type":"buy","value":"Fire"}}` from a fresh lobby. The CLI accepts optional `--party Holleigh,Wendy,Hunter` and `--settings '{"loadout":["Hammer"],"freeze":1}'`. Browser tests use the existing Chromium harness with `CHROME_BIN` and `PLAYWRIGHT_CORE` as needed. Fixed test routes exercise functionality only.

The CLI lists HUD IDs in display order. Send `{"op":"inspect","die":"utility-0"}` to read the definition for an owned die. Each roll references an ID. Utility copies have different IDs even when their labels match. Only the ten mundane faces appear as purchases. A fixture loadout with Fire, Heal and Angelic can still exercise the full Campfire result.

The CLI lists legal placements as `slot` actions. For example, `{"type":"slot","value":"1/0/utility-0"}` puts that die in the first slot of the second outcome. Both indices start at zero. Use `{"type":"unslot","value":"utility-0"}` to return it. Only fulfilled outcomes expose an `accept` action.

Room reports include the grid origin, width `w`, depth `h` and wall offsets. Use the exact actions from the current response. Local exits use a direction such as `e` or `w2`. A remote exit uses a room and direction such as `5/e`. A `travel` action takes a visited room ID. The `crate`, `treasure` and `rest` actions accept a visited room ID for remote features. Omit the ID for local features. Choose `leave` to preserve a feature, `roll` to open a crate, `card` with a card name to claim treasure, or `restore` with `hp` or `sanity` at a bed. Routes use only explored rooms until the final crossing.

In a shop, use `buy` with a die name, `buyCard` with a card name, `cleanse` to remove the displayed curse or `continue` to leave. The CLI lists only purchases you can make.

Set `EXPERIMENTS_EVIDENCE` to an existing output directory for browser screenshots. Set `EXPERIMENTS_URL` to a deployed base URL ending in a slash to check the same interactions on Pages.

For the next design revision, compare the new rules against this version’s behavior, separate placeholder replacements from tuning changes, and update reproducible fixtures. Bump or migrate the save version when a pending check or floor can no longer be resumed safely.
