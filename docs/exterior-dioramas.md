# Exterior 3D Asset Test

The [room viewer](../still-ward.html) and [game](../isometric-exterior-1.html) use the same cutouts, UVs and transforms. Choose a room in the header to inspect it, or follow a link below. **Solo** isolates a placement. Expand its row to toggle individual pieces. **Both** shows the wireframe over the painting. The game batches by material. Scouting kits and supply bags are visible for inspection and only appear in play when rolled and uncollected.

| Room | Location | Inspect |
| --- | --- | --- |
| [The Watching Wood](../still-ward.html?room=hall) | West Wing Hallway | Three timber doors, the lost property lockers and their projecting leaf, ridged trunks, roots and detached moon |
| [The Still Ward](../still-ward.html?room=nurse) | West Wing Nurse’s Room | [Bed and salt bank checks](still-ward.md) |
| [The Final Curtain](../still-ward.html?room=auditorium) | West Wing Auditorium | Stage, three treads, portal, hanging bell, curtains and ribbons, equipment case and backstage threshold |
| [The Drowned Sky](../still-ward.html?room=pool) | Field House Swimming Pool | Bent stone face, waterline, halo, three ropes, two ladder handles, four braced tower faces, platform, chair, life ring and pump |
| [The Last Check-In](../still-ward.html?room=lobby) | West Wing Main Lobby | Clock arch with pendulum, key cubbies, counter, service bell and cypresses |
| [The Crooked Orbit](../still-ward.html?room=math) | West Wing Math Classroom | Orrery over chalkboard, compass gate, four separate study stations and locker |
| [The Paper Tide](../still-ward.html?room=library) | West Wing Library | Crest of pages, paper birds, book stacks, reading desk and hidden locker |
| [The Unfinished Sentence](../still-ward.html?room=english) | West Wing English Classroom | Raven, ink bottle and quill, journal, easel and chalkboard |
| [The Iron Orchard](../still-ward.html?room=shop) | West Wing Woodshop | Tool tree, saw blade, vise, stacked beams and toolbox |
| [The Hungry Spring](../still-ward.html?room=cafe) | West Wing Cafeteria | Pomegranate, cauldron, pump, dish cupboard, four lunch tables with trays |
| [The Night Watch](../still-ward.html?room=security) | West Wing Security Office | Watchtower, lens, folded searchlight, recorder console and three monitors |
| [The Lightning Garden](../still-ward.html?room=science) | West Wing Science Lab | Storm flask, conductors, geodes, lab counters, sample rack and batteries |
| [Under Glass](../still-ward.html?room=courtyard) | West Wing Garden | Poppy, cracked glass, shed, garden gate and four hedges |
| [The Undertow](../still-ward.html?room=utility) | West Wing Custodian’s Closet | Waterspout, bucket, mop, lever, cabinets and hanging pipes |
| [The Brass Choir](../still-ward.html?room=music) | West Wing Music Room | Piano case, projecting keys, horn choir, instrument cases and metronome |
| [The Weight of Office](../still-ward.html?room=council) | East Annex Principal's Office | Scales, chair, executive desk, lamp, files and red tape |
| [Through the Canvas](../still-ward.html?room=art) | East Annex Art Classroom | Paint spill, gilt frame, easel, brushes and drawing desks |
| [Sudden Death](../still-ward.html?room=gym) | Field House Gymnasium | Bell portal, hoops, fireball, flags, posts and two-tier bleachers |
| [The Last Toll](../still-ward.html?room=bell) | West Wing Bell Tower | Stage, three stairs, spires, rubble, eclipse and cracked bell |

Other placements of these room types have different exits and keep their original art. The game uses a fixed diagonal heading. Explore allows more room for the new silhouettes and the viewer shares that framing. Close and Overview retain the original lens endpoints. The water remains walkable. Its ripples are painted without reflections.

## Build and verify

Use Node 22 and ImageMagick with SVG and WebP support. The drawings in [the asset directory](../assets/isometric/dioramas/) are the projection sources. No concept pixels are used. The [campus assembly](../tools/dioramas/campus.mjs) uses separate overhead floor drawings, independently painted cutouts, and three shared furniture sheets. The [furniture guides](../tools/dioramas/furniture.mjs) save orthographic frames under `out/playtest/campus` when the bake runs. The first four rooms keep their own measurements. The [guide script](../tools/dioramas/guides.mjs) creates illustrated placement envelopes for each atlas and saves the orthographic transforms for the solids. Match the camera and silhouette to the guides, redraw obscured surfaces in full, then register the new landmarks in [the bake script](../tools/dioramas/bake.mjs) or the campus assembly. The registration helper locates gutters on the encoded alpha mask and estimates seven corners for straight boxes. The piano and bleacher ledges have separate hand-registered surfaces. Check stepped profiles in Solo before accepting a new source.

1. Run `node tools/dioramas/bake.mjs` from the repository root. This regenerates guides under `out/playtest/dioramas` and writes `isometric/diorama-data.mjs`. The bake checks UVs, solid coverage, margins, usable floor area, attachments and feature targets. Rebuild the Nurse’s Room separately with `node tools/ward/bake.mjs`.
2. Run `npm run build:data` after asset inventory changes and `npm test`. The tests compare per-part geometry with game batches and check feature visibility.
3. Run `node test/dioramas-browser.mjs`, `node test/ward-browser.mjs` and `node test/experiments-browser.mjs` with the repository browser harness. Use separate evidence directories. Check solo views, perspective at 23° and 55°, orthographic, mobile, walking between rooms, the boss warning and both shortcuts. These are fixed regression scenarios.
4. Inspect the floor lip in low-angle views. Its oversized quad samples the same alpha contour as the paving and maps the side painting at the calculated depth. The Hallway and Pool use texture U along +X. The Auditorium and Nurse’s Room use U along −Z. Hanging details are placed at crossings measured in the delivered alpha masks. For the other studies the long axis of the top drawing runs along the long axis of the floor. Square floors use +X. Keep the detached sky details behind neighbouring floors.

The projection and validation helpers are shared across the five [workflow skills](../.agents/skills/). Curved tree trunks, drapery and the sleeping head use a few folds. Rigid pieces use open boxes. There is no free-orbit backside art.
