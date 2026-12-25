# Challenge Dice Test Chamber

[Open the chamber](../isometric-challenge.html?chamber=1) or press **F2**. The menu also offers **Test a copy** during a run, including mid-fight. Use **Exit** or **F2** to return to the original game.

## Reproduce a check

1. Open **Dice**, add a Hammer and choose one of its Hammer faces under **Roll**. Expand **Faces** to change any of the six sides. **Random** releases an individual die for its next roll.
2. Press **Ctrl+K**, type **Flooded Gym** and press **Enter**. Play the check using the regular controls.
3. Press **F4** to repeat the opening. Use **Shift+F4** for a new seed. Forced faces still apply. **Dice → Clear forced rolls** releases all dice.
4. To compare two branches of a later decision, choose **Presets → Set restart point** before making the decision. Save a named preset or export the current setup if you want to keep it after leaving.

## Controls

| Control | Action |
| --- | --- |
| F2 | Enter or exit the chamber |
| F3 | Show or collapse the inspector |
| ⇄ | Move the inspector to the opposite edge |
| Ctrl+K or Cmd+K | Search the full launcher. Enter opens the first match |
| Ctrl+Z or Cmd+Z | Undo a change or game action outside text fields |
| F4 | Restore the restart point exactly |
| Shift+F4 | Start again with a new seed |
| Browser refresh | Resume this tab's chamber and restart point |
| Room | Return to the test floor with the current setup |

Walk up to the Mystery, Battle or Shop station or click a room feature. Pickups and completed features reset on this floor. A run copy keeps its original map and normal consumption rules until you use **Room** or launch another scenario. **Presets → Test a copy of my run** takes a new copy of the untouched original.

**Player** edits run resources, HP, party, hearts and settings. Changing classmates leaves a custom deck intact. Choose **Rebuild starter deck** to apply starter changes. **Deck** edits the run deck. **Combat** edits the current hand, dice, statuses, enemy stats and next moves. Launch a fight again to deal from a changed deck. **Unlocks** controls progression. Open a new encounter to regenerate stock or offers.

Editing dice or party composition during a check rebuilds eligible dice and slot assignments without spending Luck. Existing dice retain their rolled face indices unless forced. A new seed rebuilds a fight from its opening. Use an exact retry for a saved mid-turn position.

## Ownership and extension

- The browser loads `challenge/chamber/controller.mjs` on entry. The normal save is left in place. The current setup and restart point live in `sessionStorage` under `hell-prom.chamber.v1`. The 64-step undo stack lives in memory. Named presets use `localStorage` under `hell-prom.chamber.v1.presets`. Exported JSON contains a single setup. Import checks the format and game save version before replacing the active setup.
- `scenarios.mjs` derives its launcher from the game's mystery names, room features and battle formations. Add content in those registries. Give each new physical prop a position in the test floor layout. The renderer receives positions and station descriptions from the active layout.
- Keep gameplay effects in the game. The chamber calls `step`, `openEncounter` and `beginFight`. `session.mjs` owns retry, undo and rearming. `edit.mjs` changes a draft and uses the shared dice and combat APIs. Add inspector fields in `view.mjs` and their edits in `edit.mjs`. Keep developer commands out of gameplay action lists.
- When a new kind of state can be saved, update `storage.mjs` and add a round-trip test. Run `npm test` and `node test/challenge-chamber-browser.mjs` with the repository browser harness. The browser check covers isolation, replay, export, import, physical interactions and launcher entries. These are functional checks only.
