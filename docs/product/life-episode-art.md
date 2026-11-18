# Life episode world pieces

The neighborhood is a low-poly three.js diorama rendered through
`@react-three/fiber`, without drei or post-processing. Geometry and materials
are cached in `ui/scene/pieces.tsx`; terrain, rail pylons, solar panels and the
wayfinder use instancing. Train and drone movement uses refs in `useFrame`.

## City packs

`NeighborhoodWorld.city.colors` is the sole terrain/physical color source.
`NeighborhoodWorld.city` also owns the city name, architecture
(roof style, shutters, floor heights), transit route/style, drone location and
optional coarse skyline landmark. The world pack owns building dimensions,
colors, signs, future-kit flags, props and character appearances; the episode
pack owns cast names and every target-language line. Scene components consume
that data without city-name branches or a default city palette.

`packs/italian-world.ts` composes Roma from district data. The same grid
coordinates serve rendering, collision, navigation and the minimap. `sceneLayout` maps
buildings and resident anchors; a test-only Berlin fixture exercises the same
mapping and navigation with flat roofs and a tram. It is not a selectable city.

`ui/scene/world-kit.tsx` adds the elevated rail and looping three-car train,
delivery drone, solar market canopy, roof gardens and flat emissive shop signs.
Physical colors come from the pack. Interface marks (wayfinder, talk ring,
hologram glow and wrist projection) read the learner's current CSS accent at
runtime, resolving OKLCH to sRGB for three.js. DOM surfaces use L2 paper, ink,
pencil, hairline and Inter tokens in light and dark themes.

`packs/italian-skyline.ts` supplies irregular roof blocks, domes, bell towers,
umbrella pines and slim modern silhouettes. The backdrop bakes them into one
coarse physical batch and leaves a ground cut for the pack's sunken river.
Water continues underneath bridge decks, 2.6 units below the street;
travertine embankments, a lower maintenance walk and quay trees establish depth.
The lower walk is scenery; the navigable street grid and bridge routes remain
the movement surface.

Future landmarks use cached primitive geometry. Missing masonry uses an additive,
low-opacity accent shader with a surface Fresnel rim and a slow horizontal scan;
there are no wireframe outlines. Its time uniform changes only within the nearby
animation distance. Reduced motion freezes it. Drones, trains, barges, street
pods, air-pods and e-board riders share a baked physical/light prototype per kind
and are instanced across authored routes. Street traffic uses the shared nearby
distance; sparse skyline traffic stays visible to 64 units so it can cross the
roofline. Neither traffic nor holograms drives React state.

Each character's static pieces are baked within its existing animated joints.
The mouth and wrist socket retain their original animation and anchor behavior.

## Spatial UI

`piazza-scene.tsx` owns one projected anchor adapter: a map of 3D points paired
with React children. Shop signs, ambient speech, the active NPC's speech and
patience arc, the companion face and call panel use this layer. NPC speech owns
its typewriter, replay and optional English translation. The same content in a
call starts visually blurred and is excluded from the accessibility tree until
explicitly revealed. The active bubble/panel clamps inside the viewport, below
the HUD and above the measured dock. Expanded help and short viewports leave a
scrollable speech surface. A real socket inside the animated player's wrist
supplies a short connector to the nearest edge of the clamped call panel.
Projected character bounds keep the card beside people, with L2 yielding to
the free side after speech and calls are placed. On phones,
the narrower call card and a lateral camera shift leave the player beside it.
This adapter can later be replaced with spatial panels; it does not implement XR.

The companion is a camera-facing billboard of the transparent canonical green
face, scaled to head size in the projection layer. It follows the camera-facing
shoulder with soft lag and is pushed outside inflated architectural bounds
after smoothing, so it cannot drift into a stall. Pending replies use the shared
thinking expression; neutral/success use the real smiling brand art. Reduced
motion snaps its follow, stops train and drone movement and removes repeating
interface motion. Its screen projection avoids people, speech and the call
card, preferring head height. Its apparent diameter is capped against the
player’s projected head size. The cast retains
walk bob, turn-to-speaker and idle hand gestures.

