# Hell Prom exploration experiments

Open **Experiments** from the main menu, even during a campaign. Pick **Play** to start with that preset’s defaults or **Tune** to change a single variable before you start.

The comparison baseline uses the West Wing and the `first-bell` content seed, Max, Felix and Riley, equal tiles, free movement, multiple features, two scouting charges, six turns, finish-up boss pressure, specific-character interactions, one wing, and an empty loadout. Scouting rewards are Normal, scouting reveals one room at a time, and defeat forfeits unbanked supplies.

| Preset | Default change | What feedback helps |
| --- | --- | --- |
| Room Tiles | Baseline | Which doors did you choose, and could you remember where you had left a useful object? |
| Floor Plan | Schematic map | Which shapes acted as landmarks? Did resizing or panning make routes easier to read? |
| Party Movement | Three movement points per turn | Did spending movement change a route decision? Which return trip felt worth a turn? |
| Inside the Room | Six movement points and an interior grid | Which objects made positioning worth the extra steps? Where did the grid get in the way? |
| Into the Unknown | Concealed exploration | Were decisions under concealment tense, arbitrary or predictable? Compare with Scouting and Fully Revealed. |
| Search the School | Single encounter per room | Which individual decisions were lost when there was only one encounter to resolve? |
| The Last Bell | Spreading pressure | When did you stop searching? Compare the same seed under Immediate, Finish up and Spreading. |
| Descent | Three rotating wings with a curse draft after each of the first two bosses | Which curse changed your next decision? When did the longer route become more engaging or tiring? |
| The Supply Table | Purchase up to two starting items from the experiment stash | Did a purchase change which rooms or locks you pursued? Which tool was still unused at the end? |
| Art Studies | Equal tiles and schematic plans at two points in the expedition | Which version best preserves the locations of the exit, case and stage as the setting changes? |

## Controls

Inspect a doorway and confirm entry. Scout an unknown doorway for information without using an exploration turn. Select a known room to review its route or remaining features. In the two distance modes, use **Spend a turn** when the party needs a fresh movement allowance. For interior movement, open **Room grid** on the tile map or zoom in on the current schematic room. The map supports keyboard selection and arrow-key panning when focused, mouse dragging, touch scrolling, pinch zoom and explicit zoom and recenter controls.

The bell closes unexplored ordinary doors under Finish up. You can still revisit cleared rooms and use free interactions before choosing **Face the boss**. Spreading marks boss entrances with a warning. Immediate asks you to confirm the last exploration action and queues the boss after that room’s encounter.

**Copy Experiment Link** preserves the preset, settings, party, loadout, layout, seed and starting scouting bonus. **Restart Same Scenario** restores the original opening conditions. Restarts with purchased gear are practice replays, so you can reuse the same loadout while pausing progression. The stash starts at eight supplies. A cleared wing banks supplies and counts toward the permanent scouting charge at three wing clears. **Reset experiment progression** resets the stash and wing counter. When other settings leave fewer than three eligible curses, the draft can include Thin Walls, which adds one HP of encounter damage. The run summary counts missed features in visited rooms. Copy it when reporting a run and include any decision you would try differently.

## Direct playtesting

Use the interactive CLI for agent play. Choose every action from the visible state. Record the revision and settings when reporting balance observations. Fixed rules and browser assertions are correctness tests.

```sh
node tools/playtest.mjs play --experiment tiles --seed first-bell --trace out/experiment-trace.json
node tools/playtest.mjs replay out/experiment-trace.json
CHROME_BIN=/usr/bin/chromium PLAYWRIGHT_CORE=/path/to/playwright-core node test/experiments-browser.mjs
```

Presets accept `tiles`, `floor`, `party`, `interior`, `unknown`, `search`, `bell`, `descent` and `supplies`. Use `--settings` with a JSON object to override rules. The CLI emits redacted player-visible state and a sequence number. Some example requests are:

```jsonl
{"op":"state"}
{"op":"inspect","door":"lobby/e"}
{"op":"act","seq":0,"action":{"type":"scout","door":"lobby/e"}}
{"op":"act","seq":1,"action":{"type":"enter","door":"lobby/e","confirm":true}}
{"op":"act","seq":2,"action":{"type":"resolve","choice":0}}
```

Other action types include `move` with a visible room ID and optional grid cell, `interact` with a feature ID and choice index, `item` with an inventory ID, `rest`, `boss`, `resolve-boss`, and `next-act` with an offered curse ID when required. Provide `item` when selecting a resource alternative. The same public state backs the browser and CLI.

## Auditorium art

The four screens layer game UI over two original environmental paintings in [experiments/studies](../experiments/studies/). The [art prompts](../experiments/studies/prompts.md) document the common composition and the changes between Acts I and III.
