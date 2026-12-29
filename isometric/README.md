# Isometric Rooms

Serve the repository root over HTTP and open `isometric.html`. The demo is a static WebGL 2 application. No server-side application, external CDN or runtime install is required.

- `content.mjs` holds the authored room footprints, exits, encounter data, party traits, equipment and icon paths. This is an independent snapshot. The demo loads the game’s battle sprites and dialogue portraits.
- `expedition.mjs` handles rules and routing. `report.mjs` exposes only known rooms and actions to the CLI. The `floor` identifier and experiment save format are retained for existing links and progression.
- `rooms.mjs` constructs procedural meshes in eight-unit grid cells. The shells use inward normals and one-sided Lambert materials.
- `isometric-art-1.html` opts into Interior 3D Asset Test. All three editions use Stasi, Mirlande and Hunter. The art pass uses its own expedition and profile keys, painted interiors and the trio’s updated sprites in `assets/isometric/party/`. The standard page retains the original sprites and procedural rooms.
- `isometric-exterior-1.html` opts into Exterior 3D Asset Test with a separate expedition and profile. `exterior.mjs` sets a ten-unit gap between connected rooms, shifts each island up to five units left or right using the expedition seed, preserves local door positions and loads [19 illustrated dioramas](../docs/exterior-dioramas.md) across the three wings. Alternate layouts retain their original meshes and sprites. Arrows replace door models on all four edges in the game. Cleared exits stay visible and use normal movement to revisit rooms. The five-by-five walking grids and crossing costs stay the same.
- [The Still Ward](../still-ward.html) uses the [projection workflow](../docs/still-ward.md) for the West Wing Nurse’s Room. The game and viewer share the renderer in `projected.mjs` and baked geometry in `ward-data.mjs` and `diorama-data.mjs`.
- `interior-wings.mjs` places the static Bell Door on the north wall of the Auditorium or Field House Gym. The crown sits in the opening at floor level. Boss entry requires confirmation before the game saves or moves the party. The east edge of each Auditorium carries the backstage unlock and its shortcut. Both art passes use these layouts. Room IDs and connections stay compatible with existing saves.
- `interior.mjs` loads the textures for each known room and batches repeated objects by material. `furnishings.mjs` places the props, maps interactions to their visual targets, and selects rewards from the current expedition. The movement grid and rules remain in `expedition.mjs`.
- `prop-data.mjs` contains the indexed geometry of 40 models from Prop study II. Their 62 WebP cutouts in `assets/isometric/props/` already use the Last Waltz palette. To regenerate from the original study, install ImageMagick and run `node tools/import-isometric-props.mjs path/to/Props.glb` from the repository root, then `npm run build:data`.
- `hallway.mjs` builds the shared floors, walls, doors, lockers and the Hallway from nine WebP drawings in `assets/isometric/hall/`. The renderer uses indexed, alpha-tested quads and groups them by texture. The lockers and lost property chest each use a six-triangle open box and one cutout for the legs or lid. Each ordinary upper exit keeps a double-sided quad hinged inside the fixed arch. The room on the north or west side of the crossing shows a triangle when looking toward the near edge. Its counterpart swings open during arrival. Visited rooms restore their shared unlocked doors in the open pose. The shader cuts through the frame and backing wall, including the mouth below the tower's fangs. The front and back share an alpha mask and use separate prints. Lower exits use screen-space triangles aligned with the projected route. The entrance folds along the post to keep the tassels intact. Other rooms repeat a patch of floorboards on one quad. Pixel anchors use the original illustration dimensions. The bell and its rope share one affine projection per bay. The layout controls the floor, wall count and door positions. The current painted view stays on screen while the next room loads. Failed requests can be retried from the saved state. The painted chest replaces the Lost property marker when available and disappears once searched.
- `waltz.mjs` applies the Last Waltz palette only in Interior 3D Asset Test. It maps the existing cutouts to four colors per material in the shader. Party and enemy sprites, feature icons and HUD colors stay independent.
- `stage.mjs` owns the perspective camera, ground picking, sprite travel and projected controls. `camera.mjs` defines the zoom curve and easing shared by exploration and combat. `sprites.mjs` supplies the billboard artwork and synthesized footsteps. In both art passes the party uses depth-tested camera-facing quads. Their depth follows upright planes through their feet so the camera pitch cannot push the top of a character into a wall.
- `dialogue.mjs` turns the five authored room events into Hell Prom dialogue scenes. The shared engine and portrait overlay handle the dialogue beats. The browser stores dialogue progress alongside the experiment run and sends one normal `resolve` action after the response. The CLI still takes that action directly.
- `main.mjs` handles setup, persistence and the HUD. Neither the browser entry nor its imports depend on Uniform Grid.

