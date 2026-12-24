"""greycut.py <in.png> <out.png> [diff]: cut a figure off a plain (possibly graded) studio background."""
import sys, cv2, numpy as np
from PIL import Image
def greycut(path, diff=4):
    bgr = cv2.imread(path)
    h, w = bgr.shape[:2]
    blur = cv2.bilateralFilter(bgr, 7, 30, 7)
    mask = np.zeros((h + 2, w + 2), np.uint8)
    seeds = [(x, y) for x in range(0, w, 16) for y in (0, h - 1)] + [(x, y) for y in range(0, h, 16) for x in (0, w - 1)]
    for s in seeds:
        if mask[s[1] + 1, s[0] + 1]: continue
        cv2.floodFill(blur, mask, s, 0, (diff,) * 3, (diff,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
    alpha = 255 - mask[1:-1, 1:-1]
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8))
    keep = np.zeros_like(alpha)
    areas = st[1:, cv2.CC_STAT_AREA]
    for i in np.where(areas > 0.03 * areas.max())[0]: keep[lab == i + 1] = 255
    keep = cv2.erode(keep, np.ones((3, 3), np.uint8))
    ys, xs = np.where(keep > 0)
    rgba = np.dstack([bgr[:, :, ::-1], keep])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return Image.fromarray(rgba)
if __name__ == '__main__':
    im = greycut(sys.argv[1], int(sys.argv[3]) if len(sys.argv) > 3 else 4)
    im.save(sys.argv[2]); print(sys.argv[2], im.size)
