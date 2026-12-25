# Expedition playtests

[Numeric-Dice](../numeric-dice.html) · [Isometric-Inventory](../isometric-inventory.html) · [Challenge Dice](../isometric-challenge.html)

Use **Play** to open or resume a run. The default seed `first-bell` includes all seven Mysteries across Acts I–III. Each new experiment starts with all ten classmates and the traveling shop. Pick three classmates. Each floor has three Mysteries and five optional sites. At least one site is within three rooms of the entrance. Card and relationship rewards still use the original heart ranks. The former die ranks grant no bonus.

## Numeric-Dice

The four colors represent Strength, Speed, Sanity and Intelligence. Compare party totals before starting. Each point rolls a die with two copies each of 0, 1 and 2. A struck-through target exceeds the pool maximum.

At a Kiln, Incinerator, Mascot, Locker or Confession Booth, choose one check to preview its dice. Switch freely before pressing **Roll**. Only the selected pool rolls. Once the dice land, **Collect** claims a success. Spend one Luck to reroll that same check or leave and return to the saved result. At a Locker, choose between Luck and Silver. Paid Booth services need no roll. Existing saves with both pools already rolled keep their original outcomes.

Mysteries still roll all relevant pools on entry. Each pool's arrow spends one Luck to reroll that attribute.

Lost Sanity dice reduce the Sanity pool. Ordinary attribute rolls use clean numeric faces. The boss door and fallback checks at the fire and dance use the actual remaining dice with their Afflictions. Only these risk checks apply Affliction effects and can cost a die. The boss threshold starts at 12 and falls by one per explored room.

## Isometric-Inventory

Visit **Provisions** before departure. Undo a purchase with the curved arrow. Credit covers the first 30 Gold and expires at departure. Extra costs and selected collection pieces leave the bank when you start. Select a stack or an equipped trinket to see its actions. Eat Food between encounters for 4 HP. Taking a card with a Key also grants a Gem. Backing out of a card or cleansing choice preserves the cost.

Found items, Gold and purchased traveling supplies wait above your inventory. Click or tap a find to take it, or drag it to a particular slot. **Take all** (Space) fills matching stacks first and leaves anything that does not fit in the tray. Dropping on a different item swaps the two. You can also select a carried stack and choose **Swap**. The displaced stack stays available until you choose **Leave all**. Reloading preserves the tray and slot positions.

After either of the first two bosses, Return home banks carried Gold, 25 Gold per Gem, one Cinder per Heirloom and all trinkets. Continue risks them on the next floor. Final victory banks automatically. Provisions expire. A loss, restart or abandonment destroys carried goods, including equipment. Earned Fractals, Gifts, Boss Essence and relationship progress stay secured.

## Tuning, traces and metrics

Use **Tune** on each experiment. Numeric settings include each classmate's four values (one to four, totaling eight), encounter thresholds and the fallback target. Inventory settings include slots, stack sizes, prices, credit and the number of Crates with loot. The traveling shop uses the provision prices. The six default drops include one each of Food, Bandage, another provision, Gem, Heirloom and a random trinket.

Follow the [direct CLI protocol](playtest.md). Both presets default to `first-bell`. Example sessions for a fresh profile with no personal or pair cards unlocked follow.

```sh
node tools/playtest.mjs play --experiment numeric-dice --party Stasi,Mirlande,Hunter --trace out/playtest/numeric.json --metrics out/playtest/numeric.jsonl
node tools/playtest.mjs replay out/playtest/numeric.json
node tools/playtest.mjs play --experiment isometric-inventory --party Stasi,Mirlande,Hunter --trace out/playtest/inventory.json --metrics out/playtest/inventory.jsonl
node tools/playtest.mjs replay out/playtest/inventory.json
```

Choose actions from each response. At an optional Numeric-Dice site use `chooseCheck` with the listed attribute, then `roll` without a value. Use `reroll` with the attribute name, or without a value during a Sanity risk check. Inventory actions include `provision`, `undo`, `pack`, `equip`, `eat`, `goldPile`, `takeLoot`, `takeAll`, `placeLoot`, `discardLoot`, `leaveLoot`, `returnHome` and `continue`. Bag and loot indexes start at zero. Use the listed `placeLoot` value to target a display slot, for example `1:5` for the second find and sixth slot.

Browser saves use `hell-prom.experiments.<preset>.v1`. Each active save includes metrics. Returning to the lobby or restarting archives up to 20 runs under the same key with a `.metrics` suffix. Records stay local. Review the party, starting kit, offered choices, resource levels, rerolls, route, boss attempts, losses and settlement together. Compare costs and alternatives across parties and routes. Ask pilots about readability, perceived value and willingness to continue. A log alone cannot establish how difficult a decision felt.

## Functional verification

```sh
node --test test/expeditions.test.mjs test/challenge*.test.mjs
node test/expeditions-browser.mjs
```

The browser harness accepts `CHROME_BIN`, `PLAYWRIGHT_CORE`, `EXPERIMENTS_EVIDENCE` and `EXPERIMENTS_URL` as in the [Challenge guide](challenge-dice.md). Fixtures cover the 120 parties, checks, inventories, act transitions, replay, separate browser saves and responsive layouts. These fixtures do not measure player preference, difficulty or win rates.
