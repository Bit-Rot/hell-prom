# Hell Prom exploration experiments

Open **Experiments** from the main menu, even during a campaign. Pick **Play** to start with a preset’s defaults or **Tune** to adjust it. The Supply Table opens its shop before departure.

The comparison baseline uses the West Wing and the `first-bell` content seed, Max, Felix and Riley, equal tiles, free movement, multiple features, two scouting charges, six turns, finish-up boss pressure, specific-character interactions, one wing, and an empty loadout. Scouting rewards are Normal, scouting reveals one room at a time, and defeat forfeits unbanked supplies.

| Preset | Default change | What feedback helps |
| --- | --- | --- |
| Room Tiles | Baseline | Which doors did you choose, and could you remember where you had left a useful object? |
| Floor Plan | Staggered floor plan with shared walls and an extra door per wing | Did the footprints or the second door along a long wall change your route? |
| Party Movement | Three movement points per turn | Did spending movement change a route decision? Which return trip felt worth a turn? |
| Inside the Room | Six movement points and an interior grid | Which objects made positioning worth the extra steps? Where did the grid get in the way? |
| Into the Unknown | Concealed exploration | Were decisions under concealment tense, arbitrary or predictable? Compare with Scouting and Fully Revealed. |
| Search the School | Single encounter per room | Which individual decisions were lost when there was only one encounter to resolve? |
| Open Campus | No timer or bell | How far did you explore before taking the boss door? |
| The Last Bell | Spreading pressure and visible adjacent rooms | Which visible opportunities made you risk another turn? Compare the same seed under Immediate, Finish up and Spreading. |
| Descent | Three rotating wings with a curse draft after each of the first two bosses | Which curse changed your next decision? When did the longer route become more engaging or tiring? |
| The Supply Table | Buy up to two exclusive consumables for special caches | Did a purchase change which rooms or locks you pursued? Which tool was still unused at the end? |
| Art Studies | Switch between top-down and isometric school maps | Can you distinguish room boundaries and landmarks in each view? Do the tall back walls obscure anything important? |

## Controls

Tap a gold door icon to enter immediately. A crown marks a boss entrance and a padlock marks a closed door. To scout without entering, select the eye on the HUD, then an eligible door. Select the eye again or press Escape to cancel. Into the Unknown hides the same information until you enter. The Last Bell reveals adjacent destinations, including their entrance encounters, as you explore.

Select a feature icon to see its rewards and requirements. Green icons have an available interaction. Peach icons need something. A small badge shows a tool or key. Select an item in the inventory to see where you can spend it and highlight those locations. Free movement lets you interact with any cleared room directly.

Party Movement charges one point for each doorway crossed on a return trip. Inside the Room tracks each step to a door or feature, including paths around furniture. Door badges show the movement cost to reach each threshold. Select a cleared room or feature to preview the route. Entering a new room refreshes movement. **Refresh** costs one exploration turn and is free in untimed runs.

Pan with a drag, touch or arrow keys while the map is focused. Use the zoom buttons or pinch. The center button returns to the party. Open the upper-right menu for sound, relics, curses, sharing, restarts and the experiment list. Escape dismisses previews.

At the bell, **Finish up** and **Spreading** both offer **Face the boss** from anywhere, even with no movement left. Finish up closes unexplored ordinary doors but allows free interactions. Spreading converts more rooms to boss entrances as you keep exploring. **Immediate** starts the boss fight after the final encounter.

**Open Campus** has no timer. Explore until you choose to enter a crowned door. To play any other preset without a timer, choose **Tune → Expedition → Boss pressure → No timer**.

**Copy Experiment Link** preserves the preset, settings, party, loadout, layout, seed and starting scouting bonus. **Restart Same Scenario** restores the original opening conditions. Restarts with purchased gear are practice replays, so you can reuse the same loadout while pausing progression. The stash starts at eight supplies. A cleared wing banks supplies and counts toward the permanent scouting charge at three wing clears. **Reset experiment progression** resets the stash and wing counter. When other settings leave fewer than three eligible curses, the draft can include Thin Walls, which adds one HP of encounter damage. Untimed drafts exclude Short Periods and can offer Bell Toll, which adds two HP of boss damage. The run summary counts missed features in visited rooms. Copy it when reporting a run and include any decision you would try differently.

## The Supply Table

The stash starts with eight supplies. Spend them on up to two consumables before departure. Each is used once. Only the Supply Table sells these tools. The listed rooms are alternatives, so one purchase opens one of the matching caches.

| Item | Price | Where to use it | Reward |
| --- | ---: | --- | --- |
| Treasurer’s seal | 4 | Hallway, cafeteria, gymnasium | 7 supplies to bank at the boss |
| Faculty pass | 3 | Nurse’s office, library, principal’s office | A traversal relic |
| Ritual thread | 4 | Woodshop, auditorium, swimming pool | 4 supplies and 8 HP |

## Direct playtesting

Use the interactive CLI for agent play. Choose every action from the visible state. Record the revision and settings when reporting balance observations. Fixed rules and browser assertions are correctness tests.

```sh
node tools/playtest.mjs play --experiment tiles --seed first-bell --trace out/experiment-trace.json
node tools/playtest.mjs replay out/experiment-trace.json
CHROME_BIN=/usr/bin/chromium PLAYWRIGHT_CORE=/path/to/playwright-core node test/experiments-browser.mjs
```

Presets accept `tiles`, `floor`, `party`, `interior`, `unknown`, `search`, `untimed`, `bell`, `descent` and `supplies`. Use `--settings` with a JSON object to override rules. The CLI emits redacted player-visible state and a sequence number. Some example requests are:

```jsonl
{"op":"state"}
{"op":"inspect","door":"lobby/e"}
{"op":"act","seq":0,"action":{"type":"scout","door":"lobby/e"}}
{"op":"act","seq":1,"action":{"type":"enter","door":"lobby/e"}}
{"op":"act","seq":2,"action":{"type":"resolve","choice":0}}
```

Other action types include `move` with a visible room ID and optional grid cell, `interact` with a feature ID and choice index, `item` with an inventory ID, `rest`, `boss`, `resolve-boss`, and `next-act` with an offered curse ID when required. Provide `item` when selecting a resource alternative. The same public state backs the browser and CLI.

## Art Studies

The overhead study joins nine individually selectable square tiles. The isometric study fits seven rooms onto a four-by-three grid. Select a room to check its footprint or zoom in to inspect the seams. Both are visual studies. The playable experiments and top-down study share the same minimalist sepia room plans. [Art sources and assembly notes](../experiments/studies/prompts.md)
