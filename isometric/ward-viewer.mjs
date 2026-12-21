import * as T from './three.mjs';
import { unit } from './rooms.mjs';
import { framing } from './camera.mjs';
import { dioramas, exteriorDistance, loadRoom } from './exterior.mjs';

const $ = (id) => document.getElementById(id);
const canvas = document.querySelector('canvas');
const url = new URL(location.href);
const key = url.searchParams.get('room');
const id = Object.hasOwn(dioramas, key) ? key : 'nurse';
const roomInfo = dioramas[id];
const wing = { west: 'West Wing', east: 'East Annex', field: 'Field House' }[roomInfo.layout];
$('wing').textContent = 'HELL PROM  /  ' + wing.toUpperCase();
document.title = roomInfo.title + ' · Hell Prom';
document.querySelector('h1').textContent = roomInfo.title;
document.querySelector('a.play').href = './isometric-exterior-1.html?setup=1&layout=' + roomInfo.layout;
$('scene').setAttribute('aria-label', wing + ' ' + roomInfo.name);
for (const [value, { name }] of Object.entries(dioramas))
  $('room').add(new Option(name, value, false, id === value));
$('room').onchange = () => {
  url.searchParams.set('room', $('room').value);
  location.assign(url.href);
};
const rad = Math.PI / 180;
const diagonal = Math.SQRT1_2;
const right = new T.Vector3(diagonal, 0, -diagonal);
const center = new T.Vector3();
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, 1, 0.05, 1000);
const wire = new T.MeshBasicMaterial({
  wireframe: true,
  color: 0xffcb88,
  depthTest: false,
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
});
let renderer,
  entries,
  distance,
  pitch,
  preset,
  fitted = true,
  mode = 'art';
const switches = [];
const toward = () => new T.Vector3(diagonal * Math.cos(pitch), Math.sin(pitch), diagonal * Math.cos(pitch));
const up = () => new T.Vector3().crossVectors(toward(), right);
const orthographic = () => $('camera').selectedIndex === 1;

