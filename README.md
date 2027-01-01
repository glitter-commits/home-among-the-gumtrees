# Home Among the Gums

An original Australian country-town family-life prototype. A little cottage, a growing family, and thirty-five years of ordinary moments that become a life.

This edition uses a soft dark palette with dimmed scenery and larger text throughout. New families begin with their two-year-old daughter Lily; her name is editable. Earlier saves retain their names, memories, and progress, with the first child now identified as a daughter.

Open **Home_Among_the_Gums.html** in a modern desktop browser. It includes the game, artwork, and styling in one file and works offline. On phones, use the hosted version or serve the `dist` directory. Saves stay in the browser where you play; download a backup in settings to move a story between devices.

## Play

- Choose **Make this family yours** to name the household, partner, child, and town.
- Begin with a couple and their two-year-old. Up to three children can join the family before year 20.
- Spend up to three activity slots each season. Activities affect closeness, energy, savings, and children's interests.
- Respond to the seasonal family moment before turning the season. Four seasons make one year.
- Open **Our family** to see ages, personalities, and developing interests. Adult life paths reflect the strongest interests.
- Use **Make it ours** to add a garden table, raised veggie beds, and verandah fairy lights. Each appears in the scene.
- Collect memories and export the memory book as a text keepsake.

Keyboard: **1–5** activities, **N** next season, **M** memory book, **F** family, **Escape** close dialogs. Tap the garden path to walk, and tap characters for family details. Countryside bird sounds are optional.

## New in 0.3 – 3D town
Open the ready-to-play Home_Among_the_Gums_3D.html directly (or double-click Launch-3D.cmd on Windows), or run npm run dev and open the printed local address. Select Explore in 3D. The eight locations contain actual supplied GLBs, live orbit camera, click-to-walk, arrow/WASD movement, mobile movement buttons and glowing activity markers. Walk to the marker and press E or Do activity. Travel and walking are free; activity actions use the existing simulation and its seasonal limits. Kitchen, living room and library are staged cutaway dioramas rather than unrestricted navigable building interiors. The separate Home_Among_the_Gums_3D.html portable edition embeds its models and 3D engine in one HTML file. The smaller Home_Among_the_Gums.html retains the classic 2D game; either open the portable edition or use the hosted build/local server for 3D. Asset credits and source links are in ASSET-REGISTER.md. No network/CDN is needed while playing.

## New in 0.2

Out & about now opens a town destination chooser. Visit the creek, town library, general store or gumtree lookout; each has original seasonal art and different energy, savings, interest and closeness effects. An outing still consumes one of the original three seasonal activity slots. Existing version-1 saves remain compatible.

## Scope

This is an illustrated 2D proof of concept inspired by the idea of living a family life over decades. It is original art and code, rather than a port of the PS2 game in the reference. The prototype begins with an established couple; courtship, a freely explorable town, detailed jobs, school simulation, and a 3D world are future expansions. Its small seasonal story pool demonstrates the systems and will repeat during a long playthrough.

## Development

Requires Node.js 24 or later, with no package installation.

```sh
npm run dev
npm test
npm run build
```

The local server uses `http://127.0.0.1:5173`. Deploy the `dist` directory to static hosting. The build also creates the standalone HTML.

`src/simulation.ts` owns serializable state and game rules. `src/world.ts` owns the original Canvas 2D illustration and animation. `src/main.ts` owns the DOM interface, dialogs, audio, and persistence. `src/style.css` owns the visual theme and responsive layout. The optional online font enhancement has system fallbacks; the standalone version has no external requests.

## Validation

The simulation tests cover a complete 140-season story, child ageing, milestones, choice replay protection, activity limits, energy recovery, home spending, family limits, save round-trips, and damaged save rejection. Browser visual checks are recorded separately when the preview environment is available.

## Portable rebuild
The included portable HTML is ready to open and needs no installer or network. To rebuild it, run npm run build, install the optional development bundler with npm install --no-save rolldown@1.4.0, then run npm run build:portable. The standard static build has no package dependencies. Run npm test and npm run test:assets to validate simulation and asset parsing.

## Testing and known limitations
- The original seven simulation tests and two town-outing tests pass; the complete 140-season run is covered.
- Asset smoke test parses all 17 referenced GLBs using bundled Three.js; test image bitmaps are stubs (payload validation, not GPU texture decoding).
- Blender inspection confirmed selected cohesive cottage, kitchen, library and shop renders. It is not a screenshot of the running game.
- Sandbox browser/loopback blocked a live WebGL smoke test. Mobile performance, browser GPU rendering, input feel and actual collision edge cases still need hands-on playtesting.
- Props are staged cutaway scenes. Ground navigation has simple rectangular blockers, not a full walkable interior or navmesh.
- The save schema and key are unchanged, but files/URLs can have separate browser storage. Export a backup from the old build and import in the new one if it doesn't pick up your save.
- No public deployment performed. Original 0.2 and 0.1 files remain untouched.


