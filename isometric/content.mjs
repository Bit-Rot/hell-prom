// Independent school content. Footprints use [column, row, width, depth] in square cells.
export const wings = {
  west: {name:"West Wing", plan:{
    nurse: {"rect":[0,0,1,2],"exits":{"e":{"to":"math","offset":0.5},"s":{"to":"lobby","offset":0.5}}},
    math: {"rect":[1,0,1,2],"exits":{"e":{"to":"auditorium","offset":0.5},"s":{"to":"hall","offset":0.5},"w":{"to":"nurse","offset":0.5}}},
    auditorium: {"rect":[2,0,2,2],"exits":{"e":{"to":"bell","offset":0.5},"s":{"to":"library","shortcut":"backstage","offset":0.75},"w":{"to":"math","offset":0.5},"sw":{"to":"hall","offset":0.25}}},
    bell: {"rect":[4,0,1,2],"exits":{"w":{"to":"auditorium","offset":0.5}}},
    lobby: {"rect":[0,2,1,1],"exits":{"n":{"to":"nurse","offset":0.5},"e":{"to":"hall","offset":0.5},"s":{"to":"shop","offset":0.5}}},
    hall: {"rect":[1,2,2,1],"exits":{"n":{"to":"math","offset":0.25},"e":{"to":"library","offset":0.5},"s":{"to":"cafe","offset":0.5},"w":{"to":"lobby","offset":0.5},"ne":{"to":"auditorium","offset":0.75}}},
    library: {"rect":[3,2,1,1],"exits":{"n":{"to":"auditorium","shortcut":"backstage","offset":0.5},"e":{"to":"english","offset":0.5},"w":{"to":"hall","offset":0.5}}},
    english: {"rect":[4,2,1,1],"exits":{"s":{"to":"science","offset":0.5},"w":{"to":"library","offset":0.5}}},
    shop: {"rect":[0,3,1,1],"exits":{"n":{"to":"lobby","offset":0.5}}},
    cafe: {"rect":[1,3,2,1],"exits":{"n":{"to":"hall","offset":0.5},"e":{"to":"security","offset":0.5},"s":{"to":"courtyard","offset":0.5}}},
    security: {"rect":[3,3,1,1],"exits":{"e":{"to":"science","offset":0.5},"s":{"to":"utility","offset":0.5},"w":{"to":"cafe","offset":0.5}}},
    science: {"rect":[4,3,1,1],"exits":{"n":{"to":"english","offset":0.5},"w":{"to":"security","offset":0.5}}},
    courtyard: {"rect":[1,4,2,1],"exits":{"n":{"to":"cafe","offset":0.5},"e":{"to":"utility","offset":0.5}}},
    utility: {"rect":[3,4,1,1],"exits":{"n":{"to":"security","offset":0.5},"e":{"to":"music","offset":0.5},"w":{"to":"courtyard","offset":0.5}}},
    music: {"rect":[4,4,1,1],"exits":{"w":{"to":"utility","offset":0.5}}},
  }},
  east: {name:"East Annex", plan:{
    bell: {"rect":[0,0,1,1],"exits":{"e":{"to":"auditorium","offset":0.5}}},
    auditorium: {"rect":[1,0,2,1],"exits":{"e":{"to":"music","offset":0.5},"s":{"to":"science","shortcut":"backstage","offset":0.25},"w":{"to":"bell","offset":0.5},"se":{"to":"hall","offset":0.75}}},
    music: {"rect":[3,0,1,1],"exits":{"e":{"to":"council","offset":0.5},"w":{"to":"auditorium","offset":0.5}}},
    council: {"rect":[4,0,1,1],"exits":{"s":{"to":"nurse","offset":0.5},"w":{"to":"music","offset":0.5}}},
    library: {"rect":[0,1,1,2],"exits":{"e":{"to":"science","offset":0.5}}},
    science: {"rect":[1,1,1,2],"exits":{"n":{"to":"auditorium","shortcut":"backstage","offset":0.5},"e":{"to":"hall","offset":0.5},"s":{"to":"cafe","offset":0.5},"w":{"to":"library","offset":0.5}}},
    hall: {"rect":[2,1,2,2],"exits":{"e":{"to":"nurse","offset":0.5},"w":{"to":"science","offset":0.5},"nw":{"to":"auditorium","offset":0.25}}},
    nurse: {"rect":[4,1,1,2],"exits":{"n":{"to":"council","offset":0.5},"w":{"to":"hall","offset":0.5}}},
    art: {"rect":[0,3,1,1],"exits":{"e":{"to":"cafe","offset":0.5}}},
    cafe: {"rect":[1,3,2,1],"exits":{"n":{"to":"science","offset":0.25},"e":{"to":"lobby","offset":0.5},"s":{"to":"shop","offset":0.5},"w":{"to":"art","offset":0.5}}},
    lobby: {"rect":[3,3,1,1],"exits":{"e":{"to":"utility","offset":0.5},"s":{"to":"english","offset":0.5},"w":{"to":"cafe","offset":0.5}}},
    utility: {"rect":[4,3,1,1],"exits":{"s":{"to":"security","offset":0.5},"w":{"to":"lobby","offset":0.5}}},
    shop: {"rect":[1,4,2,1],"exits":{"n":{"to":"cafe","offset":0.5}}},
    english: {"rect":[3,4,1,1],"exits":{"n":{"to":"lobby","offset":0.5},"e":{"to":"security","offset":0.5}}},
    security: {"rect":[4,4,1,1],"exits":{"n":{"to":"utility","offset":0.5},"w":{"to":"english","offset":0.5}}},
  }},
  field: {name:"Field House", plan:{
    bell: {"rect":[0,0,1,1],"exits":{"e":{"to":"gym","offset":0.5}}},
    gym: {"rect":[1,0,2,1],"exits":{"e":{"to":"council","offset":0.5},"s":{"to":"pool","offset":0.5},"w":{"to":"bell","offset":0.5}}},
    council: {"rect":[3,0,1,1],"exits":{"s":{"to":"hall","offset":0.5},"w":{"to":"gym","offset":0.5}}},
    security: {"rect":[4,0,1,1],"exits":{"s":{"to":"nurse","offset":0.5}}},
    utility: {"rect":[0,1,1,2],"exits":{"e":{"to":"pool","shortcut":"drain","offset":0.5},"s":{"to":"shop","offset":0.5}}},
    pool: {"rect":[1,1,2,2],"exits":{"n":{"to":"gym","offset":0.5},"e":{"to":"hall","offset":0.5},"s":{"to":"courtyard","offset":0.5},"w":{"to":"utility","shortcut":"drain","offset":0.5}}},
    hall: {"rect":[3,1,1,2],"exits":{"n":{"to":"council","offset":0.5},"e":{"to":"nurse","offset":0.5},"s":{"to":"lobby","offset":0.5},"w":{"to":"pool","offset":0.5}}},
    nurse: {"rect":[4,1,1,2],"exits":{"n":{"to":"security","offset":0.5},"w":{"to":"hall","offset":0.5}}},
    shop: {"rect":[0,3,1,1],"exits":{"n":{"to":"utility","offset":0.5},"e":{"to":"courtyard","offset":0.5},"s":{"to":"art","offset":0.5}}},
    courtyard: {"rect":[1,3,2,1],"exits":{"n":{"to":"pool","offset":0.5},"e":{"to":"lobby","offset":0.5},"w":{"to":"shop","offset":0.5},"se":{"to":"cafe","offset":0.75}}},
    lobby: {"rect":[3,3,1,1],"exits":{"n":{"to":"hall","offset":0.5},"e":{"to":"science","offset":0.5},"w":{"to":"courtyard","offset":0.5}}},
    science: {"rect":[4,3,1,1],"exits":{"w":{"to":"lobby","offset":0.5}}},
    art: {"rect":[0,4,1,2],"exits":{"n":{"to":"shop","offset":0.5},"e":{"to":"math","offset":0.5}}},
    math: {"rect":[1,4,1,2],"exits":{"e":{"to":"cafe","offset":0.5},"w":{"to":"art","offset":0.5}}},
    cafe: {"rect":[2,4,2,2],"exits":{"w":{"to":"math","offset":0.5},"nw":{"to":"courtyard","offset":0.25}}},
  }},
};

