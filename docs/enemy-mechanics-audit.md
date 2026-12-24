# STS2 enemy mechanics audit

Reference: [STS2 v0.111.1 monster, encounter, and power data](https://github.com/ptrlrd/spire-codex/tree/c31d99db33204a97fd4ca2ff9ebf222160adb3cb/data/eng). The original Ember Odds names, encounters, visuals, and dice economy remain the basis for play. The pinned data was cross-checked with the installed v0.114.0 game for missing behavior. Later-code inferences do not establish exact v0.111.1 parity. [Mega Crit’s v0.114.0 change notes](https://store.steampowered.com/news/app/2868840/view/680768104678031363)

The audit covers all 115 Ember Odds foes, including summons, reserves, event variants, and phases. Four source rows are not independent Ember Odds foes: Byrdpip, Osty, and Pael’s Legion are allies. The base Decimillipede row is covered by its three segments.

The moves column records source move IDs for traceability. Ember Odds gives new moves and effects its own player-facing descriptions. A mapped dice or card status substitutes for one noted source effect. “No specific source mechanic matched” means the original status was kept as an Ember Odds addition. Plain damage, Block, and Strength are tuned for Ember Odds.

The audit identifies 71 status substitutions and 33 retained statuses with no specific source match. The three active kiln challenges are intentional exceptions. Twine Walker’s extra Energy cost is incompatible with dice sockets. Seventeen foes have version-evidence caveats marked in the table.

| Ember Odds foe | STS2 source | Moves and mechanics | Dice or card substitution | Exceptions and adaptations |
| --- | --- | --- | --- | --- |
| **Sludge** | `SLUDGE_SPINNER` | `OIL_SPRAY`, `SLAM`, `RAGE` · combat debuffs, Weak, Strength | — | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Gremlin** | `GREMLIN_MERC` | `GIMME`, `DOUBLE_SMASH`, `HEHE` · thievery, combat debuffs, gold theft, Weak, Strength | — | Gold theft is adapted to the Ember Odds economy. Gold is recovered by defeating the thief. |
| **Serpent** | — | Existing Ember Odds moves | — | Original Ember Odds enemy with no STS2 source. |
| **Spider Queen** | — | Existing Ember Odds moves | — | Original Ember Odds enemy with no STS2 source. |
| **The Meridian Furnace** | `AEONGLASS` | `EBB`, `EYE_LASERS`, `INCREASING_INTENSITY` · artifact, Block, escalating dice pressure, Strength | Blind replaces escalating decay cards on INCREASING_INTENSITY. | Increasing Intensity retains Strength. Its original escalating decay cards are covered by the status substitution. |
| **The Unlit Curator** | `ARCHITECT` | Existing Ember Odds moves | Cursed retained as an Ember Odds effect. | Original optional fight. The source Architect encounter row has no hostile move pattern. |
| **Flint Jackal** | `ASSASSIN_RUBY_RAIDER` | `KILLSHOT` | Ghost retained. No specific source mechanic matched. | — |
| **Slate Hewn** | `AXE_RUBY_RAIDER` | `SWING_1`, `SWING_2`, `BIG_SWING` · Block | Die Burn retained. No specific source mechanic matched. | — |
| **Rivet Ram** | `AXEBOT` | `BOOT_UP`, `ONE_TWO`, `HAMMER_UPPERCUT` · replacement reserves, combat debuffs, Block, Strength, Weak | Stunned replaces FRAIL on HAMMER_UPPERCUT. | Ember Odds links the three Temper foes after the Ram’s reserves are exhausted. |
| **Practice Kiln** | `BATTLE_FRIEND_V1` | Existing Ember Odds moves | Frozen retained as an Ember Odds effect. | Kept the active Ember Odds fight by request. The source dummy does not attack and has a three-turn deadline. |
| **Trial Kiln** | `BATTLE_FRIEND_V2` | Existing Ember Odds moves | Card Burn retained as an Ember Odds effect. | Kept the active Ember Odds fight by request. The source dummy does not attack and has a three-turn deadline. |
| **Judgment Kiln** | `BATTLE_FRIEND_V3` | Existing Ember Odds moves | Ghost retained as an Ember Odds effect. | Kept the active Ember Odds fight by request. The source dummy does not attack and has a three-turn deadline. |
| **Spindle Seed** | `BOWLBUG_EGG` | `BITE` · Block | — | The source egg uses a repeating attack and Block. Its previous transformation was removed. |
| **Amber Darter** | `BOWLBUG_NECTAR` | `THRASH`, `BUFF`, `THRASH2` · Strength | Blind retained. No specific source mechanic matched. | — |
| **Gravel Mite** | `BOWLBUG_ROCK` | `HEADBUTT`, `DIZZY` · fully blocked attack interrupt | Die Burn retained. No specific source mechanic matched. | Opening or partner behavior depends on the Ember Odds formation. |
| **Cotton Tick** | `BOWLBUG_SILK` | `THRASH`, `TOXIC_SPIT` · combat debuffs | Cursed replaces WEAK on TOXIC_SPIT. | — |
| **Ocher Knuckle** | `BRUTE_RUBY_RAIDER` | `BEAT`, `ROAR` | Stunned replaces STRENGTH on ROAR. | — |
| **Hearth Sentinel** | `BYGONE_EFFIGY` | `SLEEP`, `WAKE`, `SLEEP_MOVE_2`, `SLASHES` · card-count damage scaling | Stunned replaces STRENGTH on WAKE. | — |
| **Crown Vulture** | `BYRDONIS` | `PECK`, `SWOOP` · ritual | Blind retained. No specific source mechanic matched. | — |
| **Chalk Votary** | `CALCIFIED_CULTIST` | `INCANTATION`, `DARK_STRIKE` · ritual | Frozen retained. No specific source mechanic matched. | — |
| **The Red-Horn Warden** | `CEREMONIAL_BEAST` | `STAMP`, `PLOW`, `STUN`, `BEAST_CRY`, `STOMP`, `CRUSH` · half-HP interrupt and Strength reset, Strength | Stunned replaces RINGING on BEAST_CRY. | Break Point uses half of the Ember Odds HP pool. The source uses a fixed HP threshold. |
| **Spurjaw** | `CHOMPER` | `CLAMP`, `SCREECH` · artifact | Card Burn replaces hand-clogging cards on SCREECH. | — |
| **Tallow Slug** | `CORPSE_SLUG` | `WHIP_SLAP`, `GLOMP`, `GOOP` · ally-death Strength and interrupt, combat debuffs | Die Burn replaces FRAIL on GOOP. | — |
| **Soot Fletch** | `CROSSBOW_RUBY_RAIDER` | `FIRE`, `RELOAD` · Block | Blind retained. No specific source mechanic matched. | — |
| **Breakwater** | `CRUSHER` | `THRASH`, `ENLARGING_STRIKE`, `BUG_STING`, `ADAPT`, `GUARDED_STRIKE` · facing-based attacks, partner-death reaction, combat debuffs, Weak, Strength, Block | Frozen replaces FRAIL on BUG_STING. | — |
| **Masonry Golem** | `CUBEX_CONSTRUCT` | `CHARGE_UP`, `REPEATER_BLAST`, `REPEATER_BLAST_MOVE_2`, `EXPEL` · artifact, Strength | Stunned replaces STRENGTH on CHARGE_UP. | — |
| **Brine Votary** | `DAMP_CULTIST` | `INCANTATION`, `DARK_STRIKE` · ritual | Cursed retained. No specific source mechanic matched. | — |
| **Mortar Abbot** | `DEVOTED_SCULPTOR` | `FORBIDDEN_INCANTATION`, `SAVAGE` · ritual | Stunned retained. No specific source mechanic matched. | The base file omits the opening Ritual effect. Implemented recurring Strength from observable behavior. |
| **The Lantern Keeper** | `ENTOMANCER` | `PHEROMONE_SPIT`, `BEES`, `SPEAR` · attack-triggered debris, Strength | Cursed retained. No specific source mechanic matched. | — |
| **Hollow Carapace** | `EXOSKELETON` | `SKITTER`, `MANDIBLES`, `ENRAGE` · damage cap | Die Burn replaces STRENGTH on ENRAGE. | The hit cap applies before Block, consistent with v0.111.1 rather than the later beta change. |
| **Blinkfang** | `EYE_WITH_TEETH` | `DISTRACT` · illusion, linked ally | — | Replaced DISTRACT with a repeating cycle of 6 base damage, 6 Block and 4 Strength. |
| **Stamp Mill** | `FABRICATOR` | `FABRICATE`, `FABRICATING_STRIKE`, `DISINTEGRATE` · reinforcements | Ghost retained. No specific source mechanic matched. | — |
| **The Gilt Swindler** | `FAKE_MERCHANT_MONSTER` | `SWIPE`, `SPEW_COINS`, `THROW_RELIC`, `ENRAGE` · combat debuffs, Strength | Blind replaces FRAIL on THROW_RELIC. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Barrel Sneak** | `FAT_GREMLIN` | `SPAWNED`, `FLEE` · escape | Card Burn retained. No specific source mechanic matched. | — |
| **Copper Marshal** | `FLAIL_KNIGHT` | `WAR_CHANT`, `FLAIL`, `RAM` | Die Burn replaces STRENGTH on WAR_CHANT. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Cinder Puff** | `FLYCONID` | `VULNERABLE_SPORES`, `FRAIL_SPORES`, `SMASH` · combat debuffs, vulnerable | Ghost replaces FRAIL on FRAIL_SPORES. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Murkmantle** | `FOGMOG` | `ILLUSION`, `SWIPE`, `SWIPE_RANDOM`, `HEADBUTT` · reinforcements, Strength | Blind replaces STRENGTH on SWIPE. | Illusion summons Blinkfang when absent. The Ember Odds encounter already starts with one. |
| **Ridge Raptor** | `FOSSIL_STALKER` | `TACKLE`, `LATCH`, `LASH` · HP-loss-triggered Strength, combat debuffs | Stunned replaces FRAIL on TACKLE. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Pond Lancer** | `FROG_KNIGHT` | `FOR_THE_QUEEN`, `STRIKE_DOWN_EVIL`, `TONGUE_LASH`, `BEETLE_CHARGE` · plating, combat debuffs, Strength | Frozen replaces FRAIL on TONGUE_LASH. | — |
| **Velvet Grub** | `FUZZY_WURM_CRAWLER` | `FIRST_ACID_GOOP`, `ACID_GOOP`, `INHALE` | Card Burn replaces STRENGTH on INHALE. | — |
| **Pitch Bladder** | `GAS_BOMB` | `EXPLODE` · minion departure, linked ally, self-destruct | Die Burn retained. No specific source mechanic matched. | — |
| **The Glass Diver** | `GLOBE_HEAD` | `THUNDER_STRIKE`, `SHOCKING_SLAP`, `GALVANIC_BURST` · Power backlash, combat debuffs, Strength | Blind replaces FRAIL on SHOCKING_SLAP. | Galvanic is represented as direct damage when casting a Power. It is not a literal affliction card. |
| **Lockplate** | `GUARDBOT` | `GUARD` · Block | Frozen retained. No specific source mechanic matched. | — |
| **The Drifting Coffin** | `HAUNTED_SHIP` | `SWIPE`, `STOMP`, `HAUNT` · combat debuffs, Weak | Ghost replaces hand-clogging cards on HAUNT. | — |
| **Hookwing** | `HUNTER_KILLER` | `TENDERIZING_GOOP`, `BITE`, `PUNCTURE` | Ghost replaces TENDER on TENDERIZING_GOOP. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Rime Lantern** | `INFESTED_PRISM` | `JAB`, `RADIATE`, `WHIRLWIND`, `PULSATE` · Skill backlash, Block | Frozen retained. No specific source mechanic matched. | Tainted Skills increase damage from enemy attacks until the next player turn. |
| **Blotfish** | `INKLET` | `JAB`, `WHIRLWIND`, `PIERCING_GAZE` · slippery | Blind retained. No specific source mechanic matched. | — |
| **Hearth Pilgrim** | `KIN_FOLLOWER` | `QUICK_SLASH`, `BOOMERANG`, `POWER_DANCE` · minion departure, linked ally | Card Burn replaces STRENGTH on POWER_DANCE. | — |
| **Coal Cantor** | `KIN_PRIEST` | `ORB_OF_FRAILTY`, `ORB_OF_WEAKNESS`, `BEAM`, `RITUAL` · combat debuffs, Weak, Strength | Cursed replaces FRAIL on ORB_OF_FRAILTY. | — |
| **The Index of Ash** | `KNOWLEDGE_DEMON` | `CURSE_OF_KNOWLEDGE`, `SLAP`, `KNOWLEDGE_OVERWHELMING`, `PONDER` · temporary curse, healing | Stunned replaces STRENGTH on PONDER. | Curses enter the draw pile as combat obstructions. Source card choice and affliction attachment were not verified for v0.111.1. |
| **The Sleeping Anvil** | `LAGAVULIN_MATRIARCH` | `SLEEP`, `SLASH`, `SLASH2`, `DISEMBOWEL`, `SOUL_SIPHON` · plating, sleep and wake-up, Block, Strength and Dexterity loss | Ghost replaces STRENGTH on SOUL_SIPHON. | — |
| **Sap Puddle** | `LEAF_SLIME_M` | `CLUMP_SHOT`, `STICKY_SHOT` | Die Burn replaces slime cards on STICKY_SHOT. | — |
| **Sap Drop** | `LEAF_SLIME_S` | `TACKLE`, `GOOP` | Die Burn replaces slime cards on GOOP. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **The Choked Bellows** | `LIVING_FOG` | `ADVANCED_GAS`, `BLOAT`, `SUPER_GAS_BLAST` · reinforcements | Die Burn replaces SMOGGY on ADVANCED_GAS. | — |
| **Banner Husk** | `LIVING_SHIELD` | `SHIELD_SLAM`, `SMASH` · partner Block | Frozen replaces STRENGTH on SMASH. | Opening or partner behavior depends on the Ember Odds formation. |
| **Thread Mother** | `LOUSE_PROGENITOR` | `WEB_CANNON`, `POUNCE`, `CURL_AND_GROW` · reactive Block, combat debuffs, Block, Strength | Stunned replaces FRAIL on WEB_CANNON. | — |
| **Violet Marshal** | `MAGI_KNIGHT` | `POWER_SHIELD`, `DAMPEN`, `PREP`, `MAGIC_BOMB`, `RAM` · Block, temporary card downgrade | Cursed retained. No specific source mechanic matched. | Dampen suppresses card upgrades while the Marshal lives. Upgrades return when it falls. |
| **Iron Stoat** | `MAWLER` | `RIP_AND_TEAR`, `ROAR`, `CLAW` · combat debuffs | Card Burn replaces VULNERABLE on ROAR. | — |
| **Triphammer** | `MECHA_KNIGHT` | `CHARGE`, `FLAMETHROWER`, `WINDUP`, `HEAVY_CLEAVE` · artifact, Block, Strength | Frozen replaces burning cards on FLAMETHROWER. | — |
| **Crackle Flea** | `MYTE` | `TOXIC`, `BITE`, `SUCK` · Strength | Die Burn replaces toxic cards on TOXIC. | — |
| **Shingle Rat** | `NIBBIT` | `BUTT`, `SLICE`, `HISS` · Block | Stunned replaces STRENGTH on HISS. | Opening or partner behavior depends on the Ember Odds formation. |
| **Alarm Reed** | `NOISEBOT` | `NOISE` | Blind replaces hand-clogging cards on NOISE. | — |
| **Spool Hornet** | `OVICOPTER` | `LAY_EGGS`, `SMASH`, `TENDERIZER`, `NUTRITIONAL_PASTE` · reinforcements, combat debuffs, minion departure, Strength | Blind replaces VULNERABLE on TENDERIZER. | — |
| **Sable Arbiter** | `OWL_MAGISTRATE` | `MAGISTRATE_SCRUTINY`, `PECK_ASSAULT`, `JUDICIAL_FLIGHT`, `VERDICT` · combat debuffs, soar, landing | Cursed replaces VULNERABLE on VERDICT. | Soaring reduces attack damage until Verdict. |
| **Veil Moth** | `PARAFRIGHT` | `SLAM` · illusion, linked ally | Ghost retained. No specific source mechanic matched. | — |
| **Chapel Briar** | `PHANTASMAL_GARDENER` | `BITE`, `LASH`, `FLAIL`, `ENLARGE` · skittish | Ghost replaces STRENGTH on ENLARGE. | — |
| **Latch Toad** | `PHROG_PARASITE` | `INFECT`, `LASH` · death summon | Cursed replaces infection cards on INFECT. | — |
| **Bell Ringer** | `PUNCH_CONSTRUCT` | `READY`, `STRONG_PUNCH`, `FAST_PUNCH` · artifact, combat debuffs, Block | Stunned replaces FRAIL on FAST_PUNCH. | — |
| **The Cinder Regent** | `QUEEN` | `PUPPET_STRINGS`, `YOU_ARE_MINE`, `BURN_BRIGHT_FOR_ME`, `OFF_WITH_YOUR_HEAD`, `EXECUTION`, `ENRAGE` · combat debuffs, bound, vulnerable, Weak, ally Strength, Block, Strength | Card Burn replaces FRAIL on YOU_ARE_MINE. | — |
| **Squall Engine** | `ROCKET` | `TARGETING_RETICLE`, `PRECISION_BEAM`, `CHARGE_UP`, `LASER`, `RECHARGE` · facing-based attacks, partner-death reaction | Blind replaces STRENGTH on CHARGE_UP. | — |
| **Razor Parchment** | `SCROLL_OF_BITING` | `CHOMP`, `CHEW`, `MORE_TEETH` · maximum-HP loss | Ghost replaces STRENGTH on MORE_TEETH. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Dock Rat** | `SEAPUNK` | `SEA_KICK`, `SPINNING_KICK`, `BUBBLE_BURP` · Block | Blind replaces STRENGTH on BUBBLE_BURP. | Opening or partner behavior depends on the Ember Odds formation. |
| **Iron Mussel** | `SEWER_CLAM` | `PRESSURIZE`, `JET` | Frozen replaces STRENGTH on PRESSURIZE. | — |
| **Pinchback** | `SHRINKER_BEETLE` | `SHRINKER`, `CHOMP`, `STOMP` · attack damage reduction | Stunned retained. No specific source mechanic matched. | Shrink reduces damage from the player’s attacks until Pinchback falls. |
| **The Shutter Nest** | `SKULKING_COLONY` | `ZOOM`, `ZOOM_MOVE_2`, `INERTIA`, `PIERCING_STABS` · per-turn HP-loss cap | Blind replaces STRENGTH on INERTIA. | — |
| **Pitch Gladiator** | `SLIMED_BERSERKER` | `VOMIT_ICHOR`, `LEECHING_HUG`, `SMOTHER`, `FURIOUS_PUMMELING` · combat debuffs, Strength, Weak | Die Burn replaces slime cards on VOMIT_ICHOR. | — |
| **Noose Creeper** | `SLITHERING_STRANGLER` | `CONSTRICT`, `THWACK`, `LASH` · Block | Stunned replaces CONSTRICT on CONSTRICT. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Loam Beetle** | `SLUMBERING_BEETLE` | `SNORE`, `ROLL_OUT` · plating, sleep and wake-up | Frozen replaces STRENGTH on ROLL_OUT. | — |
| **Bramble Gourd** | `SNAPPING_JAXFRUIT` | `ENERGY_ORB` · Strength | Card Burn retained. No specific source mechanic matched. | — |
| **Needle Sneak** | `SNEAKY_GREMLIN` | `SPAWNED`, `TACKLE` | Ghost retained. No specific source mechanic matched. | — |
| **The Gloam Eel** | `SOUL_FYSH` | `BECKON`, `DE_GAS`, `GAZE`, `FADE`, `SCREAM` · combat debuffs, temporary debris, intangible, vulnerable | Ghost replaces status cards on BECKON. | The unnamed second status attack uses a temporary obstruction when no existing status covers it. |
| **The Hollow Choir** | `SOUL_NEXUS` | `SOUL_BURN`, `MAELSTROM`, `DRAIN_LIFE` · combat debuffs, Weak | Ghost replaces VULNERABLE on DRAIN_LIFE. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Ivory Marshal** | `SPECTRAL_KNIGHT` | `HEX`, `SOUL_SLASH`, `SOUL_FLAME` · hex | Ghost retained. No specific source mechanic matched. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Thistle Toad** | `SPINY_TOAD` | `PROTRUDING_SPIKES`, `SPIKE_EXPLOSION`, `TONGUE_LASH` · thorns | Stunned retained. No specific source mechanic matched. | — |
| **Punch Pin** | `STABBOT` | `STAB` · combat debuffs | Stunned replaces FRAIL on STAB. | — |
| **The Keel Ripper** | `TERROR_EEL` | `CRASH`, `THRASH`, `STUN`, `TERROR` · half-HP interrupt, combat debuffs, stored attack bonus | Frozen replaces VULNERABLE on TERROR. | Break Point uses half of the Ember Odds HP pool. The source uses a fixed HP threshold. |
| **The Broken Crucible** | `TEST_SUBJECT` | `BITE`, `SKULL_BASH` · Skill-triggered Strength, combat debuffs | Card Burn replaces VULNERABLE on SKULL_BASH. | The other two move sets appear in Tempered Crucible and Shattered Crucible. |
| **First Temper** | `THE_ADVERSARY_MK_ONE` | `SMASH`, `BEAM`, `BARRAGE` | Frozen replaces STRENGTH on BARRAGE. | — |
| **Second Temper** | `THE_ADVERSARY_MK_TWO` | `BASH`, `FLAME_BEAM`, `BARRAGE` · artifact | Stunned replaces STRENGTH on BARRAGE. | — |
| **Final Temper** | `THE_ADVERSARY_MK_THREE` | `CRASH`, `FLAME_BEAM`, `BARRAGE` · artifact | Die Burn replaces STRENGTH on BARRAGE. | — |
| **White Ash** | `THE_FORGOTTEN` | `MIASMA`, `DREAD` · dexterity, Dexterity theft and recovery, Block | Stunned retained. No specific source mechanic matched. | — |
| **The Furnace Mouth** | `THE_INSATIABLE` | `LIQUIFY_GROUND`, `THRASH`, `THRASH_MOVE_2`, `LUNGING_BITE`, `SALIVATE` · combat deadline, Strength | Die Burn replaces debris cards on LIQUIFY_GROUND. | The sinkhole has a seven-turn combat deadline. Its debris cards are represented by the noted dice status. |
| **Black Ash** | `THE_LOST` | `DEBILITATING_SMOG`, `EYE_LASERS` · Strength theft and recovery | Blind replaces STRENGTH on DEBILITATING_SMOG. | — |
| **The Lavender Veil** | `THE_OBSCURA` | `ILLUSION`, `PIERCING_GAZE`, `SAIL`, `HARDENING_STRIKE` · reinforcements, ally Strength, Block | Cursed retained. No specific source mechanic matched. | Illusion summons Veil Moth when absent. The Ember Odds encounter already starts with one. The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **The Cinder Magpie** | `THIEVING_HOPPER` | `THIEVERY`, `NAB`, `HAT_TRICK`, `FLUTTER`, `ESCAPE` · timed escape, card theft, flutter, escape | Blind retained. No specific source mechanic matched. | Flutter defense and escape implemented. If it escapes, it keeps the stolen card, subject to the one-card deck minimum. |
| **Mud Skipper** | `TOADPOLE` | `SPIKE_SPIT`, `WHIRL`, `SPIKEN` · thorns | Frozen retained. No specific source mechanic matched. | — |
| **Wick Warden** | `TORCH_HEAD_AMALGAM` | `STRONG_TACKLE`, `TACKLE_2`, `BEAM`, `TACKLE_3`, `TACKLE_4` · minion departure, linked ally | Die Burn retained. No specific source mechanic matched. | — |
| **Iron Cocoon** | `TOUGH_EGG` | `HATCH`, `NIBBLE` · linked ally, hatching | — | Hatching changes this foe from passive to attacking. Its Ember Odds name and role art carry through the change. |
| **The Red Surveyor** | `TRACKER_RUBY_RAIDER` | `TRACK`, `HOUNDS` · combat debuffs | Cursed replaces FRAIL on TRACK. | — |
| **Clinker Mole** | `TUNNELER` | `BITE`, `BURROW`, `BELOW`, `DIZZY` · persistent Block and break interrupt, Block | Frozen retained. No specific source mechanic matched. | — |
| **Rivet Sniper** | `TURRET_OPERATOR` | `UNLOAD`, `UNLOAD_MOVE_2`, `RELOAD` | Blind replaces STRENGTH on RELOAD. | — |
| **Tar Puddle** | `TWIG_SLIME_M` | `POKEY_POUNCE`, `STICKY_SHOT` | Ghost replaces slime cards on STICKY_SHOT. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Tar Drop** | `TWIG_SLIME_S` | `TACKLE` | Ghost retained. No specific source mechanic matched. | — |
| **Splitwhisker** | `TWO_TAILED_RAT` | `SCRATCH`, `DISEASE_BITE`, `SCREECH`, `CALL_FOR_BACKUP` · combat debuffs, reinforcements | Cursed replaces FRAIL on SCREECH. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **The Drowned Advocate** | `VANTOM` | `INK_BLOT`, `INKY_LANCE`, `DISMEMBER`, `PREPARE` · slippery, Strength | Cursed replaces wound cards on DISMEMBER. | Opening or partner behavior depends on the Ember Odds formation. Slippery limits the next eight HP losses to one each. |
| **Twine Walker** | `VINE_SHAMBLER` | `GRASPING_VINES`, `SWIPE`, `CHOMP` | Ghost retained. No specific source mechanic matched. | Tangled’s additional Energy cost for attacks was omitted. |
| **The Spillway Giant** | `WATERFALL_GIANT` | `PRESSURIZE`, `STOMP`, `RAM`, `SIPHON`, `PRESSURE_GUN`, `PRESSURE_UP`, `ABOUT_TO_BLOW`, `EXPLODE` · combat debuffs, delayed death explosion, healing | Frozen replaces WEAK on STOMP. | — |
| **Thread Leech** | `WRIGGLER` | `NASTY_BITE`, `WRIGGLE`, `SPAWNED` · Strength | Card Burn replaces infection cards on WRIGGLE. | — |
| **Arc Washer** | `ZAPBOT` | `ZAP` · ritual | Die Burn retained. No specific source mechanic matched. | — |
| **Chain Tail** | `DECIMILLIPEDE_SEGMENT_BACK` | `WRITHE`, `BULK`, `CONSTRICT`, `DEAD`, `REATTACH` · segment revival, combat debuffs, Strength | Blind replaces WEAK on CONSTRICT. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Chain Head** | `DECIMILLIPEDE_SEGMENT_FRONT` | `WRITHE`, `BULK`, `CONSTRICT`, `DEAD`, `REATTACH` · segment revival, combat debuffs, Strength | Stunned replaces WEAK on CONSTRICT. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **Chain Link** | `DECIMILLIPEDE_SEGMENT_MIDDLE` | `WRITHE`, `BULK`, `CONSTRICT`, `DEAD`, `REATTACH` · segment revival, combat debuffs, Strength | Ghost replaces WEAK on CONSTRICT. | The pinned extraction omits some random-branch weights or repeat limits. Later installed data was used to cross-check the pattern; exact v0.111.1 weights are unverified where absent. |
| **The Soot Challenger** | `MYSTERIOUS_KNIGHT` | `WAR_CHANT`, `FLAIL`, `RAM` | Ghost replaces STRENGTH on WAR_CHANT. | — |
| **Tempered Crucible** | `TEST_SUBJECT` | `RESPAWN`, `MULTI_CLAW` · wounds on unblocked hits and an extra hit on each successive claw attack | Stunned retained. No specific source mechanic matched. | Ember Odds uses a separate HP pool for the intermediate respawn. |
| **Shattered Crucible** | `TEST_SUBJECT` | `RESPAWN`, `PHASE3_LACERATE`, `BIG_POUNCE`, `BURNING_GROWL` · alternating Intangible and Strength | Die Burn replaces burning cards on BURNING_GROWL. | Ember Odds uses a separate HP pool for the final respawn. |

Shared adaptations include the four-active-foe limit, existing encounter compositions and reserves, card obstructions in the fixed hand, and an Ember Odds-scale Block, Strength, damage, and reward budget. The audit excludes STS2 multiplayer, ascension modifiers, Dread, and Blitz mechanics.
