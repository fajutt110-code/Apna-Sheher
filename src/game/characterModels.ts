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

export type MeleeKind = 'punch_l' | 'punch_r' | 'swing';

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

/** Models wearing long kameez/robe/abaya/coat use a softer cloth blend across legs */
const ROBE_MODELS = new Set<CharacterModelKey>([
  'city_woman',
  'doctor',
  'molvi',
  'village_man_2',
  'woman_village',
]);

interface BoneSpec {
  name: string;
  parent: number;
  localPos: [number, number, number];
}

interface CachedTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  boneSpecs: BoneSpec[];
  boneInverses: THREE.Matrix4[];
  restRootY: number;
  handLocalPos: [number, number, number];
  isRobe: boolean;
  armRelaxZ: number;
  legRelaxZ: number;
}

const TARGET_HEIGHT = 1.86;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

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

/**
 * Procedurally rigs a static standing A-pose humanoid BufferGeometry into an
 * 11-bone articulated skeleton:
 *   root, spine, head,
 *   leftUpperLeg, leftLowerLeg, rightUpperLeg, rightLowerLeg,
 *   leftArm, leftForearm, rightArm, rightForearm
 * Measured directly from each model's vertices so elbows, knees, hips, and
 * hands align accurately for normal human walking, boxing punches, melee swings,
 * weapon aiming, crouch, bike riding, vehicle pushing, and waves.
 */
