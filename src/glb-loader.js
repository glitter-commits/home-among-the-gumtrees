import * as T from './vendor/three.module.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { sharedDracoLoader } from './vendor/loaders/gums-loaders.js';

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

export function createGltfLoader() {
  const loader = new GLTFLoader();
  loader.setDRACOLoader(sharedDracoLoader());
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
      return await createGltfLoader().parseAsync(buffer, '');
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

const BUSH_TINT = new T.Color(0xc4b48a);
const COVE_TINT = new T.Color(0xb7c4b0);

function litStandardFrom(material) {
  if (!material) return new T.MeshStandardMaterial({ color: 0xb7a57a, roughness: 0.86, metalness: 0.04 });
  if (material.isMeshStandardMaterial || material.isMeshPhysicalMaterial) return material;
  const next = new T.MeshStandardMaterial({
    color: material.color ? material.color.clone() : new T.Color(0xb7a57a),
    map: material.map || null,
    normalMap: material.normalMap || null,
    roughness: 0.86,
    metalness: 0.04,
    transparent: !!material.transparent,
    opacity: material.opacity ?? 1,
    side: material.side ?? T.FrontSide,
    alphaTest: material.alphaTest || 0
  });
  material.dispose?.();
  return next;
}

export function relightBushlandModel(model, { coast = false, distant = false } = {}) {
  const tint = coast ? COVE_TINT : BUSH_TINT;
  model.traverse(o => {
    if (!o.isMesh) return;
    const source = Array.isArray(o.material) ? o.material : [o.material];
    const lit = source.map(material => {
      const converted = litStandardFrom(material);
      const m = converted.clone ? converted.clone() : converted;
      m.metalnessMap = null;
      m.metalness = Math.min(0.08, Number.isFinite(m.metalness) ? m.metalness : 0.04);
      m.roughness = Math.max(0.62, Math.min(1, Number.isFinite(m.roughness) ? m.roughness : 0.86));
      if (m.aoMap) m.aoMapIntensity = Math.min(m.aoMapIntensity ?? 1, distant ? 0.42 : 0.7);
      if (m.normalMap) m.normalScale = m.normalScale || new T.Vector2(1, 1);
      if (m.map) {
        m.color.set(0xffffff);
      } else if (m.color) {
        const luma = 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;
        if (luma < 0.18) m.color.lerp(tint, 0.55);
        else m.color.lerp(tint, distant ? 0.22 : 0.08);
      } else {
        m.color = tint.clone();
      }
      if (distant) {
        m.emissive = tint.clone().multiplyScalar(0.08);
        m.emissiveIntensity = 0.35;
      }
      m.envMapIntensity = distant ? 0.55 : 0.85;
      m.needsUpdate = true;
      return m;
    });
    o.material = Array.isArray(o.material) ? lit : lit[0];
    o.receiveShadow = true;
    if (o.geometry && !o.geometry.attributes.normal) o.geometry.computeVertexNormals();
  });
  return model;
}
