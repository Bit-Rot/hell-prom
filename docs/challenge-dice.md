# Challenge Dice

[Play or resume](../isometric-challenge.html) · [Tune the experiment](../isometric-challenge.html?setup=1)

The question for this build is whether one more room is worth the risk. Exploring lowers the Sanity target at the boss door, but an unknown room might cost you dice or HP. Try the same seed twice, changing the point at which you commit to the boss.

## First run

1. Click the floor to walk, drag to pan, and scroll or pinch to zoom. Tap a resident for a placeholder line.
2. Visit the mannequin marked **Vendor**. A fresh lobby starts with 2 Fractals. Each navy Utility Die costs 1 Fractal. The crystal in the top right shows your balance. Tap **?** for help or tap a die to buy it. Stock is unlimited, duplicates are allowed and you can carry up to three Utility Dice. Purchases are final. Win a run to carry unused dice into the next lobby, including the stronger dice from shops. Death, abandoning the run and resetting the experiment clear the whole kit.
3. Choose **Depart** in the lobby. Select three different playable portraits. Holleigh, Wendy, Nidal, Shaun and Caleb stay in the lobby. Tap a selected portrait again to deselect it. **Start run** adds the three yellow Character Dice and your lime Sanity Dice to the HUD. Each character has two different mundane symbols and four blanks. Both symbols appear below the portrait. Character Dice are reusable.
4. Hover, focus with the keyboard or press and hold a die to inspect the other three faces. Release to return to the preview. Reduced motion follows your device setting.
5. Follow arrows into unknown rooms. Zoom out to see the floor you have explored. Click any cleared floor, exit, Hallucination, Silver Pile, treasure chest or bed to walk there through open doors. Revisits are free. Resolve mandatory encounters before moving on.
6. Find the crowned door at least five crossings from the entrance. Each new ordinary room reduces the Sanity target by one, down to zero. Attempt the door whenever you like.
7. Beat the boss to enter the next act. HP, Luck, collected resources and remaining dice carry over. Finish Act III to win. Losing all HP or all Sanity Dice ends the run.

The top left shows HP, Luck and Silver during a run. Fractals appear on the right. The Deck button sits immediately left of the menu throughout the run. Older runs may still show previously collected Reagent, Greenery and Indulgence.

## Card battles

Pick three classmates. Every deck starts with three Strikes, three Defends and one starter per classmate. The 93-card catalogue includes the shared cards and all five classmates’ cards. You can find base cards, solo unlocks and pair cards for your trio immediately. Campaign unlocks and permanent bonuses have no effect here.

| Classmate | Specialty | Starter | Exploration die |
| --- | --- | --- | --- |
| Hunter | Rerolls | Do Over | Hammer, Eye |
| Ryan | Block | Square Up | Rope, Mask |
| Stasi | Strength | Warm Up | Sneak, Pick |
| Mirlande | Sixes | Bump | Hammer, Heal |
| Talia | Countdown | Wind Up | Sneak, Heal |