function buildAutoRiggedTemplate(
  sourceMesh: THREE.Mesh,
  key: CharacterModelKey,
  enableShadows: boolean
): CachedTemplate {
  const geo = sourceMesh.geometry.clone();
  sourceMesh.updateWorldMatrix(true, false);
  geo.applyMatrix4(sourceMesh.matrixWorld);
  geo.computeBoundingBox();
  const rawBox = geo.boundingBox ?? new THREE.Box3(
    new THREE.Vector3(-0.3, -0.95, -0.2),
    new THREE.Vector3(0.3, 0.95, 0.2)
  );
  const rawH = Math.max(0.1, rawBox.max.y - rawBox.min.y);
  const s = TARGET_HEIGHT / rawH;
  const centerX = (rawBox.min.x + rawBox.max.x) * 0.5;
  geo.translate(-centerX, -rawBox.min.y, 0);
  geo.scale(s, s, s);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const count = pos.count;
  const H = TARGET_HEIGHT;
  const isRobe = ROBE_MODELS.has(key);

  // Measure actual leg, ankle, shoulder, elbow & hand coordinates from vertices
  let leftLegXSum = 0;
  let leftLegCnt = 0;
  let ankleXSum = 0;
  let ankleCnt = 0;
  let armMaxMidX = 0;
  let shXSum = 0;
  let shYSum = 0;
  let shCnt = 0;
  let elbowXSum = 0;
  let elbowYSum = 0;
  let elbowZSum = 0;
  let elbowCnt = 0;
  let handXSum = 0;
  let handYSum = 0;
  let handZSum = 0;
  let handCnt = 0;
  let zHipSum = 0;
  let zHipCnt = 0;
  let zKneeSum = 0;
  let zKneeCnt = 0;
  let zShoulderSum = 0;
  let zShoulderCnt = 0;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = y / H;
    const ax = Math.abs(x);

    if (ny > 0.14 && ny < 0.34 && x > 0.01 && x < 0.24) {
      leftLegXSum += x;
      leftLegCnt++;
    }
    if (ny > 0.04 && ny < 0.13 && x > 0.01 && x < 0.26) {
      ankleXSum += x;
      ankleCnt++;
    }
    if (ny > 0.42 && ny < 0.78 && ax > armMaxMidX) {
      armMaxMidX = ax;
    }
    if (ny > 0.45 && ny < 0.56 && ax < 0.2) {
      zHipSum += z;
      zHipCnt++;
    }
    if (ny > 0.25 && ny < 0.31) {
      zKneeSum += z;
      zKneeCnt++;
    }
    if (ny > 0.75 && ny < 0.81) {
      if (x > 0.16 && x < 0.30) {
        shXSum += x;
        shYSum += y;
        shCnt++;
      }
      if (ax < 0.26) {
        zShoulderSum += z;
        zShoulderCnt++;
      }
    }
    if (ny > 0.58 && ny < 0.66 && x > 0.20) {
      elbowXSum += x;
      elbowYSum += y;
      elbowZSum += z;
      elbowCnt++;
    }
    if (ny > 0.44 && ny < 0.52 && x > 0.20) {
      handXSum += x;
      handYSum += y;
      handZSum += z;
      handCnt++;
    }
  }

  const legCenterX = leftLegCnt > 20
    ? Math.max(0.085, Math.min(0.145, leftLegXSum / leftLegCnt))
    : 0.105;
  const ankleX = ankleCnt > 20 ? ankleXSum / ankleCnt : legCenterX;
  const hipY = H * 0.465; // true anatomical hip/crotch pivot
  const kneeY = H * 0.265;
  const spineY = H * 0.56;
  const headY = H * 0.84;

  const shoulderY = shCnt > 12 ? Math.max(H * 0.755, Math.min(H * 0.80, shYSum / shCnt)) : H * 0.778;
  const shoulderX = shCnt > 12 ? Math.max(0.165, Math.min(0.222, shXSum / shCnt)) : 0.21;
  const elbowY = elbowCnt > 12 ? Math.max(H * 0.59, Math.min(H * 0.65, elbowYSum / elbowCnt)) : H * 0.62;
  const elbowX = elbowCnt > 12 ? Math.max(shoulderX + 0.015, Math.min(0.36, elbowXSum / elbowCnt)) : shoulderX + 0.045;
  const handY = handCnt > 10 ? Math.max(H * 0.45, Math.min(H * 0.52, handYSum / handCnt)) : H * 0.478;
  const handX = handCnt > 10 ? Math.max(shoulderX + 0.01, Math.min(0.45, handXSum / handCnt)) : elbowX + 0.02;

  const hipZ = zHipCnt > 0 ? zHipSum / zHipCnt : 0;
  const kneeZ = zKneeCnt > 0 ? zKneeSum / zKneeCnt : 0;
  const shoulderZ = zShoulderCnt > 0 ? zShoulderSum / zShoulderCnt : 0;
  const elbowZ = elbowCnt > 12 ? elbowZSum / elbowCnt : shoulderZ;
  const handZ = handCnt > 10 ? handZSum / handCnt : elbowZ + 0.03;

  // Relax splayed A-pose legs inward so feet stand at a normal human ~17-18cm width
  const targetAnkleX = isRobe ? 0.105 : 0.09;
  const legRelaxZ =
    ankleX > targetAnkleX + 0.008
      ? Math.min(0.115, Math.atan2(ankleX - targetAnkleX, hipY - H * 0.05))
      : 0;

  // Measure true outward upper-arm angle from shoulder -> elbow so arms hang relaxed by sides without clipping hips
  const measuredArmTilt = Math.atan2(Math.max(0, elbowX - shoulderX), Math.max(0.1, shoulderY - elbowY));
  const armRelaxZ = armMaxMidX < 0.27 ? 0 : Math.min(0.30, Math.max(0, measuredArmTilt - 0.02));

  const elbowOffX = elbowX - shoulderX;
  const elbowOffY = elbowY - shoulderY;
  const elbowOffZ = elbowZ - shoulderZ;

  // 11-bone humanoid hierarchy:
  // 0 root (pelvis)
  // 1 spine
  // 2 head
  // 3 leftUpperLeg   (+X)
  // 4 leftLowerLeg   (knee)
  // 5 rightUpperLeg  (-X)
  // 6 rightLowerLeg  (knee)
  // 7 leftArm        (+X shoulder)
  // 8 leftForearm    (+X elbow)
  // 9 rightArm       (-X shoulder)
  // 10 rightForearm  (-X elbow)
  const boneSpecs: BoneSpec[] = [
    { name: 'root', parent: -1, localPos: [0, hipY, hipZ] },
    { name: 'spine', parent: 0, localPos: [0, spineY - hipY, shoulderZ - hipZ] },
    { name: 'head', parent: 1, localPos: [0, headY - spineY, 0] },
    { name: 'leftUpperLeg', parent: 0, localPos: [legCenterX, 0, 0] },
    { name: 'leftLowerLeg', parent: 3, localPos: [0, kneeY - hipY, kneeZ - hipZ] },
    { name: 'rightUpperLeg', parent: 0, localPos: [-legCenterX, 0, 0] },
    { name: 'rightLowerLeg', parent: 5, localPos: [0, kneeY - hipY, kneeZ - hipZ] },
    { name: 'leftArm', parent: 1, localPos: [shoulderX, shoulderY - spineY, 0] },
    { name: 'leftForearm', parent: 7, localPos: [elbowOffX, elbowOffY, elbowOffZ] },
    { name: 'rightArm', parent: 1, localPos: [-shoulderX, shoulderY - spineY, 0] },
    { name: 'rightForearm', parent: 9, localPos: [-elbowOffX, elbowOffY, elbowOffZ] },
  ];

  // Build reference bones once to compute exact inverse bind matrices
  const refBones = boneSpecs.map((sp) => {
    const b = new THREE.Bone();
    b.name = sp.name;
    b.position.set(sp.localPos[0], sp.localPos[1], sp.localPos[2]);
    return b;
  });
  boneSpecs.forEach((sp, idx) => {
    if (sp.parent >= 0) refBones[sp.parent].add(refBones[idx]);
  });
  refBones[0].updateWorldMatrix(true, true);
  const boneInverses = refBones.map((b) => new THREE.Matrix4().copy(b.matrixWorld).invert());

  // Compute smooth anatomical vertex skin weights
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const legSplitHalf = isRobe ? 0.085 : 0.022;
  const closeArms = armMaxMidX < 0.285;
  const wArr: Array<[number, number]> = [];

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const ny = y / H;
    const ax = Math.abs(x);

    // Arms (exclude torso core & narrow dresses/coats hanging near hips)
    const torsoCoreW =
      ny > 0.72
        ? Math.max(0.16, shoulderX - 0.008)
        : ny > 0.56
          ? Math.min(0.185, shoulderX - 0.015)
          : closeArms
            ? Math.max(0.205, armMaxMidX - 0.035)
            : 0.19;
    const armHeightMask = smoothstep(0.38, 0.44, ny) * (1 - smoothstep(0.81, 0.86, ny));
    const armFactor =
      armHeightMask * smoothstep(torsoCoreW - 0.015, torsoCoreW + 0.05, ax);
    const upperArmMix = smoothstep(0.585, 0.655, ny); // 1 = upper arm, 0 = forearm + hand

    // Head/neck
    const headFactor = smoothstep(0.82, 0.87, ny) * (1 - armFactor);

    // Legs (strictly below crotch/pelvis, masked away from arms/hands)
    const legZone = (1 - smoothstep(0.425, 0.495, ny)) * (1 - armFactor);
    const upperVsLower = smoothstep(0.235, 0.295, ny); // 1 = thigh, 0 = shin + foot
    const leftSide = smoothstep(-legSplitHalf, legSplitHalf, x);
    const rightSide = 1 - leftSide;

    const wLeftArm = x >= 0 ? armFactor * upperArmMix : 0;
    const wLeftForearm = x >= 0 ? armFactor * (1 - upperArmMix) : 0;
    const wRightArm = x < 0 ? armFactor * upperArmMix : 0;
    const wRightForearm = x < 0 ? armFactor * (1 - upperArmMix) : 0;
    const wHead = headFactor;
    const wLeftUpper = legZone * upperVsLower * leftSide;
    const wLeftLower = legZone * (1 - upperVsLower) * leftSide;
    const wRightUpper = legZone * upperVsLower * rightSide;
    const wRightLower = legZone * (1 - upperVsLower) * rightSide;

    const torsoRemain = Math.max(0, 1 - armFactor - headFactor - legZone);
    const spineMix = smoothstep(0.50, 0.62, ny);
    const wSpine = torsoRemain * spineMix;
    const wRoot = torsoRemain * (1 - spineMix);

    wArr.length = 0;
    if (wRoot > 0.0005) wArr.push([0, wRoot]);
    if (wSpine > 0.0005) wArr.push([1, wSpine]);
    if (wHead > 0.0005) wArr.push([2, wHead]);
    if (wLeftUpper > 0.0005) wArr.push([3, wLeftUpper]);
    if (wLeftLower > 0.0005) wArr.push([4, wLeftLower]);
    if (wRightUpper > 0.0005) wArr.push([5, wRightUpper]);
    if (wRightLower > 0.0005) wArr.push([6, wRightLower]);
    if (wLeftArm > 0.0005) wArr.push([7, wLeftArm]);
    if (wLeftForearm > 0.0005) wArr.push([8, wLeftForearm]);
    if (wRightArm > 0.0005) wArr.push([9, wRightArm]);
    if (wRightForearm > 0.0005) wArr.push([10, wRightForearm]);

    if (wArr.length === 0) {
      wArr.push([0, 1]);
    }
    wArr.sort((a, b) => b[1] - a[1]);
    const take = Math.min(4, wArr.length);
    let sum = 0;
    for (let k = 0; k < take; k++) sum += wArr[k][1];
    const inv = sum > 0 ? 1 / sum : 1;
    const base = i * 4;
    for (let k = 0; k < 4; k++) {
      if (k < take) {
        skinIndices[base + k] = wArr[k][0];
        skinWeights[base + k] = wArr[k][1] * inv;
      } else {
        skinIndices[base + k] = 0;
        skinWeights[base + k] = 0;
      }
    }
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const mat = sourceMesh.material;
  const matArr = Array.isArray(mat) ? mat : [mat];
  matArr.forEach((m) => {
    const std = m as THREE.MeshStandardMaterial;
    if (!std) return;
    std.envMapIntensity = 0.65;
    std.needsUpdate = true;
  });
  void enableShadows;

  // Exact right-hand wrist offset relative to rightForearm bone
  const handLocalPos: [number, number, number] = [
    -(handX - elbowX),
    handY - elbowY,
    Math.max(-0.04, Math.min(0.08, handZ - elbowZ)),
  ];

  return {
    geometry: geo,
    material: mat,
    boneSpecs,
    boneInverses,
    restRootY: hipY,
    handLocalPos,
    isRobe,
    armRelaxZ,
    legRelaxZ,
  };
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
          let firstMesh: THREE.Mesh | null = null;
          const seenTex = new Set<THREE.Texture>();
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              if (!firstMesh) firstMesh = mesh;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => {
                const std = m as THREE.MeshStandardMaterial;
                if (!std) return;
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
              });
            }
          });

          if (!firstMesh) {
            this.inflight.delete(key);
            resolve(null);
            return;
          }

          const tpl = buildAutoRiggedTemplate(firstMesh, key, this.enableShadows);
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
   * Attaches a SkinnedMesh instance of the auto-rigged realistic GLB onto the rig.
   * Every duplicate gets its own 11 lightweight bones while sharing the exact same
   * BufferGeometry, skin weights, material, and textures on the GPU.
   */
  applyToRig(
    rig: CharacterRig,
    key: CharacterModelKey,
    heightMul = 1.0
  ): boolean {
    const tpl = this.cache.get(key);
    if (!tpl || this.disposed) return false;

    for (let i = rig.glbRoot.children.length - 1; i >= 0; i--) {
      const ch = rig.glbRoot.children[i];
      if (ch !== rig.weaponAnchor) {
        rig.glbRoot.remove(ch);
      }
    }

    const bones = tpl.boneSpecs.map((sp) => {
      const b = new THREE.Bone();
      b.name = sp.name;
      b.position.set(sp.localPos[0], sp.localPos[1], sp.localPos[2]);
      return b;
    });
    tpl.boneSpecs.forEach((sp, idx) => {
      if (sp.parent >= 0) bones[sp.parent].add(bones[idx]);
    });

    const skeleton = new THREE.Skeleton(bones, tpl.boneInverses.map((m) => m.clone()));
    const skinned = new THREE.SkinnedMesh(tpl.geometry, tpl.material);
    skinned.castShadow = this.enableShadows;
    skinned.receiveShadow = true;
    skinned.frustumCulled = false;
    skinned.add(bones[0]);
    skinned.bind(skeleton);

    rig.glbRoot.scale.setScalar(heightMul);
    rig.glbRoot.position.set(0, 0, 0);
    rig.glbRoot.rotation.set(0, 0, 0);
    rig.glbRoot.add(skinned);

    rig.proceduralParts.forEach((p) => {
      p.visible = false;
    });
    rig.glbRoot.visible = true;
    rig.hasGlb = true;
    rig.glbBaseScale = heightMul;
    rig.glbIsRobe = tpl.isRobe;
    rig.glbArmRelaxZ = tpl.armRelaxZ;
    rig.glbLegRelaxZ = tpl.legRelaxZ;
    rig.glbBones = {
      root: bones[0],
      spine: bones[1],
      head: bones[2],
      leftUpperLeg: bones[3],
      leftLowerLeg: bones[4],
      rightUpperLeg: bones[5],
      rightLowerLeg: bones[6],
      leftArm: bones[7],
      leftForearm: bones[8],
      rightArm: bones[9],
      rightForearm: bones[10],
      restRootY: tpl.restRootY,
    };

    if (tpl.legRelaxZ > 0) {
      bones[3].rotation.z = -tpl.legRelaxZ;
      bones[5].rotation.z = tpl.legRelaxZ;
    }
    if (tpl.armRelaxZ > 0) {
      bones[7].rotation.z = -tpl.armRelaxZ;
      bones[9].rotation.z = tpl.armRelaxZ;
    }
    bones[8].rotation.x = -0.1;
    bones[10].rotation.x = -0.1;

    // Mount weaponAnchor directly on rightForearm at the measured wrist position
    rig.weaponAnchor.position.set(tpl.handLocalPos[0], tpl.handLocalPos[1], tpl.handLocalPos[2]);
    rig.weaponAnchor.rotation.set(0, 0, 0);
    bones[10].add(rig.weaponAnchor);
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
    const seenMat = new Set<THREE.Material>();
    const seenTex = new Set<THREE.Texture>();
    this.cache.forEach((tpl) => {
      tpl.geometry.dispose();
      const mats = Array.isArray(tpl.material) ? tpl.material : [tpl.material];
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
    });
    this.cache.clear();
    this.inflight.clear();
  }
}

