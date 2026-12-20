---
name: scene-decomposition
description: Turn a concept illustration into a reusable parts and placement plan for projection onto simple 3D forms. Use before generating isolated textures or choosing geometry.
---

# Map the scene

Separate three references. The concept controls appearance. A measured footprint controls scale, exits and interactive anchors. The delivery camera determines visible surfaces. Record differences such as a changed reflection or removed element before producing images.

1. List the fixed contact points first. Check them against character size, routes and the most extreme allowed views. Keep a clear margin around clickable elements.
2. Mark every foreground overlap and what should continue behind it. Ask what would be visible if the nearer object vanished. Split layers that move relative to each other, change state independently, or need different projection directions.
3. Distinguish a reusable design from each placement. A rotated or mirrored instance can expose another side or reverse lettering. Flag those instances for a separate coverage check.
4. Separate the ground, raised banks, edge faces, hanging details and objects that cast contact shadows. Avoid baking movable objects or their shadows into a background.
5. Record each part's parent, pivot, scale, guide view, required faces, intended holes, and any attachment points. Use a small assembly with real overlaps as an internal proof of the method. Apply fixes across the set before the agreed review.

## Validate the inventory

Import `inventory` from [scripts/inventory.mjs](scripts/inventory.mjs) with Node.js. Pass a parts array and a placements array. Each part has a group, a unique name within it and a texture key. Each placement has an id, group and finite XYZ origin. Other fields may carry project metadata.

```js
const parts = [{group:'sign',name:'board',map:'paint'}];
const placements = [{id:'entrance',group:'sign',at:[0,0,0]}];
console.log(inventory(parts,placements));
```

The result lists objects, maps and counts. Resolve duplicate names, missing groups and unused designs. The check cannot tell whether a placement is visually clear. Compare an assembled preview to the measured anchors.
