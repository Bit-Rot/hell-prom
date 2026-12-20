---
name: projection-artwork
description: Prepare orthographic guides and generate clean isolated drawings for 3D texture projection from a concept. Use for complete hidden surfaces and consistent scale across parts.
---

# Draw complete layers

Use [scripts/guides.mjs](scripts/guides.mjs) in Node.js to render a flat guide from the receiving geometry. Keep the concept as a style reference. Save the exact camera and crop alongside the new artwork.

```js
import {writeFileSync} from 'node:fs';
const {svg,frames}=sheet(1024,768,[
  {id:'seat',faces,rect:[40,40,944,688],view:{yaw:45,pitch:35.264}}
]);
writeFileSync('seat.svg',svg);
writeFileSync('seat.json',JSON.stringify(frames));
```

Import `sheet` and supply the actual faces as arrays of XYZ vertices. Rectangles are left, top, width and height in pixels. Angles are degrees. Right-handed axes use Y up. The camera at yaw zero looks from +Z. A positive yaw moves it toward +X. Use a top view for floors, a front view for edge strips and angled guides for volumes. Rasterize the SVG at its native dimensions when the image tool needs PNG.

For organic outlines, use a curved silhouette guide with the actual contact points marked. Angular guide edges often survive in the painting. Give overlapping surfaces independent, complete outlines. Draw each hanging detail with its own rounded start and unobstructed tip, leaving clear margins on every side.

1. Draw each volume alone. For wispy cutouts, a simple silhouette envelope plus marked attachment positions can communicate the intended shape better than a rectangular card.
2. Identify the guide as the geometry reference and the concept as the appearance reference. Describe one clean surface at a time. Explicitly name objects to omit, surfaces to fill behind them, intended transparent gaps, light direction, scale and margins. Request transparent backgrounds for cutouts.
3. Use an atlas only for isolated, nonoverlapping parts. Leave gutters around each. A sheet is a packing method. Every drawing still needs to stand alone.
4. Compare the fresh image with the guide at actual output resolution. Check face corners, hinges, feet, hem, finials and transparent gaps. The image tool can change canvas dimensions or margins. Record the measured landmarks. Regenerate when the drawing no longer fits without local distortion.
5. Keep the clean source, guide settings and accepted image together. Never fill an occluded region by projecting a crop of the original composition. Repaint that region while its foreground layer is hidden.

Output independent artwork with measured image dimensions, alignment data and intentional alpha gaps. Leave stylistic decisions in the project brief.
