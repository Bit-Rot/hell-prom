import * as T from './three.mjs';

// The Last Waltz. Entries map the ink, red, gold and cream of each
// original drawing to its new colors, in order. Keep the floor emblem
// close to the boards in value and reserve peach highlights for props.
const colors = {
  floor:   [0x321829, 0x9c2b57, 0x511f40, 0xb35c80],
  wall:    [0x170e1a, 0x74295a, 0x933567, 0xad6491],
  tower:   [0x140c16, 0xad2b5d, 0xeba587, 0xf8c9ad],
  bell:    [0x20101d, 0x89263b, 0xe2a382, 0xebae96],
  lockers: [0x1c101e, 0x78345e, 0xc88572, 0xebae96],
  door:    [0x1c101e, 0xda3368, 0x962b5c, 0xf8c9ad],
  tongue:  [0x26111a, 0xda3368, 0xc3486e, 0xebae96],
  chest:   [0x21101e, 0xed5483, 0xffce86, 0xffe5c9],
};

export function tintCutout(material, name, boards = false) {
  const swatches = colors[name].map((hex) => new T.Color(hex));
  // Repeat a parallelogram of plain boards from the Hallway drawing.
  // Use continuous derivatives so mip selection stays stable at tile edges.
  const sample = boards
    ? `mat2 tile = mat2(209., 110., -331., 181.);
       vec2 size = vec2(1774., 887.);
       vec2 uv = (vec2(612., 132.) + tile * fract(vMapUv)) / size;
       vec2 span = (tile * vMapUv) / size;
       vec4 texel = textureGrad(map, uv, dFdx(span), dFdy(span));`
    : 'vec4 texel = texture2D(map, vMapUv);';
  material.customProgramCacheKey = () => boards ? 'boards' : 'cutout';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.palette = { value: swatches };
    // Three samples sRGB maps in linear space. In these warm prints red
    // carries the main shapes, green separates gold and blue picks out ivory.
    shader.fragmentShader = 'uniform vec3 palette[4];\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `${sample}
       vec3 paint = mix(palette[0], palette[1], texel.r);
       paint = mix(paint, palette[2], smoothstep(0.025, 0.52, texel.g));
       paint = mix(paint, palette[3], smoothstep(0.045, 0.34, texel.b));
       diffuseColor *= vec4(paint, texel.a);`
    );
  };
}

// Keep procedural neighbors and the loading fallback in the same range.
// These meshes have vertex colors and receive the scene's warm lighting.
const shadow = new T.Color(0x150e1c);
const plum = new T.Color(0x522546);
const berry = new T.Color(0x752442);
const blush = new T.Color(0xd97a92);
export function tintShell(mesh) {
  const colors = mesh.geometry.attributes.color;
  const c = new T.Color();
  for (let i = 0; i < colors.count; i++) {
    c.fromBufferAttribute(colors, i);
    const light = 0.3 * c.r + 0.55 * c.g + 0.15 * c.b;
    // Cooler materials lean plum and warmer ones lean berry. Preserve
    // differences between rooms and keep bright trim distinct from walls.
    const warmth = Math.max(0, Math.min(1, 0.4 + c.r - c.b));
    c.lerpColors(plum, berry, warmth);
    c.lerp(shadow, Math.max(0, 1 - light / 0.54));
    if (light > 0.54) c.lerp(blush, (light - 0.54) / 0.46);
    colors.setXYZ(i, c.r, c.g, c.b);
  }
}