function dampVal(cur: number, target: number, k: number): number {
  return cur + (target - cur) * k;
}

/**
 * Applies crisp boxing jab/cross or diagonal melee weapon swing onto upper body.
 * p = normalized progress from 0 (start) -> 1 (end).
 */
function applyMeleeUpperBody(
  b: NonNullable<CharacterRig['glbBones']>,
  kind: MeleeKind,
  p: number,
  relaxZ: number,
  moving: boolean
) {
  const lf = b.leftForearm;
  const rf = b.rightForearm;

  if (kind === 'swing') {
    // Diagonal forehand danda / baseball bat swing (rotation.y sweeps horizontally in front!)
    let rArmX = 0;
    let rArmY = 0;
    let rForeX = -0.35;
    let lArmX = -0.35;
    let lForeX = -0.85;
    let spineY = 0;
    let spineX = 0.08;

    if (p < 0.28) {
      const e = easeInOutQuad(p / 0.28);
      rArmX = -0.45 - 1.55 * e;
      rArmY = -0.68 * e;
      rForeX = -0.25 - 0.65 * e;
      lArmX = -0.2 - 0.55 * e;
      lForeX = -0.4 - 0.7 * e;
      spineY = -0.48 * e;
      spineX = 0.04;
    } else if (p < 0.56) {
      const e = easeOutCubic((p - 0.28) / 0.28);
      rArmX = -2.0 + 0.85 * e;
      rArmY = -0.68 + 1.48 * e;
      rForeX = -0.9 + 0.74 * e;
      lArmX = -0.75 + 0.85 * e;
      lForeX = -1.1 + 0.45 * e;
      spineY = -0.48 + 1.04 * e;
      spineX = 0.04 + 0.14 * e;
    } else {
      const e = easeInOutQuad((p - 0.56) / 0.44);
      rArmX = -1.15 * (1 - e);
      rArmY = 0.8 * (1 - e);
      rForeX = -0.16 * (1 - e) - 0.12 * e;
      lArmX = 0.1 * (1 - e);
      lForeX = -0.65 * (1 - e) - 0.12 * e;
      spineY = 0.56 * (1 - e);
      spineX = 0.18 * (1 - e) + 0.02 * e;
    }

    b.spine.rotation.set(spineX, moving ? spineY * 0.75 : spineY, 0);
    b.head.rotation.set(-spineX * 0.45, -spineY * 0.4, 0);
    b.rightArm.rotation.set(rArmX, rArmY, relaxZ * 0.25);
    b.leftArm.rotation.set(lArmX, 0, -relaxZ * 0.4);
    if (rf) rf.rotation.set(rForeX, 0, 0);
    if (lf) lf.rotation.set(lForeX, 0, 0);
    return;
  }

  // Real boxing Jab (punch_l) or Cross (punch_r):
  // Chamber -> Explosive forward snap along centerline -> Impact hold -> Clean recoil
  const isLeft = kind === 'punch_l';
  let punchArmX = -0.95;
  let punchArmY = 0;
  let punchForeX = -1.5;
  let guardArmX = -0.92;
  let guardForeX = -1.62;
  let twist = 0;
  let lean = 0.08;

  if (p < 0.2) {
    // Tight chamber / windup
    const e = easeInOutQuad(p / 0.2);
    punchArmX = -0.55 * e - 0.25;
    punchArmY = (isLeft ? -0.06 : 0.06) * e;
    punchForeX = -0.6 - 0.92 * e;
    guardArmX = -0.85 * e - 0.12;
    guardForeX = -0.8 - 0.85 * e;
    twist = (isLeft ? 0.16 : -0.22) * e;
    lean = 0.05 + 0.04 * e;
  } else if (p < 0.4) {
    // Fast explosive extension straight down centerline toward target's chin
    const e = easeOutCubic((p - 0.2) / 0.2);
    punchArmX = -0.8 - 0.72 * e; // horizontal chest/chin level (-1.52 rad)
    punchArmY = (isLeft ? -1 : 1) * (0.06 + 0.16 * e); // drives fist inward along centerline
    punchForeX = -1.52 + 1.46 * e; // snaps straight out (-0.06 rad)
    guardArmX = -0.97 + 0.14 * e;
    guardForeX = -1.65;
    twist = isLeft
      ? 0.16 - 0.48 * e
      : -0.22 + 0.68 * e; // stronger hip/shoulder snap on right cross!
    lean = 0.09 + (isLeft ? 0.07 : 0.11) * e;
  } else if (p < 0.56) {
    // Brief impact stick so player clearly sees punch land
    punchArmX = -1.52;
    punchArmY = (isLeft ? -1 : 1) * 0.22;
    punchForeX = -0.06;
    guardArmX = -0.83;
    guardForeX = -1.65;
    twist = isLeft ? -0.32 : 0.46;
    lean = isLeft ? 0.16 : 0.2;
  } else {
    // Smooth retraction back along same line
    const e = easeInOutQuad((p - 0.56) / 0.44);
    punchArmX = -1.52 + 1.4 * e;
    punchArmY = (isLeft ? -1 : 1) * 0.22 * (1 - e);
    punchForeX = -0.06 - 0.88 * e * (1 - e * 0.78) - 0.1 * e;
    guardArmX = -0.83 * (1 - e);
    guardForeX = -1.65 * (1 - e) - 0.12 * e;
    twist = (isLeft ? -0.32 : 0.46) * (1 - e);
    lean = (isLeft ? 0.16 : 0.2) * (1 - e) + 0.02 * e;
  }

  b.spine.rotation.set(lean, moving ? twist * 0.72 : twist, 0);
  b.head.rotation.set(-lean * 0.5, -twist * 0.45, 0);

  if (isLeft) {
    b.leftArm.rotation.set(punchArmX, punchArmY, -relaxZ * 0.2);
    if (lf) lf.rotation.set(punchForeX, 0, 0);
    b.rightArm.rotation.set(guardArmX, 0.14, relaxZ * 0.25);
    if (rf) rf.rotation.set(guardForeX, 0, 0);
  } else {
    b.rightArm.rotation.set(punchArmX, punchArmY, relaxZ * 0.2);
    if (rf) rf.rotation.set(punchForeX, 0, 0);
    b.leftArm.rotation.set(guardArmX, -0.14, -relaxZ * 0.25);
    if (lf) lf.rotation.set(guardForeX, 0, 0);
  }
}

