import * as T from './vendor/three.module.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

export const PUBLIC_STAGED_ASSETS = Object.freeze([
  'little_house_game_ready.glb',
  '3d_environment_and_props.glb',
  'stylized_mushrooms.glb',
  'stylized_nature_diorama.glb',
  'seaside_fishermen_diorama.glb',
  'hand_painted_forest.glb',
  'stylized_enchanted_forest_diorama.glb',
  'sagano_bamboo_forest.glb',
  'low_poly_environment.glb',
  'free_quick_terrain_test.glb',
  'rock_terrain.glb'
]);

export const LAZY_STAGED_ASSETS = Object.freeze(['rock_terrain.glb']);

const cache = new Map();

class GLTFMaterialsPbrSpecularGlossinessExtension {
  constructor(parser) {
    this.parser = parser;
    this.name = 'KHR_materials_pbrSpecularGlossiness';
  }
  getMaterialType() {
    return T.MeshStandardMaterial;
  }
  extendMaterialParams(materialIndex, materialParams) {
    const materialDef = this.parser.json.materials[materialIndex];
    const spec = materialDef?.extensions?.[this.name];
    if (!spec) return Promise.resolve();
    const pending = [];
    materialParams.color = new T.Color(1, 1, 1);
    materialParams.opacity = 1;
    materialParams.metalness = 0;
    materialParams.roughness = 1;
    if (Array.isArray(spec.diffuseFactor)) {
      materialParams.color.setRGB(spec.diffuseFactor[0], spec.diffuseFactor[1], spec.diffuseFactor[2]);
      materialParams.opacity = spec.diffuseFactor[3] ?? 1;
    }
    if (spec.diffuseTexture !== undefined) {
      pending.push(this.parser.assignTexture(materialParams, 'map', spec.diffuseTexture, T.SRGBColorSpace));
    }
    const glossiness = spec.glossinessFactor ?? 1;
    materialParams.roughness = Math.max(0.04, 1 - glossiness);
    return Promise.all(pending);
  }
}

function createLoader() {
  const loader = new GLTFLoader();
  loader.register(parser => new GLTFMaterialsPbrSpecularGlossinessExtension(parser));
  return loader;
}

export function assetUrl(name) {
  return globalThis.GUMS_ASSET_URLS?.[name] || './assets/' + name;
}

export async function loadGltfSilent(name) {
  if (cache.has(name)) return cache.get(name);
  const pending = (async () => {
    try {
      const response = await fetch(assetUrl(name));
      if (!response.ok) return null;
      const buffer = await response.arrayBuffer();
      if (!buffer || buffer.byteLength < 20) return null;
      return await createLoader().parseAsync(buffer, '');
    } catch {
      return null;
    }
  })();
  cache.set(name, pending);
  return pending;
}

export function fitModel(model, x, z, width, rotation = 0, y = 0) {
  model.rotation.y = rotation;
  model.updateMatrixWorld(true);
  const original = new T.Box3().setFromObject(model);
  const size = original.getSize(new T.Vector3());
  if (!Number.isFinite(size.x) || Math.max(size.x, size.z) < 0.0001) return null;
  const scale = width / Math.max(size.x, size.z);
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model);
  const center = bounds.getCenter(new T.Vector3());
  model.position.set(x - center.x, y - bounds.min.y, z - center.z);
  return { size, scale, bounds };
}

export function playClips(gltf, root) {
  if (!gltf?.animations?.length) return null;
  const mixer = new T.AnimationMixer(root);
  for (const clip of gltf.animations) mixer.clipAction(clip).play();
  return mixer;
}

export function enableShadows(model, castLimit = 100) {
  let count = 0;
  model.traverse(o => { if (o.isMesh) count++; });
  model.traverse(o => {
    if (o.isMesh) {
      o.castShadow = count < castLimit;
      o.receiveShadow = true;
    }
  });
}