function draw() {
  const half = distance * Math.tan(17 * rad);
  camera.position.copy(center).addScaledVector(toward(), distance);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  if (orthographic()) {
    camera.projectionMatrix.makeOrthographic(
      -half * camera.aspect,
      half * camera.aspect,
      half,
      -half,
      0.05,
      1000
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  $('pose').textContent = orthographic() ? 'Orthographic' : '34° FOV · ' + distance.toFixed(1) + ' units';
  $('degrees').textContent = Math.round(pitch / rad) + '°';
  $('pitch').value = pitch / rad;
  for (const b of $('angles').children) b.setAttribute('aria-pressed', Number(b.dataset.lens) === preset);
  for (const b of $('style').children) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  let count = 0;
  for (const e of entries) {
    e.surface.visible = e.on && mode !== 'wire';
    e.lines.visible = e.on && mode !== 'art';
    if (e.on) count += e.triangles;
  }
  $('count').textContent = count;
  renderer.render(scene, camera);
}
function frame() {
  const points = [];
  const axes = [right, up(), toward()];
  // The side shader needs an oversized receiver at grazing angles. Frame the
  // painted bank in texture mode and the full receiver when inspecting wires.
  for (const { on, surface, fits } of entries)
    if (on) {
      const receiver = mode === 'art' && fits ? entries.find((e) => e.label === fits).surface : surface;
      const pos = receiver.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const v = new T.Vector3().fromBufferAttribute(pos, i);
        points.push(axes.map((axis) => v.dot(axis)));
      }
    }
  if (!points.length) return draw();
  const middle = axes.map((_, i) => {
    const values = points.map((p) => p[i]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });
  center.set(0, 0, 0);
  axes.forEach((v, i) => center.addScaledVector(v, middle[i]));
  const aspect = camera.aspect;
  const margin = Math.max(0.67, 1 - 105 / canvas.clientHeight);
  const fitDistance = () =>
    Math.max(
      2,
      ...points.map(
        ([x, y, z]) =>
          Math.max(Math.abs(x - middle[0]) / (aspect * 0.89), Math.abs(y - middle[1]) / margin) /
            Math.tan(17 * rad) +
          (orthographic() ? 0 : z - middle[2])
      )
    );
  distance = fitDistance();
  // Perspective makes the front of a long island much larger than its far edge.
  // Recenter in screen space before taking the final fit.
  if (!orthographic()) {
    for (let i = 0; i < 3; i++) {
      for (const axis of [0, 1]) {
        const slopes = points.map((p) => (p[axis] - middle[axis]) / (distance + middle[2] - p[2]));
        const shift = (distance * (Math.min(...slopes) + Math.max(...slopes))) / 2;
        middle[axis] += shift;
        center.addScaledVector(axes[axis], shift);
      }
      distance = fitDistance();
    }
  }
  fitted = true;
  preset = null;
  draw();
}
function gameAngle(zoom) {
  const lens = framing(zoom, camera.aspect, 3);
  center.set(0, lens.height, 0);
  pitch = lens.pitch * rad;
  distance = exteriorDistance(lens.dist, camera.aspect, zoom, roomInfo.scale);
  $('camera').selectedIndex = 0;
  fitted = false;
  preset = zoom;
  draw();
}
function resize() {
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  if (fitted) frame();
  else if (preset != null) gameAngle(preset);
  else draw();
}
function zoomBy(factor) {
  distance = Math.min(500, Math.max(1.5, distance * factor));
  fitted = false;
  preset = null;
  draw();
}
function pan(x, y) {
  const factor = (2 * distance * Math.tan(17 * rad)) / canvas.clientHeight;
  center.addScaledVector(right, -x * factor).addScaledVector(up(), y * factor);
  fitted = false;
  preset = null;
  draw();
}
function updateChecks() {
  for (const { input, items } of switches) {
    input.checked = items.every((e) => e.on);
    input.indeterminate = !input.checked && items.some((e) => e.on);
  }
  draw();
}
function row(parent, name, items, children) {
  const branch = document.createElement('div');
  branch.className = 'branch';
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = true;
  input.onchange = () => {
    for (const e of items) e.on = input.checked;
    updateChecks();
  };
  switches.push({ input, items });
  label.append(input, name);
  const count = document.createElement('span');
  count.className = 'number';
  count.textContent = items.reduce((s, e) => s + e.triangles, 0);
  count.title = 'Triangles';
  if (children) {
    const expander = document.createElement('button');
    expander.className = 'expander';
    expander.textContent = '›';
    expander.setAttribute('aria-label', 'Parts of ' + name);
    expander.setAttribute('aria-expanded', 'false');
    expander.onclick = () => {
      children.hidden = !children.hidden;
      expander.setAttribute('aria-expanded', !children.hidden);
    };
    branch.append(expander);
  }
  branch.append(label, count);
  if (children) {
    const focus = document.createElement('button');
    focus.textContent = 'Solo';
    focus.setAttribute('aria-label', 'Solo ' + name);
    focus.onclick = () => {
      for (const e of entries) e.on = items.includes(e);
      updateChecks();
      frame();
    };
    branch.append(focus);
  }
  parent.append(branch);
  if (children) parent.append(children);
}
function controls() {
  const groups = new Map();
  for (const e of entries) {
    const name = ['Cotton', 'Reeds', 'Bloom'].includes(e.group)
      ? 'Marsh flowers'
      : e.group === 'Rock'
        ? 'Salt rocks'
        : e.id;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(e);
  }
  for (const [name, items] of groups) {
    const child = document.createElement('div');
    child.className = 'sub';
    child.hidden = true;
    row($('tree'), name, items, child);
    for (const e of items)
      row(child, items[0].id === items.at(-1).id ? e.label : e.id + ' · ' + e.label, [e]);
  }
  $('reset').onclick = () => {
    for (const e of entries) e.on = true;
    updateChecks();
    frame();
  };
  $('fit').onclick = frame;
  $('minus').onclick = () => zoomBy(1.2);
  $('plus').onclick = () => zoomBy(1 / 1.2);
  $('camera').onchange = () => {
    preset = null;
    fitted ? frame() : draw();
  };
  $('pitch').oninput = () => {
    pitch = Number($('pitch').value) * rad;
    preset = null;
    fitted ? frame() : draw();
  };
  for (const b of $('style').children)
    b.onclick = () => {
      mode = b.dataset.mode;
      fitted ? frame() : draw();
    };
  for (const b of $('angles').children) b.onclick = () => gameAngle(Number(b.dataset.lens));
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * 0.001));
  };
  let last;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    pan(e.clientX - last[0], e.clientY - last[1]);
    last = [e.clientX, e.clientY];
  };
  canvas.onkeydown = (e) => {
    const step = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key];
    if (step) pan(...step);
    else if (e.key === '+' || e.key === '=') zoomBy(0.85);
    else if (e.key === '-') zoomBy(1.2);
    else return;
    e.preventDefault();
  };
}
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const build = await loadRoom({ id, name: roomInfo.name }, unit, { inspect: true });
  const room = build();
  scene.add(room);
  entries = room.children.map((surface) => {
    const lines = new T.Mesh(surface.geometry, wire);
    lines.renderOrder = 10;
    scene.add(lines);
    return { ...surface.userData, surface, lines, on: true };
  });
  pitch = 35.26438968 * rad;
  controls();
  resize();
  new ResizeObserver(resize).observe(canvas);
  $('status').hidden = true;
} catch (error) {
  console.error(error);
  $('status').textContent = 'Room unavailable. Check WebGL 2 and reload to retry.';
}
