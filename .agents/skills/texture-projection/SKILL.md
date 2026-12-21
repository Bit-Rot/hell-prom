---
name: texture-projection
description: Bake orthographic drawings into texture coordinates for simple 3D meshes. Use with isolated art, saved projection guides or measured corner correspondences.
---

# Bake the projection

Use the same object coordinates, camera, crop and orientation as the guide. Keep this skill beside the projection-artwork skill, which supplies the camera function. [scripts/project.mjs](scripts/project.mjs) is a Node.js module.

```js
// faces is an array of convex faces. Each face contains XYZ triples.
const mesh = bake(faces, [imageWidth,imageHeight], savedFrame);
```

Import `bake` and `boxPins` from the module. The frame contains yaw, pitch, pixels per unit in scale, and a pixel origin. UV (0,0) is top left. Upload without flipping the image or invert V once when adapting to another renderer.

1. A full-frame resize scales projected X and Y and the image dimensions together. A crop shifts the origin. Record both. Reproject rather than guessing a margin.
2. If a new painting has slightly different corners, pass measured pixel pairs as the fourth argument in face and vertex order. For the open box from primitive-design use `boxPins([back,right,front,left,bottomRight,bottomFront,bottomLeft])`. These are the top diamond and corresponding three lower corners. One shared corner keeps adjoining seams locked.
3. If the guide cannot see a required face, use a separate guide for that face. A near-zero projected area is a warning. A UV outside the image needs a revised crop or receiver. Clamping silently pulls the outermost pixels into streaks.
4. Preserve each strip's local depth. Keep all intentional cutout margins inside its atlas cell. For an iron grille or sloped arch, check the top and bottom of **both** posts before fixing the quad. A diagonal bounding box can slice off a finial even when all four UVs are legal.
5. Return position triples, UV pairs and triangle indices. Keep the transform and name per placement. Use the same baked geometry for inspection and delivery. Batch by material for play when the runtime allows.

## Cutouts on a shared texture

Use [scripts/cutout.mjs](scripts/cutout.mjs) for flat or folded receivers. Call `cutout(crop, point, options)` with pixel edges `[left, top, right, bottom]`. The function returns `faces` and pixel landmarks `uv` for `bake(faces, size, null, uv)`. The callback `point(u, v, depth)` maps fractions across and down the full drawing to XYZ. Return a position at the chosen depth along the guide ray.

- For a plane, omit options. For a ridge, supply `profile: [[0,0],[0.5,0.25],[1,0]]` with the depth expressed in world units. Use `mirror: true` to flip the illustration.
- If two drawings have overlapping bounding rectangles with a clear gap between their silhouettes, use `bands` to trim only the affected rows. Each band is a pixel rectangle. Bands must touch vertically and span the full crop height. Keep margins on exposed edges. Check shared edges for matching UVs and position. The helper preserves one scale across all bands.
- Prefer a new drawing when silhouettes actually touch or overlap. Use the fewest bands that separate them. Inspect at the smallest delivered mip level.

Bake uses fan triangulation. Split concave forms into convex pieces first. A perspective source requires a different camera transform and perspective-correct mapping. Do not pass perspective guide coordinates as an orthographic frame.

## Register a regular atlas

Use [scripts/register.mjs](scripts/register.mjs) with a decoded image described by `{size:[width,height], alpha(u,v)}`. Run `registerGrid(image,columns,rows,padding)` on the final encoded texture. It finds the nearest transparent horizontal gap to each intended row break, then column gaps separately for each row. It returns pixel rectangles in reading order. Check the returned count and the subject in each cell. A transparent break inside one subject can be mistaken for a gutter. Use manual registration when the silhouettes interlock.

For a straight box at the default isometric angle, `boxLandmarks(image,crop,inset)` estimates the outer corners from the silhouette and the interior corner from the top face. Pass the result to `boxPins` and verify every opaque face. The estimate assumes a rectangular top, straight sides and clean contours. A handle, lip or second level can move a support point far from the seam. Measure those corners separately and split protruding levels into their own simple receivers. Keep the seam check even when all coverage samples are opaque.
