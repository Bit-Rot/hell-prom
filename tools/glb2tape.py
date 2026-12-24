"""glb2tape.py <model.glb> <out-prefix> [--texture 128] [--borrow other.glb] [--clip name:frames:fps[:start:end][:pingpong]] [--pose name[=recipe]] ...

Flatten a GLB into what isometric/tape.mjs loads:
  <out>.json  indexed mesh, feet on the floor, one or more clips of vertex frames (int16)
  <out>.webp  a small texture

The game's trimmed three.js has no model loader and no skinning, so a rigged
and animated GLB is posed here, frame by frame, and played back in the game
as swapped vertex positions. A model with no skeleton becomes one clip of
one frame called "still".

  python3 tools/glb2tape.py talia-animated.glb assets/isometric/tape/models/talia \
      --clip idle:10:6:0:3:pingpong --clip walk:12:10

--pose adds a one-frame clip that is not an animation at all but a way of
standing, built here from the skeleton: sit, perch, cower, fallen, crossed,
hips, hang, point. They are how somebody shows what they feel in a game that
cannot afford a face. `--pose idle=rest` names the rig's own rest pose.
"""
import sys, json, struct, base64, io
import numpy as np
from PIL import Image

def load(path):
    data = open(path, 'rb').read()
    magic, version, length = struct.unpack('<4sII', data[:12])
    assert magic == b'glTF', 'not a GLB'
    off, chunks = 12, []
    while off < length:
        n, kind = struct.unpack('<II', data[off:off + 8])
        chunks.append((kind, data[off + 8:off + 8 + n]))
        off += 8 + n
    return json.loads(chunks[0][1]), chunks[1][1]

def accessor(g, bin_, i):
    a = g['accessors'][i]
    view = g['bufferViews'][a['bufferView']]
    comp = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
    width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    size = np.dtype(comp).itemsize * width
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride') or size
    if stride == size:
        out = np.frombuffer(bin_, comp, count=a['count'] * width, offset=start).reshape(a['count'], width)
    else:
        out = np.stack([np.frombuffer(bin_, comp, count=width, offset=start + k * stride) for k in range(a['count'])])
    if a.get('normalized'):
        out = out.astype(np.float32) / np.iinfo(comp).max
    return out

def trs(t, r, s):
    x, y, z, w = r
    m = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0], [0, 0, 0, 1]], np.float64)
    m[:3, :3] *= np.asarray(s, np.float64)[None, :]
    m[:3, 3] = t
    return m

def rest(node):
    return (np.array(node.get('translation', [0, 0, 0]), np.float64), np.array(node.get('rotation', [0, 0, 0, 1]), np.float64), np.array(node.get('scale', [1, 1, 1]), np.float64))

def sample(times, values, t, quat=False):
    i = int(np.searchsorted(times, t, side='right')) - 1
    if i < 0: return values[0]
    if i >= len(times) - 1: return values[-1]
    f = (t - times[i]) / max(times[i + 1] - times[i], 1e-9)
    a, b = values[i].astype(np.float64), values[i + 1].astype(np.float64)
    if quat and np.dot(a, b) < 0: b = -b
    v = a + (b - a) * f
    return v / np.linalg.norm(v) if quat else v

