# Illustrated paper cast

The owner canceled the Blender revision. Existing `.glb` files and Blender
scripts are retained. Their hashes were recorded at cancellation and all 12
match after the cutout implementation. No Blender process was run for this work.

One art pass supplied two transparent illustrated source sheets, covering eight
named residents, the player and three additional walkers. The successful sources
are `sheet-a.png` and `sheet-b.png`; exact built-in imagegen prompts and the failed
second-sheet attempt are recorded in `PROMPTS.md`.

Each identity has six frames: front idle, front walk left/right, back idle, back
walk left/right. Repack the sources, without generating art, from the repo root:

```sh
uv run --with pillow python art/life/cutouts/pack_atlas.py
```

The packer writes `public/life/characters/cutout-atlas.webp` and the generated
scene-local `cutout-atlas.json`, plus contact proof and metrics under
`design-explorations/life-episode/art-2/characters/cutouts/`. There are 72 frames
at 128×192 per cell in a 1536×1152 RGBA WebP atlas. File size: **637,186 bytes**,
below the total 1.5 MB atlas budget. Each row keeps a common character scale and
foot baseline so swapping walk frames does not resize the person.

## Runtime

`CutoutCharacter` in `ui/scene/characters/cutout-character.tsx` accepts the same
props type as `CharacterModel`: `castId` or `look`, `motionRef`, `phase`, `scale`,
`wristRef`, `paused`, `reducedMotion`, `action`, and `children`. Cast selection
respects explicit `look.model` and retains the old look-signature fallback.

Every Canvas shares one instanced atlas mesh and one instanced soft blob-shadow
mesh: **2 color draw calls**, **4 triangles per person**. The isolated full cast
measured **2 calls / 48 triangles**. Cutout fragments use alpha testing and depth
writing so paper figures occlude correctly against opaque 3D scenery without
per-instance transparent sorting. The art is unlit; it retains the illustrated
palette instead of acquiring 3D skin/clothing shading. Blob shadows are a soft
radial shader on the ground, not shadow-map casters. No new package is installed.

Each paper figure rotates toward the camera around world Y, keeping its plane
upright. The character's world heading selects front/back with a small dead zone,
and camera-relative facing selects horizontal mirroring. Locomotion uses two
walk frames per view, a small bob/sway and a soft step squash; travel determines
its phase. Idle breathing and a small speaking bounce are procedural. Reduced
motion removes these decorations and uses the standing frame; pause retains the
current pose. Updates use refs and GPU instance buffers, not React frame state.
The batch has 128 reusable slots; unmounts hide/reclaim slots, and the final
unmount disposes its geometry/materials while the loader retains its texture.

A named `wrist_socket` Object3D sits at the illustrated anatomical right hand. It
tracks view, mirroring and the paper transform. A `head` anchor supports the
existing WristProjection fallback placement. No wrist-check artwork was added:
the beam starts at the drawn hand rather than an invented raised hand. The
existing WristProjection was kept unchanged and adds 3 calls / 145 triangles.

## Preview and handoff

The lab defaults to Illustrated cutouts; uncheck it to inspect the GLB fallback.
To inspect the actual game without editing `piazza-scene.tsx`, development-only
`CharacterModel` routing accepts:

`https://l2.localhost/life?mock=1&characters=cutout`

Without that query, CharacterModel still renders its original GLB implementation.
Production ignores the preview query. The coordinator can adopt the cutouts by
switching the scene's CharacterModel/preloadCharacters import to
CutoutCharacter/preloadCutoutCharacters. This assignment did not edit that scene,
L2's sprite, the camera, navigation, the engine, the world or pack data.

## Evidence

The browser lab verified two draw calls for 12 identities, frame/matrix changes
while walking, distinct front/back UV regions and a world-upright normal. Pause
and reduced-motion snapshots stayed identical. With the projection enabled, the
full cast measured 5 calls / 193 triangles; beam/socket discrepancy was about
1.35e-8 units. See `cutouts/browser-verification.json`.

The existing authenticated session opened the mock game, started a local
rehearsal, chose Mercato through the map and entered Talk to Rita. Controlled R3F
frame advancement moved along the ordinary game route and settled its camera;
no authentication or scene-state bypass was added. The conversation screenshot
is `cutouts/rita-stall.png`. The browser tab was closed afterward.

`pnpm run lint`, scoped character lint and `tsc --noEmit --incremental false`
passed. No production build, commit or new development server was run.
