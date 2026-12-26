// Fixed version 3-Q, byte mode. A 1 is a dark tile. Payload verified from screenshots.
export const mosaic = [
  '11111110101010110001101111111',
  '10000010011100010100101000001',
  '10111010001000111010001011101',
  '10111010010101010111001011101',
  '10111010101110111001101011101',
  '10000010110101000110001000001',
  '11111110101010101010101111111',
  '00000000011010010000100000000',
  '01111111001101000000100110001',
  '00010001010110111011011111011',
  '10010110010111001010011000100',
  '10100000101011101000010111001',
  '11010110101001100111000000110',
  '10111001100011001101111111001',
  '01101111001101101000101111110',
  '01010000011111010000000111010',
  '01001010100001000111000010100',
  '10011101001001110101101111111',
  '10101111100101010100111110110',
  '10010101100011101000100111010',
  '10100110001101100001111110010',
  '00000000110101000001100010010',
  '11111110100101010000101010100',
  '10000010100100001011100010011',
  '10111010101100110100111111100',
  '10111010100001001001100000111',
  '10111010101110110011110111110',
  '10000010101111110000100011010',
  '11111110001101111101000011100',
];

// Tile tops share edges in one room mesh. The two code colours use the
// same porcelain finish in daylight. Four blank rows surround the symbol.
export function mosaicFloor({ box, glow }) {
  for (let z = -24; z <= 24; z++) for (let x = -24; x <= 24; x++) {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    glow(edge > 18 ? 13 : mosaic[z + 14]?.[x + 14] === '1' ? 11 : 12);
    const colour = edge === 22 ? 0x701329 : edge > 21 ? 0x454357
      : (x + z) % 2 ? 0xc3bfaf : 0xa09c98;
    box(x / 2, -.01, z / 2, .5, .02, .5, colour, false, 2);
  }
  glow(0);
}

// Recessed banks of organ pipes, brass rails and emergency strip lights.
export function mosaicWalls({ box, glow }, room) {
  for (const west of [false, true]) {
    const part = (u, y, inset, w, h, d, colour) => west
      ? box(-12.25 + inset, y, u, d, h, w, colour)
      : box(u, y, -12.25 + inset, w, h, d, colour);
    for (const mid of west ? [-9, 7.5, 10.5] : [-10, -7, -4, -1, 7, 10]) {
      part(mid, 1.57, .09, 2.74, 3.1, .14, 0x380d1a);
      for (let i = -4; i <= 4; i++) {
        const h = 2.8 - Math.abs(i) * .35;
        const x = mid + i * .29;
        part(x, .39 + h / 2, .27, .225, h, .23, 0xaba9a0);
        part(x, .27 + h, .4, .145, .12, .025, 0x160d14);
        part(x, .39 + h, .27, .26, .06, .27, 0xbc985a);
      }
      part(mid, .58, .42, 2.82, .09, .08, 0xb97638);
      glow(1);
      part(mid, .26, .45, 2.63, .055, .075, 0xffbc77);
      glow(0);
    }
    for (let i = -12; i <= 12; i += 6) {
      part(i, 1.73, .1, .22, 3.46, .24, 0x58172a);
      glow(1);
      part(i, 3.36, .26, 1.8, .08, .21, 0xd6fff9);
      glow(0);
    }
  }
  const [x,y,z] = room.switchAt;
  box(x, y, z, .14, .65, .45, 0xe9e0c9);
  box(x + .1, y, z, .09, .25, .16, 0x220d14);
}
