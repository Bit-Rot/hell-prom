import * as T from './three.mjs';
import { roomModel } from './rooms.mjs';
import { banks } from './tape-fixtures.mjs';
import { sound } from './tape-sound.mjs';

// The camera looks west. Positive Z is screen left, just as in the real room.
const [left, middle, right] = [...banks].sort((a, b) => b.z - a.z);
const sequence = [left, right, left, middle, left];
const firstClick = 1.3, interval = 1, darkHold = 0.9;

function musicLights(scene, game) {
  const room = roomModel(game.school.rehearsal, true, true, []);
  room.position.set(1024, 0, 1024);
  scene.add(room);
  const fixtures = banks.map(({ x, y, z }) => {
    const strip = new T.Mesh(new T.BoxGeometry(0.16, 0.105, 2.32), new T.MeshBasicMaterial());
    strip.position.set(-7.77, 3.79, z);
    const toggle = new T.Mesh(new T.BoxGeometry(0.16, 0.08, 0.11), new T.MeshBasicMaterial());
    toggle.position.set(x + 0.1, y, z);
    room.add(strip, toggle);
    return { strip, toggle };
  });
  const target = room.position.clone().add(new T.Vector3(-6.65, 1.85, 0));
  const bulbs = new Float32Array(16);
  const colour = new T.Vector3(0.67, 1.26, 1.04);
  let played = 0;
  return {
    duration: firstClick + (sequence.length - 1) * interval + darkHold,
    frame(t, camera, u) {
      const reach = Math.max(5.8 / camera.aspect, 2.65) / Math.tan(camera.fov * Math.PI / 360);
      camera.position.set(1, 0.34, 0).normalize().multiplyScalar(reach).add(target);
      camera.lookAt(target);
      const on = new Set(banks);
      for (const [i, bank] of sequence.entries()) {
        if (t < firstClick + i * interval) break;
        if (!on.delete(bank)) on.add(bank);
        if (i >= played) { played = i + 1; sound.sfx('switch'); }
      }
      u.tSmall.value = colour;
      u.tBulbs.value = bulbs;
      bulbs.fill(0);
      banks.forEach((bank, i) => {
        const { strip, toggle } = fixtures[i];
        const lit = on.has(bank);
        strip.material.color.set(lit ? 0xd4ffec : 0x24212a);
        toggle.rotation.z = lit ? 0.7 : -0.7;
        toggle.position.y = bank.y + (lit ? 0.05 : -0.05);
        toggle.material.color.set(lit ? 0xfff6de : 0x756d72);
        if (lit) bulbs.set([room.position.x - 6.1, 3.85, room.position.z + bank.z, 0.49], i * 4);
      });
      u.tDark.value = on.size ? 0 : 1;
      u.tPower.value = on.size ? 1 : 0;
    },
  };
}

export const recordings = new Map([['music-lights', musicLights]]);
