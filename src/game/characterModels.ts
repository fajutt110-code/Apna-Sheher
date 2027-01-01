import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CharacterRig } from './models';

export type CharacterModelKey =
  | 'hero'
  | 'a_pose_male'
  | 'city_woman'
  | 'female_city'
  | 'doctor'
  | 'molvi'
  | 'npc'
  | 'realistic_man'
  | 'arab_man'
  | 'village_man_2'
  | 'village_man'
  | 'woman_city'
  | 'woman_village';

export const HERO_MODEL_KEY: CharacterModelKey = 'hero';

/** All 12 non-hero realistic NPC models uploaded in public/models/ */
export const NPC_MODEL_KEYS: CharacterModelKey[] = [
  'a_pose_male',
  'city_woman',
  'female_city',
  'doctor',
  'molvi',
  'npc',
  'realistic_man',
  'arab_man',
  'village_man_2',
  'village_man',
  'woman_city',
  'woman_village',
];

const MODEL_FILES: Record<CharacterModelKey, string> = {
  hero: 'hero.glb',
  a_pose_male: 'a-pose-male-character.glb',
  city_woman: 'city woman.glb',
  female_city: 'female for city.glb',
  doctor: 'male-doctor-character.glb',
  molvi: 'molvi for masjid.glb',
  npc: 'npc.glb',
  realistic_man: 'realistic-man.glb',
  arab_man: 'realistic-young-arab-man.glb',
  village_man_2: 'village man 2.glb',
  village_man: 'village man.glb',
  woman_city: 'woman in city.glb',
  woman_village: 'woman in village.glb',
};

interface CachedTemplate {
  scene: THREE.Group;
  targetScale: number;
  footOffsetY: number;
}

const TARGET_HEIGHT = 1.86;

/**
 * Downscales oversized embedded textures on mobile/software WebGL so all 13
 * realistic characters stay crisp while keeping GPU VRAM safe for APKs.
 */
