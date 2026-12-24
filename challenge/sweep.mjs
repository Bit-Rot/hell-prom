import { TextureLoader, Vector3 } from '../isometric/three.mjs';

export async function loadSweep() {
  const url = new URL('../assets/isometric/riso/paint-drybrush.webp', import.meta.url);
  const brush = await new TextureLoader().loadAsync(url.href);
  brush.wrapS = brush.wrapT = 1000; // RepeatWrapping
  return sphericalSweep(brush);
}

// Use the final view position so billboards and ordinary meshes share one
// world-space field. Measuring distance per pixel keeps large floor quads round.
function mask(material, uniforms) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '/sweep';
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
    ` +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
       if (sweepActive) {
         vec3 p = sweepPoint / sweepTile;
         vec3 weights = abs(cross(dFdx(p), dFdy(p)));
         weights /= max(dot(weights, vec3(1.)), 1e-12);
         vec3 samples = vec3(texture2D(sweepBrush, p.yz).r,
                             texture2D(sweepBrush, p.xz).r,
                             texture2D(sweepBrush, p.xy).r);
         float ink = dot(weights, samples);
         if (distance(sweepPoint, sweepCenter) + ink * sweepWidth >= sweepRadius) discard;
       }`,
      );
  };
}

// Install once, before a room's first render. Each mesh has its own switch
// because a prop (including the boss door) can become the next subject.
export function sphericalSweep(brush) {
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
      masks.set(material, uniforms);
      mask(material, uniforms);
    });
  }

  function begin({ hero, subject, ...context }) {
    // Freeze the focus before the actors start arcing toward the camera.
    const origin = subject.getWorldPosition(new Vector3()).lerp(hero.position, 0.5).setY(0);
    return sweep({ ...context, origin });
  }

  function sweep({ parts, markers = [], origin, room, tuning, radius }) {
    const { brushSize, sweepWidth } = tuning;
    const center = origin.clone();
    let roomRadius = room ? Math.hypot(room.width, room.depth) * 0.5 + center.distanceTo(room.center) : 0;
    const enabled = [];
    let reach = roomRadius;
    for (const part of parts) {
      part.updateWorldMatrix(true, true);
      part.traverseVisible((mesh) => {
        if (!mesh.material) return;
        const uniforms = masks.get(mesh.material);
        uniforms.sweepCenter.value.copy(center);
        uniforms.sweepTile.value = brushSize;
        uniforms.sweepWidth.value = sweepWidth;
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
      });
    }
    const local = roomRadius + sweepWidth * 0.5;
    const outer = reach + sweepWidth;
    function apply(progress) {
      // Clear distant rooms quickly even on a fully explored floor. Spend
      // most of the shot sweeping across the room containing the subjects.
      const left = 1 - progress;
      const size =
        radius == null ? local * left + (outer - local) * left ** 12 : (radius + sweepWidth) * left;
      for (const uniforms of enabled) uniforms.sweepRadius.value = size;
      for (const part of parts) part.visible = progress < 1;
      for (const { node } of markers) node.style.opacity = String(Math.max(0, 1 - progress * 4));
    }
    function dispose() {
      for (const uniforms of enabled) uniforms.sweepActive.value = false;
      for (const part of parts) part.visible = true;
      for (const { node } of markers) node.style.opacity = '';
    }
    return { apply, dispose };
  }
  return { prepare, begin, sweep };
}
