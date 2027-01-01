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
| hand_painted_forest.glb | Kept in the asset set; no longer placed, because the canopy reads as lollipop forest rather than eucalypts |
| stylized_enchanted_forest_diorama.glb | Kept in the asset set; no longer placed, because the dark canopy reads as a black mass |
| sagano_bamboo_forest.glb | Kept in the asset set; no longer placed on the lookout or ridge |
| low_poly_environment.glb | Kept in the asset set; no longer placed, because the set includes the same dense canopy |
| free_quick_terrain_test.glb | Kept in the asset set; no longer placed, because the mesh is a floating terrain slab rather than ground-connected hills |
| rock_terrain.glb | Kept in the asset set; no longer placed, because the slab underside reads as a hanging tarp |

## Bush scenery pass
Gumtree Ridge and the open world now use original eucalypt geometry (pale mottled trunks, sparse drooping grey-green crowns), ground-connected procedural hills, blended dirt, dry grass and leaf litter, and scattered rocks, logs, shrubs and grass. The floating terrain slabs are no longer placed.

| Asset | Creator / origin | Licence | Source |
|---|---|---|---|
| kaykit_bushland.glb | Kay Lousberg, KayKit Forest Nature Pack 1.0 FREE | CC0 1.0 (http://creativecommons.org/publicdomain/zero/1.0/) | https://kaylousberg.itch.io/kaykit-forest |

`kaykit_bushland.glb` is a kitbash of selected free-tier rocks (`Rock_1_A`, `Rock_1_E`, `Rock_1_C`), grass (`Grass_1_C`, `Grass_2_C`) and bushes (`Bush_1_E`, `Bush_3_B`). The shared atlas was recoloured toward grey-green foliage and warm sandstone while keeping the original light and dark bands. KayKit trees were not used: they read as the same lollipop canopies this pass replaces. Credit is not required by CC0 and is given here and in the in-game Asset credits. Existing staged pines, rock clusters and homestead props remain in use.

## Combined build compression
All public GLBs, including the textured Arabian and the staged bushland/coastal models, were Draco-compressed with `scripts/optimize-assets.mjs`. The Arabian keeps its texture set, capped at 2048 px. The Draco decoder lives in `public/vendor/libs/draco/gltf` and is embedded in the portable HTML.

## Rigged stallion considered and not used
`rigged-stallion.glb` (Sketchfab “Horse” by henrysteve973, CC-BY-4.0, https://sketchfab.com/3d-models/horse-a6f860e43e364619bccb174a1ac7d0c9) was compared with the current Arabian. It is a real rig with gait clips, but the coat is a flatter painted pinto, the head and legs are simpler, and the mane and tail are hair cards. The supplied hair texture is a greyscale strand sheet with no alpha channel, so the cards either read as solid strips or disappear when cut out. The textured grey Arabian remains the ridden horse.