In either art pass, clicking any feature in a cleared room applies its action directly. Movement, tools and rewards are saved together. Map clicks use the first available tool in the listed order. Choosing a tool in inventory or highlighting its uses gives that tool priority. Run `node test/isometric-features-browser.mjs` to check painted feature clicks, rewards and resource consumption across all wings, including optional pickups.

Run `node --test test/isometric*.test.mjs` for fixed comparisons with the original expedition. The browser checks in `test/experiments-browser.mjs` cover the catalogue, legacy links, save and resume, walking, audio, combat framing and mobile controls.

## Renderer dependency

`three.mjs` is a local ES module bundle of Three.js 0.180.0 under the MIT license in `THREE-LICENSE.txt`. To reproduce it, run the following from the repository root in the development container.

```sh
mkdir -p out/playtest/iso-renderer
npm install --prefix out/playtest/iso-renderer --no-audit --no-fund three@0.180.0
cat > out/playtest/iso-renderer/entry.mjs <<'EOF'
export {WebGLRenderer,Scene,PerspectiveCamera,BoxGeometry,Mesh,MeshLambertMaterial,MeshBasicMaterial,BufferGeometry,Float32BufferAttribute,Vector3,Color,Group,HemisphereLight,DirectionalLight,Sprite,SpriteMaterial,SRGBColorSpace,TextureLoader,CanvasTexture,CircleGeometry,Raycaster,Plane,PlaneGeometry,OrthographicCamera,ShaderMaterial,Euler,Quaternion} from 'three';
EOF
node_modules/.bin/esbuild out/playtest/iso-renderer/entry.mjs --bundle --format=esm --minify --legal-comments=inline --outfile=isometric/three.mjs
sed -i 's/[[:blank:]]*$//' isometric/three.mjs
cp out/playtest/iso-renderer/node_modules/three/LICENSE isometric/THREE-LICENSE.txt
```

## Da Cool Boyz' WIDE Mechanical Experiment 1

The [deckbuilder](../isometric-cards.html) shares the detention lobby, three
floors, VHS player and Music Room passage described below. Its new save slot
is `cards-2`. The original `cards-1` saves are left untouched.

Card text uses one word for each thing that can happen, and the words are
defined once, in `KW` in `tape-cards.mjs`: **Destroy** (removed from the deck
permanently, whether a creature does it, a card of yours does it, or the card
is single use), **Set aside** (out for this fight), **Discard**, **Protect**,
**Bait**, **Daze**, **Open**, **Burn**, **Ache**. A card's pop-up lists the
keywords it uses. Which enemy moves destroy cards is the `takings` table.
When a card is destroyed in a fight, `tape-rupture.mjs` throws the interface
about in THE END's five inks for about half a second; it respects
`prefers-reduced-motion`.

As of build `29 DEC · WIDE · ICONS · 6`: every keyword has one eleven-pixel picture (`tape-icons.mjs`), shown on card faces, in pop-ups and in what a creature will do next. The opening hallway fight has no Row (it teaches acting and Nerve); the first fight after it opens the Row with one line and two pointers. Ache no longer fades (it stays until Mend eases it or a card ends it, goes through Guard, and is capped at 4); Burn still drops by one a turn, but a creature's Guard now takes it first. A card that Destroys must destroy something. A card that names another card shows it in its pop-up. The Row shows what a card costs to act as well as to buy, the pile viewer shows whole cards, and an Anyone card says on its face who it will go to (still chosen at random).

Build `29 DEC · WIDE · DEMO · 7` adds Demo mode: a DEMO button on the title starts straight on floor one, two or three with about the deck you would have by then. In Demo mode only, the DECK screen has DEMO · ALL CARDS, which opens the Card Gallery as a deck builder: click a card to put one in the deck, its minus to take one out. The save is marked `demo` until a new game is started.

The party, deck, upgrades, HP and sanity carry between floors. Death or victory
returns everyone to detention with fresh starting decks. Permanent items,
lights, explored lobby and Upside Down rooms, and the number of returns persist.
The first return unlocks the hallway and party selection at the stairs. Later
returns advance the meetings and detention slips. Reloading resumes the active
floor. There is no retry from the beginning of a night.

Open **Expedition menu → Card Gallery**.
Choose a student or Shared, then filter by Starters or Card pool. All cards
also includes prizes, gifts and bad cards. Show upgrades previews the first
Spark without changing the deck. Select a card to inspect it.

Run `node test/tape-gallery-browser.mjs` with the browser harness to check
the catalogue against the card lists in `tape-cards.mjs`. Set `TAPE_MECH=cards`
to run the loop, playback, upside-down and sweep browser fixtures on this page.

## Chris Aesthetic Experiment 2

Open [the tape experiment](../isometric-tape.html). The dice version uses a separate
`tape-4` save. A campaign starts in detention. The stairwell starts a run, and
the same party stays together through all three nights. The first return opens
the hallway and enables party selection on the next descent. The campaign
remembers explored rooms separately in the lobby and the Upside Down across
deaths, descents and reloads. Each generated floor starts with its own map.