/**
 * Natural human skeletal animation for auto-rigged realistic GLB characters:
 * - Frame-rate-independent damping via dt
 * - Natural straight-legged everyday walk & sprint cycle
 * - Articulated elbow bends for walk, run, aim, bike handlebars, push, wave & boxing
 * - Real alternating Left Jab / Right Cross boxing punch & diagonal bat/danda swing
 */
export function updateGlbCharacterMotion(
  rig: CharacterRig,
  opts: {
    speedNorm: number; // 0 = idle, ~0.55 = walk, 1.0 = sprint/flee
    walkPhase: number;
    elapsed: number;
    dt?: number;
    crouching?: boolean;
    inAir?: boolean;
    meleeAnim?: number;
    meleeProgress?: number; // 0 -> 1 normalized progress
    meleeKind?: MeleeKind;
    aiming?: boolean;
    working?: boolean;
    seated?: boolean;
    pushing?: boolean;
    saluting?: boolean;
    hitRecoil?: boolean;
  }
) {
  if (!rig.hasGlb) return;
  const b = rig.glbBones;
  if (!b) return;

  const s = opts.speedNorm;
  const t = opts.elapsed + rig.glbIdleOffset;
  const dt = opts.dt ?? 1 / 60;
  const robeScale = rig.glbIsRobe ? 0.56 : 1.0;
  const relaxZ = rig.glbArmRelaxZ ?? 0;
  const legRelaxZ = rig.glbLegRelaxZ ?? 0;
  const k = 1 - Math.exp(-15 * dt);
  const kFast = 1 - Math.exp(-26 * dt);
  const lf = b.leftForearm;
  const rf = b.rightForearm;

  const meleeActive =
    (opts.meleeProgress !== undefined && opts.meleeProgress >= 0 && opts.meleeProgress < 1) ||
    (opts.meleeAnim !== undefined && opts.meleeAnim > 0);
  const meleeP =
    opts.meleeProgress !== undefined
      ? Math.max(0, Math.min(1, opts.meleeProgress))
      : opts.meleeAnim !== undefined
        ? Math.max(0, Math.min(1, 1 - opts.meleeAnim / 0.3))
        : 0;
  const meleeKind: MeleeKind = opts.meleeKind ?? 'punch_r';

  rig.glbRoot.position.y = 0;
  rig.glbRoot.rotation.set(0, 0, 0);
  rig.glbRoot.scale.setScalar(rig.glbBaseScale);

  // 1) Bike riding pose (straddling saddle, bent knees, bent elbows holding handlebars)
  if (opts.seated) {
    b.root.position.y = b.restRootY - 0.14;
    b.root.rotation.set(0, 0, 0);
    b.spine.rotation.set(0.24, 0, 0);
    b.head.rotation.set(-0.2, 0, 0);
    b.leftUpperLeg.rotation.set(-1.05, 0, 0.22);
    b.rightUpperLeg.rotation.set(-1.05, 0, -0.22);
    b.leftLowerLeg.rotation.set(1.22, 0, 0);
    b.rightLowerLeg.rotation.set(1.22, 0, 0);
    b.leftArm.rotation.set(-0.78, 0, -relaxZ * 0.45);
    if (lf) lf.rotation.set(-0.62, 0, 0);
    b.rightArm.rotation.set(opts.aiming ? -1.48 : -0.78, 0, opts.aiming ? 0 : relaxZ * 0.45);
    if (rf) rf.rotation.set(opts.aiming ? -0.06 : -0.62, 0, 0);
    return;
  }

  // 2) Real knee-bent crouch posture
  if (opts.crouching) {
    const crouchWalk = s > 0.05;
    const p = opts.walkPhase;
    const stride = crouchWalk ? Math.sin(p) * 0.28 * robeScale : 0;
    const kneeExtraL = crouchWalk ? Math.max(0, Math.cos(p)) * 0.22 : 0;
    const kneeExtraR = crouchWalk ? Math.max(0, -Math.cos(p)) * 0.22 : 0;

    b.root.position.y = dampVal(b.root.position.y, b.restRootY - 0.22, k);
    b.root.rotation.set(0, 0, 0);
    b.leftUpperLeg.rotation.set(
      dampVal(b.leftUpperLeg.rotation.x, -0.62 - stride, k),
      0,
      dampVal(b.leftUpperLeg.rotation.z, -legRelaxZ, k)
    );
    b.rightUpperLeg.rotation.set(
      dampVal(b.rightUpperLeg.rotation.x, -0.62 + stride, k),
      0,
      dampVal(b.rightUpperLeg.rotation.z, legRelaxZ, k)
    );
    b.leftLowerLeg.rotation.x = dampVal(b.leftLowerLeg.rotation.x, 0.86 + kneeExtraL, k);
    b.rightLowerLeg.rotation.x = dampVal(b.rightLowerLeg.rotation.x, 0.86 + kneeExtraR, k);

    if (meleeActive) {
      applyMeleeUpperBody(b, meleeKind, meleeP, relaxZ, crouchWalk);
      b.spine.rotation.x += 0.18;
      return;
    }

    b.spine.rotation.set(dampVal(b.spine.rotation.x, 0.26, k), dampVal(b.spine.rotation.y, -stride * 0.2, k), 0);
    b.head.rotation.set(dampVal(b.head.rotation.x, -0.2, k), 0, 0);
    b.leftArm.rotation.set(dampVal(b.leftArm.rotation.x, -0.26 + stride * 0.65, k), 0, dampVal(b.leftArm.rotation.z, -relaxZ, k));
    if (lf) lf.rotation.x = dampVal(lf.rotation.x, -0.32, k);
    b.rightArm.rotation.set(
      dampVal(b.rightArm.rotation.x, opts.aiming ? -1.46 : -0.26 - stride * 0.65, k),
      0,
      dampVal(b.rightArm.rotation.z, opts.aiming ? 0 : relaxZ, k)
    );
    if (rf) rf.rotation.x = dampVal(rf.rotation.x, opts.aiming ? -0.06 : -0.32, k);
    return;
  }

  // 3) Airborne jump pose
  if (opts.inAir) {
    b.root.position.y = dampVal(b.root.position.y, b.restRootY + 0.04, kFast);
    b.root.rotation.set(0, 0, 0);
    b.spine.rotation.set(dampVal(b.spine.rotation.x, 0.12, k), 0, 0);
    b.head.rotation.set(-0.08, 0, 0);
    b.leftUpperLeg.rotation.set(-0.46 * robeScale, 0, -legRelaxZ);
    b.rightUpperLeg.rotation.set(0.18 * robeScale, 0, legRelaxZ);
    b.leftLowerLeg.rotation.x = dampVal(b.leftLowerLeg.rotation.x, 0.68 * robeScale, k);
    b.rightLowerLeg.rotation.x = dampVal(b.rightLowerLeg.rotation.x, 0.45 * robeScale, k);
    if (meleeActive) {
      applyMeleeUpperBody(b, meleeKind, meleeP, relaxZ, true);
      return;
    }
    b.leftArm.rotation.set(-0.48, 0, -relaxZ);
    if (lf) lf.rotation.set(-0.65, 0, 0);
    b.rightArm.rotation.set(0.28, 0, relaxZ);
    if (rf) rf.rotation.set(-0.45, 0, 0);
    return;
  }

  // 4) Pushing a stalled vehicle (lean forward, both hands outstretched with bent elbows)
  if (opts.pushing) {
    const p = opts.walkPhase;
    const isMoving = s > 0.05;
    const sinP = isMoving ? Math.sin(p) : 0;
    const cosP = isMoving ? Math.cos(p) : 0;
    b.root.position.y = dampVal(b.root.position.y, b.restRootY - 0.04 - Math.abs(sinP) * 0.015, k);
    b.root.rotation.set(0, 0, 0);
    b.spine.rotation.set(dampVal(b.spine.rotation.x, 0.34, k), 0, 0);
    b.head.rotation.set(-0.26, 0, 0);
    b.leftUpperLeg.rotation.set(-0.18 - sinP * 0.28, 0, -legRelaxZ);
    b.rightUpperLeg.rotation.set(0.12 + sinP * 0.28, 0, legRelaxZ);
    b.leftLowerLeg.rotation.set(0.22 + Math.max(0, cosP) * 0.26, 0, 0);
    b.rightLowerLeg.rotation.set(0.18 + Math.max(0, -cosP) * 0.26, 0, 0);
    b.leftArm.rotation.set(-1.38, 0, -relaxZ * 0.35);
    if (lf) lf.rotation.set(-0.34, 0, 0);
    b.rightArm.rotation.set(-1.38, 0, relaxZ * 0.35);
    if (rf) rf.rotation.set(-0.34, 0, 0);
    return;
  }

  // 5) Natural everyday human walk / sprint stride cycle
  if (s > 0.05) {
    const p = opts.walkPhase;
    const isRun = Math.max(0, (s - 0.6) / 0.4);
    const hipAmp = (0.30 + 0.18 * isRun) * robeScale;
    const kneeSwingAmp = (0.38 + 0.24 * isRun) * robeScale;
    const armAmp = (0.24 + 0.22 * isRun) * (robeScale * 0.85 + 0.15);

    const sinP = Math.sin(p);
    const cosP = Math.cos(p);

    const lThigh = -sinP * hipAmp;
    const rThigh = sinP * hipAmp;
    const lKnee = Math.max(0, cosP) * kneeSwingAmp + Math.max(0, -sinP) * 0.08 * robeScale;
    const rKnee = Math.max(0, -cosP) * kneeSwingAmp + Math.max(0, sinP) * 0.08 * robeScale;

    const bounce = -Math.abs(sinP) * (0.018 + 0.016 * isRun) * robeScale;
    const hipRoll = sinP * (0.012 + 0.008 * isRun);
    const hipYaw = sinP * (0.036 + 0.025 * isRun);

    b.root.position.y = dampVal(b.root.position.y, b.restRootY + bounce, kFast);
    b.root.rotation.set(0, hipYaw, hipRoll);
    b.leftUpperLeg.rotation.set(lThigh, 0, -legRelaxZ);
    b.rightUpperLeg.rotation.set(rThigh, 0, legRelaxZ);
    b.leftLowerLeg.rotation.set(lKnee, 0, 0);
    b.rightLowerLeg.rotation.set(rKnee, 0, 0);

    if (meleeActive) {
      applyMeleeUpperBody(b, meleeKind, meleeP, relaxZ, true);
      return;
    }

    const recoilPitch = opts.hitRecoil ? -0.18 : 0;
    b.spine.rotation.set(0.03 + 0.07 * isRun + recoilPitch, -hipYaw * 1.35, -hipRoll * 0.5);
    b.head.rotation.set(-0.02 - 0.04 * isRun - recoilPitch * 0.5, hipYaw * 0.35, 0);

    const elbowBase = -0.22 - 0.72 * isRun;
    const lForeTarget = elbowBase - Math.max(0, -sinP) * (0.14 + 0.16 * isRun);
    const rForeTarget = elbowBase - Math.max(0, sinP) * (0.14 + 0.16 * isRun);

    b.leftArm.rotation.set(sinP * armAmp, 0, -relaxZ);
    if (lf) lf.rotation.set(lForeTarget, 0, 0);
    if (opts.aiming) {
      b.rightArm.rotation.set(-1.46, 0, 0);
      if (rf) rf.rotation.set(-0.06, 0, 0);
    } else if (opts.saluting) {
      b.rightArm.rotation.set(-2.25, 0, relaxZ * 0.4);
      if (rf) rf.rotation.set(-0.45 + Math.sin(t * 7.5) * 0.25, 0, 0);
    } else {
      b.rightArm.rotation.set(-sinP * armAmp, 0, relaxZ);
      if (rf) rf.rotation.set(rForeTarget, 0, 0);
    }
    return;
  }

  // 6) Standing boxing punch / melee weapon swing with planted athletic stance
  if (meleeActive) {
    const isLeft = meleeKind === 'punch_l';
    const stancePop = Math.sin(Math.min(1, meleeP / 0.55) * Math.PI);
    b.root.position.y = dampVal(b.root.position.y, b.restRootY - 0.035 * stancePop, kFast);
    b.root.rotation.set(0, (isLeft ? -0.18 : 0.18) * stancePop, 0);
    b.leftUpperLeg.rotation.set(-0.22 * robeScale * stancePop, 0, -legRelaxZ);
    b.rightUpperLeg.rotation.set(0.18 * robeScale * stancePop, 0, legRelaxZ);
    b.leftLowerLeg.rotation.set(0.24 * robeScale * stancePop, 0, 0);
    b.rightLowerLeg.rotation.set(0.14 * robeScale * stancePop, 0, 0);
    applyMeleeUpperBody(b, meleeKind, meleeP, relaxZ, false);
    return;
  }

  // 7) Friendly Salaam wave (level 4+ NPCs)
  if (opts.saluting) {
    const wave = Math.sin(t * 7.2);
    b.root.position.y = dampVal(b.root.position.y, b.restRootY, k);
    b.root.rotation.set(0, 0, 0);
    b.spine.rotation.set(dampVal(b.spine.rotation.x, 0.02, k), 0, 0);
    b.head.rotation.set(dampVal(b.head.rotation.x, 0.04, k), 0, 0);
    b.leftUpperLeg.rotation.set(0, 0, -legRelaxZ);
    b.rightUpperLeg.rotation.set(0, 0, legRelaxZ);
    b.leftLowerLeg.rotation.set(0, 0, 0);
    b.rightLowerLeg.rotation.set(0, 0, 0);
    b.leftArm.rotation.set(0, 0, -relaxZ);
    if (lf) lf.rotation.x = dampVal(lf.rotation.x, -0.12, k);
    b.rightArm.rotation.set(dampVal(b.rightArm.rotation.x, -2.2, k), -0.25 + wave * 0.22, relaxZ * 0.4);
    if (rf) rf.rotation.set(-0.45 + wave * 0.26, 0, 0);
    return;
  }

  // 8) Working / chatting staff idle (Showroom Manager & Auto-Mechanic)
  if (opts.working) {
    b.root.position.y = dampVal(b.root.position.y, b.restRootY, k);
    b.root.rotation.set(0, 0, 0);
    b.spine.rotation.set(0.04 + Math.sin(t * 2.2) * 0.025, Math.sin(t * 1.3) * 0.12, 0);
    b.head.rotation.set(Math.sin(t * 1.7) * 0.04, Math.sin(t * 1.1) * 0.16, 0);
    b.leftUpperLeg.rotation.set(0, 0, -legRelaxZ);
    b.rightUpperLeg.rotation.set(0, 0, legRelaxZ);
    b.leftLowerLeg.rotation.set(0, 0, 0);
    b.rightLowerLeg.rotation.set(0, 0, 0);
    b.leftArm.rotation.set(-0.18 + Math.sin(t * 2.6) * 0.1, 0, -relaxZ);
    if (lf) lf.rotation.set(-0.45 + Math.sin(t * 2.4) * 0.1, 0, 0);
    b.rightArm.rotation.set(-0.48 + Math.sin(t * 4.2) * 0.2, 0, relaxZ);
    if (rf) rf.rotation.set(-0.62 + Math.sin(t * 4.6) * 0.22, 0, 0);
    return;
  }

  // 9) Calm natural standing idle (breathing chest, relaxed elbows, feet close & straight)
  const breathe = Math.sin(t * 1.9);
  const recoil = opts.hitRecoil ? -0.2 : 0;
  b.root.position.y = dampVal(b.root.position.y, b.restRootY + breathe * 0.007, k);
  b.root.rotation.set(0, 0, dampVal(b.root.rotation.z, Math.sin(t * 0.8) * 0.006, 0.12));
  b.spine.rotation.set(
    dampVal(b.spine.rotation.x, 0.02 + breathe * 0.015 + recoil, kFast),
    dampVal(b.spine.rotation.y, 0, k),
    dampVal(b.spine.rotation.z, 0, k)
  );
  b.head.rotation.set(
    dampVal(b.head.rotation.x, breathe * 0.012 - recoil * 0.4, kFast),
    dampVal(b.head.rotation.y, Math.sin(t * 0.65) * 0.06, 0.1),
    0
  );
  b.leftUpperLeg.rotation.set(dampVal(b.leftUpperLeg.rotation.x, 0, k), 0, dampVal(b.leftUpperLeg.rotation.z, -legRelaxZ, k));
  b.rightUpperLeg.rotation.set(dampVal(b.rightUpperLeg.rotation.x, 0, k), 0, dampVal(b.rightUpperLeg.rotation.z, legRelaxZ, k));
  b.leftLowerLeg.rotation.x = dampVal(b.leftLowerLeg.rotation.x, 0, k);
  b.rightLowerLeg.rotation.x = dampVal(b.rightLowerLeg.rotation.x, 0, k);
  b.leftArm.rotation.x = dampVal(b.leftArm.rotation.x, breathe * 0.02, k);
  b.leftArm.rotation.y = dampVal(b.leftArm.rotation.y, 0, k);
  b.leftArm.rotation.z = dampVal(b.leftArm.rotation.z, -relaxZ, k);
  if (lf) lf.rotation.x = dampVal(lf.rotation.x, -0.12, k);
  b.rightArm.rotation.x = dampVal(b.rightArm.rotation.x, opts.aiming ? -1.46 : -breathe * 0.02, k);
  b.rightArm.rotation.y = dampVal(b.rightArm.rotation.y, 0, k);
  b.rightArm.rotation.z = dampVal(b.rightArm.rotation.z, opts.aiming ? 0 : relaxZ, k);
  if (rf) rf.rotation.x = dampVal(rf.rotation.x, opts.aiming ? -0.06 : -0.12, k);
}