class Model:
    def __init__(self, path):
        self.g, self.bin = g, b = load(path)
        for ext in g.get('extensionsRequired', []):
            if 'draco' in ext or 'meshopt' in ext:
                sys.exit('compressed GLB: run `npx @gltf-transform/cli copy in.glb out.glb` first')
        self.nodes = g['nodes']
        self.parent = {}
        for i, n in enumerate(self.nodes):
            for c in n.get('children', []): self.parent[c] = i
        self.order = []
        def walk(i):
            self.order.append(i)
            for c in self.nodes[i].get('children', []): walk(c)
        for r in g['scenes'][g.get('scene', 0)]['nodes']: walk(r)
        self.mesh_node = next(i for i in self.order if 'mesh' in self.nodes[i])
        prim = g['meshes'][self.nodes[self.mesh_node]['mesh']]['primitives'][0]
        at = prim['attributes']
        self.pos = accessor(g, b, at['POSITION']).astype(np.float64)
        self.uv = accessor(g, b, at['TEXCOORD_0']).astype(np.float32) if 'TEXCOORD_0' in at else np.zeros((len(self.pos), 2), np.float32)
        self.index = accessor(g, b, prim['indices']).reshape(-1).astype(np.uint32) if 'indices' in prim else np.arange(len(self.pos), dtype=np.uint32)
        self.skin = None
        if 'skin' in self.nodes[self.mesh_node] and 'JOINTS_0' in at:
            skin = g['skins'][self.nodes[self.mesh_node]['skin']]
            self.skin = skin
            self.joints = accessor(g, b, at['JOINTS_0']).astype(np.int64)
            self.weights = accessor(g, b, at['WEIGHTS_0']).astype(np.float64)
            self.weights /= np.maximum(self.weights.sum(1, keepdims=True), 1e-9)
            self.ibm = accessor(g, b, skin['inverseBindMatrices']).astype(np.float64).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.image = None
        mat = g['materials'][prim['material']] if 'material' in prim else {}
        tex = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if tex is not None:
            src = g['images'][g['textures'][tex['index']]['source']]
            view = g['bufferViews'][src['bufferView']]
            self.image = Image.open(io.BytesIO(b[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']])).convert('RGB')
        self.anims = {}
        for a in g.get('animations', []):
            tracks = {}
            for ch in a['channels']:
                s = a['samplers'][ch['sampler']]
                tracks[(ch['target']['node'], ch['target']['path'])] = (accessor(g, b, s['input']).reshape(-1).astype(np.float64), accessor(g, b, s['output']))
            self.anims[a.get('name', 'clip')] = (tracks, max(float(t[0][-1]) for t in tracks.values()))

    def globals_(self, anim=None, t=0.0, pose=None):
        tracks = self.anims[anim][0] if anim else {}
        out = {}
        bone = lambda i: self.nodes[i].get('name', '').split(':')[-1]
        for i in self.order:
            T, R, S = rest(self.nodes[i])
            if 'matrix' in self.nodes[i] and not tracks:
                local = np.array(self.nodes[i]['matrix'], np.float64).reshape(4, 4).T
            else:
                if (i, 'translation') in tracks: T = sample(*tracks[(i, 'translation')], t)
                if (i, 'rotation') in tracks: R = sample(*tracks[(i, 'rotation')], t, True)
                if (i, 'scale') in tracks: S = sample(*tracks[(i, 'scale')], t)
                local = trs(T, R, S)
            out[i] = out[self.parent[i]] @ local if i in self.parent else local
            if pose:
                name, o = bone(i), out[i][:3, 3].copy()
                side = -1 if name.startswith('Right') else 1
                steps = pose.get(name) or pose.get(name.replace('Left', '').replace('Right', ''), []) if name != 'Hips' else []
                spin = np.eye(4)
                if name == 'Hips':
                    thigh = next((np.linalg.norm(np.array(rest(self.nodes[c])[0])) for c in self.order if bone(c) == 'LeftLeg'), 0.2) * np.linalg.norm(out[i][:3, 1])
                    if pose.get('lie'):
                        # On the floor, on their back, where the room put them.
                        spin = turn('x', -90)
                        out[i][1, 3] = o[1] = thigh * 0.5
                    if pose.get('drop'): out[i][1, 3] -= pose['drop'] * thigh; o[1] -= pose['drop'] * thigh
                for step in steps:
                    if isinstance(step[0], str): spin = turn(step[0], step[1] * (side if step[0] != 'x' and name[:4] in ('Left', 'Righ') and name not in pose else 1)) @ spin
                    else:
                        kid = next((c for c in self.nodes[i].get('children', []) if bone(c).endswith(LIMB.get(name.replace('Left', '').replace('Right', ''), '~'))), None)
                        if kid is None: continue
                        here = (spin @ out[i] @ np.append(rest(self.nodes[kid])[0], 1.0))[:3] - (spin[:3, :3] @ o + (o - spin[:3, :3] @ o))
                        want = np.array(step, float) * ([side, 1, 1] if name not in pose else [1, 1, 1])
                        cur = (out[i] @ np.append(rest(self.nodes[kid])[0], 1.0))[:3] - o
                        spin = aim(spin[:3, :3] @ cur, want) @ spin
                if steps or (name == 'Hips' and pose.get('lie')):
                    shift, back = np.eye(4), np.eye(4)
                    shift[:3, 3], back[:3, 3] = o, -o
                    out[i] = shift @ spin @ back @ out[i]
        return out

    def posed(self, anim=None, t=0.0, pose=None):
        G = self.globals_(anim, t, pose)
        v = np.c_[self.pos, np.ones(len(self.pos))]
        if self.skin is None:
            return (v @ G[self.mesh_node].T)[:, :3], None
        J = np.stack([G[j] @ self.ibm[k] for k, j in enumerate(self.skin['joints'])])
        out = np.zeros((len(v), 4))
        for k in range(4):
            out += self.weights[:, k:k + 1] * np.einsum('nij,nj->ni', J[self.joints[:, k]], v)
        # Where the body is, so a walk can be held in place.
        hips = self.skin['joints'][0]
        for j in self.skin['joints']:
            if 'hips' in self.nodes[j].get('name', '').lower(): hips = j
        return out[:, :3], G[hips][:3, 3]

# Key poses. Each joint is either turned about the model's own axes (x to its
# left, y up, z the way it faces: ('x', 20) leans a spine forward) or aimed:
# a bare (x, y, z) is the direction that bone should point, in the same axes.
# A name without Left/Right is both sides, mirrored. `drop` lowers the hips by
# that many thigh-lengths; `lie` puts the whole figure on its back.
POSES = {
    'rest': {},
    'sit': {'drop': 0.92, 'UpLeg': [(0.1, -0.04, 1)], 'Leg': [(0, -1, 0.06)], 'Spine': [('x', 6)], 'Arm': [(0.28, -0.72, 0.62)], 'ForeArm': [(-0.18, -0.12, 1)]},
    'perch': {'drop': 0.2, 'UpLeg': [(0.12, -0.3, 1)], 'LeftLeg': [(0, -1, 0.12)], 'RightLeg': [(0, -0.92, 0.38)], 'Spine': [('x', 8)], 'Neck': [('x', 6)]},
    'slump': {'drop': 0.92, 'UpLeg': [(0.1, -0.04, 1)], 'Leg': [(0, -1, 0.06)], 'Spine': [('x', 30)], 'Spine1': [('x', 24)], 'Neck': [('x', 30)], 'Arm': [(0.3, -0.25, 1)], 'ForeArm': [(-0.7, -0.05, 0.75)]},
    'cower': {'drop': 0.36, 'UpLeg': [(0.12, -0.72, 0.68)], 'Leg': [(0, -0.84, -0.54)], 'Spine': [('x', 22)], 'Spine1': [('x', 14)], 'Neck': [('x', 18)], 'Arm': [(0.5, 0.72, 0.5)], 'ForeArm': [(-0.78, 0.55, 0.05)]},
    'startle': {'Spine': [('x', -12)], 'Neck': [('x', -6)], 'Arm': [(0.82, 0.1, 0.35)], 'ForeArm': [(0.25, 0.92, 0.3)], 'LeftUpLeg': [(0.16, -0.95, -0.12)], 'RightUpLeg': [(-0.1, -0.95, 0.2)]},
    'fallen': {'lie': True, 'LeftArm': [(1, 0.0, -0.45)], 'LeftForeArm': [(0.7, 0.05, -0.7)], 'RightArm': [(-0.85, 0.0, 0.5)], 'RightForeArm': [(-0.3, 0.1, 0.95)], 'RightUpLeg': [(-0.2, 0.62, 0.78)], 'RightLeg': [(0, -0.8, 0.6)], 'Neck': [('y', 30)]},
    'crossed': {'Spine': [('x', -4)], 'Arm': [(0.34, -0.86, 0.38)], 'LeftForeArm': [(-0.95, 0.14, 0.26)], 'RightForeArm': [(0.95, -0.04, 0.3)], 'Neck': [('y', 8)]},
    'hips': {'Spine': [('x', -5)], 'Arm': [(0.72, -0.64, -0.26)], 'ForeArm': [(-0.62, -0.74, 0.26)], 'Neck': [('y', -10)]},
    'hang': {'Spine': [('x', 10)], 'Spine2': [('x', 12)], 'Neck': [('x', 34)], 'Arm': [(0.1, -1, 0.14)]},
    'scold': {'Spine': [('x', 6)], 'LeftArm': [(0.3, 0.05, 0.95)], 'LeftForeArm': [(0.05, 0.85, 0.5)], 'Neck': [('x', 8)]},
    'point': {'Spine': [('y', 10)], 'RightArm': [(-0.22, 0.02, 1)], 'RightForeArm': [(-0.2, 0.08, 1)], 'Neck': [('x', -6)]},
}
LIMB = {'UpLeg': 'Leg', 'Leg': 'Foot', 'Arm': 'ForeArm', 'ForeArm': 'Hand', 'Neck': 'Head'}
def aim(src, dst):
    """The shortest turn that points src along dst."""
    a, b = np.asarray(src, float), np.asarray(dst, float)
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), float(a @ b)
    m = np.eye(4)
    if np.linalg.norm(v) < 1e-8: return m
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    m[:3, :3] = np.eye(3) + k + k @ k * (1 / (1 + c)) if c > -0.9999 else -np.eye(3)
    return m
def turn(axis, deg):
    a, c, s_ = np.radians(deg), np.cos(np.radians(deg)), np.sin(np.radians(deg))
    m = np.eye(4)
    if axis == 'x': m[1:3, 1:3] = [[c, -s_], [s_, c]]
    elif axis == 'y': m[0, 0], m[0, 2], m[2, 0], m[2, 2] = c, s_, -s_, c
    else: m[0:2, 0:2] = [[c, -s_], [s_, c]]
    return m

def borrow(m, donor):
    """Give m the clips it lacks from another model rigged to the same skeleton
    (Tripo's Mixamo preset names its bones the same way every time). Rotations
    carry over as they are; the hips' travel is scaled to m's own leg length;
    every other bone keeps m's own offsets."""
    by_name = {n.get('name'): i for i, n in enumerate(m.nodes)}
    for name, (tracks, length) in donor.anims.items():
        if name in m.anims: continue
        mine = {}
        for (node, path), (times, values) in tracks.items():
            bone = donor.nodes[node].get('name')
            if bone not in by_name: continue
            if path == 'rotation': mine[(by_name[bone], path)] = (times, values)
            elif path == 'translation' and 'hips' in (bone or '').lower():
                theirs, ours = np.array(rest(donor.nodes[node])[0], np.float64), np.array(rest(m.nodes[by_name[bone]])[0], np.float64)
                k = np.linalg.norm(ours) / max(np.linalg.norm(theirs), 1e-9)
                mine[(by_name[bone], path)] = (times, ours + (np.asarray(values, np.float64) - theirs) * k)
        if mine: m.anims[name] = (mine, length)

def convert(path, out, size=128, colours=48, clips=None, donor=None, poses=None):
    m = Model(path)
    if donor: borrow(m, Model(donor))
    b64 = lambda a, t: base64.b64encode(np.ascontiguousarray(a, t).tobytes()).decode()
    plan = clips or []
    if not plan or m.skin is None:
        plan = [('still', 1, 1, 0, 0, False)]
    raw = {}
    for name, frames, fps, start, end, ping in plan:
        anim = name if name in m.anims else None
        if anim and not end: end = m.anims[anim][1]
        # A loop does not repeat its first frame at the end; a ping-pong plays there and back.
        times = [start + (end - start) * k / (frames - 1 if ping and frames > 1 else frames) for k in range(frames)] if anim else [0.0]
        got = [m.posed(anim, t) for t in times]
        base = got[0][1]
        raw[name] = ([p - [(h[0] - base[0]), 0, (h[2] - base[2])] if h is not None else p for p, h in got], fps, ping)
    if m.skin is not None:
        base = m.posed()[1]
        for entry in poses or []:
            name, _, recipe = entry.partition('=')
            p, h = m.posed(None, 0.0, POSES[recipe or name])
            raw[name] = ([p - [(h[0] - base[0]), 0, (h[2] - base[2])]], 1, False)
        if poses and not clips: raw.pop('still', None)
    first = raw[next(iter(raw))][0][0] if 'still' not in raw else raw['still'][0][0]
    # Feet on the floor is measured standing, whatever the first clip happens to be.
    if m.skin is not None: first = m.posed()[0]
    lo, hi = first.min(0), first.max(0)
    centre, height = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]), float(hi[1] - lo[1])
    # Positions are stored as int16 in units of height / 8192, which is finer than the game's vertex snapping.
    step = height / 8192.0
    doc = {'version': 2, 'height': height, 'step': step, 'triangles': len(m.index) // 3, 'vertices': len(m.pos),
           'index': b64(m.index, np.uint16), 'uv': b64(m.uv, np.float32), 'clips': {}}
    for name, (frames, fps, ping) in raw.items():
        q = [np.clip(np.round((p - centre) / step), -32767, 32767) for p in frames]
        doc['clips'][name] = {'fps': fps, 'pingpong': bool(ping), 'frames': [b64(f, np.int16) for f in q]}
    json.dump(doc, open(out + '.json', 'w'))
    image = m.image or Image.new('RGB', (8, 8), (150, 150, 150))
    full = image.size
    image = image.resize((size, size), Image.LANCZOS).quantize(colours, dither=Image.Dither.NONE).convert('RGB')
    image.save(out + '.webp', lossless=True)
    print(out, doc['triangles'], 'triangles,', {k: len(v['frames']) for k, v in doc['clips'].items()}, 'frames, texture', full, '->', image.size,
          'clips in file:', {k: round(v[1], 2) for k, v in m.anims.items()})

if __name__ == '__main__':
    args, clips, size, donor, poses = sys.argv[1:], [], 128, None, []
    files = []
    while args:
        a = args.pop(0)
        if a == '--texture': size = int(args.pop(0))
        elif a == '--borrow': donor = args.pop(0)
        elif a == '--pose': poses.append(args.pop(0))
        elif a == '--clip':
            p = args.pop(0).split(':')
            ping = p[-1] == 'pingpong'
            if ping: p = p[:-1]
            clips.append((p[0], int(p[1]), float(p[2]), float(p[3]) if len(p) > 3 else 0.0, float(p[4]) if len(p) > 4 else 0.0, ping))
        else: files.append(a)
    convert(files[0], files[1], size, clips=clips, donor=donor, poses=poses)
