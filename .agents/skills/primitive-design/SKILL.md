---
name: primitive-design
description: Choose and check minimal 3D receivers for illustrated projections, especially cutout silhouettes, bent forms, thin metalwork and overlapping layers.
---

# Choose geometry by visible depth

Start with the cheapest candidate for each independently drawn layer. Inspect against all delivery views, including edge placements in a perspective camera.

| What changes across views | Candidate | Test |
| --- | --- | --- |
| Only the outer silhouette | Fixed two-triangle plane with cutout alpha | Check that the plane keeps enough apparent width. |
| Flat bars with air between them | One cutout plane per depth | Hide each plane. The underlying solids must remain complete. |
| A top surface and two visible walls | Open box, three quads | Verify that the camera never sees a missing back, especially while panning. |
| A fabric fold or raised lid | Folded strip or shallow wedge | Run the camera across the seam. |
| Irregular horizontal surface with shallow thickness | A cutout top and a side following the same alpha contour | Compare the inner and outer edges at the lowest pitch. Include the cost of shader sampling if using a depth pass. |
| A broad bend or irregular drop | A few hand-placed faces along the bend | Compare against the flat version and remove faces that make no difference. |

Keep branches, ties and leaves at their attachment depths. Set roots along the ground. For a cutout plane, allow space beyond the painted bounds for rounded tips. An image rectangle that fits an upright icon may clip the corners of a sloping plane.

To shape a simple fold without shifting the drawing in the guide view, move a ridge **along the orthographic viewing ray**. Keep its projected position fixed. Check a second view for self-intersection. Do not add a grid of vertices to repair missing art.

## Helpers

[scripts/primitives.mjs](scripts/primitives.mjs) exports Node.js functions returning ordered polygon faces in right-handed Y-up coordinates. Each face is a list of XYZ triples.

- `box(width,height,depth,baseY)` returns the top, +X and +Z faces for a camera in the positive X/Z quadrant. Use other faces if the delivery camera requires them.
- `panel(width,height,'x')` is an upright plane at x=0. Use `'z'` for z=0 or `'diagonal'` for the positive X/Z diagonal. Its origin is the bottom center.
- `stats(faces)` reports face and triangle counts. Use convex polygons with consistent winding. Flip winding for a one-sided material if its normals face away.

Inspect the assembled wireframe. Report unique geometry and placed triangles separately, including any shadow geometry.
