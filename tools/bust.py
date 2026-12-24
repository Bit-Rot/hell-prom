"""bust.py <rigged.glb> <out-prefix> [pose ...]

Portraits for the text box, made from the same model that stands in the
room: the figure is put in a key pose (see glb2tape.POSES), drawn from the
front at chest height, and cut down to 96 pixels. One file per pose:
<out>-<mood>.webp. Moods are names for poses: angry is arms crossed, afraid
is hands up, smug is hands on hips, sad is head down.

  python3 tools/bust.py rig-shaun.glb assets/isometric/tape/cast/shaun angry afraid smug sad
"""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb2tape import Model, POSES

MOODS = {'plain': 'rest', 'angry': 'crossed', 'afraid': 'startle', 'smug': 'hips', 'sad': 'hang', 'shout': 'point'}

def raster(pos, uv, index, tex, size, yaw, box):
    c, s = np.cos(yaw), np.sin(yaw)
    x = pos[:, 0] * c + pos[:, 2] * s
    z = -pos[:, 0] * s + pos[:, 2] * c
    y = pos[:, 1]
    x0, y0, span = box
    sx = (x - x0) / span * size
    sy = (y0 + span - y) / span * size
    img = np.zeros((size, size, 4), np.uint8)
    depth = np.full((size, size), -1e9)
    th, tw = tex.shape[:2]
    light = np.array([0.35, 0.5, 0.8]); light /= np.linalg.norm(light)
    view = np.stack([x, y, z], 1)
    for a, b, e in index.reshape(-1, 3):
        px, py = sx[[a, b, e]], sy[[a, b, e]]
        lo_x, hi_x = int(max(0, np.floor(px.min()))), int(min(size - 1, np.ceil(px.max())))
        lo_y, hi_y = int(max(0, np.floor(py.min()))), int(min(size - 1, np.ceil(py.max())))
        if lo_x > hi_x or lo_y > hi_y: continue
        det = (py[1] - py[2]) * (px[0] - px[2]) + (px[2] - px[1]) * (py[0] - py[2])
        if abs(det) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(lo_x, hi_x + 1) + 0.5, np.arange(lo_y, hi_y + 1) + 0.5)
        w0 = ((py[1] - py[2]) * (gx - px[2]) + (px[2] - px[1]) * (gy - py[2])) / det
        w1 = ((py[2] - py[0]) * (gx - px[2]) + (px[0] - px[2]) * (gy - py[2])) / det
        w2 = 1 - w0 - w1
        inside = (w0 >= -0.002) & (w1 >= -0.002) & (w2 >= -0.002)
        if not inside.any(): continue
        zz = w0 * z[a] + w1 * z[b] + w2 * z[e]
        region = depth[lo_y:hi_y + 1, lo_x:hi_x + 1]
        hit = inside & (zz > region)
        if not hit.any(): continue
        u = w0 * uv[a, 0] + w1 * uv[b, 0] + w2 * uv[e, 0]
        v = w0 * uv[a, 1] + w1 * uv[b, 1] + w2 * uv[e, 1]
        col = tex[np.clip((v % 1 * th).astype(int), 0, th - 1), np.clip((u % 1 * tw).astype(int), 0, tw - 1)]
        n = np.cross(view[b] - view[a], view[e] - view[a]); n /= np.linalg.norm(n) + 1e-9
        shade = 0.8 + 0.3 * abs(n @ light)
        out = img[lo_y:hi_y + 1, lo_x:hi_x + 1]
        out[hit, :3] = np.clip(col[hit] * shade, 0, 255)
        out[hit, 3] = 255
        region[hit] = zz[hit]
    return Image.fromarray(img, 'RGBA')

def bust(path, out, moods, size=128, yaw=0.32, frame=None):
    m = Model(path)
    tex = np.asarray(m.image.convert('RGB')).astype(np.float32)
    stand = m.posed()[0]
    lo, hi = stand.min(0), stand.max(0)
    h = hi[1] - lo[1]
    # Head and chest: a square from a little above the crown down to the ribs.
    span = h * (frame or 0.46)
    box = ((lo[0] + hi[0]) / 2 - span / 2, hi[1] + h * 0.035 - span, span)
    for mood in moods:
        mood, _, recipe = mood.partition('=')
        pos = m.posed(None, 0.0, POSES[recipe or MOODS.get(mood, mood)])[0]
        big = raster(pos, m.uv, m.index, tex, size * 4, yaw if mood != 'shout' else -yaw, box)
        small = big.resize((size, size), Image.BOX)
        a = np.asarray(small)[:, :, 3] > 110
        rgb = small.convert('RGB').quantize(56, dither=Image.Dither.NONE).convert('RGB')
        rgba = np.dstack([np.asarray(rgb), (a * 255).astype(np.uint8)])
        name = out + ('' if mood == 'plain' else '-' + mood) + '.webp'
        Image.fromarray(rgba, 'RGBA').save(name, lossless=True)
    print(out, moods)

if __name__ == '__main__':
    args = sys.argv[1:]
    frame = None
    if '--frame' in args: i = args.index('--frame'); frame = float(args[i + 1]); del args[i:i + 2]
    bust(args[0], args[1], args[2:] or ['angry', 'afraid', 'smug', 'sad'], frame=frame)
