import * as T from './three.mjs';
import { roomModel } from './rooms.mjs';
import { model } from './tape.mjs';
import { banks, riserHeight } from './tape-fixtures.mjs';
import { sound } from './tape-sound.mjs';

// The camera looks west. Positive Z is screen left, just as in the real room.
const [left, middle, right] = [...banks].sort((a, b) => b.z - a.z);
const start = { z: 1.4 };
const pause = 0.98;
const stops = [];
for (const to of [left, right, left, middle, left]) {
  const previous = stops.at(-1);
  const from = previous?.to ?? start;
  const depart = previous ? previous.arrive + pause : 0.38;
  const arrive = depart + Math.abs(to.z - from.z) / 2.72;
  stops.push({ from, to, depart, arrive, click: arrive + 0.48 });
}

// Leave a clear view of the plate and the pointing hand at each stop.
// On reversals the followers take the inside lanes on the top riser.
function place(bank, i) {
  if (!i) return bank.z + 0.7;
  if (bank === right) return bank.z + 0.95 + i;
  if (bank === middle) return bank.z - i * 0.86;
  return bank.z - i;
}

function move(student, i, t) {
  const time = t - i * 0.26;
  const leg = stops.find(s => time < s.arrive + pause) ?? stops.at(-1);
  const { from, to, depart, arrive } = leg;
  const p = Math.min(1, Math.max(0, (time - depart) / (arrive - depart)));
  const a = place(from, i), b = place(to, i);
  const z = a + (b - a) * p;
  const x = to.x + 0.48 + i * 0.74;
  student.position.set(x, riserHeight(x, z), z);
  const walk = p > 0 && p < 1;
  const gesture = !i && time >= arrive + 0.23 && time < arrive + 0.8;
  // The pointing hand is left of the model origin in the baked clip.
  const face = (bank, at) => Math.atan2(to.x - x, bank.z - at) + (i ? 0 : 0.36);
  const direction = b > a ? 0 : -Math.PI;
  const turn = Math.max(0, Math.min(1, (time - arrive) / 0.2));
  const leave = Math.max(0, Math.min(1, 1 - (time - depart) / 0.2));
  student.rotation.y = direction + (face(to, b) - direction) * turn + (face(from, a) - direction) * leave;
  student.userData.pose(walk ? 'walk' : gesture ? 'point' : 'idle', t + i * 0.31);
}

function musicLights(scene, game, party) {
  const room = roomModel(game.school.rehearsal, true, true, []);
  room.position.set(1024, 0, 1024);
  scene.add(room);
  const students = party.map(id => {
    const student = model(id, 2.04);
    student.name = id;
    room.add(student);
    return student;
  });
  const lamps = banks.map(({ z }) => {
    const strip = new T.Mesh(new T.BoxGeometry(0.16, 0.105, 2.32), new T.MeshBasicMaterial());
    strip.position.set(-7.77, 3.79, z);
    room.add(strip);
    return strip;
  });
  const bulbs = new Float32Array(16);
  const colour = new T.Vector3(0.67, 1.26, 1.04);
  let played = 0;
  return {
    ready: Promise.all(students.map(s => s.userData.ready)).then(() => {
      if (students.some(s => !s.children.length)) throw Error('Missing student model');
    }),
    duration: stops.at(-1).click + 1.2,
    frame(t, camera, u) {
      const reach = Math.max(5.8 / camera.aspect, 2.65) / Math.tan(camera.fov * Math.PI / 360);
      const target = room.position.clone().add(new T.Vector3(-6.65, 2.05, 0));
      camera.position.set(1, 0.34, 0.08).normalize().multiplyScalar(reach).add(target);
      camera.lookAt(target);
      students.forEach((student, i) => move(student, i, t));
      const on = new Set(banks);
      let step = 0;
      for (const stop of stops) {
        if (t < stop.click) break;
        if (!on.delete(stop.to)) on.add(stop.to);
        if (++step > played) { played = step; sound.sfx('switch'); }
      }
      u.tSmall.value = colour;
      u.tBulbs.value = bulbs;
      bulbs.fill(0);
      banks.forEach((bank, i) => {
        lamps[i].material.color.set(on.has(bank) ? 0xd4ffec : 0x24212a);
        if (on.has(bank)) bulbs.set([room.position.x - 6.1, 3.85, room.position.z + bank.z, 0.49], i * 4);
      });
      u.tDark.value = on.size ? 0 : 1;
      u.tPower.value = on.size ? 1 : 0;
    },
  };
}

export const recordings = new Map([['music-lights', musicLights]]);