export const rooms = {
  lobby: {"name":"Main Lobby","entrance":"safe","shape":"wide","features":[]},
  hall: {"name":"Hallway","entrance":"safe","shape":"cross","features":[{"id":"lost","name":"Lost property","at":[1,1],"options":[{"label":"Check the box","effects":{"item":"brass","amount":1}}]}]},
  cafe: {"name":"Cafeteria","entrance":"fight","shape":"large","features":[{"id":"pump","name":"Water pump","at":[3,1],"options":[{"label":"Power the pump","effects":{"supplies":4},"requirement":{"items":["fuse"]}}]},{"id":"cupboard","name":"Supply cupboard","at":[1,3],"options":[{"label":"Open the cupboard","effects":{"supplies":2}}]}]},
  nurse: {"name":"Nurse’s Office","entrance":"healing","shape":"small","features":[{"id":"medicine","name":"Medical cabinet","at":[3,1],"options":[{"label":"Take a first-aid kit","effects":{"item":"aid","amount":1}},{"label":"Treat the party","effects":{"heal":8}}]}]},
  auditorium: {"name":"Auditorium","entrance":"elite","shape":"large","features":[{"id":"case","name":"Equipment case","at":[1,1],"options":[{"label":"Open the case","effects":{"supplies":5},"requirement":{"items":["staff","lockpick"]}}]},{"id":"backstage","name":"Backstage entrance","at":[3,1],"options":[{"label":"Unbolt backstage passage","effects":{"shortcut":true},"requirement":{"items":["scrap","toolkit"]}}]}]},
  shop: {"name":"Woodshop","entrance":"safe","shape":"wide","features":[{"id":"bench","name":"Work bench","at":[1,1],"options":[{"label":"Salvage scrap","effects":{"item":"scrap","amount":2}}]},{"id":"tools","name":"Broken tool chest","at":[3,1],"options":[{"label":"Repair the hinge","effects":{"item":"toolkit","amount":1},"requirement":{"items":["scrap","toolkit"]}}]}]},
  library: {"name":"Library","entrance":"mystery","shape":"large","mystery":[{"label":"Read the evacuation manual","effects":{"supplies":2}},{"label":"Pocket the staff key","effects":{"item":"staff","amount":1}},{"label":"Decode the hidden map","effects":{"adjacent":true},"requirement":{"character":"felix","trait":"analytical"}}],"features":[{"id":"research","name":"Reference shelves","at":[1,1],"options":[{"label":"Read the floor plans","effects":{"adjacent":true},"requirement":null,"turns":1}]},{"id":"hidden","name":"Hidden locker","at":[1,3],"options":[{"label":"Open the locker","effects":{"supplies":4},"requirement":{"items":["brass","lockpick"]}}]}]},
  security: {"name":"Security Office","entrance":"fight","shape":"small","features":[{"id":"cameras","name":"Security cameras","at":[3,1],"options":[{"label":"Power the cameras","effects":{"adjacent":true},"requirement":{"items":["fuse"]}},{"label":"Patch Mirlande’s camera feed","effects":{"adjacent":true},"requirement":{"character":"felix","trait":"analytical"}}]}]},
  pool: {"name":"Swimming Pool","entrance":"mystery","shape":"large","mystery":[{"label":"Fish out a maintenance fuse","effects":{"item":"fuse","amount":1}},{"label":"Search the bleachers","effects":{"supplies":2}}],"features":[{"id":"drain","name":"Pump controls","at":[1,1],"options":[{"label":"Drain the service passage","effects":{"shortcut":true},"requirement":{"items":["fuse"]}},{"label":"Turn the manual valve","effects":{"shortcut":true},"requirement":{"character":"brock","trait":"strong"}}]}]},
  math: {"name":"Math Classroom","entrance":["safe","fight"],"shape":"wide","features":[{"id":"drawer","name":"Desk drawer","at":[1,1],"options":[{"label":"Search the drawer","effects":{"supplies":1}}]},{"id":"locker","name":"Hall locker","at":[3,3],"options":[{"label":"Open the locker","effects":{"supplies":3},"requirement":{"items":["brass","lockpick"]}}]}]},
  science: {"name":"Science Lab","entrance":["safe","mystery"],"shape":"wide","mystery":[{"label":"Take a spare fuse","effects":{"item":"fuse","amount":1}},{"label":"Collect sealed materials","effects":{"supplies":2}},{"label":"Read Talia’s notes","effects":{"scout":2},"requirement":{"character":"candice","trait":"analytical"}}],"features":[{"id":"fuse","name":"Parts tray","at":[1,1],"options":[{"label":"Collect a fuse","effects":{"item":"fuse","amount":1}}]},{"id":"battery","name":"Flashlight batteries","at":[1,3],"options":[{"label":"Collect the batteries","effects":{"scout":1,"scoutingReward":true}}]}]},
  english: {"name":"English Classroom","entrance":["safe","fight"],"shape":"small","features":[{"id":"drawer","name":"Desk drawer","at":[1,1],"options":[{"label":"Search the drawer","effects":{"supplies":1}}]},{"id":"journal","name":"Abandoned journal","at":[3,1],"options":[{"label":"Recover the spare key","effects":{"item":"brass","amount":1}},{"label":"Follow Hunter’s lead","effects":{"supplies":4},"requirement":{"character":"riley","trait":"resourceful"}}]}]},
  art: {"name":"Art Classroom","entrance":["safe","fight"],"shape":"wide","features":[{"id":"drawer","name":"Desk drawer","at":[1,1],"options":[{"label":"Search the drawer","effects":{"supplies":1}}]},{"id":"battery","name":"Flashlight batteries","at":[1,3],"options":[{"label":"Collect the batteries","effects":{"scout":1,"scoutingReward":true}}]}]},
  music: {"name":"Music Room","entrance":"mystery","shape":"wide","mystery":[{"label":"Search the instrument cases","effects":{"supplies":2}},{"label":"Take the spare batteries","effects":{"scout":1,"scoutingReward":true}}],"features":[{"id":"locker","name":"Hall locker","at":[3,3],"options":[{"label":"Open the locker","effects":{"supplies":3},"requirement":{"items":["brass","lockpick"]}}]}]},
  gym: {"name":"Gymnasium","entrance":"elite","shape":"large","features":[{"id":"bleachers","name":"Retractable bleachers","at":[3,1],"options":[{"label":"Shift the bleachers","effects":{"supplies":4},"requirement":{"character":"max","trait":"strong"}},{"label":"Lift with a tool kit","effects":{"supplies":4},"requirement":{"items":["toolkit"]}}]}]},
  courtyard: {"name":"Garden","entrance":"safe","shape":"outdoor","features":[{"id":"shed","name":"Groundskeeping shed","at":[1,1],"options":[{"label":"Take maintenance scrap","effects":{"item":"scrap","amount":1}}]}]},
  council: {"name":"Principal’s Office","entrance":"safe","shape":"small","features":[{"id":"file","name":"Filing cabinet","at":[1,1],"options":[{"label":"Look for the staff key","effects":{"item":"staff","amount":1}}]},{"id":"battery","name":"Flashlight batteries","at":[1,3],"options":[{"label":"Collect the batteries","effects":{"scout":1,"scoutingReward":true}}]}]},
  utility: {"name":"Custodian’s Closet","entrance":"safe","shape":"small","features":[{"id":"box","name":"Breaker box","at":[3,1],"options":[{"label":"Pull a spare fuse","effects":{"item":"fuse","amount":1}}]}]},
  bell: {"name":"Bell Tower","entrance":"boss","shape":"small","features":[]},
};