- `tape-sweep.mjs` uses Challenge's spherical mask for level changes and
  first reveals. New rooms spread from their doorway at two map cells per
  second. The dry-brush texture shapes both edges of a continuous band
  of the same screen-space TV snow used in VHS transitions.
  Death rewinds cut straight to the lobby. Revisits, feature interactions
  and combat keep the scenery visible.
  Run `node test/tape-sweep-browser.mjs` to check the transitions.
- `tape-layout.mjs` builds the fixed lobby and shuffles the existing wing plans
  by footprint. The expedition seed reproduces the same doors on every step and
  reload. Keep authored encounters on the room ID and loose finds in the
  expedition pickup pass.
- `tape-night.mjs` carries the party and resources between floors. Only the
  lobby state and story clock survive a return. `tape-lobby.mjs` contains the
  dialogue and `tape-fixtures.mjs` builds the new props.
- Run `node --test test/tape-layout.test.mjs` for routing and boss rules.
  Run `node test/tape-loop-browser.mjs` with the browser harness for fixed
  dialogue, movement, save and reset fixtures. Set `EXPERIMENTS_EVIDENCE` to a
  screenshot directory to inspect the rooms.

### A/V Room

The left cart plays owned VHS tapes. Use the arrow keys to select a tape,
Enter to play it and Escape to cancel. Summer Hits ’87 shows an empty Music
Room. The switches flip on their own, one click per second. Watching the
tape leaves the real switches unchanged.

Violet tracking bands tear through the last third of a second of the
recording. The TV then plays 1⅔ seconds of snow and hiss from the
2.5-second sample of [ANALOG TV Static by CHallSmith](https://freesound.org/people/CHallSmith/sounds/870607/)
([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). The local mono
WAV starts 13 seconds into the high-quality preview, resampled to 24 kHz
with a short fade at each edge to prevent clicks.

For a new tape, set the permanent item's `recording` ID in `tape-lobby.mjs`
and register its scene factory in `tape-recordings.mjs`. The factory returns
a duration in seconds and a frame function driven by elapsed time.
`tape-playback.mjs` handles the camera, transitions and cleanup.
Run `node test/tape-playback-browser.mjs` with the browser harness to check
the picker, lighting sequence and return to the original scene.

### Music Room passage

From all lights on, flip left, right, left, middle, left. The bank order
comes from the same positions as Summer Hits ’87. The puzzle resets on
departure. The death roll holds on blue while the room loads, then rewinds.
Switching off power reveals a white hologram on the floor. Camera controls
and party movement work the same way in either light.
The circular portal restores the original party positions and camera.

The fixed map in `tape-upside-down.mjs` is separate from the live school's
Expedition. The optional `upsideDown` checkpoint stores the entrance,
return location and visit state alongside the unchanged run. For future
entrances, register a destination room, spawn and portal there and call
`host.crossing.enter(id)` from free exploration. The return portal belongs
to the entry room, independent of the party's current room.

Run `node test/tape-upside-down-browser.mjs` with the browser harness
to exercise the transition, camera, movement and return to a generated wing.
The unit test checks the QR payload from the tile layout itself.

### Map camera

Detention and all three nights use Challenge Dice’s run camera. The three
stops are 0%, 62.5% and 100% on the shared framing curve. Scrolling moves
one stop at a time. Another step is accepted in the last 5% of travel.
A two-finger pinch moves one stop after 12 pixels of travel. Drag with either
mouse button to pan, including right-drag over a map marker. The current
stop carries between nights, with a temporary close-up for combat.

Run `node test/tape-camera-browser.mjs` with the browser harness for camera
framing, pinch, panning, keyboard tracking, combat and portrait fixtures.

### Builds and cheats

The checked-in tape page on GitHub Pages is a non-shipping build. Press F2
to show or hide the controls below HP. Skip Intro jumps from the title or
any part of the opening to detention with the original trio. It disappears
once the party is free to explore. God Mode protects HP while preserving
hit effects. Kill Self and the final tape rewind still end the run. Auto Win
Fights applies to the current fight and future fights. Both switches start
off on a fresh page. Resource grants (+1 Spark or +5 Supplies) use the
normal run save and reset on return to detention.

Expand **Key Items** to add or remove permanent items in the current save.
Switching an item off restores its pickup in the world. Pick it up again
to test the full reveal and Glass Choir sound.

Run `npm run build:shipping` from the repository root to stage a static site
in a fresh directory under `out/playtest/`. The command prints the output
path. Publish only the contents of that directory for shipping. It omits
the cheat module and marks the page as shipping. Only the explicit
`data-build="non-shipping"` HTML marker enables F2.

Run `node test/tape-cheats-browser.mjs` with the browser harness to verify both
builds, keyboard focus, resource grants, combat callbacks and a mid-scene death.