1. Read the intent icons above the enemy and the status icons below each HP bar. Hover over a fighter to see their name. Blinkfang repeats three moves in order. It attacks for 6, gains 6 Block, then gains 4 Strength. Strength stacks, so the next two attacks hit for 10 and 14 before modifiers. Bell Ringer uses the same moves and HP range in every act.
2. Start each turn with three combat dice and one reroll. Pick a die, then a glowing socket, or drag it into place. Drag a die to **↻** to reroll it, or select the die and then the button. Your exploration dice and Luck stay separate.
3. Drop a ready card like Defend or Bump anywhere on the battlefield above your hand. You can also select it and then click or tap the field. For a single-enemy attack or debuff, drag the card onto the enemy or select the card and then the enemy. The arrow turns mint when it locks on. Right-click or press Escape to cancel. A clock shows the remaining Countdown. A pair takes matching numbers. A Stunned card needs a die to unlock it. Use **End Turn** to resolve enemy intent and roll fresh dice.
4. Open **Draw** for the remaining cards in an unordered list, **Discard** for spent cards, or **Deck** for all copies. The menu also has a **Card gallery** with all 93 cards and their upgrades. In the [center notch gallery](../challenge-wireframes.html), compare open sides and three borders around the same illustration. Toggle the frame, title, dice slots, illustration and rules independently. **Frame only** shows the transparent art window. Try the [painted B0 frames](../challenge-wireframes.html?set=painted) on any card or download the transparent frame under each preview. **Original layouts** returns to the three wireframes. The [frame gallery](../challenge-frames.html) compares three painted frames with the six earlier layouts. Choose **Empty frames** for a clean look at the borders. In the [pencil sketchbook](../challenge-sketches.html), circle any of the 36 border ideas and use **Copy picks** to copy their numbers. In the [art gallery](../challenge-art.html), compare three illustrated versions of Strike, Defend and Wind Up. Choose a frame to check how each painting reads at card size, or select an illustration to enlarge it and save a PNG. The new illustrations have a flat white background. **Original scenes** restores the earlier full paintings.
5. After an ordinary victory, take one of three seeded offers or skip for free. Each selection uses the normal rarity weights of 60% common, 37% uncommon and 3% rare, adjusted for available cards. A boss victory advances the act or wins the run. Remaining HP carries over. Zero HP ends the run.

**Auto Turn**, **Auto Battle** and **Win Fight** are human controls. Agent gameplay uses individual CLI actions only.

## Tuning the transition

Press **T** to open or dismiss **Tuning**. Expand **Environment Transition** and adjust a slider, type a value or choose a curve. Changes persist in this browser and apply on the next interaction. Under **Spherical sweep**, the start is a percentage of the camera move. **Brush edge width** sets how far the brush breaks up the sphere in world units. Set it to zero for a clean cut. **Brush tile size** sets the world distance before the pattern repeats. The character and object start time is a percentage of the sweep duration. The two arc values set how far the paths bend toward and away from the camera. **Start times** shows the delay from the start of the interaction to each step, in milliseconds.

**Quick Interactions** controls Silver Piles and Hallucinations. **Auto-collect free rewards** starts on. Turn it off to see both choices at every pickup, even when only the base reward is available. The choices pop in over 200 ms as you approach. Dice roll for 600 ms and a matching Character Die slides into its slot over 200 ms. The winning option pulses for 400 ms. The dialogue closes and dice return together over 150 ms. You can move while the reward flies to the HUD (440 ms).

Under **Levels & rooms**, **Level exit** and **Level entrance** time the two halves of a scene change. The lobby opens from its center. Departing, clearing an act or returning to the lobby sweeps the whole scene away before the next one appears. Reloading a saved run restores it immediately.

**First room visit** defaults to **Off**. Choose **Doorway** to spread the brush from the threshold or **Room center** to reveal the interior first. Only the new room is masked. Both previews finish by the end of the walk and skip rooms you have visited. Reduced motion skips all sweeps.

**Copy changes** puts only modified settings on the clipboard, with each default followed by the current value. **Reset defaults** clears the animation overrides without resetting the run.

Select the straw dummy beneath the mint arrow in the Act I entrance to try the transition as often as you like. Dodge with Boot, hex with Demonic or finish practice for free. Only matching dice roll. Practice never consumes a Utility Die. A missing face or a blank roll leaves that option disabled. **Finish practice** is always available. Practice uses a separate roll sequence and leaves resources and run statistics alone. Turn off auto-slotting to practice placing dice yourself.

## Dialogue boxes

Skill check panels use the striped polygon shader with a 5 px base stroke, 85% variation and fixed notches. Three outlines without speech tails alternate down the stack.

The [dialogue box lab](../challenge-dialogue.html) opens with those settings. Choose **Cut 1**, **Cut 2** or **Cut 3** and enable **Speech tail** to preview the corresponding versions for character speech. **Copy link** saves the current preview settings in the URL. The [nine earlier designs](../challenge-options.html) remain available for comparison.

