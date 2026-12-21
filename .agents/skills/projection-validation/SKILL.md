---
name: projection-validation
description: Test projected 3D art for UV holes, stretching, clipping, alpha seams and incorrect depth across gameplay cameras. Use before accepting an asset or reusing it in another placement.
---

# Test hidden surfaces first

1. Run `inspect(mesh,options)` from [scripts/check.mjs](scripts/check.mjs) with flat position triples, UV pairs and index triples. This Node.js routine checks bounds and zero-area triangles and returns areas, triangle count, tested samples and empty samples. Supply `alpha(u,v)` returning 0–1 coverage to test the decoded delivery image.
2. Mark genuinely solid faces with `solid:true` so an unexpected empty sample fails. Use a positive integer for `steps` to set the barycentric grid density and `threshold` to match the renderer's alpha test. For cutouts, check known solid points and intended holes separately. Sampling cannot prove every pixel is correct.
3. Hide each foreground layer. Inspect newly exposed backs, tops, undersides and seams at the guide view. Restore layers one at a time. Check that artwork never contains a second copy of an independently moving part.
4. Capture overview, normal and close views at the actual lens settings. Include intermediate pitches, screen edges, narrow and wide viewports and each orientation in use. Check at delivery size. Thin strokes can vanish in a mip level that looked fine when zoomed in.
5. Use wireframe, texture and overlay views. Check feet against terrain, anchors against props, and the party in front of and behind objects. A numerically valid quad can still truncate its art, hover, or intersect another surface.
6. Report visible triangles, draw calls, image dimensions and transfer size separately. Compare the inspector and runtime using the same view. Record the smallest verified correction and rerun it on another part.

## Check exposed edges

Use `checkGutter([width,height], [left,top,right,bottom], alpha, padding, threshold)` from the same module for standalone cutouts. The rectangle uses exclusive right and bottom edges. Every pixel in the requested border must fall below the threshold. Exclude edges intended to tile or join another surface.

Inspect irregular layers alone before recombining them. Test the union of the decoded alpha masks over the usable area, and sample each support separately. A covered center can hide an unsupported corner. Derive attachment points from the painted contour and recheck them after registering new art.

## Check the assembled scene

View adjacent placements from both sides of each crossing. Large sky details and high silhouettes can cover a distant playable surface even when the individual models look correct. Test the usual framing as well as the extremes, with the same field of view and subject scale as the game. Draw distant background details behind foreground surfaces if they intrude. Verify the camera transition, interactions and optional placements separately.

## Triage

- A hole under a removed layer calls for complete new surface art.
- A stretched edge calls for checking projection angle, crop and missing side faces.
- A cut-off tip calls for measuring the silhouette at both ends of the receiving plane.
- Scenery that looks painted flat may need separation in depth.
- If a renderer submits more triangles than the visible mesh contains, check multi-pass draws such as double-sided transparent material. A flat contact shadow can often draw once.
- A shimmering overlap calls for checking depth precision and spacing before adding geometry.
- An irregular floor needs coverage checks under every supported contact point, including the edges of the party formation.

## Check variable placements

Test the full optional inventory together as well as the ordinary state. Two individually valid placements can share a corner or obscure a target when their conditions coincide. Compare world-space clearances and test the actual screen targets in a running scene. Verify that collecting one object removes only its marker and any art intended to disappear. Also test scenes where the rules exclude pickups entirely.
