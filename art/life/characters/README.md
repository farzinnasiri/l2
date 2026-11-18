# Life cast

Source of truth: these Python scripts. Blender **5.2.2 LTS**, Eevee, two CPU
threads, one process. No hand-authored `.blend` file, textures, Draco decoder,
new app dependency or background server.

From the repository root, rebuild the GLBs and final proof sheets with:

```sh
bash art/life/characters/rebuild.sh
```

The command needs the pinned Blender at `/Applications/Blender.app`, `uv` (for
Pillow contact-sheet assembly) and the repository's installed Node dependencies.
It sequentially builds/rigs/exports the six requested characters and six existing
coordinator-added variants, renders 1024 px Eevee
turnarounds and animation frames at 12 samples, transparent 96px silhouette
proofs on both grounds, composes comparisons, and checks
the exported assets through the installed Three GLTFLoader. Final files go to
`public/life/characters/`; proof images and measurements go to
`design-explorations/life-episode/art-2/characters/renders/`.

The current revision is **6**. Earlier render rounds are retained, including the
first two rounds' failed walk captures (fractional-frame sampling was fixed in
round 3). Round 4 contains the coordinator's additional cast. Round 5 refines the
hair, brows, strap placement and trouser continuity. Round 6 restores Rita's
shorter, broader silhouette and the courier/walker's open jackets; stride is
limited by each body's leg reach. The script samples integer frame + subframe.
The old captures remain iteration evidence, not current asset acceptance.

`modeling.py` retains the previous agent's continuous garment surfaces,
subdivision cages and vertex palette, with revised hair, collar, hips, apron and
face geometry. `rigging.py` generates a shared humanoid hierarchy, two-bone
weighted elbows/knees, six actions and anatomical right `wrist_socket`.
`glb_tools.py` prunes unused UV/static channels, packs normalized byte normals
and skin weights with KHR_mesh_quantization, and compacts/deduplicates buffers.
Positions remain float32 to protect small facial and grounded-foot geometry.
`verify_cast.mjs` checks budgets, scale, actions, independent cloned skeletons,
shared geometry/materials, stance drift and wrist movement at the exported GLB
boundary. It is an asset verification command, not extra app test infrastructure.

The shared workspace's coordinator now uses **3.0 units/s**. Export metadata and
`AUTHORED_WALK_SPEED` agree on that basis. Analytic foot targets define the stance
with no root motion; stride and cycle duration vary with body/leg reach. Runtime
playback scales by actual speed, including the original brief's 3.7 units/s.
Both feet are checked at both speeds. No navigation or collision code was changed
by this character continuation. Player height remains exactly 1.15 units.

The original six-character aggregate is checked against 1.5 MB. The preserved
six coordinator-added variants also pass individual 250 KB / 3,500-triangle
limits, but loading all twelve exceeds the original aggregate. The report lists
both totals rather than treating twelve characters as the six-character budget.

One palette material is used per cast member, with a second emissive inset for
the player. Three splits the player's two material primitives into two skinned
render objects; Blender's source remains one skinned mesh. The inset does not
cast shadows. Other characters cost one main color submission each. The wrist
projection adds exactly three, including its single-pass transparent beam.

## Runtime API

```tsx
<CharacterModel
  castId="player" // Core six; also accepts the coordinator's CharacterModelId variants.
  motionRef={motion} // { walking, talking, speed?, projecting?, action? }
  phase={0} scale={1} wristRef={wrist}
  paused={paused} reducedMotion={reducedMotion}
/>
<WristProjection
  projecting={calling} wristRef={wrist}
  focusRef={resolvedCallFocus} // optional world-space Vector3 shared with DOM
  paused={paused} reducedMotion={reducedMotion}
/>
```

`look` also accepts the existing `CharacterLook` signatures, so today's Chibi
callers can keep their props. Palette changes are authored in Blender, not
recolored from legacy look fields. Explicit cast IDs or `look.model` are preferred;
unmapped background looks still select Davide. `children` retains
Chibi's root-local accessory slot. `action` overrides derived state for lab or
explicit gestures; available actions are `idle`, `walk`, `talk`, `listen`,
`wave`, `wrist_check`. Talk/wave play once per transition; wrist_check raises
and holds until the action/projecting state changes. Mouth motion follows
speaking state, without a phoneme-sync claim. Transitions crossfade over 0.18s.
The mixer and mouth freeze during pause. Reduced motion selects static listen
or the settled wrist pose and freezes the mixer; the call remains visible.

`preloadCharacters()` warms R3F's GLTFLoader URL cache once; lazy instances use
the same cache. SkeletonUtils gives each instance its own rig and morph values,
while geometry/materials stay shared. Disposal only releases instance skeletons
and mixers. Animation and projection updates use refs, not React frame state.

## Coordinator integration

The lab at `/life/lab` returns `notFound()` in production. It supports all cast
members/actions, replay, orbit, light/dark backgrounds, pause/reduced motion,
shadows, wrist projection and renderer counters. Counters are sampled twice per
second; read one isolated character with shadows disabled for main-pass cost.

This character continuation leaves `piazza-scene.tsx`, camera/DOM anchors, packs,
and the brand companion untouched. The coordinator has already started the
CharacterModel swap in the shared workspace. The integration must pass actual
call state and resolved call focus to WristProjection,
and share that focus with the existing DOM panel. The fallback disc goes away
from the face on the wrist's camera side; it cannot account for Rita or measured
DOM clearances. The coordinator should also refresh DESIGN.md's durable Life
art convention to distinguish world cyan from the learner accent.
