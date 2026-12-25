export const mysteries = {
  darkroom: 'Yearbook Darkroom',
  detention: 'Detention',
  blood: 'The Blood Drive',
  gym: 'Flooded Gym',
  dance: 'The Last Slow Dance',
};
export const features = {
  kiln: 'Ceramics Kiln',
  incinerator: 'Jammed Incinerator',
  mascot: 'Smoldering Mascot',
  locker: 'Locker',
  booth: 'Confession Booth',
};
export const roomFeatures = {
  ...features,
  gift: 'Gift',
  hallucination: 'Crate',
  silverPile: 'Silver Pile',
  treasure: 'Treasure chest',
  rest: 'Rest site',
};
const row = (name, needs, effect) => ({ name, needs: needs ? needs.split('+') : [], effect });
export const encounters = {
  darkroom: [
    row('Retouch a photo', 'Eye', { silver: -15, method: 'reforge' }),
    row('Burn a negative', 'Fire', { hp: -6, method: 'melt' }),
    row('Spoil the film', '', { luck: -1 }),
    row('Spill the developer', '', { hp: -4 }),
  ],
  detention: [
    row('Open the confiscation drawer', 'Pick', { luck: -1, silver: 25 }),
    row('Climb out the window', 'Sneak', { hp: -4, luck: 1 }),
    row('Sign the ledger', '', { afflict: true }),
  ],
  blood: [
    row('Get a transfusion', 'Heal', { silver: -10, hp: 12 }),
    row('Sell a pint under a false name', 'Mask', { hp: -8, silver: 25 }),
    row('Donate blood', '', { hp: -4 }),
    row('Skip your appointment', '', { luck: -1 }),
  ],
  gym: [
    row('Rescue the first aid kit', 'Rope', { luck: -1, cleanse: true }),
    row('Retrieve your lucky shoes', 'Boot', { hp: -6, luck: 2 }),
    row('Restart the boiler', 'Hammer+Fire', { silver: -15, method: 'reforge', count: 2 }),
    row('Swim for the exit', '', { hp: -4 }),
  ],
  dance: [
    row('Follow the beat', 'Ear', { hp: -4, sanity: 1 }),
    row('Steal the crown', 'Mask', { afflict: true, silver: 30 }),
    row('Bribe the chaperone', 'Sneak', { silver: -10, luck: 2 }),
    row('Dance until dawn', '', { target: 3 }),
  ],
  kiln: [
    row('Chip it free', 'Pick', { cinder: 1, silver: 10 }),
    row('Fire a lucky charm', 'Fire', { cinder: 1, luck: 1 }),
  ],
  incinerator: [
    row('Break the grate', 'Hammer', { cinder: 1, silver: 15 }),
    row('Pull out the tray', 'Rope', { cinder: 1, sanity: 1 }),
  ],
  mascot: [
    row('Find the glowing seam', 'Eye', { cinder: 1, hp: 8 }),
    row('Wear the head', 'Mask', { cinder: 1, cleanse: true }),
  ],
  locker: [
    row('Pry off the lid', 'Hammer', { luck: 1 }),
    row('Open the cash box', 'Pick', { silver: 15 }),
    row('Take both', 'Hammer+Pick', { luck: 1, silver: 15 }),
  ],
  booth: [
    row('Hear another confession', 'Ear', { cleanse: true }),
    row('Make amends', 'Heal', { sanity: 1 }),
  ],
};
export const boothServices = [
  row('Lift an Affliction', '', { silver: -15, cleanse: true }),
  row('Restore Sanity', '', { silver: -15, sanity: 1 }),
];
export const cinderSites = ['kiln', 'incinerator', 'mascot'];