## Reading a check

Silver Piles and Hallucinations show both payouts and their slots while you approach. When you arrive, relevant dice roll beside the pickup while the rest stay in the HUD. A Character Die match automatically earns the higher payout, even when a purchased die also matches. The bonus lights up green on success. On a miss, the empty slots flash red and the base reward lights up gold. If only purchased dice match, choose the base payout to keep them or slot one and accept the larger payout to spend it.

Mysteries, beds, treasure chests, practice and the boss door frame your character on the left and the other subject on the right. A sphere shrinks around the midpoint between them. A world-aligned dry-brush texture breaks up its edge across the floor, walls and other props. As the room disappears, your character arcs toward the camera and the other subject arcs away. Choices bounce in between the two subjects, or above them on phones. Dice start moving as the choices appear. The same sphere expands to reveal the map when you finish. Reduced motion skips these transitions.

In these framed encounters, dice that can help with a skill check roll automatically. The other dice bounce up once and snap below the screen until the interaction ends. The dummy says “The task feels impossible” when you lack both symbols. The boss door still lets you preview the check and walk away.

**☰ → Auto-slot dice** starts on. Change it during a run without resetting. On the next roll, matching Character Dice slide into the first available choice. Purchased dice always require manual placement. You can move the dice yourself before accepting a result. Turning auto-slot off lets you place every die by hand. Auto-collect works independently of auto-slot. Turn both off for full manual control.

Each die from the lobby vendor has two matching symbols and four blanks (one chance in three). The in-run shop sells dice with three matching symbols and three blanks (one chance in two). The five Arcane dice used in test loadouts still have one symbol each. The first roll is free.

Drag a die onto a matching symbol, or select the die and then the slot by tap, click or keyboard. Tap a slotted die to return it or drag it to another matching slot. Hallucinations, Silver Piles and the test dummy allow just one roll. At other checks, rerolling costs 1 Luck. Dice in slots keep their faces for free. If you raise the freeze allowance above zero in the menu, **Hold** also lets you keep loose dice.

Muted outcomes are impossible with your current dice, roll or remaining Luck. The reason appears under the outcome both in the preview and after rolling. **Reroll** is disabled when rolling the loose dice cannot unlock another reward or pass a Sanity check. Check for matching faces you can move from another slot.

Owning a matching symbol unlocks a tool action even on a blank. Each button always gives the result printed on it. Slot the symbol on the separate higher reward to enable it. Only a navy die committed to the chosen bonus is spent. Taking a base reward preserves every die, even if you already slotted one. Spent dice rise, shake and burst into dust. Reduced motion skips this effect. The game saves your roll and placements.

- **Abandoned Campfire** lets you repair the shelter with Hammer for 6 HP or 12 with a match. Fire restores a Sanity die for 5 HP or for free with a match. Heal restores 8 HP and a match also removes the first Affliction. Resting in the dark always leads to a Sanity check of 3.
- **Infernal Forge** opens directly on six choices and must be resolved. Hammer upgrades a card for 6 HP. Fire melts a card and a match also pays 20 Silver. Melting can remove a cursed or upgraded card and protects your last repeatable attack that deals damage without Block. Anyone can reach into the flames for 15 Silver at a cost of 8 HP. A slotted Hammer upgrades a card safely. Slot Rope to fish something shiny out for 15 Silver without losing HP. Back out of card selection without spending a die. HP costs can kill you.
- **Hallucinations** grant 1 Fractal, or a seeded total of 2–3 on a match.
- **Silver Piles** grant 6 Silver, or 15 on a match. Each pickup accepts either of two distinct mundane symbols. Switching sides of **OR** returns the first die to the tray. Taking either payout removes the feature.
- **Sanity checks** total your remaining numeric dice. Each has two blank faces worth zero, two ones and two twos. A failed check costs one die. Failing at the boss leaves the door closed. Retry or keep exploring. A target of zero skips the roll.
- **Rest sites** are optional. Click a bed to recover one missing Sanity die or one third of maximum HP, rounded up. Walk away to save the bed for later. Using it removes it and returns you to the floor.
- **Treasure chests** are optional. Choose one of three cards for your deck to use the chest or walk away and return later. A chest can share a room with a Hallucination, a Silver Pile and a bed.

