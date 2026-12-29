# Hell Prom exploration experiments

Open **Experiments** from the main menu, even during a campaign. The menu lists only [Da Cool Boyz' WIDE Mechanical Experiment 1](../isometric-cards.html). Direct links still open [Challenge Dice](../isometric-challenge.html), [Chris Aesthetic Experiment 1](../isometric-riso.html), [Chris Aesthetic Experiment 2](../isometric-tape.html) and [other prototypes](expeditions.md).

Isometric Rooms and Uniform Grid start in the West Wing with Stasi, Mirlande and Hunter, free movement, multiple room features and two scouting charges. Uniform Grid marks the current room with the party leader’s portrait. Isometric Rooms shows the whole party walking through the school. Use the same seed (default `first-bell`) to compare layouts with matching encounters and rewards.

| Preset | Default rules | What feedback helps |
| --- | --- | --- |
| Isometric Rooms | Untimed, with rooms spanning whole grid squares and an extra door per wing | Did the footprints or the second door along a long wall change your route? |
| Interior 3D Asset Test | Painted interiors and three fighters with an independent expedition and stash | Are the characters and doors easy to recognize at each zoom level? |
| [Challenge Dice](../isometric-challenge.html) | Three generated acts with card battles, skill checks and Sanity | Was it worth exploring another room to lower the boss threshold? |
| Exterior 3D Asset Test | Nineteen illustrated dioramas with an independent expedition and stash | Can you follow the route across the gaps between rooms? |
| [Uniform Grid](../experiments.html?preset=untimed) | Untimed, with equal square rooms | How far did you explore before taking the boss door? |
| [Descent](../experiments.html?preset=descent) | Three rotating wings with six turns per wing and a curse draft after each of the first two bosses | Which curse changed your next decision? When did the longer route become more engaging or tiring? |

## Isometric Rooms

[Play the standalone 3D demo](../isometric.html) or [choose a scenario](../isometric.html?setup=1). The demo needs WebGL 2. It uses the same experiment save slot and supply stash, so you can [resume an existing expedition](../isometric.html?resume=1).

Isometric Rooms uses a fixed party of Stasi, Mirlande and Hunter, including when resuming an older save. The Nurse’s Office, Library, Music Room, Science Lab and Swimming Pool open with dialogue when there’s a reward choice. Tap anywhere to reveal the rest of a line, then tap again to continue. Choose a response to see how the party reacts. The reward applies after the last line. Reloading resumes the scene. For the Science Lab’s notes option, set **Traversal → Character interactions** to **Traits** so Mirlande can decipher them.

Safe rooms open straight into exploration. Tap a cleared floor to walk there. The party follows the route through connecting doors. Tap an object to inspect its options. Pick up scouting kits marked with an eye and a +1 or +2 badge to gain charges. You can leave a kit and come back for it. In the single-encounter setting, safe rooms have a supply cache to collect.

The camera glides between rooms at your chosen zoom. Scroll up or pinch outward for the close combat angle. Scroll down or pinch inward for a higher, wider view. Drag to pan, use the stacked cards button for an overview and use the crosshair to restore the default view of the party.

In combat the camera moves closer, with enemies on the left and the party on the right. The numbers above **Resolve fight** show HP cost and rewards. After the fight, the camera returns to your exploration zoom. Combat uses the expedition’s fixed outcomes. You can mute footsteps in the expedition menu. Reduced motion skips the walk and camera animation.

## Interior 3D Asset Test

[Play or resume the interior test](../isometric-art-1.html) or [tune its settings](../isometric-art-1.html?setup=1). The three wings share 40 props. Tap a scouted room’s floor to inspect it or a cleared floor to walk there. The expedition menu shows your current room. Green arrows mark objects you can use now. Peach arrows mark those with unmet requirements. In the West Wing, take the south door from the Main Lobby to salvage scrap in the Woodshop, or head east to search the lost property chest. The party is Stasi, Mirlande and Hunter, just like in Isometric Rooms. The art pass saves separately.

## Challenge Dice

[Play or resume](../isometric-challenge.html) or [tune the experiment](../isometric-challenge.html?setup=1). This experiment uses a separate lobby, rules and save. See the [v0.1 guide](challenge-dice.md) for loadouts, checks, placeholder encounters and the direct CLI.

## Exterior 3D Asset Test

[Play or resume the exterior test](../isometric-exterior-1.html) or [tune its settings](../isometric-exterior-1.html?setup=1). All 15 West Wing rooms use the new exterior artwork. [East Annex](../isometric-exterior-1.html?setup=1&layout=east) adds the Art Classroom and Principal’s Office. Field House adds the Gymnasium and Swimming Pool. The West Wing lobby leads north to the Nurse’s Room and east to the Hallway. Take the northeast Hallway door for the Auditorium. Choose [Field House](../isometric-exterior-1.html?setup=1&layout=field) to find the Swimming Pool west of the Hallway. You can cross the shallow red water. The base gap is one and a quarter grid squares. Each room shifts up to half the gap left or right. The same seed repeats the layout. Select an outward arrow to cross at the usual movement cost. Arrows remain on both sides of a crossing after you visit. Select a feature icon to use it directly. The exterior expedition and stash save separately.

[Inspect all 19 room types in 3D](../still-ward.html) without starting a run. Switch rooms in the header. The viewer includes optional pickups that depend on the expedition settings and seed. Drag to pan and scroll to zoom. Select **Solo** to isolate an object, then expand its row to hide individual parts. **Both** overlays the wireframe. **Fit** frames visible parts at the current angle. **Show all** restores the room. The three game presets reset the perspective camera to its original room center.

## Controls

Tap a gold door icon to enter immediately. A crown marks a boss entrance and a padlock marks a closed door. To scout without entering, select the eye on the HUD, then an eligible door. Select the eye again or press Escape to cancel. Choose **Concealed** to hide destinations until you enter. Choose **Reveal adjacent rooms** under Scouting to see the destinations and entrance encounters next to each cleared room.

Select a feature icon to see its rewards and requirements. Green icons have an available interaction. Peach icons need something. A small badge shows a tool or key. Select an item in the inventory to see where you can spend it and highlight those locations. Free movement lets you interact with any cleared room directly.

The **Room-to-room** movement setting charges one point for each doorway crossed on a return trip. **Within rooms** tracks each step to a door or feature, including paths around furniture. Door badges show the movement cost to reach each threshold. Select a cleared room or feature to preview the route. Entering a new room refreshes movement. **Refresh** costs one exploration turn and is free in untimed runs.

Pan with a drag, touch or arrow keys while the map is focused. Use the zoom buttons or pinch. The center button returns to the party. Open the upper-right menu for sound, relics, curses, sharing, restarts and the experiment list. Escape dismisses previews.

At the bell, **Finish up** closes unexplored ordinary doors and lets you choose **Face the boss** from anywhere. You can still use free interactions first. **Immediate** starts the boss fight after the final encounter.

**Isometric Rooms** and **Uniform Grid** let you explore until you choose to enter a crowned door. In Isometric Rooms, Main Lobby occupies one square. The Nurse’s Office and Math Classroom are each one square wide and two tall. To play Descent without a timer, open its setup and choose **Expedition → Boss pressure → No timer**.

**Copy Experiment Link** preserves the preset, settings, party, loadout, layout, seed and starting scouting bonus. **Restart Same Scenario** restores the original opening conditions. Restarts with purchased gear are practice replays, so you can reuse the same loadout while pausing progression. The stash starts at eight supplies. A cleared wing banks supplies and counts toward the permanent scouting charge at three wing clears. **Reset experiment progression** resets the stash and wing counter. When other settings leave fewer than three eligible curses, the draft can include Thin Walls, which adds one HP of encounter damage. Untimed drafts exclude Short Periods and can offer Bell Toll, which adds two HP of boss damage. The run summary counts missed features in visited rooms. Copy it when reporting a run and include any decision you would try differently.

## Optional starting equipment

The stash starts with eight supplies. Spend them on up to two consumables before departure. Each is used once. Select **Tune → Supplies → Starting equipment → Purchase** to buy these tools. The listed rooms are alternatives, so one purchase opens one of the matching caches.

| Item | Price | Where to use it | Reward |
| --- | ---: | --- | --- |
| Treasurer’s seal | 4 | Hallway, cafeteria, gymnasium | 7 supplies to bank at the boss |
| Faculty pass | 3 | Nurse’s office, library, principal’s office | A traversal relic |
| Ritual thread | 4 | Woodshop, auditorium, swimming pool | 4 supplies and 8 HP |

## Direct playtesting

Use the interactive CLI for agent play. Choose every action from the visible state. Record the revision and settings when reporting balance observations. Fixed rules and browser assertions are correctness tests.

```sh
node tools/playtest.mjs play --experiment floor --seed first-bell --trace out/experiment-trace.json
node tools/playtest.mjs replay out/experiment-trace.json
CHROME_BIN=/usr/bin/chromium PLAYWRIGHT_CORE=/path/to/playwright-core node test/experiments-browser.mjs
```

The playable presets are `challenge`, `floor`, `untimed` and `descent`. Use `--settings` with a JSON object to override rules. The CLI emits redacted player-visible state and a sequence number. Some example requests are:

```jsonl
{"op":"state"}
{"op":"inspect","door":"lobby/e"}
{"op":"act","seq":0,"action":{"type":"scout","door":"lobby/e"}}
{"op":"act","seq":1,"action":{"type":"enter","door":"lobby/e"}}
{"op":"act","seq":2,"action":{"type":"resolve","choice":0}}
```

Other action types include `move` with a visible room ID and optional grid cell, `interact` with a feature ID and choice index, `item` with an inventory ID, `rest`, `boss`, `resolve-boss`, and `next-act` with an offered curse ID when required. Provide `item` when selecting a resource alternative. The `floor` CLI runs the standalone rules. Its move action also accepts a normalized room position such as `"point":[0.3,0.7]` when free movement is enabled.