export const caches = {
  nurse: {"id":"reserve","name":"Staff reserve","at":[1,3],"options":[{"label":"Claim a traversal relic","effects":{"relic":true},"requirement":{"items":["pass"]}}]},
  auditorium: {"id":"rift","name":"Torn prom banner","at":[1,3],"options":[{"label":"Mend the rift","effects":{"supplies":4,"heal":8},"requirement":{"items":["spool"]}}]},
  hall: {"id":"fund","name":"Fundraiser safe","at":[1,3],"options":[{"label":"Break the fundraiser seal","effects":{"supplies":7},"requirement":{"items":["seal"]}}]},
  library: {"id":"reserve","name":"Staff reserve","at":[3,1],"options":[{"label":"Claim a traversal relic","effects":{"relic":true},"requirement":{"items":["pass"]}}]},
  shop: {"id":"rift","name":"Torn prom banner","at":[1,3],"options":[{"label":"Mend the rift","effects":{"supplies":4,"heal":8},"requirement":{"items":["spool"]}}]},
  cafe: {"id":"fund","name":"Fundraiser safe","at":[1,1],"options":[{"label":"Break the fundraiser seal","effects":{"supplies":7},"requirement":{"items":["seal"]}}]},
  council: {"id":"reserve","name":"Staff reserve","at":[3,1],"options":[{"label":"Claim a traversal relic","effects":{"relic":true},"requirement":{"items":["pass"]}}]},
  gym: {"id":"fund","name":"Fundraiser safe","at":[1,3],"options":[{"label":"Break the fundraiser seal","effects":{"supplies":7},"requirement":{"items":["seal"]}}]},
  pool: {"id":"rift","name":"Torn prom banner","at":[1,3],"options":[{"label":"Mend the rift","effects":{"supplies":4,"heal":8},"requirement":{"items":["spool"]}}]},
};

