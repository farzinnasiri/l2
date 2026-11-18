# L2 world kit

Source of truth: these Python scripts, pinned to **Blender 5.2.2 LTS**.
The existing kit is complete; fidelity iteration is stopped by owner direction.

From the repository root, the reproducible rebuild command is:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python art/life/world/build_kit.py -- --iteration 4
```

Run only when no other Blender process is active. This exports
`public/life/world/kit.glb`, its triangle-count `manifest.json`, the two existing
512px ground/water PNGs, and small Eevee evidence renders. No `.blend` file is an
authoritative input. Do not run further art iterations without a new request.

The GLB has named ground-centered asset roots, glTF Y up and front +Z. Cast scale
is 1.15 units; the palazzo openings are 1.45 units high. Opaque assets carry
palette color and a 12-ray, asset-local geometric AO bake in `COLOR_0`. Glass,
holograms and cyan lights use separate shared materials. There are no kit image
textures or UV dependencies. Quantized positions/normals/colors need no decoder.

Runtime loading and placement are in
`src/domains/life-episode/ui/scene/art/`; Rome placements and conversation
clearances belong to its pack. Static parts are baked through `SceneChunk`;
repeated traffic is instanced. Generic city pieces remain available to Berlin.
The coordinator owns the camera, ground material and production performance
measurement. No app build is part of this art command.
