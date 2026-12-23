# v0.5 verification and tuning

## Baseline
v0.4 unchanged. Ran original simulation tests (9/9) and ride test before editing. Save key/schema, seasonal memory effect, world locations, trail route, keyboard mappings, and source assets other than browser LOD unchanged. Dead Air assets excluded.

## Changes
- ride-motion.js: gait-specific footfall phases, speed hysteresis, planted stance positions, anticipatory swing, terrain normals, body attitude.
- arabian-rig.js: world-space target converted into body space; 3D two-bone IK, hoof normal alignment, dynamic reins and stirrup points.
- horse-rig.js: rider pose, rising/seated trot, stirrup feet and hand positions; phased mount.
- ride-physics.js: 12.5ms maximum physics substep, braking/turn inertia, jump buffer, ballistic trajectory/landing, care and stamina.
- riding.js, ride-landscape.js and dark.css: camera controls, care HUD, ground microtexture, lighting, grass, sky, adaptive render resolution.
- public/assets/arabian-horse.glb: Blender decimation, geometry reduced to 159,999 triangles (from 800,000; ~80% reduction). Original textures retained. Original unchanged in v0.4.
- build script and tests updated; no new dependencies required to play HTML.

## Executed tests
- npm test: 9 simulation regressions passed.
- npm run test:riding: v0.4 riding tests plus v0.5 targeted tests passed.
- npm run test:assets: all 18 GLBs parsed, including embedded texture payloads.
- npm run build:portable: bundle and both embedded scripts parsed; all 18 embedded asset hashes matched source.
- Chromium desktop headless WebGL (software rendering, 1365x850): portable file opened directly; grooming raised trust; untacked horse refused mount; tack reapplied; mounted, accelerated to trot, switched seated/rising, accelerated to canter, sent jump input, cycled 3 cameras and exited. Zero page/console errors and zero HTTP requests for portable build. Visual desktop screenshots inspected in development. Dev-server CSS has an existing remote font import; local portable removes it. Jump trajectory verified in deterministic test, not visually scored in browser.
- Tested 30 and 120 Hz control sequence (difference under 0.3 m), jump apex (0.95-1.25 m), exact checkpoint completion, care cooldowns and single seasonal family memory. In two-second straight-line controlled gait tests, world target anchors stayed locked between consecutive stance frames (100% per gait); 95th percentile actual planted hoof target errors: walk 0.000 m, trot 0.006 m, canter 0.034 m, gallop 0.005 m. Outlier errors up to ~0.16 m near transitions; turns and extreme slopes can require replants, and root compression is an approximation, not a real biomechanics model.

## Remaining risks
No professional animation clips, manual vertex weighting, horse expert review, full mobile hardware test, full playable trail browser completion or live audio-listening QA. User supplied horse is detailed; the rider, environment and tack are stylized procedural art. Reins use a sagging curve (not a soft-body simulation). Trust/comfort are session-only. The browser build is an intermediate milestone toward a potential Unreal edition rather than a UE project.

## Reversible
Keep v0.4 as control; v0.5 is a separate folder and offline file. Export/import the family save from Settings when changing browser/file paths. Use Node 24+ to run npm run build, npm test, npm run test:riding and npm run test:assets. To reproduce portable HTML, install rolldown in development or supply GUMS_ROLLDOWN_MODULE, then npm run build:portable.
