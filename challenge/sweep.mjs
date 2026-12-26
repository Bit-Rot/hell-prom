import { TextureLoader, Vector3 } from '../isometric/three.mjs';

export async function loadSweep(snowClock) {
  const url = new URL('../assets/isometric/riso/paint-drybrush.webp', import.meta.url);
  const brush = await new TextureLoader().loadAsync(url.href);
  brush.wrapS = brush.wrapT = 1000; // RepeatWrapping
  return sphericalSweep(brush, snowClock);
}

// Use the final view position so billboards and ordinary meshes share one
// world-space field. Measuring distance per pixel keeps large floor quads round.
function mask(material, uniforms) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const snow = !!uniforms.sweepTime;
  material.customProgramCacheKey = () => key + (snow ? '/sweep-snow' : '/sweep');
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      'varying vec3 sweepPoint;\n' +
      shader.vertexShader.replace(
        '#include <logdepthbuf_vertex>',
        `sweepPoint = cameraPosition + (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;
       #include <logdepthbuf_vertex>`,
      );
    shader.fragmentShader =
      `
      varying vec3 sweepPoint;
      uniform bool sweepActive;
      uniform vec3 sweepCenter;
      uniform sampler2D sweepBrush;
      uniform float sweepRadius, sweepTile, sweepWidth;
      ${snow ? 'uniform float sweepTime, sweepSnowWidth;' : ''}
    ` +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
       ${snow ? 'float sweepSnow = 0., sweepGrain = 0.;' : ''}
       if (sweepActive) {
         vec3 p = sweepPoint / sweepTile;
         vec3 weights = abs(cross(dFdx(p), dFdy(p)));
         weights /= max(dot(weights, vec3(1.)), 1e-12);
         vec3 samples = vec3(texture2D(sweepBrush, p.yz).r,
                             texture2D(sweepBrush, p.xz).r,
                             texture2D(sweepBrush, p.xy).r);
         float ink = dot(weights, samples);
         float edge = sweepRadius - (distance(sweepPoint, sweepCenter) + ink * sweepWidth);
         if (edge <= 0.) discard;
         ${snow ? `
         // Grain stays in video pixels while the brush moves through the world.
         float coverage = smoothstep(0., sweepSnowWidth, edge);
         vec2 cell = floor(gl_FragCoord.xy) + floor(sweepTime * 24.) * vec2(17., 73.);
         vec3 h = fract(cell.xyx * vec3(.1031, .1030, .0973));
         h += dot(h, h.yzx + 33.33);
         vec2 noise = fract((h.xx + h.yz) * h.zy);
         if (noise.x > coverage * 2.) discard;
         sweepSnow = 1. - smoothstep(.18, 1., coverage);
         sweepGrain = noise.y;` : ''}
       }`,
      );
    if (snow) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <colorspace_fragment>',
        `#include <colorspace_fragment>
         gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(sweepGrain), sweepSnow);`,
      );
    }
  };
}

// Install once, before a room's first render. Each mesh has its own switch
// because a prop (including the boss door) can become the next subject.
export function sphericalSweep(brush, snowClock) {
  // A collected prop can still be dissolving as another pickup or room
  // reveal begins. Keep the mask parameters independent for each material.
  const masks = new WeakMap();
  function prepare(model) {
    model.traverse(({ material }) => {
      if (!material || masks.has(material)) return;
      const uniforms = {
        sweepActive: { value: false },
        sweepBrush: { value: brush },
        sweepCenter: { value: new Vector3() },
        sweepRadius: { value: 0 },
        sweepTile: { value: 0 },
        sweepWidth: { value: 0 },
      };
      if (snowClock) {
        uniforms.sweepTime = snowClock;
        uniforms.sweepSnowWidth = { value: 0 };
      }
      masks.set(material, uniforms);
      mask(material, uniforms);
      material.needsUpdate = true;
    });
  }

  function begin({ hero, subject, ...context }) {
    // Freeze the focus before the actors start arcing toward the camera.
    const origin = subject.getWorldPosition(new Vector3()).lerp(hero.position, 0.5).setY(0);
    return sweep({ ...context, origin });
  }

  function sweep({ parts, markers = [], origin, room, tuning, radius, manageVisibility = true }) {
    const { brushSize, sweepWidth } = tuning;
    const snowWidth = snowClock ? tuning.snowWidth : 0;
    const center = origin.clone();
    let roomRadius = room ? Math.hypot(room.width, room.depth) * 0.5 + center.distanceTo(room.center) : 0;
    const enabled = [];
    let reach = roomRadius;
    for (const part of parts) {
      part.updateWorldMatrix(true, true);
      // Tape manages its own visibility (lights, watchers and alternate rooms).
      // Give those meshes the same field even if they appear mid-sweep.
      const visit = (mesh) => {
        if (!mesh.material) return;
        const uniforms = masks.get(mesh.material);
        uniforms.sweepCenter.value.copy(center);
        uniforms.sweepTile.value = brushSize;
        uniforms.sweepWidth.value = sweepWidth;
        if (snowClock) uniforms.sweepSnowWidth.value = snowWidth;
        uniforms.sweepActive.value = true;
        enabled.push(uniforms);
        if (radius != null) return;
        const geometry = mesh.geometry;
        if (!geometry.boundingSphere) geometry.computeBoundingSphere();
        const bounds = geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
        // Foot-anchored sprites extend beyond the centered unit quad.
        const distance = center.distanceTo(bounds.center);
        if (!room) roomRadius = Math.max(roomRadius, distance);
        reach = Math.max(reach, distance + bounds.radius * (mesh.isSprite ? 2 : 1));
      };
      if (manageVisibility) part.traverseVisible(visit);
      else part.traverse(visit);
    }
    // Carry the trailing edge past the last surface before removing the mask.
    const local = roomRadius + sweepWidth * 0.5 + snowWidth * 0.25;
    const outer = reach + sweepWidth + snowWidth;
    function apply(progress) {
      // Clear distant rooms quickly even on a fully explored floor. Spend
      // most of the shot sweeping across the room containing the subjects.
      const left = 1 - progress;
      const size =
        radius == null ? local * left + (outer - local) * left ** 12 : (radius + sweepWidth + snowWidth) * left;
      for (const uniforms of enabled) uniforms.sweepRadius.value = size;
      if (manageVisibility) for (const part of parts) part.visible = progress < 1;
      for (const { node } of markers) node.style.opacity = String(Math.max(0, 1 - progress * 4));
    }
    function dispose() {
      for (const uniforms of enabled) uniforms.sweepActive.value = false;
      if (manageVisibility) for (const part of parts) part.visible = true;
      for (const { node } of markers) node.style.opacity = '';
    }
    return { apply, dispose };
  }
  return { prepare, begin, sweep };
}