## Silver and shops

Fights and bosses pay no currency. Silver Piles fund shop purchases. Silver and Fractals carry over between acts. Returning to a fresh lobby resets the balance to 2 Fractals and zero Silver.

- Shops offer four cards for 50–75 Silver apiece. Prices and feature rewards are seeded and stay the same on reload. Buying a card spends Silver and marks it sold at that shop. Each purchase adds a separate copy to the deck.
- Tap a Hammer, Fire or Heal die to buy it for 15 Silver. The lobby vendor’s three-die limit still applies.
- **Remove an Affliction** spends 15 Silver to restore the indicated cursed copy. This button is disabled if there are no cursed cards or you lack the Silver.

## Tuning

Open **☰ → Tune experiment**. The initial seed is `first-bell`. Use **New seed** to try another layout or **Restart same seed** to repeat. **Apply & reset** clears this experiment’s current run and loadout after confirmation. Blank act overrides inherit the shared setting. **Restore defaults** fills the form and only takes effect when applied.

| Setting | Starting value |
| --- | --- |
| HP / Sanity dice / Luck | 48 / 4 / 3 |
| Starting Fractals / price per Utility Die | 2 / 1 |
| Rooms per act | 15 plus entrance and boss |
| Encounters | 5 combat, 3 mystery, 1 shop, 6 rooms without encounters |
| Room features | 2 rest sites, 1 treasure chest, 10 Hallucinations and 5 Silver Piles |
| Campfire share | 50%, rounded to a seeded whole count |
| Boss target | 8, dropping by 1 per new room |


Leave Silver Piles blank to match the number of ordinary combats in each act. Enter a number to override it. Small floors cap the default 10 Hallucinations at one per ordinary room. The room budget includes encounters and empty rooms. Treasure chests and beds favor rooms without encounters. All four features can share rooms with each other and with encounters. Each room fits up to one of each feature. The generator compares seeded layouts on an eight-unit grid, with square rooms, corridors and larger chambers. It checks footprint overlap, shared door positions, connectivity and shortest boss distance after adding loops. Settings must allow the boss target to reach 2 or less after full exploration, so a single remaining Sanity die can still succeed.

## Reproduction and tests

Use Node 22. The browser and CLI share the same rules. The browser stores its own versioned save under `hell-prom.experiments.challenge.v1`. Version 12 splits skill outcomes and preserves version 11 rolls, placements and pending card costs. The version 11 migration regenerates outstanding pickup requirements from the seed and reopens incompatible symbol checks without spending Luck or dice. Existing deck changes, floor progress, balances, numeric checks and battles carry over. Older parties with unavailable characters select replacements when needed. The campaign save stays separate.

```sh
node tools/playtest.mjs play --experiment challenge --seed first-bell --party Stasi,Ryan,Talia --trace out/playtest/challenge.json
node tools/playtest.mjs replay out/playtest/challenge.json
node --test test/challenge*.test.mjs
node test/challenge-combat-browser.mjs
node test/challenge-browser.mjs
```

The default entrance lasts 1,662 ms. The camera zooms for 840 ms. Scenery starts 15% into that zoom at 126 ms. Props, decorations and markers get 360 ms, then each room moves as one piece over the next 360 ms. Each phase shuffles start times independently of the seeded game streams. The subjects move along opposing arcs from 702 ms to 1,272 ms. Dialogue and dice start together at 1,272 ms. The choices settle over 390 ms while auto-slotted dice roll through the tray into their sockets in one motion. The game saves the roll on interaction so reloading preserves it. Scenery returns in reverse order over 660 ms.

