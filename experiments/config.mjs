import {normalizeParty, playableCharacters} from '../roster.mjs';

export const defaultParty = ['max', 'felix', 'riley'];
export const traits = {
  brock: ['hearty', 'strong'], candice: ['composed', 'analytical'], max: ['resourceful', 'strong'],
  felix: ['analytical', 'curious'], riley: ['empathetic', 'resourceful'],
};
export const partyTraits = party => [...new Set(party.flatMap(id => [playableCharacters[id].traitTag, ...traits[id]]))];
export const acts = ['The School', 'The Breach', 'Descent'];
export const rules = {
  hp: 32, actDamage: 2, recovery: 12, roomMoves: 3, interiorMoves: 6,
  initialStash: 8, unlockWings: 3, equipmentSlots: 2,
};
export const encounters = {
  safe: {name: 'Safe'},
  fight: {name: 'Standard fight', damage: 4, supplies: 2},
  elite: {name: 'Elite', damage: 8, supplies: 4, relic: true},
  healing: {name: 'Healing', heal: 8},
  mystery: {name: 'Mystery'},
  boss: {name: 'Boss', damage: 8},
};
export const items = {
  seal: {name: 'Treasurer’s seal', price: 4, exclusive: true, effect: 'Break a fundraiser seal for 7 supplies. Check hallways, cafeterias and the gym.'},
  pass: {name: 'Faculty pass', price: 3, exclusive: true, effect: 'Open a staff reserve for a relic. Check the nurse, library or principal’s office.'},
  spool: {name: 'Ritual thread', price: 4, exclusive: true, effect: 'Mend a rift for 4 supplies and 8 HP. Check workshops, the stage or the pool.'},
  film: {name: 'Camera film', price: 3, effect: 'Gain two scouting charges', charges: 2},
  lockpick: {name: 'Lockpick', price: 3, effect: 'Open one ordinary lock'},
  fuse: {name: 'Fuse', price: 4, effect: 'Power one device'},
  aid: {name: 'First-aid kit', price: 5, effect: 'Restore eight HP', heal: 8},
  toolkit: {name: 'Tool kit', price: 5, effect: 'Substitute for one scrap or repair requirement'},
  scrap: {name: 'Scrap'}, brass: {name: 'Brass key'}, staff: {name: 'Staff key'},
  battery: {name: 'Flashlight batteries'},
};
export const relics = {
  sneakers: {name: 'Track spikes', movement: 1, description: '+1 movement per turn'},
  thermos: {name: 'Enamel thermos', healing: 2, description: '+2 HP each time you heal'},
  lens: {name: 'Prism lens', scouting: 1, description: '+1 scouting charge when found and at each new act'},
  pouch: {name: 'Tool belt', supplies: 1, description: '+1 supply per supply reward'},
  badge: {name: 'Hall monitor badge', armor: 1, description: 'Reduce each encounter’s damage by 1'},
};
export const curses = {
  blackout: {name: 'Blackout', description: 'Each scouting action spends one additional charge.', scoutingCost: 1,
    eligible: s => s.knowledge === 'scouting'},
  exhaustion: {name: 'Exhaustion', description: 'Maximum HP falls by four.', maxHp: -4},
  lockdown: {name: 'Lockdown', description: 'Selected rooms gain an optional locked emergency cabinet.',
    eligible: s => s.contents === 'multiple'},
  hunger: {name: 'Hunger', description: 'Recover three fewer HP whenever you heal.', healing: -3},
  periods: {name: 'Short Periods', description: 'Spend one fewer exploration turn in each remaining act.', turns: -1,
    eligible: s => s.pressure !== 'untimed'},
  fog: {name: 'Heavy Fog', description: 'Rewards stay hidden until you enter a room, even when it’s revealed.',
    eligible: s => s.knowledge !== 'concealed'},
  toll: {name: 'Bell Toll', description: 'Bosses deal two additional HP of damage.', bossDamage: 2,
    reserve: true, eligible: s => s.pressure === 'untimed'},
  thinWalls: {name: 'Thin Walls', description: 'Fights and bosses deal one additional HP of damage.', damage: 1, reserve: true},
};

