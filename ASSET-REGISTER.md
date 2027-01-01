# Home Among the Gums 0.3 – Asset register

Original GLBs are copied unchanged into public/assets. Runtime transformations: fit to horizontal scene bounds, rotate where necessary, place at ground level. These do not modify source GLB bytes. Ruby explicitly authorized reuse of her Starborn packs. Sketchfab credits below come from embedded GLB asset metadata; independently confirm licence and attribution before public release.

| Asset | Creator / origin | Licence | Source |
|---|---|---|---|
| arched_bridge.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| barrel.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| cottage.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| crate.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| free_quick_terrain_test.glb | Kris Teper (https://sketchfab.com/tepcio) | CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/free-quick-terrain-test-b0ad92e85bf242d9bf24009a40b4e4d2 |
| lantern_post.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| market_stall.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| raised_bed.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| rock_cluster.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| room_kitchen.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| room_library.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| room_living.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| room_shop.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| sandwich_assembly.glb | charalamboscharalambous8 (https://sketchfab.com/charalamboscharalambous8) | CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/sandwich-assembly-2ee0a6ea4b7547ad9ced7ec5aade37c9 |
| stage__cafeteria__vintage_80.glb | heyisah78 (https://sketchfab.com/heyisah78) | CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/stage-cafeteria-vintage-80-7c3a976cc97547d2a651b2f1ce270e67 |
| tree_pine.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |
| well.glb | Ruby – Starborn HD dioramas | User-owned; reuse authorised | starborn-hd-dioramas.zip |

Three.js 0.187.0 – bundled MIT licence in public/vendor/LICENSE. Local loader and orbit controller imports rewritten to relative local modules; implementation otherwise unchanged. Original procedural terrain, gum trees, paths, avatars and UI are game additions.

Version 0.4: arabian-horse.glb (user-supplied download from https://grab3d.com/models/animals/arabian-horse/; page lists CC0; supplied GLB contains no skeleton/animations). Runtime skinning, terrain, rider, saddle, stable, and trail props are original additions.

Version 0.5: Arabian browser LOD generated from the original user-supplied GLB in Blender, 800,000 to 159,999 triangles (20% target), existing material/texture set retained. Original unchanged in v0.4. Original runtime procedural motion, reins and geometry additions.

## Public staged bushland, homestead and coastal GLBs

These files were optimized as plain GLB 2.0 (`EXT_texture_webp` + `KHR_mesh_quantization`) and then Draco-compressed with the rest of the public assets. `rock_terrain.glb` is lazy-loaded as a distant rocky ridge after the riding scene is ready. The private `sonic_rangers_tree_pack.glb` fan rip is excluded from this public build.

| Asset | Role in this build |
|---|---|
| little_house_game_ready.glb | Homestead cottage and riding stable yard |
| 3d_environment_and_props.glb | Homestead yard props and trail-side dressing |
| stylized_mushrooms.glb | Homestead and creek undergrowth |
| stylized_nature_diorama.glb | Homestead backdrop and trail verge |
| seaside_fishermen_diorama.glb | Wattle Cove coastal diorama |
| hand_painted_forest.glb | Creek and Gumtree Ridge forest backdrop |
| stylized_enchanted_forest_diorama.glb | Lookout and ridge forest diorama |
| sagano_bamboo_forest.glb | Lookout and ridge trail forest |
| low_poly_environment.glb | Lookout, bay and ridge outdoor set |
| free_quick_terrain_test.glb | Lookout and distant ridge terrain (optimized staged copy) |
| rock_terrain.glb | Lazy-loaded distant rocky ridge on Gumtree Ridge |

## Combined build compression
All public GLBs, including the textured Arabian and the staged bushland/coastal models, were Draco-compressed with `scripts/optimize-assets.mjs`. The Arabian keeps its texture set, capped at 2048 px. The Draco decoder lives in `public/vendor/libs/draco/gltf` and is embedded in the portable HTML.

## Rigged stallion considered and not used
`rigged-stallion.glb` (Sketchfab “Horse” by henrysteve973, CC-BY-4.0, https://sketchfab.com/3d-models/horse-a6f860e43e364619bccb174a1ac7d0c9) was compared with the current Arabian. It is a real rig with gait clips, but the coat is a flatter painted pinto, the head and legs are simpler, and the mane and tail are hair cards. The supplied hair texture is a greyscale strand sheet with no alpha channel, so the cards either read as solid strips or disappear when cut out. The textured grey Arabian remains the ridden horse.
