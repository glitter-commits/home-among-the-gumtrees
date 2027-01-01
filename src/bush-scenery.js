import * as T from './vendor/three.module.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

// Original bush dressing: eucalypt trunks and sparse drooping crowns, ground
// detail maps, and small rocks, logs and shrubs. Nothing here loads a network asset.

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function canvasTexture(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  paint(ctx, size);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function noiseFill(ctx, size, base, fleck, density) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < density; i++) {
    const x = hash(i * 3.1) * size, y = hash(i * 7.7 + 2) * size, r = 0.6 + hash(i * 1.9) * 2.4;
    ctx.fillStyle = fleck;
    ctx.globalAlpha = 0.18 + hash(i * 4.4) * 0.35;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.4 + hash(i) * 0.8), hash(i * 9) * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

let maps = null;
export function groundMaps() {
  if (maps || typeof document === 'undefined') return maps;
  maps = {
    grass: canvasTexture(256, (ctx, n) => {
      noiseFill(ctx, n, '#7d8448', '#c4b56a', 1100);
      noiseFill(ctx, n, 'rgba(0,0,0,0)', '#4e5a30', 640);
      noiseFill(ctx, n, 'rgba(0,0,0,0)', '#d8c888', 220);
      for (let i = 0; i < 640; i++) {
        ctx.strokeStyle = i % 3 ? '#5f6c38' : '#d2bc72';
        ctx.globalAlpha = 0.4 + hash(i) * 0.35;
        ctx.lineWidth = 1 + hash(i * 2) * 1.4;
        ctx.beginPath();
        const x = hash(i * 2.4) * n, y = hash(i * 5.1) * n;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (hash(i * 3) - 0.5) * 7, y - 6 - hash(i) * 10);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }),
    dirt: canvasTexture(256, (ctx, n) => {
      noiseFill(ctx, n, '#a56a3c', '#6a4024', 900);
      noiseFill(ctx, n, 'rgba(0,0,0,0)', '#d2a06a', 320);
      noiseFill(ctx, n, 'rgba(0,0,0,0)', '#5a3820', 200);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = '#8d7358';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(hash(i * 4.2) * n, hash(i * 7.1) * n, 1.4 + hash(i) * 2.2, 1.1, hash(i) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }),
    litter: canvasTexture(256, (ctx, n) => {
      noiseFill(ctx, n, '#8a7044', '#b08958', 420);
      for (let i = 0; i < 320; i++) {
        ctx.save();
        ctx.translate(hash(i * 2.2) * n, hash(i * 5.5) * n);
        ctx.rotate(hash(i * 8.1) * 6);
        ctx.fillStyle = i % 3 ? '#6f7d4c' : '#d2bc8a';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(-5, -0.8, 8 + hash(i) * 7, 1.6);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }),
    bark: canvasTexture(128, (ctx, n) => {
      ctx.fillStyle = '#efe6d4';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 48; i++) {
        ctx.fillStyle = i % 2 ? '#d5cbb6' : '#b7aa90';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(hash(i * 1.7) * n, 0, 2 + hash(i) * 6, n);
      }
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = i % 4 ? '#8d8474' : '#6f675c';
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.ellipse(hash(i * 3.3) * n, hash(i * 6.2) * n, 3 + hash(i) * 7, 1.4, hash(i) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }),
    leaf: canvasTexture(64, (ctx, n) => {
      ctx.clearRect(0, 0, n, n);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(n * 0.5, n * 0.04);
      ctx.quadraticCurveTo(n * 0.92, n * 0.38, n * 0.58, n * 0.96);
      ctx.quadraticCurveTo(n * 0.5, n * 0.78, n * 0.42, n * 0.96);
      ctx.quadraticCurveTo(n * 0.08, n * 0.38, n * 0.5, n * 0.04);
      ctx.fill();
    })
  };
  maps.bark.wrapS = maps.bark.wrapT = T.RepeatWrapping;
  maps.bark.repeat.set(1, 2);
  maps.leaf.wrapS = maps.leaf.wrapT = T.ClampToEdgeWrapping;
  maps.leaf.colorSpace = T.NoColorSpace;
  return maps;
}

/** Mix grass, dirt and leaf-litter maps over a vertex-coloured ground material. */
export function applyGroundDetail(material, { scale = 0.085 } = {}) {
  const tex = groundMaps();
  if (!tex || material.userData.groundDetail) return material;
  material.userData.groundDetail = true;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.uniforms.uGrassMap = { value: tex.grass };
    shader.uniforms.uDirtMap = { value: tex.dirt };
    shader.uniforms.uLitterMap = { value: tex.litter };
    shader.uniforms.uGroundScale = { value: scale };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWorld;\nuniform sampler2D uGrassMap;\nuniform sampler2D uDirtMap;\nuniform sampler2D uLitterMap;\nuniform float uGroundScale;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 guv = vGroundWorld.xz * uGroundScale;
  vec3 grassD = texture2D(uGrassMap, guv).rgb;
  vec3 dirtD = texture2D(uDirtMap, guv * 1.15).rgb;
  vec3 litterD = texture2D(uLitterMap, guv * 0.85).rgb;
  float dirtW = smoothstep(0.18, 0.32, vColor.r - vColor.g) * (1.0 - smoothstep(0.34, 0.48, vColor.g));
  float litterW = (1.0 - dirtW) * smoothstep(0.10, 0.22, vColor.r - vColor.b) * (1.0 - smoothstep(0.36, 0.50, vColor.g));
  vec3 detail = mix(grassD, litterD, litterW);
  detail = mix(detail, dirtD, dirtW);
  diffuseColor.rgb = mix(diffuseColor.rgb, detail, 0.9);
  diffuseColor.rgb *= mix(0.78, 1.18, max(dot(detail, vec3(0.333)), 0.16));
}`);
  };
  material.customProgramCacheKey = () => 'ground-detail';
  material.needsUpdate = true;
  return material;
}

function paintGeo(geometry, color) {
  const c = new T.Color(color), n = geometry.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  geometry.setAttribute('color', new T.BufferAttribute(a, 3));
  return geometry;
}

function strip(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  const out = g.index ? g.toNonIndexed() : g;
  if (out !== g) g.dispose();
  return out;
}

function mottledTrunk() {
  const g = new T.CylinderGeometry(0.26, 0.48, 1, 12, 10);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position, col = [];
  const pale = new T.Color(0xf4efe4), grey = new T.Color(0xcfc6b6), stain = new T.Color(0x8d8476), cream = new T.Color(0xfff8ee);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), n = hash(p.getX(i) * 28 + y * 13 + p.getZ(i) * 19);
    const c = pale.clone().lerp(n > 0.62 ? stain : grey, n > 0.48 ? 0.55 : 0.18);
    if (y < 0.14) c.lerp(stain, 0.5);
    if (n > 0.84) c.lerp(cream, 0.45);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}

function branch(len, rad, yaw, pitch, y) {
  const g = new T.CylinderGeometry(rad * 0.38, rad, len, 5);
  g.translate(0, len * 0.5, 0);
  g.rotateZ(pitch);
  g.rotateY(yaw);
  g.translate(0, y, 0);
  return paintGeo(g, 0xe4dccb);
}

/** Pale mottled trunk with high forked limbs. Unit height; scale Y to tree height. */
export function eucalyptTrunkGeometry() {
  const parts = [strip(mottledTrunk())];
  const limbs = [
    [0.52, 0.055, 0.4, 0.62, 0.62],
    [0.48, 0.048, 2.3, 0.78, 0.7],
    [0.44, 0.044, 4.05, 0.58, 0.76],
    [0.36, 0.036, 5.4, 0.9, 0.58],
    [0.32, 0.03, 1.35, 0.42, 0.84],
    [0.28, 0.026, 3.2, 0.5, 0.88]
  ];
  for (const [len, rad, yaw, pitch, y] of limbs) parts.push(strip(branch(len, rad, yaw, pitch, y)));
  const merged = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  return merged;
}

function leafCard(yaw, pitch, roll, x, y, z, sx, sy, tint) {
  const g = new T.BufferGeometry();
  const w = 0.13 * sx, h = 0.92 * sy;
  g.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, 0,
    -w, -h * 0.38, 0.02,
    0, -h, 0,
    w, -h * 0.38, -0.02
  ], 3));
  g.setAttribute('uv', new T.Float32BufferAttribute([0.5, 1, 0, 0.62, 0.5, 0, 1, 0.62], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  g.rotateZ(roll);
  g.rotateX(pitch);
  g.rotateY(yaw);
  g.translate(x, y, z);
  return paintGeo(g, tint);
}

function cluster(parts, x, y, z, yaw, seed, hang) {
  const cards = 8;
  for (let i = 0; i < cards; i++) {
    const j = hash(seed * 17 + i * 2.9);
    const k = hash(seed * 5 + i * 4.1);
    const spread = 0.08 + j * 0.38;
    const px = x + Math.cos(yaw + j * 6) * spread;
    const pz = z + Math.sin(yaw + k * 6) * spread;
    const py = y - hang * (0.02 + k * 0.28);
    const tint = j > 0.66 ? 0xc5d0ae : j > 0.33 ? 0x9aab86 : 0xd5debc;
    parts.push(strip(leafCard(yaw + (j - 0.5) * 1.8, 0.55 + k * 0.7, (k - 0.5) * 0.55, px, py, pz, 0.85 + j * 0.45, 0.75 + k * 0.4, tint)));
  }
}

/** Sparse grey-green crown of drooping lance leaves. Origin sits where the crown meets the trunk. */
export function eucalyptLeafGeometry() {
  const parts = [];
  const tips = [
    [0.15, 1.55, 1.05, 0.85],
    [0.95, 1.9, 0.62, 1.05],
    [1.75, 1.4, 1.22, 0.72],
    [2.55, 2.05, 0.7, 1.15],
    [3.35, 1.35, 1.1, 0.68],
    [4.15, 1.85, 0.48, 0.98],
    [4.95, 1.6, 0.95, 0.78],
    [5.7, 1.25, 1.28, 0.55],
    [0.55, 0.95, 1.45, 0.42],
    [2.15, 0.8, 1.55, 0.38],
    [3.85, 1.0, 1.38, 0.46],
    [5.2, 0.72, 1.62, 0.34]
  ];
  tips.forEach(([yaw, reach, lift, hang], i) => {
    const x = Math.cos(yaw) * reach, z = Math.sin(yaw) * reach;
    parts.push(strip(branch(reach * 0.92, 0.034, yaw, 0.72, lift * 0.08)));
    cluster(parts, x, lift, z, yaw, i + 1, hang);
    cluster(parts, x * 0.62, lift + 0.22, z * 0.62, yaw + 0.45, i + 20, hang * 0.7);
    cluster(parts, x * 1.08, lift - 0.18, z * 1.08, yaw - 0.3, i + 40, hang * 1.05);
  });
  const merged = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  return merged;
}

export function eucalyptMaterials() {
  const tex = groundMaps();
  const trunk = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: tex?.bark || null, roughness: 0.9 });
  const leaf = new T.MeshStandardMaterial({
    color: 0xf4f7ea,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    side: T.DoubleSide,
    alphaMap: tex?.leaf || null,
    alphaTest: tex?.leaf ? 0.22 : 0,
    transparent: false,
    emissive: 0x3d4a32,
    emissiveIntensity: 0.22
  });
  return { trunk, leaf };
}

export function eucalyptLodGeometry() {
  const trunk = paintGeo(strip(new T.CylinderGeometry(0.12, 0.24, 4.6, 6).translate(0, 2.3, 0)), 0xe8e0d0);
  const parts = [trunk];
  for (const [x, y, z, yaw] of [[1.15, 4.7, 0.25, 0.4], [-1.2, 4.9, 0.35, 2.4], [0.25, 5.35, -1.15, 4.1], [-0.3, 4.35, -0.75, 5.2], [0.75, 5.05, 1.05, 1.2], [-0.7, 5.2, -0.2, 3.3]]) {
    parts.push(strip(branch(1.35, 0.04, yaw, 0.75, y - 0.55)));
    cluster(parts, x, y, z, yaw, Math.round((x + 3) * 10), 0.7);
    cluster(parts, x * 0.7, y + 0.15, z * 0.7, yaw + 0.4, Math.round((z + 4) * 8), 0.45);
  }
  const merged = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  return merged;
}

export function rockGeometry() {
  const g = new T.DodecahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = hash(x * 9.1 + y * 5.3 + z * 7.7);
    p.setXYZ(i, x * (0.92 + n * 0.22), y * (0.55 + n * 0.18), z * (0.88 + n * 0.2));
  }
  g.computeVertexNormals();
  g.translate(0, 0.42, 0);
  return g;
}

/** Bake named meshes from the recolored KayKit bushland kit into instancing parts. */
export function kitParts(root) {
  const parts = {};
  if (!root) return parts;
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const name = o.name || o.parent?.name;
    if (!name) return;
    const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox, size = box.getSize(new T.Vector3()), center = box.getCenter(new T.Vector3());
    geometry.translate(-center.x, -box.min.y, -center.z);
    const material = Array.isArray(o.material) ? o.material[0].clone() : o.material.clone();
    material.roughness = 0.94;
    material.metalness = 0;
    if (material.map) material.map.colorSpace = T.SRGBColorSpace;
    if (/^rock_/.test(name) && material.color) material.color.set(0xe4d0b0);
    if (/^(bush_|grass_)/.test(name) && material.color) material.color.set(0xb7c4a0);
    parts[name] = { geometry, material, size };
  });
  return parts;
}

export function logGeometry() {
  const g = new T.CylinderGeometry(0.16, 0.2, 2.4, 7);
  g.rotateZ(Math.PI / 2);
  g.translate(0, 0.18, 0);
  return g;
}

export function shrubGeometry() {
  const parts = [];
  for (const [x, y, z, s] of [[0, 0.32, 0, 0.34], [0.26, 0.26, 0.1, 0.24], [-0.2, 0.24, -0.12, 0.22], [0.04, 0.44, -0.16, 0.2]]) {
    const g = new T.IcosahedronGeometry(s, 0);
    g.scale(1.2, 0.72, 1.05);
    g.translate(x, y, z);
    parts.push(strip(paintGeo(g, 0x6d7a4e)));
  }
  const merged = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  return merged;
}

export function grassTuftGeometry() {
  const blade = new T.BufferGeometry();
  blade.setAttribute('position', new T.Float32BufferAttribute([
    -0.09, 0, 0, 0.09, 0, 0, 0.04, 0.62, 0.05,
    0, 0, -0.09, 0, 0, 0.09, -0.04, 0.7, 0.03,
    -0.12, 0, -0.04, 0.03, 0, 0.03, -0.1, 0.5, 0.06,
    0.05, 0, -0.08, 0.14, 0, 0.02, 0.12, 0.46, -0.02
  ], 3));
  blade.computeVertexNormals();
  return blade;
}

/** Rolling hills that share the ride ground height, so the ridge reads as solid land. */
export function ridgeHillGeometry(heightAt, { inner = 78, outer = 168, rings = 18, segs = 72 } = {}) {
  const pos = [], col = [], uv = [], idx = [];
  const grass = new T.Color(0x7d8a52), rock = new T.Color(0xa89878), dry = new T.Color(0xb7a56e);
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, rad = inner + (outer - inner) * t;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rad, z = 20 + Math.sin(a) * rad * 0.94;
      const y = heightAt(x, z);
      pos.push(x, y, z);
      uv.push(x * 0.035, z * 0.035);
      const lift = Math.max(0, y - heightAt(x * 0.55, 20 + (z - 20) * 0.55));
      const c = grass.clone().lerp(dry, 0.25 + 0.3 * Math.sin(a * 2.2)).lerp(rock, Math.min(1, lift / 10));
      col.push(c.r, c.g, c.b);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) {
    const a = r * stride + s, b = a + 1, d = a + stride, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function scatterAround(count, rnd, ok, place) {
  const items = [];
  for (let i = 0; i < count * 8 && items.length < count; i++) {
    const x = place.x0 + rnd() * place.w, z = place.z0 + rnd() * place.d;
    if (!ok(x, z)) continue;
    items.push([x, z, 0.7 + rnd() * 0.7, rnd() * Math.PI * 2]);
  }
  return items;
}
