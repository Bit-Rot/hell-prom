"""frontproject.py <model-prefix> <cutout.png> [size]: give a converted model (see glb2tape.py) a texture
projected straight on from the front, from the picture it was modelled on. For when the modeller's own
texture comes out smeared. The back of the figure gets the front again, mirrored."""
import sys, json, base64, numpy as np, cv2
from PIL import Image
prefix, cut, size = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 128
j = json.load(open(prefix + '.json'))
pos = np.frombuffer(base64.b64decode(next(iter(j['clips'].values()))['frames'][0]), np.int16).reshape(-1, 3).astype(np.float32)
lo, hi = pos.min(axis=0), pos.max(axis=0)
uv = np.empty((len(pos), 2), np.float32)
uv[:, 0] = 0.02 + 0.96 * (pos[:, 0] - lo[0]) / (hi[0] - lo[0])
uv[:, 1] = 0.02 + 0.96 * (1 - (pos[:, 1] - lo[1]) / (hi[1] - lo[1]))
j['uv'] = base64.b64encode(uv.tobytes()).decode()
json.dump(j, open(prefix + '.json', 'w'), separators=(',', ':'))
im = np.array(Image.open(cut).convert('RGBA'))
rgb, a = im[:, :, :3].copy(), im[:, :, 3]
# Colour bleeds outward from the figure so its edge never picks up studio white.
mask = (a > 128).astype(np.uint8)
for _ in range(40):
    grown = cv2.dilate(mask, np.ones((3, 3), np.uint8))
    ring = (grown > 0) & (mask == 0)
    if not ring.any(): break
    blur = cv2.blur(rgb * mask[:, :, None], (3, 3)).astype(np.float32) / np.maximum(cv2.blur(mask.astype(np.float32), (3, 3)), 1e-3)[:, :, None]
    rgb[ring] = np.clip(blur[ring], 0, 255).astype(np.uint8)
    mask = grown
rgb[mask == 0] = rgb[mask > 0].mean(axis=0).astype(np.uint8)
inner = int(size * 0.96)
tex = np.full((size, size, 3), rgb[mask > 0].mean(axis=0), np.uint8)
off = (size - inner) // 2
tex[off:off + inner, off:off + inner] = cv2.resize(rgb, (inner, inner), interpolation=cv2.INTER_AREA)
Image.fromarray(tex).save(prefix + '.webp', lossless=True)
print(prefix, 'front-projected from', cut, tex.shape)