export const baseline = {
  map: 'tiles', movement: 'free', contents: 'multiple', knowledge: 'scouting', charges: 2,
  scoutingRewards: 'normal', range: 'one', turns: 6, pressure: 'finish', characters: 'specific',
  equipment: 'none', length: 'wing', modifiers: 'off', death: 'lose', layout: 'west', seed: 'first-bell',
  party: defaultParty, loadout: [],
};
export const presets = {
  tiles: ['Room Tiles', 'Does discovering equally sized rooms make exploration satisfying?', {}],
  floor: ['Floor Plan', 'Do recognizable room shapes and spatial relationships improve navigation and immersion?', {map: 'floor'}],
  party: ['Party Movement', 'Does tracking the party’s location make route planning more interesting?', {movement: 'room'}],
  interior: ['Inside the Room', 'Does moving between individual features justify the additional interaction?', {movement: 'interior'}],
  unknown: ['Into the Unknown', 'How much information should you have before opening a door?', {knowledge: 'concealed'}],
  search: ['Search the School', 'Do rooms containing multiple opportunities improve on one-encounter rooms?', {contents: 'single'}],
  untimed: ['Open Campus', 'With no turn limit, how far will you explore before facing the boss?', {pressure: 'untimed'}],
  descent: ['Descent', 'Do fresh maps, escalating costs and drafted curses sustain a longer expedition?', {length: 'three', modifiers: 'draft'}],
  supplies: ['The Supply Table', 'Which one-use tools are worth buying to reach exclusive rewards?', {equipment: 'purchase'}],
  art: ['Art Studies', 'How can the two map representations support Hell Prom’s visual identity?'],
};
export const settingGroups = {
  Traversal: {
    map: ['Map representation', {tiles: 'Equal tiles', floor: 'Schematic floor plan'}],
    movement: ['Movement', {free: 'Free', room: 'Room-to-room', interior: 'Within rooms'}],
    contents: ['Room contents', {single: 'Single encounter', multiple: 'Multiple features'}],
    characters: ['Character interactions', {off: 'Off', specific: 'Specific characters', traits: 'Traits'}],
  },
  Scouting: {
    knowledge: ['Knowledge', {concealed: 'Concealed', adjacent: 'Reveal adjacent rooms', scouting: 'Scouting', full: 'Fully revealed'}],
    charges: ['Starting scouting charges', [0, 6]],
    scoutingRewards: ['Scouting rewards', {off: 'Off', normal: 'Normal', frequent: 'Frequent'}],
    range: ['Scouting range', {one: 'One room', adjacent: 'All adjacent rooms'}],
  },
  Expedition: {
    turns: ['Exploration allowance', [4, 12]],
    pressure: ['Boss pressure', {immediate: 'Immediate', finish: 'Finish up', untimed: 'No timer'}],
    length: ['Campaign length', {wing: 'One wing', three: 'Three acts'}],
    modifiers: ['Supernatural modifiers', {off: 'Off', draft: 'Drafted curses'}],
    layout: ['Scenario', {west: 'West Wing', east: 'East Annex', field: 'Field House'}],
    seed: ['Content seed', null],
  },
  Supplies: {
    equipment: ['Starting equipment', {none: 'None', free: 'Free selection', purchase: 'Purchase'}],
    death: ['Death consequences', {keep: 'Keep supplies', lose: 'Lose unbanked supplies', half: 'Lose half'}],
  },
};

export function supportsExperiment(preset, pressure) {
  return Object.hasOwn(presets, preset) &&
    (pressure === undefined || Object.hasOwn(settingGroups.Expedition.pressure[1], pressure));
}

export function presetSettings(preset) {
  return {...baseline, ...(Object.hasOwn(presets, preset) ? presets[preset][2] : null),
    party: [...defaultParty], loadout: []};
}

export function normalizeSettings(preset, input = {}) {
  const settings = presetSettings(preset);
  input ??= {};
  for (const group of Object.values(settingGroups)) {
    for (const [key, [, choices]] of Object.entries(group)) {
      const value = input[key];
      if (typeof value !== 'string' && typeof value !== 'number') continue;
      if (Array.isArray(choices)) {
        const number = Number(value);
        if (String(value).trim() && Number.isInteger(number) && number >= choices[0] && number <= choices[1]) settings[key] = number;
      } else if (typeof value === 'string' && (choices ? Object.hasOwn(choices, value) : value.trim())) {
        settings[key] = choices ? value : value.trim().slice(0, 64);
      }
    }
  }
  try { settings.party = normalizeParty(input.party); } catch { /* Invalid shared parties use the preset. */ }
  if (settings.equipment !== 'none' && Array.isArray(input.loadout)) {
    settings.loadout = input.loadout.filter(id => Object.hasOwn(items, id) && items[id].price &&
      (!items[id].exclusive || settings.equipment === 'purchase')).slice(0, rules.equipmentSlots);
  }
  return settings;
}
