# House Walkthrough

A first-person, browser-based walk through the whole house ("My changes" version): both floors, stairs, terraces, roof, garden, street, and the forested hills behind.

    npm run dev        # http://localhost:5230
    npm run build      # dist/ is a static site
    node pipeline/test.mjs                              # walking, doors, cupboards, seats and fittings, headless
    node pipeline/perf.mjs                              # frame times, only with nothing else using the graphics card
    node pipeline/shot.mjs name=x,z,yaw,pitch[,eve]     # screenshots into work/shots

## How it is made
`original/` is an untouched copy of the architect's model. `pipeline/` turns it into `public/assets/`:

0. `0-fetch` CC0 scans and skies from polyhaven.com
1. `1-extract` runs her code, swaps solid cupboards for hollow ones with things inside (`fix.js`), numbers every moving part, writes triangles; `1b-walk` maps where you can stand; `1c-rooms` splits everything by room (`rooms.mjs`)
2. `2-visible` finds what can be seen from walkable spots; `2b-buried` (after a first bake) drops surfaces no light reaches
3. `3-prep` sorts surfaces, `3-sky.py` lines the sky up with the real 8 am summer sun, `3b-unwrap` lays out the light map
4. `4-bake.py -- 2048 96` bakes in Blender Cycles (four light maps, five light groups, plus cupboard insides lit in the open position); `4b-denoise.py --` cleans it; `6b-share` pools light for small and rounded pieces
5. `5-patterns` her tile, stone and rug patterns; `6-textures` packs all materials (KTX2)
7. `7-geometry` compresses geometry and draws the collision plan
8. `8-light` packs the light maps (HDR KTX2) and skies

`pipeline/build-all.sh` runs everything after step 3 (bake to build).

Run Blender scripts with `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P <script> -- <args>`. The bake needs no other app open in Blender.

`src/`: `pose.mjs` (where each moving part sits; also used by the bake), `things.js` (seats, taps, TVs and so on), `effects.js` (water, flame, steam), `sound.js` (all sounds are made in code), `hills.js` (the view behind), `material.js` (one shared material), `load.js`, `post.js` (camera look), `main.js` (walking, controls, light), `neighbours.js` (stand-in houses, not part of the design).

Units are feet. Light maps are in physical units: daylight 1 = 10,000 lux, lamps 1 = 100 lux.

## State on 2026-12-29 (version 2)

Live on http://localhost:5230. Roll back with `cp -R work/dist-v1/. dist/`; the old sources are in `work/src-v1`, `work/pipeline-v1` and `work/index-v1.html`.

- **Model repairs** (`pipeline/fix.js`, `kitchens.js`, `paint.js`, `repair.mjs`, applied by `1-extract.mjs`; `original/` is untouched): front wall restored, three kitchens rebuilt, mid terrace opened to the sky with a parapet round the opening on the roof, wrong-side wall paint, blocked cupboards, sunk roof doors, floating pieces. `check.mjs` looks for modelling faults, `look.mjs` compares before and after.
- **Walls:** `clean.js` melts all plain blocks into one solid, so no wall hides inside another. Every wall is denoised by its own brightness (`4b-denoise.py`). Doors do not cast baked light on walls.
- **Wood grain** follows the length of each piece (`up` in `1-extract.mjs`). This changes only texture coordinates, so it needs no new bake.
- **Scenery:** scanned trees, hills, neighbours and sky from the `s-*` scripts; the downloads are in `work/scan`.
- **Player:** jump, ESC menu, pause and resume in `src/jump.js` and `src/menu.js`. Lights start off. Mirrors are in `src/mirrors.js`.
- **Brightness per room:** `LIFT` (indoors) and `SHADE` (outdoors) in `src/main.js`.
- **Checks:** `test.mjs` 45 of 45. `perf.mjs` medians 5.0 to 7.5 ms, slowest 95% 9.9 ms at the front lawn (M1 Pro). First download 15.7 MB.
- **Full run:** steps 1, 1b, 1c, 2, 3, 3b, then `build-all.sh --bake` (the bake took 33 minutes, the rest about 7). `OUT=folder` builds somewhere other than the live folder; `DIST=folder` points the test scripts at it.
- **Not checked:** the mouse lock after ESC in a real Chrome window, sounds, Safari, a real phone.

## Notes from version 1

Whole house ready for review, served from `dist` on http://localhost:5230. The earlier pilot is kept in `work/pilot/`.

- Tests: all 26 checks in `pipeline/test.mjs` pass on this build.
- Speed (`pipeline/perf.mjs`, 2160x1350, M1 Pro, nothing else running): median 4.8 to 8.4 ms per frame in 9 places. Slowest 5% of frames: 11.5 ms on the front lawn, 10.2 ms or less elsewhere. Run it alone; anything else using the graphics card spoils the numbers.
- Avoid `flat` varyings in the shaders: on Macs they made each frame 25 to 50 ms.
- Added to the design so a person can walk through: a ramp outside the car gate, and a step at each end of the raised dirty kitchen.
- Not usable: cupboards, drawers and windows that would open into a neighbour, and parts that cannot be reached.
- Not checked: how the sounds actually sound, Safari, a real phone. The hills are from general knowledge, not photos of the plot. Neighbouring houses are plain stand-ins.
