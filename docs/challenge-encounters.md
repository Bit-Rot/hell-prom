# Challenge encounter tuning

Five ordinary fights share the default floor. Their order depends on seed and act.
Room assignments stay fixed when the player changes route. Bell Ringer remains the boss.

| Fight | Decision | Seeds (prefix `duel-`) | HP lost | Mean |
| --- | --- | --- | --- | --- |
| Blinkfang | Push damage before the 6 attack, 6 Block, +4 Strength cycle returns to an empowered bite. | 82, 88, 115 | 5, 8, 6 | 6.33 |
| Rivet Ram | Block the 13-point slam, then attack while it prepares 4 Block. | 9, 31, 52 | 2, 11, 6 | 6.33 |
| Rime Lantern | A 5-point hit freezes the next roll's highest die at 1. Spend it on utility or reroll before the 7-point hit. | 4, 13, 14 | 7, 6, 5 | 6.00 |
| Amber Darter and Slate Hewn | Remove a fragile double attacker or stop the larger 8 and 11 strikes. | 3, 40, 45 | 4, 10, 4 | 6.00 |
| Hearth Sentinel and Coal Cantor | Interrupt the singer's +2 Strength for both enemies or rush down the Sentinel, which benefits twice per turn. | 66, 133, 135 | 8, 10, 3 | 7.00 |

## Direct play record

Codex was the sole pilot. Each sample began in Act 1 with Stasi, Mirlande and Hunter,
48 HP, default rules, zero permanent progression and no unlocks. I selected seeds for
east-door coverage, entered the fight and stopped at the reward. I chose individual
actions from the [playtest CLI](playtest.md), including when to reroll low dice,
save high rolls for Block and play Warm-up ahead of Strikes. I focused Darter first
and Sentinel first. The opposite kill orders remain unmeasured.

I reused the decisions from `1aafb39` when testing adjustments in `fcc983c` and
`c3a8539950026a9b52b59e2d6f80e9d797861a47`, choosing additional actions as needed
when Blinkfang survived longer. The table counts each seed once at the final tuning.
All 15 direct traces replayed successfully. The pilot lost 95 HP in total, or 6.33
per fight. This small tuning sample uses the starter deck. Later decks, parties,
other pilots and fresh seeds may give different results. Scripted browser and
rule checks are excluded.

To try the first pair, start a session and take the east door.

```sh
node tools/playtest.mjs play --experiment challenge --seed duel-3 --party Stasi,Mirlande,Hunter --trace out/playtest/duel-3.json --metrics out/playtest/duel-3.jsonl
```
