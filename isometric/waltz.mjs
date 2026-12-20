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

export function tintCutout(material, name, { boards = false, back, openings = [] } = {}) {
  const swatches = colors[name].map((hex) => new T.Color(hex));
  // Repeat a parallelogram of plain boards from the Hallway drawing.
  // Use continuous derivatives so mip selection stays stable at tile edges.
  let sample = boards
    ? `mat2 tile = mat2(209., 110., -331., 181.);
       vec2 size = vec2(1774., 887.);
       vec2 uv = (vec2(612., 132.) + tile * fract(vMapUv)) / size;
       vec2 span = (tile * vMapUv) / size;
       vec4 texel = textureGrad(map, uv, dFdx(span), dFdy(span));`
    : 'vec4 texel = texture2D(map, vMapUv);';
  if (name === 'door') {
    // Share one arch mask between the fixed frame and moving panel. Undo the
    // drawing's isometric slope before mapping the straight-on reverse print.
    sample += `
      vec2 pixel = vMapUv * vec2(1097., 1434.);
      vec2 arch = vec2((pixel.x - 533.) / 268., min(0., (pixel.y - 460. - 0.24 * (pixel.x - 533.)) / 310.));
      bool panel = dot(arch, arch) <= 1.;`;
    sample += back ? `
      if (!panel) discard;
      vec2 reverseUV = vec2(0.5 - arch.x * 0.5,
        1. - (1023. + (pixel.x - 148.) * 445. / 770. - pixel.y) / 1100.);
      if (!gl_FrontFacing) {
        texel.rgb = texture2D(doorBack, reverseUV).rgb;
        if (dot(arch, arch) > 0.91 || reverseUV.y > 0.987) texel.rgb = vec3(0.);
      }`
      : 'if (panel) discard;';
  }
  if (name === 'tower') {
    // Remove the ink filling the mouth, preserving the fangs and lintel.
    sample += `
      vec2 pixel = vMapUv * vec2(1122., 1402.);
      if (pixel.x > 410. && pixel.x < 753. && pixel.y > 726. && texel.r < 0.08) discard;`;
  }
  const holes = name === 'wall' ? openings.length : 0;
  if (holes) {
    // Each anchor stores the frame's local X/Z and the cut radius in Y.
    sample += `
      for (int i = 0; i < ${holes}; i++) {
        vec3 anchor = openings[i];
        vec2 delta = roomPoint.xz - anchor.xz;
        float rise = max(0., roomPoint.y - 2.1 * anchor.y);
        if (dot(delta, delta) + rise * rise < anchor.y * anchor.y) discard;
      }`;
  }
  const program = holes ? 'wall:' + holes : name === 'door' || name === 'tower' ? name : 'cutout';
  material.customProgramCacheKey = () => back ? 'leaf' : boards ? 'boards' : program;
  material.onBeforeCompile = (shader) => {
    if (holes) {
      shader.uniforms.openings = { value: openings };
      shader.vertexShader = 'varying vec3 roomPoint;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nroomPoint = position;'
      );
      shader.fragmentShader = `varying vec3 roomPoint;\nuniform vec3 openings[${holes}];\n` + shader.fragmentShader;
    }
    if (back) {
      shader.uniforms.doorBack = { value: back };
      shader.fragmentShader = 'uniform sampler2D doorBack;\n' + shader.fragmentShader;
    }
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