## Version 0.4 — Gumtree Ridge riding
Open Home_Among_the_Gums_3D.html or run Launch-3D.cmd and use Horse riding on the home screen or in Out & about. W/S accelerate/brake, A/D steer, 1-4 set gait, E mount/dismount, G groom, Space jump and C changes camera. Follow ten gold trail markers; finishing a circuit consumes one available explore action and 15 family energy and saves a memory. Practice rides are always available. Touch controls are included. The original static Arabian model was supplied by the user; a runtime 16-bone approximate skin and analytic gait/IK pose are generated from the mesh. This is not motion-captured or a polished hand-painted rig; rider, saddle and environmental art are procedural. WebGL live playtest and animation visual quality need verification. Separate riding physics and asset modules are designed to make eventual Unreal port easier; they are not an Unreal project. 

The source ZIP includes public assets; Launch-3D.cmd builds dist locally with Node.js 24+ and serves it.

## Public staged 3D scenery
Homestead, creek, lookout, Wattle Cove and Gumtree Ridge now load the public staged nature, bushland, homestead and coastal GLBs with the stock Three.js loader. Heavy rocky terrain is lazy-loaded so the first ride stays responsive. Missing models fall back to simple placeholder scenery without interrupting play. The separate portable HTML includes everything and requires no Node installation. Optional synthesized hoof sounds can be enabled using the riding HUD.

## Combined build
This edition keeps the later horse-care, field journal, Wattle Cove and textured Arabian from the Gumtrees line, and adds the open-world valley, lighting, riding feel, Draco loading bar, HUD themes and behavioural profiling from the v0.9 tree. Explore in 3D is one continuous world: village, river, highlands, outpost, Wattle Cove, night and interiors. Horse riding still opens the Gumtree Ridge care circuit. The portable `Home_Among_the_Gums_3D.html` file embeds the models and Draco decoder so a friend can open it by double-click. A later rigged stallion was compared and left out because its painted coat and hair cards look clearly weaker than the textured Arabian; see ASSET-REGISTER.md.

## Bush scenery
Gumtree Ridge and the open-world zones now use ground-connected hills, eucalypts with pale trunks and sparse drooping crowns, blended dirt, dry grass and leaf litter, and scattered rocks, logs and shrubs. KayKit Forest Nature Pack rocks, grass and bushes (CC0, Kay Lousberg) are recoloured and kitbashed for understory dressing. Shadow bias and golden-hour light are shared across the valley. Hoof dust kicks up from a trot onward. The floating terrain slabs are no longer placed. See ASSET-REGISTER.md.

## Version 0.5 — Equestrian overhaul
This is a non-destructive continuation of v0.4. The family game, save format, locations, trail route, keyboard shortcuts and 18 referenced assets remain intact. The model is the same Arabian supplied by Ruby, optimized to 159,999 triangles from 800,000 with the original texture set. The original mesh remains in v0.4.

### Riding controls
- W / S: accelerate and brake; A / D: steer with turn inertia.
- 1–4: select walk, trot, canter, gallop; animation follows actual speed with gait hysteresis.
- E: mount/dismount; Space: buffered jump; C: cycle follow, wide, shoulder and first-person cameras.
- R: switch between rising and seated trot; G: groom; F: feed; T: secure/remove tack (on foot, near the horse).
- Hoof sounds and steady camera toggles in top bar. Touch controls remain available.
- Horse trust, comfort and care cooldowns are session-only. The family save format is unchanged; completing the trail still creates the existing family memory once.
- Bond levels 1–4 unlock gaits and jumping. Brush, hoof-pick, treats and paddock tending live in the saddlebags. Shift matches spur cadence, Q calms a spooked horse, H whistles or hitches, and trail courses award gold, silver or bronze ribbons that also enter the Memory Book.
- The coastal location is Wattle Cove: salt air, fishermen and the evening tide.

### Implementation / verification
- Planted stance anchors in world space and anticipated swing placement; ground height, surface normal and procedural 3D two-bone IK. Reach is limited to avoid dislocated joints. Walk is four-beat, trot diagonal two-beat, canter three-beat and gallop four-beat with left/right leads.
- Suspension, slope-aware body pitch/roll, balanced rider, rising trot, hands-to-bit curve reins, stirrup-aware feet and phased mounting. Models use runtime-generated approximate skin weights; these are not motion-captured animations or cloth/rein physics.
- Fixed-substep locomotion, buffered jump, landing compression, log refusal, stamina/comfort handling, and contact-timed synthesized hoof audio. Adaptive raster scale for slow rendering.
- Browser smoke test and regression tests: see VERIFICATION.md. Actual animation realism requires human/horse-expert evaluation; rider, stable, trees and tack remain stylized procedural visuals. Future Unreal port needs a professionally weighted horse and rider, authored animation clips and proper animation state machines.
