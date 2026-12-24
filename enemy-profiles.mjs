// Ember Odds combat profiles audited against STS2 v0.111.1. See docs/enemy-mechanics-audit.md.
export const enemyProfiles = {
  "sludge": {
    "source":"SLUDGE_SPINNER","open":"OIL_SPRAY","branches":{"RAND":[["OIL_SPRAY",1,1],["SLAM",1,1],["RAGE",1,1]]},
    moves:[
      {"id":"OIL_SPRAY","damage":4,"weak":1,"next":"RAND"},
      {"id":"SLAM","damage":6,"next":"RAND"},
      {"id":"RAGE","damage":3,"strength":1,"next":"RAND"},
    ],
  },
  "gremlin": {
    "source":"GREMLIN_MERC","open":"GIMME","effects":{"thievery":1},
    moves:[
      {"id":"GIMME","damage":3,"times":2,"effects":[["stealGold",3]],"next":"DOUBLE_SMASH"},
      {"id":"DOUBLE_SMASH","damage":3,"times":2,"weak":2,"effects":[["stealGold",3]],"next":"HEHE"},
      {"id":"HEHE","damage":4,"strength":1,"effects":[["stealGold",3]],"next":"GIMME"},
    ],
  },
  "meridian-furnace": {
    "source":"AEONGLASS","open":"EBB","effects":{"artifact":3},
    moves:[
      {"id":"EBB","damage":10,"block":11,"next":"EYE_LASERS"},
      {"id":"EYE_LASERS","damage":5,"times":2,"next":"INCREASING_INTENSITY"},
      {"id":"INCREASING_INTENSITY","strength":1,"effects":[["intensify",0]],"status":{"id":"blind","count":2},"next":"EBB"},
    ],
  },
  "flint-jackal": {
    "source":"ASSASSIN_RUBY_RAIDER","open":"KILLSHOT",
    moves:[
      {"id":"KILLSHOT","damage":5,"status":{"id":"ghost","count":1}},
    ],
  },
  "slate-hewn": {
    "source":"AXE_RUBY_RAIDER","open":"SWING_1",
    moves:[
      {"id":"SWING_1","damage":2,"block":2,"status":{"id":"dieBurn","count":1},"next":"SWING_2"},
      {"id":"SWING_2","damage":2,"block":2,"next":"BIG_SWING"},
      {"id":"BIG_SWING","damage":4,"next":"SWING_1"},
    ],
  },
  "rivet-ram": {
    "source":"AXEBOT","open":"BOOT_UP","effects":{"stock":2},
    moves:[
      {"id":"BOOT_UP","block":3,"strength":1,"next":"HAMMER_UPPERCUT"},
      {"id":"ONE_TWO","damage":3,"times":2,"next":"HAMMER_UPPERCUT"},
      {"id":"HAMMER_UPPERCUT","damage":4,"weak":2,"status":{"id":"stunned","count":3},"next":"ONE_TWO"},
    ],
  },
  "spindle-seed": {
    "source":"BOWLBUG_EGG","open":"BITE",
    moves:[
      {"id":"BITE","damage":2,"block":2},
    ],
  },
  "amber-darter": {
    "source":"BOWLBUG_NECTAR","open":"THRASH",
    moves:[
      {"id":"THRASH","damage":2,"next":"BUFF"},
      {"id":"BUFF","strength":2,"status":{"id":"blind","count":1},"next":"THRASH2"},
      {"id":"THRASH2","damage":2},
    ],
  },
  "gravel-mite": {
    "source":"BOWLBUG_ROCK","open":"HEADBUTT","effects":{"imbalance":1},
    moves:[
      {"id":"HEADBUTT","damage":5,"status":{"id":"dieBurn","count":1}},
      {"id":"DIZZY","wait":"Prepare","next":"HEADBUTT"},
    ],
  },
  "cotton-tick": {
    "source":"BOWLBUG_SILK","open":"TOXIC_SPIT",
    moves:[
      {"id":"THRASH","damage":2,"times":2,"next":"TOXIC_SPIT"},
      {"id":"TOXIC_SPIT","status":{"id":"cursed","count":3},"next":"THRASH"},
    ],
  },
  "ocher-knuckle": {
    "source":"BRUTE_RUBY_RAIDER","open":"BEAT",
    moves:[
      {"id":"BEAT","damage":5,"next":"ROAR"},
      {"id":"ROAR","status":{"id":"stunned","count":3},"next":"BEAT"},
    ],
  },
  "hearth-sentinel": {
    "source":"BYGONE_EFFIGY","open":"SLEEP","effects":{"slow":1},
    moves:[
      {"id":"SLEEP","wait":"Asleep","next":"WAKE"},
      {"id":"WAKE","status":{"id":"stunned","count":3},"next":"SLASHES"},
      {"id":"SLEEP_MOVE_2","wait":"Asleep","next":"SLASHES"},
      {"id":"SLASHES","damage":6},
    ],
  },
  "crown-vulture": {
    "source":"BYRDONIS","open":"SWOOP","effects":{"ritual":1},
    moves:[
      {"id":"PECK","damage":1,"times":3,"status":{"id":"blind","count":1},"next":"SWOOP"},
      {"id":"SWOOP","damage":7,"next":"PECK"},
    ],
  },
  "chalk-votary": {
    "source":"CALCIFIED_CULTIST","open":"INCANTATION",
    moves:[
      {"id":"INCANTATION","effects":[["ritual",1]],"status":{"id":"frozen","count":1},"next":"DARK_STRIKE"},
      {"id":"DARK_STRIKE","damage":3},
    ],
  },
  "red-horn-warden": {
    "source":"CEREMONIAL_BEAST","open":"STAMP",
    moves:[
      {"id":"STAMP","effects":[["plow",1]],"next":"PLOW"},
      {"id":"PLOW","damage":11,"strength":1},
      {"id":"STUN","wait":"Prepare","next":"BEAST_CRY"},
      {"id":"BEAST_CRY","status":{"id":"stunned","count":3},"next":"STOMP"},
      {"id":"STOMP","damage":9,"next":"CRUSH"},
      {"id":"CRUSH","damage":11,"strength":1,"next":"BEAST_CRY"},
    ],
  },
  "spurjaw": {
    "source":"CHOMPER","open":["CLAMP","SCREECH"],"effects":{"artifact":2},
    moves:[
      {"id":"CLAMP","damage":4,"times":2,"next":"SCREECH"},
      {"id":"SCREECH","status":{"id":"cardBurn","count":3},"next":"CLAMP"},
    ],
  },
  "tallow-slug": {
    "source":"CORPSE_SLUG","open":["WHIP_SLAP","GOOP"],"effects":{"ravenous":1},"branches":{"RAND":[["WHIP_SLAP",1,1],["GLOMP",1,1],["GOOP",1,1]]},
    moves:[
      {"id":"WHIP_SLAP","damage":1,"times":2,"next":"RAND"},
      {"id":"GLOMP","damage":3,"next":"RAND"},
      {"id":"GOOP","status":{"id":"dieBurn","count":1},"next":"RAND"},
    ],
  },
  "soot-fletch": {
    "source":"CROSSBOW_RUBY_RAIDER","open":"RELOAD",
    moves:[
      {"id":"FIRE","damage":5,"next":"RELOAD"},
      {"id":"RELOAD","block":1,"status":{"id":"blind","count":1},"next":"FIRE"},
    ],
  },
  "breakwater": {
    "source":"CRUSHER","open":"THRASH","effects":{"flank":1,"crabRage":1},
    moves:[
      {"id":"THRASH","damage":8,"next":"ENLARGING_STRIKE"},
      {"id":"ENLARGING_STRIKE","damage":3,"next":"BUG_STING"},
      {"id":"BUG_STING","damage":4,"times":2,"weak":2,"status":{"id":"frozen","count":2},"next":"ADAPT"},
      {"id":"ADAPT","strength":1,"next":"GUARDED_STRIKE"},
      {"id":"GUARDED_STRIKE","damage":8,"block":6,"next":"THRASH"},
    ],
  },
  "masonry-golem": {
    "source":"CUBEX_CONSTRUCT","open":"CHARGE_UP","effects":{"artifact":1},
    moves:[
      {"id":"CHARGE_UP","status":{"id":"stunned","count":3},"next":"REPEATER_BLAST"},
      {"id":"REPEATER_BLAST","damage":4,"strength":1,"next":"REPEATER_BLAST_MOVE_2"},
      {"id":"REPEATER_BLAST_MOVE_2","damage":4,"strength":1,"next":"EXPEL"},
      {"id":"EXPEL","damage":3,"times":2,"next":"REPEATER_BLAST"},
    ],
  },
  "brine-votary": {
    "source":"DAMP_CULTIST","open":"INCANTATION",
    moves:[
      {"id":"INCANTATION","effects":[["ritual",1]],"status":{"id":"cursed","count":3},"next":"DARK_STRIKE"},
      {"id":"DARK_STRIKE","damage":1},
    ],
  },
  "mortar-abbot": {
    "source":"DEVOTED_SCULPTOR","open":"FORBIDDEN_INCANTATION",
    moves:[
      {"id":"FORBIDDEN_INCANTATION","effects":[["ritual",1]],"status":{"id":"stunned","count":3},"next":"SAVAGE"},
      {"id":"SAVAGE","damage":5},
    ],
  },
  "lantern-keeper": {
    "source":"ENTOMANCER","open":"BEES","effects":{"hive":1},
    moves:[
      {"id":"PHEROMONE_SPIT","strength":1,"effects":[["hive",1]],"status":{"id":"cursed","count":3},"next":"BEES"},
      {"id":"BEES","damage":1,"times":7,"next":"SPEAR"},
      {"id":"SPEAR","damage":5,"next":"PHEROMONE_SPIT"},
    ],
  },
  "hollow-carapace": {
    "source":"EXOSKELETON","open":["SKITTER","MANDIBLES","ENRAGE","RAND"],"effects":{"capHit":9},"branches":{"RAND":[["SKITTER",1,1],["MANDIBLES",1,1]]},
    moves:[
      {"id":"SKITTER","damage":1,"times":3,"next":"RAND"},
      {"id":"MANDIBLES","damage":5,"next":"ENRAGE"},
      {"id":"ENRAGE","status":{"id":"dieBurn","count":1},"next":"RAND"},
    ],
  },
  "blinkfang": {
    "source":"EYE_WITH_TEETH","open":"BITE","effects":{"illusion":1},"summoner":"murkmantle","unscaledAttack":true,
    moves:[
      {"id":"BITE","damage":6,"next":"GUARD"},
      {"id":"GUARD","block":6,"next":"ENRAGE"},
      {"id":"ENRAGE","strength":4,"next":"BITE"},
    ],
  },
  "stamp-mill": {
    "source":"FABRICATOR","open":"fabricateBranch","branches":{"fabricateBranch":{"if":"room:3","then":"RAND","else":"DISINTEGRATE"},"RAND":[["FABRICATE",1],["FABRICATING_STRIKE",1]]},
    moves:[
      {"id":"FABRICATE","status":{"id":"ghost","count":1},"summon":["lockplate","punch-pin","arc-washer","alarm-reed"],"repeatSummon":true,"next":"fabricateBranch"},
      {"id":"FABRICATING_STRIKE","damage":5,"summon":["lockplate","punch-pin","arc-washer","alarm-reed"],"repeatSummon":true,"next":"fabricateBranch"},
      {"id":"DISINTEGRATE","damage":3,"next":"fabricateBranch"},
    ],
  },
  "gilt-swindler": {
    "source":"FAKE_MERCHANT_MONSTER","open":"SWIPE","branches":{"RAND_MOVE":[["SWIPE",1,1],["SPEW_COINS",1,1],["THROW_RELIC",1,1],["ENRAGE",3,1]],"RAND_ATTACK_MOVE":[["SWIPE",1,1],["SPEW_COINS",1,1],["THROW_RELIC",1,1]]},
    moves:[
      {"id":"SWIPE","damage":3,"next":"RAND_MOVE"},
      {"id":"SPEW_COINS","damage":1,"times":8,"next":"RAND_MOVE"},
      {"id":"THROW_RELIC","damage":2,"status":{"id":"blind","count":1},"next":"RAND_ATTACK_MOVE"},
      {"id":"ENRAGE","strength":1,"next":"RAND_MOVE"},
    ],
  },
  "barrel-sneak": {
    "source":"FAT_GREMLIN","open":"SPAWNED",
    moves:[
      {"id":"SPAWNED","status":{"id":"cardBurn","count":3},"next":"FLEE"},
      {"id":"FLEE","effects":[["escape"]]},
    ],
  },
  "copper-marshal": {
    "source":"FLAIL_KNIGHT","open":"RAM","branches":{"RAND":[["WAR_CHANT",1,1],["FLAIL",1,2],["RAM",1,2]]},
    moves:[
      {"id":"WAR_CHANT","status":{"id":"dieBurn","count":1},"next":"RAND"},
      {"id":"FLAIL","damage":3,"times":2,"next":"RAND"},
      {"id":"RAM","damage":5,"next":"RAND"},
    ],
  },
  "cinder-puff": {
    "source":"FLYCONID","open":"INITIAL","branches":{"RAND":[["VULNERABLE_SPORES",3,1],["FRAIL_SPORES",2,1],["SMASH",1,1]],"INITIAL":[["FRAIL_SPORES",2,1],["SMASH",1,1]]},
    moves:[
      {"id":"VULNERABLE_SPORES","damage":3,"effects":[["vulnerable",2]],"next":"RAND"},
      {"id":"FRAIL_SPORES","damage":3,"status":{"id":"ghost","count":1},"next":"RAND"},
      {"id":"SMASH","damage":4,"next":"RAND"},
    ],
  },
  "murkmantle": {
    "source":"FOGMOG","open":"ILLUSION","branches":{"BRANCH":[["SWIPE_RANDOM",0.4,1],["HEADBUTT",0.6,1]]},
    moves:[
      {"id":"ILLUSION","summon":["blinkfang"],"next":"SWIPE"},
      {"id":"SWIPE","damage":3,"status":{"id":"blind","count":1},"next":"BRANCH"},
      {"id":"SWIPE_RANDOM","damage":3,"strength":1,"next":"HEADBUTT"},
      {"id":"HEADBUTT","damage":5,"next":"SWIPE"},
    ],
  },
  "ridge-raptor": {
    "source":"FOSSIL_STALKER","open":"LATCH","effects":{"suck":1},"branches":{"RAND":[["LATCH",1,2],["TACKLE",1,2],["LASH",1,2]]},
    moves:[
      {"id":"TACKLE","damage":4,"status":{"id":"stunned","count":3},"next":"RAND"},
      {"id":"LATCH","damage":5,"next":"RAND"},
      {"id":"LASH","damage":1,"times":2,"next":"RAND"},
    ],
  },
  "pond-lancer": {
    "source":"FROG_KNIGHT","open":"TONGUE_LASH","effects":{"plating":4},"branches":{"HALF_HEALTH":{"if":"underHalf:BEETLE_CHARGE","then":"BEETLE_CHARGE","else":"TONGUE_LASH"}},
    moves:[
      {"id":"FOR_THE_QUEEN","strength":2,"next":"HALF_HEALTH"},
      {"id":"STRIKE_DOWN_EVIL","damage":3,"next":"FOR_THE_QUEEN"},
      {"id":"TONGUE_LASH","damage":2,"status":{"id":"frozen","count":1},"next":"STRIKE_DOWN_EVIL"},
      {"id":"BEETLE_CHARGE","damage":6,"next":"TONGUE_LASH"},
    ],
  },
  "velvet-grub": {
    "source":"FUZZY_WURM_CRAWLER","open":"FIRST_ACID_GOOP",
    moves:[
      {"id":"FIRST_ACID_GOOP","damage":3,"next":"INHALE"},
      {"id":"ACID_GOOP","damage":3,"next":"FIRST_ACID_GOOP"},
      {"id":"INHALE","status":{"id":"cardBurn","count":3},"next":"ACID_GOOP"},
    ],
  },
  "pitch-bladder": {
    "source":"GAS_BOMB","open":"EXPLODE","effects":{"minion":1},
    moves:[
      {"id":"EXPLODE","damage":5,"effects":[["detonate"]],"status":{"id":"dieBurn","count":1}},
    ],
  },
  "glass-diver": {
    "source":"GLOBE_HEAD","open":"SHOCKING_SLAP","effects":{"galvanic":1},
    moves:[
      {"id":"THUNDER_STRIKE","damage":2,"times":3,"next":"GALVANIC_BURST"},
      {"id":"SHOCKING_SLAP","damage":5,"status":{"id":"blind","count":1},"next":"THUNDER_STRIKE"},
      {"id":"GALVANIC_BURST","damage":6,"strength":1,"next":"SHOCKING_SLAP"},
    ],
  },
  "lockplate": {
    "source":"GUARDBOT","open":"GUARD",
    moves:[
      {"id":"GUARD","block":5,"status":{"id":"frozen","count":1}},
    ],
  },
  "drifting-coffin": {
    "source":"HAUNTED_SHIP","open":"HAUNT",
    moves:[
      {"id":"SWIPE","damage":6,"next":"STOMP"},
      {"id":"STOMP","damage":2,"times":3,"next":"SWIPE"},
      {"id":"HAUNT","weak":3,"status":{"id":"ghost","count":1},"next":"SWIPE"},
    ],
  },
  "hookwing": {
    "source":"HUNTER_KILLER","open":"TENDERIZING_GOOP","branches":{"RAND":[["BITE",1,1],["PUNCTURE",1,2]]},
    moves:[
      {"id":"TENDERIZING_GOOP","status":{"id":"ghost","count":1},"next":"RAND"},
      {"id":"BITE","damage":6,"next":"RAND"},
      {"id":"PUNCTURE","damage":2,"times":3,"next":"RAND"},
    ],
  },
  "rime-lantern": {
    "source":"INFESTED_PRISM","open":"JAB","effects":{"vital":1},
    moves:[
      {"id":"JAB","damage":5,"status":{"id":"frozen","count":1},"next":"RADIATE"},
      {"id":"RADIATE","damage":4,"block":4,"next":"WHIRLWIND"},
      {"id":"WHIRLWIND","damage":2,"times":3,"next":"PULSATE"},
      {"id":"PULSATE","damage":3,"block":6,"effects":[["vital",1]],"next":"JAB"},
    ],
  },
  "blotfish": {
    "source":"INKLET","open":["WHIRLWIND","INIT_RAND","INIT_RAND"],"effects":{"slippery":1},"branches":{"INIT_RAND":[["JAB",1,2],["WHIRLWIND",1,1]],"RAND":[["PIERCING_GAZE",1,1],["WHIRLWIND",1,1]]},
    moves:[
      {"id":"JAB","damage":1,"status":{"id":"blind","count":1},"next":"RAND"},
      {"id":"WHIRLWIND","damage":1,"times":3,"next":"JAB"},
      {"id":"PIERCING_GAZE","damage":5,"next":"JAB"},
    ],
  },
  "hearth-pilgrim": {
    "source":"KIN_FOLLOWER","open":"POWER_DANCE","effects":{"minion":1},
    moves:[
      {"id":"QUICK_SLASH","damage":3,"next":"BOOMERANG"},
      {"id":"BOOMERANG","damage":1,"times":2,"next":"POWER_DANCE"},
      {"id":"POWER_DANCE","status":{"id":"cardBurn","count":3},"next":"QUICK_SLASH"},
    ],
  },
  "coal-cantor": {
    "source":"KIN_PRIEST","open":"ORB_OF_FRAILTY",
    moves:[
      {"id":"ORB_OF_FRAILTY","damage":5,"status":{"id":"cursed","count":3},"next":"ORB_OF_WEAKNESS"},
      {"id":"ORB_OF_WEAKNESS","damage":5,"weak":1,"next":"BEAM"},
      {"id":"BEAM","damage":2,"times":3,"next":"RITUAL"},
      {"id":"RITUAL","strength":1,"next":"ORB_OF_FRAILTY"},
    ],
  },
  "index-of-ash": {
    "source":"KNOWLEDGE_DEMON","open":"CURSE_OF_KNOWLEDGE","branches":{"CurseOfKnowledgeBranch":{"if":"usedLess:CURSE_OF_KNOWLEDGE","then":"CURSE_OF_KNOWLEDGE","else":"SLAP"}},
    moves:[
      {"id":"CURSE_OF_KNOWLEDGE","effects":[["curse",1,"draw"]],"next":"SLAP"},
      {"id":"SLAP","damage":6,"next":"KNOWLEDGE_OVERWHELMING"},
      {"id":"KNOWLEDGE_OVERWHELMING","damage":3,"times":3,"next":"PONDER"},
      {"id":"PONDER","damage":4,"effects":[["heal",10]],"status":{"id":"stunned","count":3},"next":"CurseOfKnowledgeBranch"},
    ],
  },
  "sleeping-anvil": {
    "source":"LAGAVULIN_MATRIARCH","open":"SLEEP","effects":{"plating":4,"asleep":3},"wake":"SLASH",
    moves:[
      {"id":"SLEEP","wait":"Asleep"},
      {"id":"SLASH","damage":11,"next":"DISEMBOWEL"},
      {"id":"SLASH2","damage":7,"block":4,"next":"SOUL_SIPHON"},
      {"id":"DISEMBOWEL","damage":5,"times":2,"next":"SLASH2"},
      {"id":"SOUL_SIPHON","effects":[["shrink",1]],"status":{"id":"ghost","count":2},"next":"SLASH"},
    ],
  },
  "sap-puddle": {
    "source":"LEAF_SLIME_M","open":"STICKY_SHOT",
    moves:[
      {"id":"CLUMP_SHOT","damage":3,"next":"STICKY_SHOT"},
      {"id":"STICKY_SHOT","status":{"id":"dieBurn","count":1},"next":"CLUMP_SHOT"},
    ],
  },
  "sap-drop": {
    "source":"LEAF_SLIME_S","open":"RAND","branches":{"RAND":[["TACKLE",1,1],["GOOP",1,1]]},
    moves:[
      {"id":"TACKLE","damage":2,"next":"RAND"},
      {"id":"GOOP","status":{"id":"dieBurn","count":1},"next":"RAND"},
    ],
  },
  "choked-bellows": {
    "source":"LIVING_FOG","open":"ADVANCED_GAS",
    moves:[
      {"id":"ADVANCED_GAS","damage":5,"status":{"id":"dieBurn","count":1},"next":"BLOAT"},
      {"id":"BLOAT","damage":3,"summon":["pitch-bladder"],"repeatSummon":true,"next":"SUPER_GAS_BLAST"},
      {"id":"SUPER_GAS_BLAST","damage":5,"next":"BLOAT"},
    ],
  },
  "banner-husk": {
    "source":"LIVING_SHIELD","open":"SHIELD_SLAM","effects":{"rampart":7},"branches":{"SHIELD_SLAM_BRANCH":{"if":"ally","then":"SHIELD_SLAM","else":"SMASH"}},
    moves:[
      {"id":"SHIELD_SLAM","damage":2,"next":"SHIELD_SLAM_BRANCH"},
      {"id":"SMASH","damage":4,"status":{"id":"frozen","count":1}},
    ],
  },
  "thread-mother": {
    "source":"LOUSE_PROGENITOR","open":"WEB_CANNON","effects":{"curl":4},
    moves:[
      {"id":"WEB_CANNON","damage":4,"status":{"id":"stunned","count":3},"next":"CURL_AND_GROW"},
      {"id":"POUNCE","damage":6,"next":"WEB_CANNON"},
      {"id":"CURL_AND_GROW","block":4,"strength":2,"next":"POUNCE"},
    ],
  },
  "violet-marshal": {
    "source":"MAGI_KNIGHT","open":"POWER_SHIELD",
    moves:[
      {"id":"POWER_SHIELD","damage":1,"block":2,"next":"DAMPEN"},
      {"id":"DAMPEN","effects":[["dampen"]],"status":{"id":"cursed","count":3},"next":"RAM"},
      {"id":"PREP","block":2,"next":"MAGIC_BOMB"},
      {"id":"MAGIC_BOMB","damage":6,"next":"RAM"},
      {"id":"RAM","damage":2,"next":"PREP"},
    ],
  },
  "iron-stoat": {
    "source":"MAWLER","open":"CLAW","branches":{"RAND":[["RIP_AND_TEAR",1,1],["ROAR",1,0],["CLAW",1,1]]},
    moves:[
      {"id":"RIP_AND_TEAR","damage":5,"next":"RAND"},
      {"id":"ROAR","status":{"id":"cardBurn","count":3},"next":"RAND"},
      {"id":"CLAW","damage":1,"times":2,"next":"RAND"},
    ],
  },
  "triphammer": {
    "source":"MECHA_KNIGHT","open":"CHARGE","effects":{"artifact":3},
    moves:[
      {"id":"CHARGE","damage":5,"next":"FLAMETHROWER"},
      {"id":"FLAMETHROWER","damage":2,"status":{"id":"frozen","count":1},"next":"WINDUP"},
      {"id":"WINDUP","block":5,"strength":2,"next":"HEAVY_CLEAVE"},
      {"id":"HEAVY_CLEAVE","damage":7,"next":"FLAMETHROWER"},
    ],
  },
  "crackle-flea": {
    "source":"MYTE","open":["TOXIC","SUCK"],
    moves:[
      {"id":"TOXIC","status":{"id":"dieBurn","count":1},"next":"BITE"},
      {"id":"BITE","damage":5,"next":"SUCK"},
      {"id":"SUCK","damage":1,"strength":1,"next":"TOXIC"},
    ],
  },
  "shingle-rat": {
    "source":"NIBBIT","open":["BUTT","HISS","SLICE"],
    moves:[
      {"id":"BUTT","damage":3,"next":"SLICE"},
      {"id":"SLICE","damage":2,"block":2,"next":"HISS"},
      {"id":"HISS","status":{"id":"stunned","count":3},"next":"BUTT"},
    ],
  },
  "alarm-reed": {
    "source":"NOISEBOT","open":"NOISE",
    moves:[
      {"id":"NOISE","status":{"id":"blind","count":1}},
    ],
  },
  "spool-hornet": {
    "source":"OVICOPTER","open":"LAY_EGGS","branches":{"SUMMON_BRANCH_STATE":{"if":"capacity","then":"LAY_EGGS","else":"NUTRITIONAL_PASTE"}},
    moves:[
      {"id":"LAY_EGGS","summon":["iron-cocoon"],"repeatSummon":true,"next":"SMASH"},
      {"id":"SMASH","damage":4,"next":"TENDERIZER"},
      {"id":"TENDERIZER","damage":2,"status":{"id":"blind","count":1},"next":"SUMMON_BRANCH_STATE"},
      {"id":"NUTRITIONAL_PASTE","strength":1,"next":"SMASH"},
    ],
  },
  "sable-arbiter": {
    "source":"OWL_MAGISTRATE","open":"MAGISTRATE_SCRUTINY",
    moves:[
      {"id":"MAGISTRATE_SCRUTINY","damage":2,"next":"PECK_ASSAULT"},
      {"id":"PECK_ASSAULT","damage":1,"times":6,"next":"JUDICIAL_FLIGHT"},
      {"id":"JUDICIAL_FLIGHT","effects":[["soar",1]],"next":"VERDICT"},
      {"id":"VERDICT","damage":4,"effects":[["clearSoar"]],"status":{"id":"cursed","count":3},"next":"MAGISTRATE_SCRUTINY"},
    ],
  },
  "veil-moth": {
    "source":"PARAFRIGHT","open":"SLAM","effects":{"illusion":1},"summoner":"lavender-veil",
    moves:[
      {"id":"SLAM","damage":5,"status":{"id":"ghost","count":1}},
    ],
  },
  "chapel-briar": {
    "source":"PHANTASMAL_GARDENER","open":["FLAIL","BITE","LASH","ENLARGE"],"effects":{"skittish":2},
    moves:[
      {"id":"BITE","damage":3,"next":"LASH"},
      {"id":"LASH","damage":5,"next":"FLAIL"},
      {"id":"FLAIL","damage":1,"times":3,"next":"ENLARGE"},
      {"id":"ENLARGE","status":{"id":"ghost","count":1},"next":"BITE"},
    ],
  },
  "latch-toad": {
    "source":"PHROG_PARASITE","open":"INFECT","effects":{"infestation":1},
    moves:[
      {"id":"INFECT","status":{"id":"cursed","count":3},"next":"LASH"},
      {"id":"LASH","damage":1,"times":4,"next":"INFECT"},
    ],
  },
  "bell-ringer": {
    "source":"PUNCH_CONSTRUCT","open":["READY","FAST_PUNCH"],"effects":{"artifact":1},
    moves:[
      {"id":"READY","block":3,"next":"FAST_PUNCH"},
      {"id":"STRONG_PUNCH","damage":6,"next":"READY"},
      {"id":"FAST_PUNCH","damage":2,"times":2,"status":{"id":"stunned","count":3},"next":"STRONG_PUNCH"},
    ],
  },
  "cinder-regent": {
    "source":"QUEEN","open":"PUPPET_STRINGS","branches":{"YOURE_MINE_NOW_BRANCH":{"if":"ally:wick-warden","then":"BURN_BRIGHT_FOR_ME","else":"OFF_WITH_YOUR_HEAD"},"BURN_BRIGHT_FOR_ME_BRANCH":{"if":"ally:wick-warden","then":"BURN_BRIGHT_FOR_ME","else":"OFF_WITH_YOUR_HEAD"}},
    moves:[
      {"id":"PUPPET_STRINGS","effects":[["bound",2]],"next":"YOU_ARE_MINE"},
      {"id":"YOU_ARE_MINE","weak":99,"effects":[["vulnerable",99]],"status":{"id":"cardBurn","count":3},"next":"YOURE_MINE_NOW_BRANCH"},
      {"id":"BURN_BRIGHT_FOR_ME","block":6,"effects":[["allyStrength",1,"wick-warden"]],"next":"BURN_BRIGHT_FOR_ME_BRANCH"},
      {"id":"OFF_WITH_YOUR_HEAD","damage":2,"times":5,"next":"EXECUTION"},
      {"id":"EXECUTION","damage":10,"next":"ENRAGE"},
      {"id":"ENRAGE","strength":1,"next":"OFF_WITH_YOUR_HEAD"},
    ],
  },
  "squall-engine": {
    "source":"ROCKET","open":"TARGETING_RETICLE","effects":{"flank":1,"crabRage":1},
    moves:[
      {"id":"TARGETING_RETICLE","damage":1,"next":"PRECISION_BEAM"},
      {"id":"PRECISION_BEAM","damage":6,"next":"CHARGE_UP"},
      {"id":"CHARGE_UP","status":{"id":"blind","count":2},"next":"LASER"},
      {"id":"LASER","damage":10,"next":"RECHARGE"},
      {"id":"RECHARGE","wait":"Prepare","next":"TARGETING_RETICLE"},
    ],
  },
  "razor-parchment": {
    "source":"SCROLL_OF_BITING","open":["CHOMP","CHEW","MORE_TEETH"],"effects":{"paperCuts":1},"branches":{"rand":[["CHOMP",1,1],["CHEW",1,2]]},
    moves:[
      {"id":"CHOMP","damage":5,"next":"MORE_TEETH"},
      {"id":"CHEW","damage":2,"times":2,"next":"rand"},
      {"id":"MORE_TEETH","status":{"id":"ghost","count":1},"next":"CHEW"},
    ],
  },
  "dock-rat": {
    "source":"SEAPUNK","open":"SEA_KICK",
    moves:[
      {"id":"SEA_KICK","damage":5,"next":"SPINNING_KICK"},
      {"id":"SPINNING_KICK","damage":1,"times":4,"next":"BUBBLE_BURP"},
      {"id":"BUBBLE_BURP","block":2,"status":{"id":"blind","count":1},"next":"SEA_KICK"},
    ],
  },
  "iron-mussel": {
    "source":"SEWER_CLAM","open":"JET",
    moves:[
      {"id":"PRESSURIZE","status":{"id":"frozen","count":1},"next":"JET"},
      {"id":"JET","damage":5,"next":"PRESSURIZE"},
    ],
  },
  "pinchback": {
    "source":"SHRINKER_BEETLE","open":"SHRINKER",
    moves:[
      {"id":"SHRINKER","effects":[["shrinkAura"]],"status":{"id":"stunned","count":3},"next":"CHOMP"},
      {"id":"CHOMP","damage":2,"next":"STOMP"},
      {"id":"STOMP","damage":4,"next":"CHOMP"},
    ],
  },
  "shutter-nest": {
    "source":"SKULKING_COLONY","open":"ZOOM","effects":{"hardened":10},
    moves:[
      {"id":"ZOOM","damage":8,"next":"ZOOM_MOVE_2"},
      {"id":"ZOOM_MOVE_2","damage":8,"next":"INERTIA"},
      {"id":"INERTIA","damage":5,"status":{"id":"blind","count":1},"next":"PIERCING_STABS"},
      {"id":"PIERCING_STABS","damage":4,"times":2,"next":"ZOOM"},
    ],
  },
  "pitch-gladiator": {
    "source":"SLIMED_BERSERKER","open":"VOMIT_ICHOR",
    moves:[
      {"id":"VOMIT_ICHOR","status":{"id":"dieBurn","count":1},"next":"FURIOUS_PUMMELING"},
      {"id":"LEECHING_HUG","weak":3,"strength":1,"next":"SMOTHER"},
      {"id":"SMOTHER","damage":6,"next":"VOMIT_ICHOR"},
      {"id":"FURIOUS_PUMMELING","damage":1,"times":4,"next":"LEECHING_HUG"},
    ],
  },
  "noose-creeper": {
    "source":"SLITHERING_STRANGLER","open":"CONSTRICT","branches":{"rand":[["THWACK",1],["LASH",1]]},
    moves:[
      {"id":"CONSTRICT","status":{"id":"stunned","count":3},"next":"rand"},
      {"id":"THWACK","damage":2,"block":2,"next":"CONSTRICT"},
      {"id":"LASH","damage":4,"next":"CONSTRICT"},
    ],
  },
  "loam-beetle": {
    "source":"SLUMBERING_BEETLE","open":"SNORE","effects":{"plating":4,"slumber":3},"wake":"ROLL_OUT",
    moves:[
      {"id":"SNORE","wait":"Asleep"},
      {"id":"ROLL_OUT","damage":6,"status":{"id":"frozen","count":1}},
    ],
  },
  "bramble-gourd": {
    "source":"SNAPPING_JAXFRUIT","open":"ENERGY_ORB",
    moves:[
      {"id":"ENERGY_ORB","damage":2,"strength":1,"status":{"id":"cardBurn","count":3}},
    ],
  },
  "needle-sneak": {
    "source":"SNEAKY_GREMLIN","open":"SPAWNED",
    moves:[
      {"id":"SPAWNED","status":{"id":"ghost","count":1},"next":"TACKLE"},
      {"id":"TACKLE","damage":4},
    ],
  },
  "gloam-eel": {
    "source":"SOUL_FYSH","open":"BECKON",
    moves:[
      {"id":"BECKON","status":{"id":"ghost","count":2},"next":"DE_GAS"},
      {"id":"DE_GAS","damage":10,"next":"GAZE"},
      {"id":"GAZE","damage":4,"effects":[["taint",1]],"next":"FADE"},
      {"id":"FADE","effects":[["intangible",2]],"next":"SCREAM"},
      {"id":"SCREAM","damage":8,"effects":[["vulnerable",3]],"next":"BECKON"},
    ],
  },
  "hollow-choir": {
    "source":"SOUL_NEXUS","open":"SOUL_BURN","branches":{"RAND":[["SOUL_BURN",1,1],["MAELSTROM",1,1],["DRAIN_LIFE",1,1]]},
    moves:[
      {"id":"SOUL_BURN","damage":6,"next":"RAND"},
      {"id":"MAELSTROM","damage":1,"times":4,"next":"RAND"},
      {"id":"DRAIN_LIFE","damage":3,"weak":2,"status":{"id":"ghost","count":1},"next":"RAND"},
    ],
  },
  "ivory-marshal": {
    "source":"SPECTRAL_KNIGHT","open":"HEX","branches":{"RAND":[["SOUL_SLASH",1,2],["SOUL_FLAME",1,1]]},
    moves:[
      {"id":"HEX","effects":[["hex",2]],"status":{"id":"ghost","count":1},"next":"SOUL_SLASH"},
      {"id":"SOUL_SLASH","damage":8,"next":"RAND"},
      {"id":"SOUL_FLAME","damage":2,"times":3,"next":"RAND"},
    ],
  },
  "thistle-toad": {
    "source":"SPINY_TOAD","open":"PROTRUDING_SPIKES",
    moves:[
      {"id":"PROTRUDING_SPIKES","effects":[["thorns",5]],"status":{"id":"stunned","count":3},"next":"SPIKE_EXPLOSION"},
      {"id":"SPIKE_EXPLOSION","damage":5,"next":"TONGUE_LASH"},
      {"id":"TONGUE_LASH","damage":4,"next":"PROTRUDING_SPIKES"},
    ],
  },
  "punch-pin": {
    "source":"STABBOT","open":"STAB",
    moves:[
      {"id":"STAB","damage":4,"status":{"id":"stunned","count":3}},
    ],
  },
  "keel-ripper": {
    "source":"TERROR_EEL","open":"CRASH","effects":{"shriek":1},
    moves:[
      {"id":"CRASH","damage":7,"next":"THRASH"},
      {"id":"THRASH","damage":1,"times":3,"effects":[["vigor",2]],"next":"CRASH"},
      {"id":"STUN","wait":"Prepare","next":"TERROR"},
      {"id":"TERROR","status":{"id":"frozen","count":1},"next":"CRASH"},
    ],
  },
  "broken-crucible": {
    "source":"TEST_SUBJECT","open":"BITE","effects":{"enrage":1},
    moves:[
      {"id":"BITE","damage":10,"next":"SKULL_BASH"},
      {"id":"SKULL_BASH","damage":7,"status":{"id":"cardBurn","count":3},"next":"BITE"},
    ],
  },
  "first-temper": {
    "source":"THE_ADVERSARY_MK_ONE","open":"SMASH",
    moves:[
      {"id":"SMASH","damage":3,"next":"BEAM"},
      {"id":"BEAM","damage":4,"next":"BARRAGE"},
      {"id":"BARRAGE","damage":2,"times":2,"status":{"id":"frozen","count":1},"next":"SMASH"},
    ],
  },
  "second-temper": {
    "source":"THE_ADVERSARY_MK_TWO","open":"BASH","effects":{"artifact":1},
    moves:[
      {"id":"BASH","damage":3,"next":"FLAME_BEAM"},
      {"id":"FLAME_BEAM","damage":4,"next":"BARRAGE"},
      {"id":"BARRAGE","damage":2,"times":2,"status":{"id":"stunned","count":3},"next":"BASH"},
    ],
  },
  "final-temper": {
    "source":"THE_ADVERSARY_MK_THREE","open":"CRASH","effects":{"artifact":2},
    moves:[
      {"id":"CRASH","damage":4,"next":"FLAME_BEAM"},
      {"id":"FLAME_BEAM","damage":4,"next":"BARRAGE"},
      {"id":"BARRAGE","damage":2,"times":2,"status":{"id":"dieBurn","count":1},"next":"CRASH"},
    ],
  },
  "white-ash": {
    "source":"THE_FORGOTTEN","open":"MIASMA",
    moves:[
      {"id":"MIASMA","block":3,"effects":[["dexterity",2],["stealDexterity",1]],"status":{"id":"stunned","count":3},"next":"DREAD"},
      {"id":"DREAD","damage":3,"speedDamage":true,"next":"MIASMA"},
    ],
  },
  "furnace-mouth": {
    "source":"THE_INSATIABLE","open":"LIQUIFY_GROUND",
    moves:[
      {"id":"LIQUIFY_GROUND","effects":[["sandpit",7,"substituted"]],"status":{"id":"dieBurn","count":2},"next":"THRASH"},
      {"id":"THRASH","damage":3,"times":2,"next":"LUNGING_BITE"},
      {"id":"THRASH_MOVE_2","damage":3,"times":2,"next":"THRASH"},
      {"id":"LUNGING_BITE","damage":12,"next":"SALIVATE"},
      {"id":"SALIVATE","strength":1,"next":"THRASH_MOVE_2"},
    ],
  },
  "black-ash": {
    "source":"THE_LOST","open":"DEBILITATING_SMOG",
    moves:[
      {"id":"DEBILITATING_SMOG","effects":[["stealStrength",1]],"status":{"id":"blind","count":1},"next":"EYE_LASERS"},
      {"id":"EYE_LASERS","damage":2,"times":2,"next":"DEBILITATING_SMOG"},
    ],
  },
  "lavender-veil": {
    "source":"THE_OBSCURA","open":"ILLUSION","branches":{"RAND":[["PIERCING_GAZE",1,1],["SAIL",1,1],["HARDENING_STRIKE",1,1]]},
    moves:[
      {"id":"ILLUSION","status":{"id":"cursed","count":3},"summon":["veil-moth"],"next":"RAND"},
      {"id":"PIERCING_GAZE","damage":5,"next":"RAND"},
      {"id":"SAIL","effects":[["allyStrength",1]],"next":"RAND"},
      {"id":"HARDENING_STRIKE","damage":3,"block":2,"next":"RAND"},
    ],
  },
  "cinder-magpie": {
    "source":"THIEVING_HOPPER","open":"THIEVERY","effects":{"countdown":5},
    moves:[
      {"id":"THIEVERY","damage":4,"effects":[["stealCard"]],"next":"FLUTTER"},
      {"id":"NAB","damage":3,"next":"ESCAPE"},
      {"id":"HAT_TRICK","damage":5,"next":"NAB"},
      {"id":"FLUTTER","effects":[["flutter",5]],"status":{"id":"blind","count":1},"next":"HAT_TRICK"},
      {"id":"ESCAPE","effects":[["escape"]]},
    ],
  },
  "mud-skipper": {
    "source":"TOADPOLE","open":["SPIKEN","WHIRL"],
    moves:[
      {"id":"SPIKE_SPIT","damage":1,"times":3,"next":"WHIRL"},
      {"id":"WHIRL","damage":2,"next":"SPIKEN"},
      {"id":"SPIKEN","effects":[["thorns",2]],"status":{"id":"frozen","count":1},"next":"SPIKE_SPIT"},
    ],
  },
  "wick-warden": {
    "source":"TORCH_HEAD_AMALGAM","open":"STRONG_TACKLE","effects":{"minion":1},
    moves:[
      {"id":"STRONG_TACKLE","damage":9,"status":{"id":"dieBurn","count":1},"next":"TACKLE_2"},
      {"id":"TACKLE_2","damage":9,"next":"BEAM"},
      {"id":"BEAM","damage":3,"times":3,"next":"TACKLE_3"},
      {"id":"TACKLE_3","damage":5,"next":"TACKLE_4"},
      {"id":"TACKLE_4","damage":5,"next":"BEAM"},
    ],
  },
  "iron-cocoon": {
    "source":"TOUGH_EGG","open":"HATCH","effects":{"minion":1},
    moves:[
      {"id":"HATCH","effects":[["hatched",1]],"next":"NIBBLE"},
      {"id":"NIBBLE","damage":2},
    ],
  },
  "red-surveyor": {
    "source":"TRACKER_RUBY_RAIDER","open":"TRACK",
    moves:[
      {"id":"TRACK","status":{"id":"cursed","count":3},"next":"HOUNDS"},
      {"id":"HOUNDS","damage":1,"times":8},
    ],
  },
  "clinker-mole": {
    "source":"TUNNELER","open":"BITE",
    moves:[
      {"id":"BITE","damage":3,"next":"BURROW"},
      {"id":"BURROW","block":10,"effects":[["burrowed",1]],"status":{"id":"frozen","count":1},"next":"BELOW"},
      {"id":"BELOW","damage":5},
      {"id":"DIZZY","wait":"Prepare","next":"BITE"},
    ],
  },
  "rivet-sniper": {
    "source":"TURRET_OPERATOR","open":"UNLOAD",
    moves:[
      {"id":"UNLOAD","damage":1,"times":5,"next":"UNLOAD_MOVE_2"},
      {"id":"UNLOAD_MOVE_2","damage":1,"times":5,"next":"RELOAD"},
      {"id":"RELOAD","status":{"id":"blind","count":1},"next":"UNLOAD"},
    ],
  },
  "tar-puddle": {
    "source":"TWIG_SLIME_M","open":"STICKY_SHOT","branches":{"RAND":[["POKEY_POUNCE",1,2],["STICKY_SHOT",1,1]]},
    moves:[
      {"id":"POKEY_POUNCE","damage":3,"next":"RAND"},
      {"id":"STICKY_SHOT","status":{"id":"ghost","count":1},"next":"RAND"},
    ],
  },
  "tar-drop": {
    "source":"TWIG_SLIME_S","open":"TACKLE",
    moves:[
      {"id":"TACKLE","damage":3,"status":{"id":"ghost","count":1}},
    ],
  },
  "splitwhisker": {
    "source":"TWO_TAILED_RAT","open":["SCRATCH","DISEASE_BITE","SCREECH"],"branches":{"RAND":{"if":"canSummon","then":"FIND_HELP","else":"ATTACK"},"FIND_HELP":[["SCRATCH",1,1],["DISEASE_BITE",1,1],["SCREECH",1,3],["CALL_FOR_BACKUP",9,0]],"ATTACK":[["SCRATCH",1,1],["DISEASE_BITE",1,1],["SCREECH",1,3]]},
    moves:[
      {"id":"SCRATCH","damage":5,"next":"RAND"},
      {"id":"DISEASE_BITE","damage":4,"next":"RAND"},
      {"id":"SCREECH","status":{"id":"cursed","count":3},"next":"RAND"},
      {"id":"CALL_FOR_BACKUP","summon":["splitwhisker"],"minion":false,"next":"RAND"},
    ],
  },
  "drowned-advocate": {
    "source":"VANTOM","open":"INK_BLOT","effects":{"slippery":8},
    moves:[
      {"id":"INK_BLOT","damage":2,"next":"INKY_LANCE"},
      {"id":"INKY_LANCE","damage":2,"times":2,"next":"DISMEMBER"},
      {"id":"DISMEMBER","damage":8,"status":{"id":"cursed","count":3},"next":"PREPARE"},
      {"id":"PREPARE","strength":1,"next":"INK_BLOT"},
    ],
  },
  "twine-walker": {
    "source":"VINE_SHAMBLER","open":"SWIPE",
    moves:[
      {"id":"GRASPING_VINES","damage":2,"status":{"id":"ghost","count":1},"next":"CHOMP"},
      {"id":"SWIPE","damage":2,"times":2,"next":"GRASPING_VINES"},
      {"id":"CHOMP","damage":5,"next":"SWIPE"},
    ],
  },
  "spillway-giant": {
    "source":"WATERFALL_GIANT","open":"PRESSURIZE",
    moves:[
      {"id":"PRESSURIZE","effects":[["steam",5]],"next":"STOMP"},
      {"id":"STOMP","damage":10,"effects":[["steam",1]],"status":{"id":"frozen","count":2},"next":"RAM"},
      {"id":"RAM","damage":7,"effects":[["steam",1]],"next":"SIPHON"},
      {"id":"SIPHON","effects":[["steam",1],["heal",7]],"next":"PRESSURE_GUN"},
      {"id":"PRESSURE_GUN","effects":[["steam",1]],"damage":2,"steamDamage":true,"next":"PRESSURE_UP"},
      {"id":"PRESSURE_UP","damage":9,"effects":[["steam",1]],"next":"STOMP"},
      {"id":"ABOUT_TO_BLOW","wait":"Prepare","next":"EXPLODE"},
      {"id":"EXPLODE","wait":"Prepare"},
    ],
  },
  "thread-leech": {
    "source":"WRIGGLER","open":["NASTY_BITE","WRIGGLE"],
    moves:[
      {"id":"NASTY_BITE","damage":4,"next":"WRIGGLE"},
      {"id":"WRIGGLE","strength":1,"status":{"id":"cardBurn","count":3},"next":"NASTY_BITE"},
      {"id":"SPAWNED","wait":"Prepare","next":"NASTY_BITE"},
    ],
  },
  "arc-washer": {
    "source":"ZAPBOT","open":"ZAP","effects":{"ritual":1},
    moves:[
      {"id":"ZAP","damage":3,"status":{"id":"dieBurn","count":1}},
    ],
  },
  "chain-tail": {
    "source":"DECIMILLIPEDE_SEGMENT_BACK","open":"CONSTRICT","effects":{"reattach":10},"branches":{"RAND":[["WRITHE",1,1],["BULK",1,1],["CONSTRICT",1,1]]},
    moves:[
      {"id":"WRITHE","damage":3,"times":2,"next":"CONSTRICT"},
      {"id":"BULK","damage":4,"strength":1,"next":"WRITHE"},
      {"id":"CONSTRICT","damage":5,"status":{"id":"blind","count":1},"next":"BULK"},
      {"id":"DEAD","wait":"Prepare","next":"REATTACH"},
      {"id":"REATTACH","wait":"Prepare","next":"RAND"},
    ],
  },
  "chain-head": {
    "source":"DECIMILLIPEDE_SEGMENT_FRONT","open":"WRITHE","effects":{"reattach":10},"branches":{"RAND":[["WRITHE",1,1],["BULK",1,1],["CONSTRICT",1,1]]},
    moves:[
      {"id":"WRITHE","damage":3,"times":2,"next":"CONSTRICT"},
      {"id":"BULK","damage":4,"strength":1,"next":"WRITHE"},
      {"id":"CONSTRICT","damage":5,"status":{"id":"stunned","count":3},"next":"BULK"},
      {"id":"DEAD","wait":"Prepare","next":"REATTACH"},
      {"id":"REATTACH","wait":"Prepare","next":"RAND"},
    ],
  },
  "chain-link": {
    "source":"DECIMILLIPEDE_SEGMENT_MIDDLE","open":"BULK","effects":{"reattach":10},"branches":{"RAND":[["WRITHE",1,1],["BULK",1,1],["CONSTRICT",1,1]]},
    moves:[
      {"id":"WRITHE","damage":3,"times":2,"next":"CONSTRICT"},
      {"id":"BULK","damage":4,"strength":1,"next":"WRITHE"},
      {"id":"CONSTRICT","damage":5,"status":{"id":"ghost","count":1},"next":"BULK"},
      {"id":"DEAD","wait":"Prepare","next":"REATTACH"},
      {"id":"REATTACH","wait":"Prepare","next":"RAND"},
    ],
  },
  "soot-challenger": {
    "source":"MYSTERIOUS_KNIGHT","open":"RAM","branches":{"RAND":[["WAR_CHANT",1,1],["FLAIL",1,2],["RAM",1,2]]},
    moves:[
      {"id":"WAR_CHANT","status":{"id":"ghost","count":1},"next":"RAND"},
      {"id":"FLAIL","damage":3,"times":2,"next":"RAND"},
      {"id":"RAM","damage":5,"next":"RAND"},
    ],
  },
  "tempered-crucible": {
    "source":"TEST_SUBJECT","open":"RESPAWN",
    moves:[
      {"id":"RESPAWN","effects":[["woundOnHit",1]],"status":{"id":"stunned","count":3},"next":"MULTI_CLAW"},
      {"id":"MULTI_CLAW","damage":2,"times":3,"rampHits":true},
    ],
  },
  "shattered-crucible": {
    "source":"TEST_SUBJECT","open":"RESPAWN",
    moves:[
      {"id":"RESPAWN","effects":[["nemesis",1]],"next":"PHASE3_LACERATE"},
      {"id":"PHASE3_LACERATE","damage":2,"times":3,"next":"BIG_POUNCE"},
      {"id":"BIG_POUNCE","damage":10,"next":"BURNING_GROWL"},
      {"id":"BURNING_GROWL","strength":1,"status":{"id":"dieBurn","count":1},"next":"PHASE3_LACERATE"},
    ],
  },
};