export const emergencyCabinet = {
  id: "emergency",
  name: "Emergency cabinet",
  at: [3,3],
  options: [{"label":"Open the cabinet","effects":{"supplies":2},"requirement":{"items":["staff","lockpick"]}}],
};

export const shapes = {
  wide: {"blocked":[[3,3]]},
  small: {"blocked":[[3,3],[1,3]]},
  large: {"blocked":[]},
  cross: {"blocked":[[1,3],[3,3],[3,1]]},
  outdoor: {"blocked":[[3,3]]},
};

export const thresholds = {
  es: {"name":"South-east","cell":[4,4],"opposite":"wn"},
  wn: {"name":"North-west","cell":[0,0],"opposite":"es"},
  n: {"name":"North","delta":[0,-1],"cell":[2,0],"opposite":"s"},
  e: {"name":"East","delta":[1,0],"cell":[4,2],"opposite":"w"},
  s: {"name":"South","delta":[0,1],"cell":[2,4],"opposite":"n"},
  w: {"name":"West","delta":[-1,0],"cell":[0,2],"opposite":"e"},
  ne: {"name":"North-east","cell":[4,0],"opposite":"sw"},
  sw: {"name":"South-west","cell":[0,4],"opposite":"ne"},
  nw: {"name":"North-west","cell":[0,0],"opposite":"se"},
  se: {"name":"South-east","cell":[4,4],"opposite":"nw"},
};

