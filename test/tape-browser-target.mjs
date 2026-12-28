// Run the same world fixtures against either experiment.
export const cards = process.env.TAPE_MECH === 'cards';
export function tapeURL(base, query = '?calm=1') {
  const page = cards ? 'isometric-cards.html' : 'isometric-tape.html';
  return new URL(page + query, new URL(process.env.EXPERIMENTS_URL ?? '.', base)).href;
}
