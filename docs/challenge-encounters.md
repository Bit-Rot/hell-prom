# Challenge encounter tuning

Five ordinary fights share the default floor. Their order depends on seed and act.
Room assignments stay fixed when the player changes route. Bell Ringer remains the boss.

## Rime Lantern retest

The Challenge Lantern has 21 HP. Its first hit deals 9 and freezes the next roll's
highest die at 1. Its second hit deals 12. Both respect Block. Two Defends can
cover an opening hit and still leave a die for Strike. A quick kill can prevent
the second hit entirely.

The original three Lantern runs overstated damage against defensive play.
On `duel-4` the pilot spent all three dice on offense on turn two with two Defends
in hand. On eight additional seeds, stacking Block and using the remaining dice
to attack reduced the old 5/7 cycle's mean loss to 0.50 HP.

Codex played through the [CLI](playtest.md) with Stasi, Mirlande and Hunter,
48 HP, Act 1, no progression, unlocks or draft picks. Each fight started through
the east door and ended at the reward. The pilot chose actions individually,
including using Do-over to reroll a frozen 1, using Bump to raise Block, and
spending dice on a lethal attack when that would prevent more damage.

| Seeds (prefix `duel-`) | How actions were chosen | HP lost with 9/12 | Mean |
| --- | --- | --- | --- |
| 212, 233, 307, 339, 354, 362, 385, 417 | Replayed decisions made at 8/10 | 7, 9, 5, 6, 8, 6, 8, 4 | 6.63 |
| 432, 455, 458, 484, 501, 517, 521, 597 | Replayed decisions made at 9/11 | 11, 4, 7, 6, 11, 0, 4, 3 | 5.75 |
| 601, 624, 639, 654 | Fresh direct play at 9/12 | 3, 7, 3, 11 | 6.00 |

The 16 matched replays averaged 6.19 HP lost. The separate four-fight check is
small. Neither sample measures upgraded decks or later acts. The player can
still win without taking damage, as on `duel-517`.

Source revisions were `30ed14e` for 5/7, `d38b3ff` for 8/10, `829f2ff` for 9/11
and `e017841` for all final traces. All 20 final traces replayed successfully.
Scripted rule and browser checks are excluded.

## Original tuning sample before the Lantern retest

| Fight | Decision | Seeds (prefix `duel-`) | HP lost | Mean |
| --- | --- | --- | --- | --- |
| Blinkfang | Push damage before the 6 attack, 6 Block, +4 Strength cycle returns to an empowered bite. | 82, 88, 115 | 5, 8, 6 | 6.33 |
| Rivet Ram | Block the 13-point slam, then attack while it prepares 4 Block. | 9, 31, 52 | 2, 11, 6 | 6.33 |
| Rime Lantern | A 5-point hit freezes the next roll's highest die at 1. Spend it on utility or reroll before the 7-point hit. | 4, 13, 14 | 7, 6, 5 | 6.00 |
| Amber Darter and Slate Hewn | Remove a fragile double attacker or stop the larger 8 and 11 strikes. | 3, 40, 45 | 4, 10, 4 | 6.00 |
| Hearth Sentinel and Coal Cantor | Interrupt the singer's +2 Strength for both enemies or rush down the Sentinel, which benefits twice per turn. | 66, 133, 135 | 8, 10, 3 | 7.00 |

### Original direct play record

Codex was the sole pilot. Each sample began in Act 1 with Stasi, Mirlande and Hunter,
48 HP, default rules, zero permanent progression and no unlocks. I selected seeds for
east-door coverage, entered the fight and stopped at the reward. I chose individual
actions from the [playtest CLI](playtest.md), including when to reroll low dice,
save high rolls for Block and play Warm-up ahead of Strikes. I focused Darter first
and Sentinel first. The opposite kill orders remain unmeasured.

I reused the decisions from `1aafb39` when testing adjustments in `fcc983c` and
`c3a8539950026a9b52b59e2d6f80e9d797861a47`, choosing additional actions as needed
when Blinkfang survived longer. The table counts each seed once at the original tuning.
All 15 direct traces replayed successfully. The pilot lost 95 HP in total, or 6.33
per fight. This small tuning sample uses the starter deck. Later decks, parties,
other pilots and fresh seeds may give different results. Scripted browser and
rule checks are excluded.

To try the first pair, start a session and take the east door.

```sh
node tools/playtest.mjs play --experiment challenge --seed duel-3 --party Stasi,Mirlande,Hunter --trace out/playtest/duel-3.json --metrics out/playtest/duel-3.jsonl
```