export const characters = {
  brock: {"name":"Ryan","traits":["hearty","strong"]},
  candice: {"name":"Talia","traits":["composed","analytical"]},
  max: {"name":"Stasi","traits":["resourceful","strong"]},
  felix: {"name":"Mirlande","traits":["analytical","curious"]},
  riley: {"name":"Hunter","traits":["empathetic","resourceful"]},
};

export const items = {
  seal: {"name":"Treasurer’s seal","price":4,"exclusive":true,"effect":"Break a fundraiser seal for 7 supplies. Check hallways, cafeterias and the gym."},
  pass: {"name":"Faculty pass","price":3,"exclusive":true,"effect":"Open a staff reserve for a relic. Check the nurse, library or principal’s office."},
  spool: {"name":"Ritual thread","price":4,"exclusive":true,"effect":"Mend a rift for 4 supplies and 8 HP. Check workshops, the stage or the pool."},
  film: {"name":"Camera film","price":3,"effect":"Gain two scouting charges","charges":2},
  lockpick: {"name":"Lockpick","price":3,"effect":"Open one ordinary lock"},
  fuse: {"name":"Fuse","price":4,"effect":"Power one device"},
  aid: {"name":"First-aid kit","price":5,"effect":"Restore eight HP","heal":8},
  toolkit: {"name":"Tool kit","price":5,"effect":"Substitute for one scrap or repair requirement"},
  scrap: {"name":"Scrap"},
  brass: {"name":"Brass key"},
  staff: {"name":"Staff key"},
  battery: {"name":"Flashlight batteries"},
};

