// A shared card pool does not imply shared starter choices or relics.
export const bonds = {
  Stasi: {
    starter: 'bellows-guard',
    relic: 'Brass Knuckles',
    description: 'Gain 1 Strength on turn one.',
    open: ({ battle }) => battle.tempStrength++,
  },
  Mirlande: {
    starter: 'hammer',
    relic: 'Loaded Six',
    description: 'Set the first die of each fight to 6.',
    open: ({ battle }) => {
      battle.dice[0].value = 6;
    },
  },
  Hunter: {
    starter: 'quick',
    relic: 'Spare Ticket',
    description: 'Gain 1 extra reroll on turn one.',
    open: ({ battle }) => battle.rerolls++,
  },
  Ryan: {
    starter: 'set-stance',
    relic: 'Letter Jacket',
    description: 'Start each fight with 2 Block.',
    open: ({ battle }) => {
      battle.block += 2;
    },
  },
  Talia: {
    starter: 'fuse-strike',
    relic: 'Pocket Watch',
    description: 'Start each fight with an extra die showing 2.',
    open: (game) => game.addDie(2),
  },
  Holleigh: {
    starter: 'hilt-check',
    relic: 'Cracked Mirror',
    description: 'Apply 1 Vulnerable to the first enemy at the start of combat.',
    open: (game) => game.debuffEnemy(game.battle.enemies[0], 'vulnerable', 1),
  },
  Wendy: {
    starter: 'furnace-guard',
    relic: 'Hush Charm',
    description: 'Apply 1 Weak to the first enemy at the start of combat.',
    open: (game) => game.debuffEnemy(game.battle.enemies[0], 'weak', 1),
  },
  Nidal: {
    starter: 'dash',
    relic: 'Marked Coin',
    description: 'Your first reroll on turn one gives at least 4.',
    open: ({ battle }) => {
      battle.rerollFloor = 4;
    },
  },
  Shaun: {
    starter: 'shield-hook',
    relic: 'Studded Cuff',
    description: 'Start each fight with 1 Thorns.',
    open: ({ battle }) => battle.thorns++,
  },
  Caleb: {
    starter: 'buckler',
    relic: 'Dancing Shoes',
    description: 'Gain 1 Dexterity on turn one.',
    open: ({ battle }) => battle.tempDexterity++,
  },
};

export function applyStarterChoices(r, orderedParty, starters) {
  const deck = [...starters];
  const offset = deck.length - orderedParty.length;
  orderedParty.forEach((name, i) => {
    if (r.hearts?.[name] >= 5 && r.alternate?.[name]) deck[offset + i] = bonds[name].starter;
  });
  return deck;
}