Conversation cameras derive their shoulder angle and distance from the
learner/speaker vector, choosing lateral separation within the detailed +x/+z
façade quarter. The phone lens fits and centers both heads after architectural
clearance shortens the camera boom. The speaker turns partly toward the camera.
Residents can set a pack-owned minimum `talkDistance`; the merchant uses a
longer boom while the café shot keeps its existing framing. Freestanding tall
furniture sits beside conversation approaches: the market's parked pod and
parasols, station gates, lockers and café tables leave the speaker's front clear.
`district-clearance.tsx` also fades static scenery along the live camera-to-speaker
corridor during talk, and camera-to-learner during phone calls. A 12% screen-door
opacity affects only obstructing fragments, including within merged chunks;
the rest of the chunk stays solid. Characters and moving district fleets are
excluded. It clones materials rather than changing shared cached materials,
restores/disposes them on teardown and removes detached chunk references.
The corridor switches off in exploration and adds no draw submissions.
Exploration uses
a 44-degree lens and a longer boom, with an upward lens shift and an oblique
angle that keeps the player clear of foreground planting. The rail crosses
behind the rooftops. Instanced outer blocks leave at least one street around
the playable grid, using the same floor heights and window dimensions as the
piazza. Continuous ground and outer blocks fade into distance fog, meeting a
camera-direction sky gradient; there is no diorama slab or exposed board edge.
The HUD, shared L2 production dock, pause dialog and postcard stay screen-fixed. Rules
remain in `engine.ts`; keyboard, joystick and pointer movement share one intent
and the same collision policy. Keyboard and joystick directions use the live
camera heading so the oblique exploring angle preserves screen-space input. The wayfinder recomputes the collision-safe path
as the player crosses cells, shortens continuously and fades at the entrance.
Its 0.25-unit translucent ribbon carries instanced flowing dashes and a small
destination pulse; reduced motion keeps both static. Patience is a separate
270-degree elliptical halo just above the hair, sized slightly wider than the
head, with rounded caps and a low-patience learning-warning color. Speech
reserves clearance above it. The anchor layer clips without becoming a scroll
container; only oversized speech surfaces can scroll.

The postcard paints the pack's sky before copying the WebGL canvas, then places
that snapshot left of first-person Italian outcomes and the repair phrases the
learner actually used. Its recap omits unearned outcomes and hides the HUD.

Replay retains its existing button while speech is generating: `aria-busy` and
a quiet icon pulse communicate pending audio; reduced motion uses dimming only.

Signed-in Italian learners use real Convex mission turns, saved days, character
memory, speech, transcription and Production Assistance. `?mock=1` explicitly
selects authored offline turn/coaching/transcription adapters and browser speech.
The standard composer itself is unchanged. The phone owns the small daily
mission board; its selected mission drives the existing wayfinder. Character
schedules are adapted into the existing scene resident contract by
`client/scheduled-residents.ts`, preserving authored resident anchors where they
match the current place. The postcard lists only completed missions, actual
learner phrases and up to two evidence-based expression improvements.

## Scene rendering budget and integration (Build 2)

The scene owns camera intent separately from `WorldControls` movement intent.
One-finger/mouse drags orbit 360 degrees with pitch clamped to 0.2–1.05 radians;
wheel and two-pointer pinch clamp the camera boom to 6–30 world units. A tap
must travel at most 6 CSS pixels and finish within 300 ms. A pinch, cancellation,
long press or drag cannot queue a walk. Keyboard, stick and the walking path
continue through the same player/collision code. After one second without camera
input and with walking underway, the orbit eases behind the walking heading.
Talk/phone framing never overwrites this orbit. Reduced motion cuts camera
movement. Inflated building AABBs shorten the exploration/phone boom using a
ray, including after interpolation, instead of raycasting facade triangles.