export const relics = {
  sneakers: {"name":"Track spikes","movement":1,"description":"+1 movement per turn"},
  thermos: {"name":"Enamel thermos","healing":2,"description":"+2 HP each time you heal"},
  lens: {"name":"Prism lens","scouting":1,"description":"+1 scouting charge when found and at each new act"},
  pouch: {"name":"Tool belt","supplies":1,"description":"+1 supply per supply reward"},
  badge: {"name":"Hall monitor badge","armor":1,"description":"Reduce each encounter’s damage by 1"},
};

export const curses = {
  blackout: {"name":"Blackout","description":"Each scouting action spends one additional charge.","scoutingCost":1},
  exhaustion: {"name":"Exhaustion","description":"Maximum HP falls by four.","maxHp":-4},
  lockdown: {"name":"Lockdown","description":"Selected rooms gain an optional locked emergency cabinet."},
  hunger: {"name":"Hunger","description":"Recover three fewer HP whenever you heal.","healing":-3},
  fog: {"name":"Heavy Fog","description":"Rewards stay hidden until you enter a room, even when it’s revealed."},
  toll: {"name":"Bell Toll","description":"Bosses deal two additional HP of damage.","bossDamage":2,"reserve":true},
  thinWalls: {"name":"Thin Walls","description":"Fights and bosses deal one additional HP of damage.","damage":1,"reserve":true},
};

export const encounters = {
  safe: {"name":"Safe"},
  fight: {"name":"Standard fight","damage":4,"supplies":2},
  elite: {"name":"Elite","damage":8,"supplies":4,"relic":true},
  healing: {"name":"Healing","heal":8},
  mystery: {"name":"Mystery"},
  boss: {"name":"Boss","damage":8},
};

export const settingGroups = {
  Traversal: {"movement":["Movement",{"free":"Free","room":"Room-to-room","interior":"Within rooms"}],"contents":["Room contents",{"single":"Single encounter","multiple":"Multiple features"}],"characters":["Character interactions",{"off":"Off","specific":"Specific characters","traits":"Traits"}]},
  Scouting: {"knowledge":["Knowledge",{"concealed":"Concealed","adjacent":"Reveal adjacent rooms","scouting":"Scouting","full":"Fully revealed"}],"charges":["Starting scouting charges",[0,6]],"scoutingRewards":["Scouting rewards",{"off":"Off","normal":"Normal","frequent":"Frequent"}],"range":["Scouting range",{"one":"One room","adjacent":"All adjacent rooms"}]},
  Expedition: {"length":["Campaign length",{"wing":"One wing","three":"Three acts"}],"modifiers":["Supernatural modifiers",{"off":"Off","draft":"Drafted curses"}],"layout":["Scenario",{"west":"West Wing","east":"East Annex","field":"Field House"}],"seed":["Content seed",null]},
  Supplies: {"equipment":["Starting equipment",{"none":"None","free":"Free selection","purchase":"Purchase"}],"death":["Death consequences",{"keep":"Keep supplies","lose":"Lose unbanked supplies","half":"Lose half"}]},
};