The HUD uses seven illustrations in `assets/challenge/hud.webp`. The 3D dice and matching slots share `assets/challenge/marks.png`. Each 128-pixel cell in the mask sheet corresponds to an entry in `challenge/atlas.mjs`. The atlas adds the numeric row at runtime, with a common pip radius and a clear zero face.

Use `richText('Gain 1 [Fractal]')` in the challenge UI to embed icons alongside text. The formatter accepts HUD icons such as `[Silver]`, `[HP]` and `[Luck]` and every named symbol in the die atlas, including `[Boot]`, `[Wisdom]` and `[Arcane]`. It escapes text, leaves unknown tokens intact and provides an accessible name for each icon.

Use the [direct playtest protocol](playtest.md). Choose individual actions from each response. For example, send `{"op":"act","seq":0,"action":{"type":"buy","value":"Fire"}}` from a fresh lobby. The CLI accepts optional `--party Hunter,Ryan,Mirlande` and `--settings '{"loadout":["Hammer"],"freeze":1}'`. Browser tests use the existing Chromium harness with `CHROME_BIN` and `PLAYWRIGHT_CORE` as needed. Fixed test routes exercise functionality only.

Pass `--settings '{"autoSlot":false}'` for manual placement. The CLI lists HUD IDs in display order. During a pickup it lists the dice that stayed in the HUD. Other world interactions empty the HUD list. Send `{"op":"inspect","die":"utility-0"}` to read the definition for an owned die. Each roll references an ID. Utility copies have different IDs even when their labels match. Only the ten mundane faces appear as purchases.

The CLI reports each fixed effect and the ID of the die it would consume. When a pickup requires a choice, use row 0 for the larger reward and row 1 for the guaranteed payout. Use `slot` with `0/0/utility-0` or `0/1/utility-0` for a matching bonus. Use `unslot` with the die ID to return it. Use `accept` with the desired row. At the Forge rows 0–1 upgrade, 2–3 remove a card and 4–5 retrieve Silver. The first row of each pair requires a slotted die. For a card action choose `card` with a copy ID to commit, or `back` to reconsider.

Room reports include the grid origin, width `w`, depth `h` and wall offsets. Use the exact actions from the current response. Local exits use a direction such as `e` or `w2`. A remote exit uses a room and direction such as `5/e`. A `travel` action takes a visited room ID. The `dummy`, `hallucination`, `silverPile`, `treasure` and `rest` actions accept a visited room ID for remote features. Omit the ID for local features. Silver Piles and Hallucinations resolve immediately unless only a purchased die matches. Choose `leave` to preserve a bed or treasure chest, `roll` to attempt the boss door, `card` with a card key to claim treasure, or `restore` with `hp` or `sanity` at a bed. Routes use only explored rooms until the final crossing.

In a fight, read `pending.battle` and choose a listed `combat` action. For example, `{"op":"act","seq":4,"action":{"type":"combat","value":"place:11:1:0"}}` commits die 11 to socket 0 of copy 1. Use the actual sequence, instance IDs and legal values in each response. Moves include `play:1`, `reroll:10`, `end-turn`, `discard:6`, `confirm-discard` and `skip-discard`. Use `{"op":"inspect","card":1}` to read a deck copy or give a visible card key. At a reward use `card` with a key or `skip`. At a Forge use `card` with a numeric copy ID.

In a shop, use `buy` with a die name, `buyCard` with a card key, `cleanse` to remove the displayed curse or `continue` to leave. The CLI lists only purchases you can make.

Set `EXPERIMENTS_EVIDENCE` to an existing output directory for browser screenshots. Set `EXPERIMENTS_URL` to a deployed base URL ending in a slash to check the same interactions on Pages.

For the next design revision, compare the new rules against this version’s behavior, separate placeholder replacements from tuning changes, and update reproducible fixtures. Bump or migrate the save version when a pending check or floor can no longer be resumed safely.
