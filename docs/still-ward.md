# The Still Ward

[Inspect the room](../still-ward.html) or [play the exterior experiment](../isometric-exterior-1.html). The West Wing Nurse’s Room is the north exit from the lobby. Both views use the same model, textures and placements. Only the game batches the parts by material. The same viewer also includes the [other three exterior rooms](exterior-dioramas.md).

## Rebuild the projections

Use Node.js 22 and ImageMagick with WebP and SVG support. Work from the repository root.

1. Run `node tools/ward/guides.mjs` to write clean projection guides to `out/playtest/ward/`. The rigid props include saved camera transforms. The irregular cutouts use silhouette guides, including a top view for the ground and a front elevation for the exposed rim.
2. Use the complete concept for appearance and the relevant guide for geometry. Draw the overlapping pieces in isolation. The twelve shipped WebP sheets in [assets/isometric/ward](../assets/isometric/ward/) are the finished projection sources. The original scene contributes no texture pixels.
3. When replacing a sheet, preserve the atlas layout and check all its contacts. Update the pixel dimensions and registration points in [bake.mjs](../tools/ward/bake.mjs) for any changed drawing. Preserve transparent gaps between bars, hems and leaves. The front of the cabinet faces +X. Both beds use the same orientation and seven shared corners for each box.
4. Run `node tools/ward/bake.mjs` to regenerate guides, sample alpha coverage, check UVs and write `isometric/ward-data.mjs`. An incomplete solid, empty texture region, degenerate triangle or invalid part reference stops the build. Sampled coverage still needs the visual checks below.
5. After changing the asset inventory run `npm run build:data` and `npm test`. Run `node test/ward-browser.mjs` with the browser harness described in [the isometric notes](../isometric/README.md). Set `EXPERIMENTS_EVIDENCE` to choose the screenshot directory.

## What to inspect

- **Bed.** Solo the south bed, then hide the headboard, footboard, pillow and blanket. Look for an uninterrupted mattress top and sides. Each frame fits on two triangles. In the first fit the sloping upper bound clipped a finial. Setting independent corner bounds preserved both the feet and the round ends. The long side rails have their own drawings on the fittings sheet.
- **Tree.** The main drawing bends along a ridge at the trunk. The ridge moves in depth along the guide ray. It stays registered to the painting while the three separate canopy planes, hanging objects and roots change overlap during a pan. Check the bottle hooks and ribbon at both pitch limits.
- **Shore.** Solo Island at both pitch limits. Hide the salt to see the entire shallow, walkable water drawing. Hide the water to inspect the banks. Both use overhead cutouts with clear gutters. The rear bed rests partly on a separate outcrop drawn from one complete islet. The rim shader traces the salt alpha along the view ray and projects the upper rock strip from the rim sheet at the first contact. The wireframe shows the oversized receiver for this pass. Five individual spill cards sit at measured shoreline crossings. Check both stair landings, bedposts and the medicine marker. The water has no reflections.
- **Coverage.** The bake checks the delivered masks at 65,341 positions across the playable area, then checks individual contacts and the transparent margins around the ground and spill drawings. Keep the top and side alpha thresholds in sync.
- **Renderer.** The room contains 218 art triangles plus 104 contact shadow triangles across the 30 placements. It takes 13 draw calls for the fully visible, unfaded game model. The twelve WebP textures total about 3.0 MiB on disk. The shadow polygons use a single pass. The inspector keeps parts separate, and wire overlays add draws. Measurements exclude party sprites, other rooms and HUD.
- **Scope.** The 34° perspective lens has a fixed diagonal heading. Validate close, exploration, overview, intermediate pitches and off-center placement. Open box backs and billboard edges are outside the free-orbit use case. The camera comparison uses an orthographic projection matrix with the same center and pitch.

## Portable workflow

Keep the five folders together under `.agents/skills/`. The instructions and Node.js modules accept project geometry and cameras as inputs. [Scene decomposition](../.agents/skills/scene-decomposition/SKILL.md) validates placements. [Primitive design](../.agents/skills/primitive-design/SKILL.md) supplies receivers. [Projection artwork](../.agents/skills/projection-artwork/SKILL.md) builds guides. [Texture projection](../.agents/skills/texture-projection/SKILL.md) assigns UVs. [Projection validation](../.agents/skills/projection-validation/SKILL.md) checks the result. The room-specific parameters live in `tools/ward/`.

The method draws on [Alientrap’s DuneCrawl demonstration](https://x.com/AlientrapGames/status/2002446661860430054) and the [80 Level breakdown](https://80.lv/articles/check-out-how-hand-painted-environments-were-created-in-this-unity-game).