export const defaults = {
  map: "floor",
  movement: "free",
  contents: "multiple",
  knowledge: "scouting",
  charges: 2,
  scoutingRewards: "normal",
  range: "one",
  turns: 6,
  pressure: "untimed",
  characters: "specific",
  equipment: "none",
  length: "wing",
  modifiers: "off",
  death: "lose",
  layout: "west",
  seed: "first-bell",
  party: ["max","felix","riley"],
  loadout: [],
};

export const paths = {
  blade: "M4 20l9-9m-6 3 3 3m2-4 2 2 6-10 1-3-3 1-10 6 2 2M3 21l3-3",
  hammer: "m4 21 9-10m-6 7-2-2m3-9 5-5 3 3 3 1 3 3-5 5-4-4-3-1Z",
  fist: "m6 14-2-4 2-2 2 2V5l2-1 2 1V4l2-1 2 2v1l2-1 2 2v7l-4 6H9l-3-6Zm3-4 3 3h3",
  wind: "M3 8h12c4 0 4-5 1-5-1 0-2 .6-2 2M2 12h17c4 0 4 5 1 5m-15-1h6c4 0 4 5 1 5",
  flame: "M13 2c0 5-5 6-5 10-2-1-2-2-2-3-2 3-3 5-2 8 1 3 4 5 8 5 5 0 8-3 8-7 0-3-2-5-3-6 0 2-1 3-2 3 0-4 0-7-2-10Z",
  heart: "M12 21 4 13c-5-5 2-11 6-7l2 2 2-2c4-4 11 2 6 7l-8 8Z",
  question: "M8 8a4 4 0 1 1 6 3.5c-1.5.9-2 1.5-2 3.5m0 4h.01",
  relic: "m12 2 8 6v8l-8 6-8-6V8l8-6Zm0 5 4 5-4 5-4-5 4-5Z",
  crown: "m2 7 5 5 5-8 5 8 5-5-3 11H5L2 7Zm3 14h14",
  deck: "M8 3h11v15H8Zm-3 4v14h11M11 8h5m-5 4h4",
  door: "M2 21h20M5 21V3h14v18M5 3l10 3v15L5 19M12 13h-.5",
  scout: "M2 12Q12 -2 22 12Q12 26 2 12ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  supplies: "M3 7h18v13H3zM7 7V4h10v3M3 12h18m-12-2v5m6-5v5",
  steps: "M5 13C1 6 8 0 10 6l-1 7zM6 16l3-1 1 3-3 1zM15 16l-1-6c1-6 8-3 5 6zM15 19l3 1-1 2h-3z",
  unlock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0m-4 7v3",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  key: "M12 8a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-1 3 10 10m-5-5 3-3m0 6 2-2",
  bolt: "M14 2 4 14h7l-1 8 10-13h-7z",
  cross: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  pack: "M5 20V9a7 7 0 0 1 14 0v11H5ZM8 20v-8h8v8M9 8h6m-7 7h8",
  menu: "M4 6h16M4 12h16M4 18h16",
  center: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  pass: "M3 5h18v14H3zM7 9h3v3H7zm6 1h5M6 15h11",
  spool: "M5 4h14M5 20h14M7 4v16M17 4v16M7 9l10-3m-10 8 10-3M7 18l10-3",
  seal: "M18 9a6 6 0 1 0-12 0 6 6 0 0 0 12 0ZM8 14 6 22l6-4 6 4-2-8",
  film: "M3 4h18v16H3zM7 4v16m10 0V4M7 12h10",
  pick: "M4 21 18 7V3h3v5L7 22z",
  scrap: "M2 17l6-6 5 5-6 6zM10 8l5-6 7 7-6 5z",
};