function maybeDownscaleTexture(
  tex: THREE.Texture | null | undefined,
  maxSize: number,
  maxAniso: number,
  isColor: boolean
) {
  if (!tex) return;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = maxAniso;
  const img = tex.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
  if (!img) return;
  const w = (img as { width?: number }).width ?? 0;
  const h = (img as { height?: number }).height ?? 0;
  if (maxSize > 0 && (w > maxSize || h > maxSize)) {
    try {
      const ratio = maxSize / Math.max(w, h);
      const nw = Math.max(1, Math.round(w * ratio));
      const nh = Math.max(1, Math.round(h * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = nw;
      canvas.height = nh;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
        tex.image = canvas;
        tex.needsUpdate = true;
      }
    } catch {
      // Keep original image if canvas downscale is unavailable
    }
  }
}

export class CharacterModelLibrary {
  private loader = new GLTFLoader();
  private cache = new Map<CharacterModelKey, CachedTemplate>();
  private inflight = new Map<CharacterModelKey, Promise<CachedTemplate | null>>();
  private disposed = false;
  private maxTexSize: number;
  private maxAniso: number;
  private enableShadows: boolean;

  constructor(opts: { isMobileTouch: boolean; isSoftwareGl: boolean; maxAniso: number }) {
    this.maxTexSize = opts.isSoftwareGl ? 512 : opts.isMobileTouch ? 1024 : 1536;
    this.maxAniso = opts.maxAniso;
    this.enableShadows = !opts.isSoftwareGl && !opts.isMobileTouch;
  }

  private getUrl(key: CharacterModelKey): string {
    return encodeURI(`./models/${MODEL_FILES[key]}`);
  }

  loadModel(key: CharacterModelKey): Promise<CachedTemplate | null> {
    if (this.disposed) return Promise.resolve(null);
    const hit = this.cache.get(key);
    if (hit) return Promise.resolve(hit);
    const existing = this.inflight.get(key);
    if (existing) return existing;

    const p = new Promise<CachedTemplate | null>((resolve) => {
      this.loader.load(
        this.getUrl(key),
        (gltf) => {
          if (this.disposed) {
            resolve(null);
            return;
          }
          const root = gltf.scene;
          const seenTex = new Set<THREE.Texture>();
          root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.castShadow = this.enableShadows;
              mesh.receiveShadow = true;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => {
                const std = m as THREE.MeshStandardMaterial;
                if (!std) return;
                std.envMapIntensity = 0.65;
                if (std.map && !seenTex.has(std.map)) {
                  seenTex.add(std.map);
                  maybeDownscaleTexture(std.map, this.maxTexSize, this.maxAniso, true);
                }
                if (std.normalMap && !seenTex.has(std.normalMap)) {
                  seenTex.add(std.normalMap);
                  maybeDownscaleTexture(std.normalMap, this.maxTexSize, this.maxAniso, false);
                }
                if (std.roughnessMap && !seenTex.has(std.roughnessMap)) {
                  seenTex.add(std.roughnessMap);
                  maybeDownscaleTexture(std.roughnessMap, this.maxTexSize, this.maxAniso, false);
                }
                if (std.metalnessMap && !seenTex.has(std.metalnessMap)) {
                  seenTex.add(std.metalnessMap);
                  maybeDownscaleTexture(std.metalnessMap, this.maxTexSize, this.maxAniso, false);
                }
                std.needsUpdate = true;
              });
            }
          });

          // Normalize scale to consistent human height & sit feet flush on y = 0
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          box.getSize(size);
          const rawH = Math.max(0.1, size.y);
          const targetScale = TARGET_HEIGHT / rawH;
          const footOffsetY = -box.min.y * targetScale;

          const tpl: CachedTemplate = { scene: root, targetScale, footOffsetY };
          this.cache.set(key, tpl);
          this.inflight.delete(key);
          resolve(tpl);
        },
        undefined,
        () => {
          this.inflight.delete(key);
          resolve(null);
        }
      );
    });

    this.inflight.set(key, p);
    return p;
  }

  /**
   * Attaches a cloned instance of the realistic GLB model onto the rig while
   * sharing underlying geometry & textures across duplicates for low mobile RAM.
   */
  applyToRig(
    rig: CharacterRig,
    key: CharacterModelKey,
    heightMul = 1.0
  ): boolean {
    const tpl = this.cache.get(key);
    if (!tpl || this.disposed) return false;

    // Clear previous GLB instance if swapping (keep weaponAnchor intact)
    for (let i = rig.glbRoot.children.length - 1; i >= 0; i--) {
      const ch = rig.glbRoot.children[i];
      if (ch !== rig.weaponAnchor) {
        rig.glbRoot.remove(ch);
      }
    }

    const clone = tpl.scene.clone(true);
    const s = tpl.targetScale * heightMul;
    clone.scale.setScalar(s);
    clone.position.set(0, tpl.footOffsetY * heightMul, 0);
    rig.glbRoot.add(clone);

    // Hide blocky primitive parts & keep contactShadow + glbRoot + weaponAnchor
    rig.proceduralParts.forEach((p) => {
      p.visible = false;
    });
    rig.glbRoot.visible = true;
    rig.hasGlb = true;
    rig.glbBaseScale = 1.0;

    // Move weapon anchor onto glbRoot at natural right-hand position for hero/armed NPCs
    if (rig.weaponAnchor.parent !== rig.glbRoot) {
      rig.weaponAnchor.position.set(0.32, 0.98 * heightMul, 0.24);
      rig.weaponAnchor.rotation.set(-0.22, 0, 0);
      rig.glbRoot.add(rig.weaponAnchor);
    }
    return true;
  }

  /**
   * Preloads hero FIRST (instant player upgrade), then loads all 12 NPC models
   * in gentle parallel batches so mobile devices never stutter.
   */
  async preloadAll(onModelReady: (key: CharacterModelKey) => void): Promise<void> {
    const hero = await this.loadModel(HERO_MODEL_KEY);
    if (hero && !this.disposed) {
      onModelReady(HERO_MODEL_KEY);
    }
    const batchSize = 3;
    for (let i = 0; i < NPC_MODEL_KEYS.length; i += batchSize) {
      if (this.disposed) return;
      const batch = NPC_MODEL_KEYS.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (k) => {
          const tpl = await this.loadModel(k);
          if (tpl && !this.disposed) {
            onModelReady(k);
          }
        })
      );
    }
  }

  dispose() {
    this.disposed = true;
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    const seenTex = new Set<THREE.Texture>();
    this.cache.forEach((tpl) => {
      tpl.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry && !seenGeo.has(m.geometry)) {
            seenGeo.add(m.geometry);
            m.geometry.dispose();
          }
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (!mat || seenMat.has(mat)) return;
            seenMat.add(mat);
            const std = mat as THREE.MeshStandardMaterial;
            [std.map, std.normalMap, std.roughnessMap, std.metalnessMap].forEach((t) => {
              if (t && !seenTex.has(t)) {
                seenTex.add(t);
                t.dispose();
              }
            });
            mat.dispose();
          });
        }
      });
    });
    this.cache.clear();
    this.inflight.clear();
  }
}