`scene-chunks.tsx` exports `SceneChunk({ id, bounds, positionRef, coarse,
children })`. Bounds use `{ x, y, width, depth }`. Put **static** meshes inside;
keep moving/animated assemblies outside. The wrapper bakes opaque physical
materials into vertex-colored geometry buckets, preserving emission,
transparency and shadow policy. Temporary bake geometry and materials are
disposed on replacement/unmount. Source primitives remain hidden and are never
rendered twice. The city uses 16×16 chunks labelled with pack district ids;
subdividing districts keeps a large district from defeating frustum culling.
Ground, facades, windows, awnings, gardens and static props share these batches.
Actual baked bounds expand the chunk bounds so an edge-crossing building is not
prematurely culled. Detail ends at 42 units from the player to chunk bounds;
coarse building silhouettes remain to 75 units, inside the 85-unit fog end.
Chunks outside the camera frustum are hidden as a unit. `DistrictFuture` adds
its district/shape/material instances separately, using the world agent's
nearby transit rules. Source data never contains scene callbacks.

Target at 1440×900 CSS pixels on a recent laptop:

| Resource | Budget |
| --- | --- |
| Visible draw calls, including a shadow-refresh frame | 300 |
| Submitted triangles, including a shadow-refresh frame | 500,000 |
| Active nearby animated assemblies | 24 |
| Shadow-casting mesh draws | 80 |
| Shadow map | 1024 square, 30-unit local camera, refreshed at 10 Hz |
| DPR | desktop ≤1.5; narrow screens ≤1.25; adaptive floor 0.75 |
| Steady Canvas commits caused by clocks/ambient chatter | 0 per second |

Four nearest walkers at most are visible within 22 units. Far walker locations
refresh at 2 Hz and their Chibi animation stops. Walk/rest rhythm comes from
`walker.rhythm`; movement and proximity yielding retain their existing policy.
Residents and animated props outside 22 units are hidden and skip animation.
Sign labels stop outside 12 units, except an on-screen current target may remain
to 75 units. The projected layer places speech, calls and the companion first,
then hides lower-priority signs and ambient speech when their cached rectangles
overlap occupied space. District names are entry announcements rather than
persistent floating signs. Ambient speech stops outside 8 units; other anchors
stop outside 24 units. Resize observers own DOM measurements, the projector
writes changed values at 30 Hz at most, and no layout is read in `useFrame`.
The Canvas element is memoized independently of clock and ambient-speech UI.

Adaptive DPR falls by 0.25 after three seconds averaging above 22 ms, and rises
by 0.25 only after twelve seconds of headroom. Suspended-tab deltas do not lower
quality. Paused/hidden scenes use `frameloop="never"`. The postcard camera gets
1.2 seconds to settle and then stops; its existing snapshot callback explicitly
renders and copies one frame with `preserveDrawingBuffer: false`.

In development, open `/life?perf=1` for FPS, mean/p95 frame time, calls,
triangles, DPR, commits, animated/caster counts and every chunk's LOD. The
`window.__lifePerf` object contains a bounded 120-second sample history and
frame/commit counters. `window.__lifeScene` exposes `districts`, `teleport({x,y})`,
`orbit({angle,pitch,distance})`, `positionRef`, `cameraRef`, `controlsRef` and the
R3F `get()`/renderer/camera for QA. Example: `teleport(districts[1].arrival)`.
These hooks and the overlay are absent in production; they do not bypass auth
or change game rules. Counter scope is the Canvas subtree, not every DOM
component. Renderer counts include shadow submission and need not be identical
on every frame. The build-4 scene README records measured results and limits.

Recentering fixes its target heading for a walking burst; it does not chase the
heading produced by camera-relative strafing, which would rotate indefinitely.
A new orbit or the next walking burst selects a fresh target. Batching trades a
bounded number of extra district geometries for many fewer draw submissions;
completed geometry/material buckets are disposed when their chunk changes.
The shared sphere/head-cap detail is 12 segments with eight height segments;
fog-band windows are omitted from instance buffers rather than scaled to zero
(which still submits their triangles).
