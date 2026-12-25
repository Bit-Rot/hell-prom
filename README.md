# Hell-Prom

A three-act dice deckbuilding roguelike. [Play on GitHub Pages](https://bit-rot.github.io/hell-prom/).

[Character personas](docs/characters/README.md)

## Run locally

Serve this directory with any static HTTP server. For example, use
`python -m http.server 8080` and open `http://localhost:8080`. Add
`?seed=ember` to the URL for a repeatable run.

The game opens on the **Main Menu**. Select **New Game** to choose 2–5 characters. You can change your selection until you press **Start Run**. Select **Continue** to resume the active run. Saves are stored in this browser and survive reloading. On first launch, Hell-Prom can copy Ember Lite progression settings. Campaign saves are separate, and existing Hell-Prom party runs can continue. Return to the main menu from the in-run menu or combat rewards. **Abandon Run** clears the active run after confirmation. **Achievements** is currently empty.

## Exploration experiments

[Challenge Dice](isometric-challenge.html) combines isometric exploration, Sanity checks and card battles. See the [Challenge guide](docs/challenge-dice.md) for controls and save migration.

[Numeric-Dice](numeric-dice.html) and [Isometric-Inventory](isometric-inventory.html) start with the full roster and traveling shop. Both use the same default school layout and have independent saves. See the [playtest guide](docs/expeditions.md).

Choose **Experiments** from the main menu to play a school wing with adjustable traversal, scouting, and boss rules. The [experiment guide](docs/experiments.md) describes the presets and the direct CLI workflow.

## Dialogue

The full party opens with a roll call. Smaller parties get a short narrated opening.
The campsite catalogue includes three conversations for each character pair.
Each visit plays the highest-priority scene whose party and tag conditions
match. The existing pair conversations each play once per run. Before a fight, up to two
randomly chosen party members comment on the enemies they see.
Bosses open with up to two longer remarks. Use **Continue** to finish the
current line or advance. Open [Game Data Studio](https://bit-rot.github.io/hell-prom/editor.html)
to edit game data, preview dialogue, and publish to GitHub Pages. See the
[Studio guide](docs/game-data-studio.md) and [dialogue guide](docs/dialogue.md).

## Campaign

- Choose from Ryan (Block), Talia (Countdown), Stasi (Strength), Mirlande (Sixes), and Hunter (Rerolls) to start. They share one deck, health bar, and set of dice. The opening deck has three Strikes, three Defends, and one starter from each selected character.
- Rewards and shops use the party's combined card pool.
- Strike deals damage and Defend grants Block equal to the die spent. Each upgrade adds 2 to that effect.
- The party has 48 base HP. Explore any unvisited passable hex bordering explored territory. One radius-six board holds 64 normal fights, 28 events, 12 elites, 10 campfires, six shops, and six impassable mountains. Fight and event types appear as you reach them. Services, elites, mountains, and treasure are visible from afar.
- Treasure appears on turns 5, 21, and 37, three to five traversable steps from explored territory. Each wave offers a common relic 80%, 70%, or 60% of the time, respectively. The other rolls favor uncommon relics, with another rarity available when a tier is exhausted.
- Bosses take turns 16, 32, and 48. Entering a boss fight clears unclaimed treasure and keeps your map position. The first two victories heal you fully and offer a rare card from three choices. The final boss ends the campaign.
- The first four normal fights per act use the easy bag. Subsequent normal fights use the hard bag. Elites and event fights leave that count alone. See the [encounter design brief](docs/eldritch-design.md).
- The Flooded Parish, Archive of Impossible Witnesses, and Shore of the Absent Moon each have their own encounter pools. The [Eldritch catalogue](docs/eldritch-encounters.md) describes the original roster, including bosses, support units, and optional event fights.
- Each new foe uses its authored HP and attack values. Its intent reflects current buffs and debuffs, including the temporary Strength some enemies gain when you reroll.

## Rewards and shops

- Combat awards XP automatically. Resolve each earned level-up's three-card offer before continuing. The first two bosses also offer a separate rare card pick. The card picker has a **Show upgrades** checkbox for previewing each card’s upgrade. **Continue** returns to the map and leaves behind unclaimed optional rewards.
- Start with 99 gold. Normal victories offer 10–20 gold. Elite victories offer 25–35 gold and an unowned relic while supplies last. Level-up cards use the rarity odds of the fight that earned them. Common, uncommon, and rare weights start at 60/37/3 for normal fights and 50/40/10 for elites, before the rare offset. Levels earned at a boss use normal fight odds.
- Shops stock five distinct party cards, one at half price, and up to three unowned relics. Card bases are 50/75/150 gold with ±5% variance. Relic bases are 175/225/275 gold with ±15% variance. Elite and shop relics use common/uncommon/rare odds of 55/30/15 before stock fallback. Deck removal costs 75 gold plus 25 per previous paid removal, once per shop. Cancelling costs no gold.
- Campfires offer one card upgrade or healing for 30% of maximum HP, rounded down before relic bonuses. Toggle **Show upgrades** in the upgrade picker to preview the changes. The relic panel describes acquired relics.

## Progression

| Act | Normal or event fight | Elite | Boss |
|---|---:|---:|---:|
| I | 40 XP | 65 XP | 105 XP |
| II | 60 XP | 90 XP | 155 XP |
| III | 80 XP | 115 XP | 0 XP |

Level 20 requires 2,079 cumulative XP. Visiting roughly eight normal fights and 1.5 elites per act gives about 2,105 XP by the final boss, including the first two boss victories. Actual routes vary with the map and the rooms explored.

The main menu's **Progression** screen lets you freely set starting Growth, Skip, Reroll, and Banish charges, extra max HP, extra hand slots, healing after victories, and combat gold gain. Turn on **Infinite Skips** to skip any number of level-up drafts without spending charges. Each skip still grants XP. The browser saves these settings for new runs. Bonuses default to zero and Infinite Skips starts off. Card unlocks default to off. Each character and pair has its own unlock checkboxes with card previews. The selected unlocks are saved with each new run, and a pair's unlocks apply when both characters are in the party. Progression is locked while a run is active.

Growth increases combat XP. Skip spends one charge for 20% of the current bar's full XP cost, Banish spends one charge to end the offer and exclude a selected card from future level-ups, and card Reroll spends one charge for a new offer. Luck improves uncommon and rare odds on level-up offers.

Additional Max HP raises both starting and maximum HP. Combat starts with four hand slots. Each Additional Hand Slots rank adds one, up to six total. Victory healing caps at max HP. Gold Gain scales combat spoils, including Tally Bead, and leaves the starting 99 gold unchanged.

## Gameplay tags

Gameplay code reads and writes tags through `game.tags`. Use
`addRunTag(tag)` and `removeRunTag(tag)` for state that lasts one run.
`grantPermanentTag(tag)` records progression across runs. A run query
(`hasRunTag(tag)`) checks both scopes, while `hasPermanentTag(tag)` checks
only the progression profile. Tags match the entire case-sensitive string.
Browser saves persist tags after the gameplay action that granted them. Each selected
character contributes their [trait](docs/characters/README.md) as a run tag when
a new run starts. Open **Tag Viewer** from the game menu to see permanent tags
and, during play, the tags saved in the current run.

## Card Gallery

Open **Card Gallery** from the game menu to browse a character's starter, base cards,
and solo and pair unlocks. Each unlock shows its current status. Use **Show upgrades**
to preview upgraded rules and sockets.

## Battle controls

These controls are for human play. Agents use the [direct CLI](docs/playtest.md).

**Auto turn** plays the rest of your current turn and resolves the enemy response. **Auto battle** resolves the fight immediately. **Win fight** ends it in a victory. You still choose which rewards to claim. If the AI reaches its safety limit, control returns to you.

The AI compares short sequences of legal plays. It checks for a finishing combination before committing dice to Block, weighs the enemy’s next move, and saves restricted dice for cards that need them. Planning uses simulated rolls for hidden outcomes.

## Combat statuses

Enemy intents show attack damage, hit count, and Block amounts. Icons identify buffs,
debuffs, and whether an upcoming status affects cards or dice. Enemies with
**Strength on Reroll** gain 2 Strength per die you reroll. **Lose Strength** tracks
how much Strength they lose after their turn. Active effects show their details on
the affected unit, card, or die.

Enemy status intents apply on the next player turn. **Cursed** can fizzle a cast, **Card Burn** costs 2 HP on play, and **Stunned** takes a die to unlock. **Frozen** turns the highest rolled dice into visible ones. **Blind** hides pips and spends the die and card immediately when the socket rule fails. **Die Burn** deals 2 damage when committed, which Block can absorb. **Ghost** gives that card copy Exhaust for the rest of combat, including after a reshuffle. Rerolls clear Frozen and retain other die statuses.

Select or drag a loose die to commit it to a socket. Committed dice stay in the card through End Turn. Only loose dice can be rerolled. Countdown progress applies immediately, and the final die can overspend. A Stackable socket accepts any number of dice of the shown face. Open **Statuses** in combat for the descriptions.

## Edit enemies and encounters

[content/enemies.json](content/enemies.json) is the editable enemy and encounter source. Its `enemies` list holds combat rules, and its `encounters` list places
enemies in formations. Each encounter specifies an `act`, a `tier`, and an
ordered list of enemy IDs. Each act needs at least one easy, hard, elite, and boss
encounter. Event encounters are optional. Keep an ID when renaming an enemy, an
encounter, or a move. An enemy’s portrait lives at `assets/<enemy-id>.webp`.

| Field | How it works |
| --- | --- |
| `hp` | Inclusive minimum and maximum HP, written as `[min, max]`. |
| `moves` | The enemy cycles through these in order. In Studio, drag a move’s grip or focus it and use the Up and Down arrow keys. Select its title to edit it. |
| `effects` | Each move has a list of effects. Use the **+** below the move’s effects in Studio and choose a category. See the examples below. |
| `startingEffects` | Effects the enemy has when it enters battle. Use **+**, choose **Buff** or **Debuff**, then set the effect and stacks. For example, `{"type":"buff","id":"strength","stacks":2}` starts the enemy with 2 Strength. `{"type":"debuff","id":"weak","stacks":1}` starts it with 1 Weak. |
| `when` | Optional encounter tag conditions. Every condition must pass. Choose run or permanent tag presence or absence, such as `[{"runTag":"bell-rung"}]`. |
| `grantRunTags` | Run tags granted immediately on encounter victory, such as `["bell-rung"]`. |
| `minion` | The **Minion** checkbox marks a formation enemy that leaves when the last non-minion enemy is defeated. Summoned minions leave when their summoner is defeated. |
| `notes` | Optional text for the person editing the file. |

| Effect | Example |
| --- | --- |
| Damage | `{"type":"damage","amount":5,"hits":2}` deals 5 damage per hit. Omit `hits` for one hit. |
| Block | `{"type":"block","amount":4,"target":"allies"}` gives all other enemies Block. The default target is self. |
| Buff | `{"type":"buff","id":"strength","amount":2}` grants Strength. Strength can also target allies. |
| Debuff | `{"type":"debuff","id":"weak","amount":1}` applies Weak to the player. Frail and Vulnerable are also debuffs. |
| Card or dice status | `{"type":"cardStatus","id":"stunned","count":1}` and `{"type":"diceStatus","id":"frozen","count":2}` apply on the next player turn. |
| Heal | `{"type":"heal","amount":3}` restores up to 3 HP. |
| Obstruction | `{"type":"obstruction","id":"debris","count":1}` adds Debris to the player’s draw pile. |
| Land | `{"type":"land"}` removes Soaring. |
| Summon | `{"type":"summon","enemy":"parish-nailchorus","count":2}` summons up to two Nail Choruses, depending on open enemy slots. |

Run the game data build after editing. It validates IDs, rules, references,
and portraits before writing the game modules.

```sh
npm run build:data
npm run check:data
```

To preview a specific fight, create a JSON fixture containing
`{"encounter":"parish-plumb-line"}` and pass its path to the direct CLI.

```sh
node tools/playtest.mjs play --seed enemy-preview --fixture path/to/fixture.json
```

## Validate

The [direct playtesting CLI](docs/playtest.md) supports interactive campaigns,
single-fight fixtures, telemetry, and replay through Chromium. Agents choose
each action. Hell-Prom balance evaluation defaults to zero permanent bonuses
and card unlocks off.

Run `npm ci` and `npm test` for rules, dialogue, encounters, relics, and the CLI.
The browser checks in `test/browser.mjs` and `test/dialogue-browser.mjs` use Node 18 or newer, `playwright-core@1.56.1`,
and a local Chromium installation referenced by `CHROME_BIN`. Each starts its own
server. Set `PLAYWRIGHT_CORE` to the absolute module path if needed. Set
`EMBER_ODDS_EVIDENCE` to an existing directory to retain screenshots from the existing browser suite. Use
`DIALOGUE_EVIDENCE` for dialogue screenshots and `STUDIO_EVIDENCE` for the
cross-section Studio check in `test/studio-browser.mjs`.

## References

- [Reedmark Five campaign map](https://github.com/Bit-Rot/reedmark-five/blob/d4bd48b3e378d682bbe0572449e209067c7ee78d/src/campaign-map.ts)
- [Reedmark Five map visuals](https://github.com/Bit-Rot/reedmark-five/blob/d4bd48b3e378d682bbe0572449e209067c7ee78d/src/campaign.css)
- [Spire Codex merchant pricing](https://spire-codex.com/merchant)
- [Versioned relic data](https://github.com/ptrlrd/spire-codex/blob/c31d99db33204a97fd4ca2ff9ebf222160adb3cb/data/eng/relics.json)
- [Mega Crit’s Blitz announcement](https://steamcommunity.com/games/2868840/announcements/detail/708914333639245838)
- [Spire Codex card rarity reference](https://spire-codex.com/mechanics/card-rarity)
- [Terry Cavanagh’s Jester design diary](https://distractionware.com/blog/2019/02/design-diary-the-jester/)
- [Dicey Dungeons equipment reference](https://wiki.diceydungeons.com/doku.php?id=equipment)