/**
 * Smooth procedural locomotion & breathing animation for static realistic GLB
 * character meshes (walking bob, lean, hip sway, idle breathe, crouch, attack).
 */
export function updateGlbCharacterMotion(
  rig: CharacterRig,
  opts: {
    speedNorm: number; // 0 = idle, ~0.55 = walk, 1.0 = sprint/flee
    walkPhase: number;
    elapsed: number;
    crouching?: boolean;
    inAir?: boolean;
    meleeAnim?: number;
    aiming?: boolean;
    working?: boolean;
  }
) {
  if (!rig.hasGlb) return;
  const g = rig.glbRoot;
  const s = opts.speedNorm;
  const t = opts.elapsed + rig.glbIdleOffset;

  if (opts.crouching) {
    g.position.y += (0 - g.position.y) * 0.25;
    g.rotation.x += (0.22 - g.rotation.x) * 0.2;
    g.rotation.z += (0 - g.rotation.z) * 0.2;
    g.scale.set(1.04, 0.78, 1.04);
    return;
  }

  if (opts.inAir) {
    g.position.y = 0;
    g.rotation.x = 0.14;
    g.rotation.z = 0;
    g.scale.set(0.97, 1.04, 0.97);
    return;
  }

  if (opts.meleeAnim && opts.meleeAnim > 0) {
    const swing = Math.sin(opts.meleeAnim * 20);
    g.position.y = Math.abs(swing) * 0.06;
    g.rotation.x = 0.18 + swing * 0.12;
    g.rotation.y = swing * 0.32;
    g.rotation.z = swing * 0.08;
    g.scale.set(1, 1, 1);
    return;
  }

  if (s > 0.05) {
    const bob = Math.abs(Math.sin(opts.walkPhase)) * (0.045 + 0.04 * s);
    const sway = Math.sin(opts.walkPhase) * (0.032 + 0.02 * s);
    const twist = Math.sin(opts.walkPhase) * (0.05 + 0.04 * s);
    g.position.y = bob;
    g.rotation.x = 0.04 + 0.09 * s;
    g.rotation.y = twist;
    g.rotation.z = sway;
    g.scale.set(1, 1, 1);
    return;
  }

  if (opts.working) {
    g.position.y = Math.abs(Math.sin(t * 2.8)) * 0.025;
    g.rotation.x = 0.08 + Math.sin(t * 3.1) * 0.05;
    g.rotation.y = Math.sin(t * 1.4) * 0.22;
    g.rotation.z = Math.sin(t * 2.2) * 0.028;
    g.scale.set(1, 1 + Math.sin(t * 2.4) * 0.014, 1);
    return;
  }

  // Calm natural idle breathing & weight shift
  const breathe = Math.sin(t * 2.0) * 0.012;
  g.position.y = 0;
  g.rotation.x = opts.aiming ? 0.06 : 0;
  g.rotation.y = 0;
  g.rotation.z = Math.sin(t * 1.05) * 0.01;
  g.scale.set(1 - breathe * 0.25, 1 + breathe, 1 - breathe * 0.25);
}
