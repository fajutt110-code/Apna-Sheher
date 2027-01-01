import * as THREE from 'three';
import {
  ArmorId,
  HairDef,
  OutfitDef,
  VehicleType,
  WeaponId,
} from './types';

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  rightShin: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  weaponAnchor: THREE.Object3D;
  contactShadow: THREE.Mesh | null;
  torsoMat: THREE.MeshStandardMaterial;
  jacketMat: THREE.MeshStandardMaterial;
  jacketMesh: THREE.Mesh;
  pantsMat: THREE.MeshStandardMaterial;
  shadesMesh: THREE.Mesh;
  armorVest: THREE.Mesh;
  beardMesh: THREE.Mesh;
  hairGroup: THREE.Group;
  currentWeaponMesh: THREE.Object3D | null;
  glbRoot: THREE.Group;
  hasGlb: boolean;
  glbBaseScale: number;
  glbIdleOffset: number;
  glbIsRobe?: boolean;
  glbArmRelaxZ?: number;
  glbLegRelaxZ?: number;
  glbBones?: {
    root: THREE.Bone;
    spine: THREE.Bone;
    head: THREE.Bone;
    leftUpperLeg: THREE.Bone;
    leftLowerLeg: THREE.Bone;
    rightUpperLeg: THREE.Bone;
    rightLowerLeg: THREE.Bone;
    leftArm: THREE.Bone;
    leftForearm?: THREE.Bone;
    rightArm: THREE.Bone;
    rightForearm?: THREE.Bone;
    restRootY: number;
  };
  proceduralParts: THREE.Object3D[];
}

// Shared reusable materials & geometries to cut GPU shader compiles and draw overhead
let shared: {
  shoeMat: THREE.MeshStandardMaterial;
  beltMat: THREE.MeshStandardMaterial;
  shadesMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  hlMat: THREE.MeshStandardMaterial;
  tlMat: THREE.MeshStandardMaterial;
  seatMat: THREE.MeshStandardMaterial;
  rickRoofMat: THREE.MeshStandardMaterial;
  policeStripeMat: THREE.MeshStandardMaterial;
  thighGeo: THREE.CylinderGeometry;
  shinGeo: THREE.CylinderGeometry;
  shoeGeo: THREE.BoxGeometry;
  upperArmGeo: THREE.CylinderGeometry;
  foreArmGeo: THREE.CylinderGeometry;
  handGeo: THREE.SphereGeometry;
  beltGeo: THREE.BoxGeometry;
  torsoGeo: THREE.BoxGeometry;
  jacketGeo: THREE.BoxGeometry;
  armorGeo: THREE.BoxGeometry;
  neckGeo: THREE.CylinderGeometry;
  headGeo: THREE.SphereGeometry;
  shadesGeo: THREE.BoxGeometry;
  beardGeo: THREE.BoxGeometry;
  charShadowGeo: THREE.PlaneGeometry;
} | null = null;

function getShared() {
  if (shared) return shared;
  shared = {
    shoeMat: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.08 }),
    beltMat: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.25 }),
    shadesMat: new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.14, metalness: 0.8 }),
    armorMat: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55, metalness: 0.32 }),
    capMat: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 }),
    visorMat: new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.28 }),
    woodMat: new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.72, metalness: 0.05 }),
    metalMat: new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.3, metalness: 0.82 }),
    trimMat: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.28 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.22, metalness: 0.88 }),
    glassMat: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.16,
      metalness: 0.45,
      transparent: true,
      opacity: 0.8,
    }),
    tireMat: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92, metalness: 0.02 }),
    hlMat: new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 0.5,
      roughness: 0.18,
    }),
    tlMat: new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.4,
      roughness: 0.22,
    }),
    seatMat: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 }),
    rickRoofMat: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.52 }),
    policeStripeMat: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38 }),
    thighGeo: new THREE.CylinderGeometry(0.115, 0.1, 0.46, 7),
    shinGeo: new THREE.CylinderGeometry(0.095, 0.085, 0.42, 7),
    shoeGeo: new THREE.BoxGeometry(0.18, 0.12, 0.3),
    upperArmGeo: new THREE.CylinderGeometry(0.085, 0.075, 0.34, 7),
    foreArmGeo: new THREE.CylinderGeometry(0.072, 0.062, 0.3, 7),
    handGeo: new THREE.SphereGeometry(0.065, 6, 6),
    beltGeo: new THREE.BoxGeometry(0.46, 0.12, 0.28),
    torsoGeo: new THREE.BoxGeometry(0.5, 0.62, 0.28),
    jacketGeo: new THREE.BoxGeometry(0.54, 0.64, 0.3),
    armorGeo: new THREE.BoxGeometry(0.56, 0.48, 0.34),
    neckGeo: new THREE.CylinderGeometry(0.085, 0.1, 0.14, 7),
    headGeo: new THREE.SphereGeometry(0.195, 10, 8),
    shadesGeo: new THREE.BoxGeometry(0.28, 0.065, 0.09),
    beardGeo: new THREE.BoxGeometry(0.24, 0.11, 0.12),
    charShadowGeo: new THREE.PlaneGeometry(1.15, 1.15),
  };
  return shared;
}

const hairMatCache = new Map<number, THREE.MeshStandardMaterial>();
function getHairMat(color: number): THREE.MeshStandardMaterial {
  let m = hairMatCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    hairMatCache.set(color, m);
  }
  return m;
}

function buildWeaponProp(weapon: WeaponId): THREE.Group | null {
  if (weapon === 'fists') return null;
  const s = getShared();
  const g = new THREE.Group();

  if (weapon === 'danda') {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 1.05, 6),
      s.woodMat
    );
    stick.position.set(0, -0.35, 0.1);
    stick.rotation.x = Math.PI / 2.6;
    g.add(stick);
  } else if (weapon === 'bat') {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.025, 0.92, 8),
      s.woodMat
    );
    bat.position.set(0, -0.3, 0.12);
    bat.rotation.x = Math.PI / 2.5;
    g.add(bat);
  } else if (weapon === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.34), s.metalMat);
    slide.position.set(0, -0.18, 0.16);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.09), s.woodMat);
    grip.position.set(0, -0.26, 0.04);
    grip.rotation.x = -0.2;
    g.add(slide, grip);
  } else if (weapon === 'shotgun') {
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.72, 6),
      s.metalMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.16, 0.32);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.36), s.woodMat);
    stock.position.set(0, -0.2, -0.02);
    g.add(barrel, stock);
  } else if (weapon === 'rifle') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.56), s.metalMat);
    body.position.set(0, -0.16, 0.22);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6),
      s.metalMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.14, 0.62);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.09), s.metalMat);
    mag.position.set(0, -0.28, 0.22);
    mag.rotation.x = 0.22;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.24), s.woodMat);
    stock.position.set(0, -0.18, -0.12);
    g.add(body, barrel, mag, stock);
  }
  return g;
}

export function createCharacterRig(opts: {
  skinColor?: number;
  shirtColor?: number;
  jacketColor?: number;
  pantsColor?: number;
  hairColor?: number;
  hasJacket?: boolean;
  hasShades?: boolean;
  beard?: boolean;
  bandanaColor?: number | null;
  contactShadowTex?: THREE.Texture;
  isPolice?: boolean;
}): CharacterRig {
  const s = getShared();
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor ?? 0xb8845c,
    roughness: 0.68,
    metalness: 0.02,
  });
  const torsoMat = new THREE.MeshStandardMaterial({
    color: opts.isPolice ? 0x1d4ed8 : (opts.shirtColor ?? 0xe5e7eb),
    roughness: 0.78,
    metalness: 0.05,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: opts.jacketColor ?? 0x1f2937,
    roughness: 0.42,
    metalness: 0.15,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: opts.isPolice ? 0x0f172a : (opts.pantsColor ?? 0x1e3a5f),
    roughness: 0.85,
    metalness: 0.02,
  });
  const hairMat = getHairMat(opts.hairColor ?? 0x1c1917);

  // Contact shadow disc
  let contactShadow: THREE.Mesh | null = null;
  if (opts.contactShadowTex) {
    contactShadow = new THREE.Mesh(
      s.charShadowGeo,
      new THREE.MeshBasicMaterial({
        map: opts.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.03;
    group.add(contactShadow);
  }

  // Legs (pivot at hip) with knee pivot (shin) for natural bike-riding & crouch pose
  const makeLeg = (sideX: number) => {
    const leg = new THREE.Group();
    leg.position.set(sideX, 0.92, 0);
    const thigh = new THREE.Mesh(s.thighGeo, pantsMat);
    thigh.position.y = -0.23;
    thigh.castShadow = true;

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.44, 0);
    const shin = new THREE.Mesh(s.shinGeo, pantsMat);
    shin.position.y = -0.18;
    const shoe = new THREE.Mesh(s.shoeGeo, s.shoeMat);
    shoe.position.set(0, -0.42, 0.05);
    shinPivot.add(shin, shoe);

    leg.add(thigh, shinPivot);
    return { leg, shin: shinPivot };
  };
  const left = makeLeg(-0.14);
  const right = makeLeg(0.14);
  group.add(left.leg, right.leg);

  // Pelvis / belt
  const belt = new THREE.Mesh(s.beltGeo, s.beltMat);
  belt.position.y = 0.94;
  group.add(belt);

  // Torso
  const torso = new THREE.Mesh(s.torsoGeo, torsoMat);
  torso.position.y = 1.28;
  torso.castShadow = true;
  group.add(torso);

  // Optional open jacket overlay
  const jacketMesh = new THREE.Mesh(s.jacketGeo, jacketMat);
  jacketMesh.position.y = 1.28;
  jacketMesh.visible = Boolean(opts.hasJacket);
  jacketMesh.castShadow = true;
  group.add(jacketMesh);

  // Optional bulletproof armor vest
  const armorVest = new THREE.Mesh(s.armorGeo, s.armorMat);
  armorVest.position.y = 1.32;
  armorVest.visible = false;
  group.add(armorVest);

  // Neck + Head
  const neck = new THREE.Mesh(s.neckGeo, skinMat);
  neck.position.y = 1.62;
  group.add(neck);

  const head = new THREE.Mesh(s.headGeo, skinMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.y = 1.8;
  head.castShadow = true;
  group.add(head);

  // Shades
  const shadesMesh = new THREE.Mesh(s.shadesGeo, s.shadesMat);
  shadesMesh.position.set(0, 1.82, 0.155);
  shadesMesh.visible = Boolean(opts.hasShades);
  group.add(shadesMesh);

  // Beard
  const beardMesh = new THREE.Mesh(s.beardGeo, hairMat);
  beardMesh.position.set(0, 1.69, 0.13);
  beardMesh.visible = Boolean(opts.beard);
  group.add(beardMesh);

  // Hair group
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 1.8, 0);
  const topHair = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), hairMat);
  topHair.position.set(0, 0.16, -0.02);
  hairGroup.add(topHair);
  group.add(hairGroup);

  // Optional police cap or gang bandana
  if (opts.isPolice) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.11, 8), s.capMat);
    cap.position.set(0, 1.98, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.18), s.visorMat);
    visor.position.set(0, 1.93, 0.16);
    group.add(cap, visor);
  } else if (opts.bandanaColor) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.185, 0.032, 5, 10),
      new THREE.MeshStandardMaterial({ color: opts.bandanaColor, roughness: 0.8 })
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 1.92, 0);
    group.add(band);
  }

  // Arms
  const makeArm = (sideX: number) => {
    const arm = new THREE.Group();
    arm.position.set(sideX, 1.52, 0);
    const upper = new THREE.Mesh(s.upperArmGeo, opts.hasJacket ? jacketMat : torsoMat);
    upper.position.y = -0.17;
    const fore = new THREE.Mesh(s.foreArmGeo, skinMat);
    fore.position.y = -0.44;
    const hand = new THREE.Mesh(s.handGeo, skinMat);
    hand.position.y = -0.6;
    arm.add(upper, fore, hand);
    return arm;
  };
  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0, -0.58, 0.08);
  rightArm.add(weaponAnchor);
  group.add(leftArm, rightArm);

  const glbRoot = new THREE.Group();
  glbRoot.visible = false;
  // Snapshot procedural body parts so swapping to a realistic GLB hides them cleanly
  const proceduralParts: THREE.Object3D[] = group.children.filter(
    (ch) => ch !== contactShadow
  );
  group.add(glbRoot);

  return {
    group,
    leftLeg: left.leg,
    rightLeg: right.leg,
    leftShin: left.shin,
    rightShin: right.shin,
    leftArm,
    rightArm,
    weaponAnchor,
    contactShadow,
    torsoMat,
    jacketMat,
    jacketMesh,
    pantsMat,
    shadesMesh,
    armorVest,
    beardMesh,
    hairGroup,
    currentWeaponMesh: null,
    glbRoot,
    hasGlb: false,
    glbBaseScale: 1,
    glbIdleOffset: Math.random() * Math.PI * 2,
    proceduralParts,
  };
}

export function applyCharacterAppearance(
  rig: CharacterRig,
  outfit: OutfitDef,
  hair: HairDef,
  armorId: ArmorId,
  weapon: WeaponId
) {
  if (!rig.hasGlb) {
    rig.torsoMat.color.setHex(outfit.shirtColor);
    rig.jacketMat.color.setHex(outfit.jacketColor);
    rig.pantsMat.color.setHex(outfit.pantsColor);
    rig.jacketMesh.visible = outfit.hasJacket;
    rig.shadesMesh.visible = outfit.hasShades;
    rig.armorVest.visible = armorId !== 'none';
    rig.beardMesh.visible = hair.beard;

    // Rebuild hair shape
    while (rig.hairGroup.children.length > 0) {
      const ch = rig.hairGroup.children[0] as THREE.Mesh;
      rig.hairGroup.remove(ch);
      ch.geometry?.dispose();
    }
    const hMat = getHairMat(hair.hairColor);
    if (hair.style !== 'bald') {
      const hMesh = new THREE.Mesh(
        hair.style === 'long'
          ? new THREE.BoxGeometry(0.38, 0.28, 0.4)
          : hair.style === 'slick'
            ? new THREE.BoxGeometry(0.33, 0.14, 0.39)
            : new THREE.BoxGeometry(0.34, 0.13, 0.34),
        hMat
      );
      hMesh.position.set(
        0,
        hair.style === 'long' ? 0.11 : 0.16,
        hair.style === 'slick' ? -0.05 : -0.01
      );
      rig.hairGroup.add(hMesh);
    }
  }

  // Update weapon mesh
  if (rig.currentWeaponMesh) {
    rig.weaponAnchor.remove(rig.currentWeaponMesh);
    rig.currentWeaponMesh = null;
  }
  const wp = buildWeaponProp(weapon);
  if (wp) {
    if (rig.hasGlb && rig.glbBones) {
      if (weapon === 'danda' || weapon === 'bat') {
        wp.rotation.set(0.32, 0, 0);
        wp.position.set(0, 0.24, 0.0);
      } else {
        // Point barrel along local -Y so raising arm (-1.46 rad X) aims straight forward (+Z world)
        wp.rotation.set(Math.PI / 2, 0, 0);
        wp.position.set(0, -0.16, 0.0);
      }
    } else if (rig.hasGlb) {
      wp.rotation.x = -Math.PI / 2.2;
      wp.position.set(0, 0.08, 0.08);
    }
    rig.weaponAnchor.add(wp);
    rig.currentWeaponMesh = wp;
  }
}

export interface VehicleMeshBundle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMeshes: THREE.Mesh[];
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
}

export function createVehicleMesh(
  type: VehicleType,
  color: number,
  contactShadowTex?: THREE.Texture,
  isPolice = false,
  withDriver = false
): VehicleMeshBundle {
  const s = getShared();
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const wheels: THREE.Object3D[] = [];
  const headlightMeshes: THREE.Mesh[] = [];

  // Glossy metallic MeshStandardMaterial (much lighter than clearcoat MeshPhysicalMaterial on mobile GPUs)
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isPolice ? 0xf8fafc : color,
    roughness: 0.26,
    metalness: 0.56,
  });

  const makeWheel = (x: number, y: number, z: number, r: number, w: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 10), s.tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.03, 7), s.chromeMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    group.add(wg);
    wheels.push(wg);
  };

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;

  if (type === 'bike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.45), s.trimMat);
    frame.position.set(0, 0.65, 0);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.62), bodyMat);
    tank.position.set(0, 0.92, 0.18);
    tank.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.78), s.seatMat);
    seat.position.set(0, 0.88, -0.38);
    // Handlebars positioned so seated rider hands grip naturally
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.88, 7), s.chromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.15, 0.44);
    const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 6), s.tireMat);
    gripL.rotation.z = Math.PI / 2;
    gripL.position.set(-0.37, 1.15, 0.44);
    const gripR = gripL.clone();
    gripR.position.x = 0.37;
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 8), s.hlMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.98, 0.74);
    headlightMeshes.push(hl);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.86, 7), s.chromeMat);
    fork.position.set(0, 0.72, 0.6);
    fork.rotation.x = -0.34;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.08), s.tlMat);
    tail.position.set(0, 0.88, -0.8);
    group.add(frame, tank, seat, handle, gripL, gripR, hl, fork, tail);
    if (withDriver) {
      const dShirt = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
      const dSkin = new THREE.MeshStandardMaterial({ color: 0xb8845c, roughness: 0.7 });
      const dTorso = new THREE.Mesh(s.torsoGeo, dShirt);
      dTorso.position.set(0, 1.24, -0.2);
      dTorso.rotation.x = 0.2;
      const dHead = new THREE.Mesh(s.headGeo, dSkin);
      dHead.position.set(0, 1.72, -0.1);
      group.add(dTorso, dHead);
    }
    makeWheel(0, 0.34, 0.78, 0.34, 0.12);
    makeWheel(0, 0.34, -0.78, 0.34, 0.13);
  } else if (type === 'rickshaw') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.55), bodyMat);
    base.position.set(0, 0.58, 0);
    base.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 2.0), s.rickRoofMat);
    roof.position.set(0, 1.88, -0.18);
    roof.castShadow = true;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.62, 0.1), s.glassMat);
    wind.position.set(0, 1.28, 0.82);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.0, 0.12), bodyMat);
    back.position.set(0, 1.32, -1.2);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 0.09), s.trimMat);
    p1.position.set(-0.68, 1.32, 0.72);
    const p2 = p1.clone();
    p2.position.x = 0.68;
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.1), s.hlMat);
    hl.position.set(0, 0.66, 1.3);
    headlightMeshes.push(hl);
    group.add(base, roof, wind, back, p1, p2, hl);
    makeWheel(0, 0.28, 1.08, 0.28, 0.18);
    makeWheel(-0.74, 0.28, -0.82, 0.28, 0.18);
    makeWheel(0.74, 0.28, -0.82, 0.28, 0.18);
  } else {
    // 4-wheel cars/SUVs
    const dims =
      type === 'mehran'
        ? { w: 1.8, h: 0.62, l: 3.65, cabH: 0.58, cabL: 2.15, cabZ: -0.2, r: 0.32 }
        : type === 'corolla'
          ? { w: 1.96, h: 0.64, l: 4.5, cabH: 0.56, cabL: 2.25, cabZ: -0.15, r: 0.36 }
          : type === 'thar'
            ? { w: 2.08, h: 0.85, l: 4.2, cabH: 0.78, cabL: 2.2, cabZ: -0.35, r: 0.48 }
            : { w: 2.24, h: 0.86, l: 5.05, cabH: 0.74, cabL: 3.1, cabZ: -0.32, r: 0.46 }; // landcruiser

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.l), bodyMat);
    chassis.position.set(0, dims.r + dims.h * 0.42, 0);
    chassis.castShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w * 0.9, dims.cabH, dims.cabL),
      type === 'thar' ? s.trimMat : bodyMat
    );
    cabin.position.set(0, dims.r + dims.h * 0.85 + dims.cabH * 0.46, dims.cabZ);
    cabin.castShadow = true;
    group.add(cabin);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w * 0.92, dims.cabH * 0.68, dims.cabL * 0.92),
      s.glassMat
    );
    glass.position.copy(cabin.position);
    glass.position.y += 0.02;
    group.add(glass);

    const frontBump = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 1.02, 0.22, 0.24), s.trimMat);
    frontBump.position.set(0, dims.r + 0.08, dims.l / 2);
    const rearBump = frontBump.clone();
    rearBump.position.z = -dims.l / 2;
    group.add(frontBump, rearBump);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.5, 0.28, 0.08), s.chromeMat);
    grille.position.set(0, dims.r + dims.h * 0.44, dims.l / 2 + 0.02);
    group.add(grille);

    const hlGeo = new THREE.BoxGeometry(0.34, 0.16, 0.09);
    [-1, 1].forEach((side) => {
      const hl = new THREE.Mesh(hlGeo, s.hlMat);
      hl.position.set(side * (dims.w * 0.34), dims.r + dims.h * 0.46, dims.l / 2 + 0.02);
      group.add(hl);
      headlightMeshes.push(hl);

      const tl = new THREE.Mesh(hlGeo, s.tlMat);
      tl.position.set(side * (dims.w * 0.34), dims.r + dims.h * 0.46, -dims.l / 2 - 0.02);
      group.add(tl);
    });

    if (type === 'thar' || type === 'landcruiser') {
      const spare = new THREE.Mesh(
        new THREE.CylinderGeometry(dims.r * 0.82, dims.r * 0.82, 0.24, 10),
        s.tireMat
      );
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, dims.r + dims.h * 0.72, -dims.l / 2 - 0.14);
      group.add(spare);
    }

    if (isPolice) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(dims.w + 0.03, 0.18, dims.l * 0.88),
        s.policeStripeMat
      );
      stripe.position.set(0, dims.r + dims.h * 0.44, 0);
      group.add(stripe);

      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.28), s.trimMat);
      bar.position.set(0, cabin.position.y + dims.cabH * 0.56, cabin.position.z);
      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 1.5,
        })
      );
      sirenRed.position.set(-0.28, bar.position.y + 0.05, bar.position.z);
      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0x3b82f6,
          emissive: 0x3b82f6,
          emissiveIntensity: 1.5,
        })
      );
      sirenBlue.position.set(0.28, bar.position.y + 0.05, bar.position.z);
      group.add(bar, sirenRed, sirenBlue);
    }

    const wheelX = dims.w * 0.48;
    const wheelZ = dims.l * 0.33;
    makeWheel(-wheelX, dims.r, wheelZ, dims.r, 0.28);
    makeWheel(wheelX, dims.r, wheelZ, dims.r, 0.28);
    makeWheel(-wheelX, dims.r, -wheelZ, dims.r, 0.28);
    makeWheel(wheelX, dims.r, -wheelZ, dims.r, 0.28);
  }

  if (contactShadowTex) {
    const sw = type === 'bike' ? 1.8 : type === 'rickshaw' ? 2.8 : 3.6;
    const sl = type === 'bike' ? 3.2 : type === 'rickshaw' ? 3.9 : 6.2;
    const cs = new THREE.Mesh(
      new THREE.PlaneGeometry(sw, sl),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      })
    );
    cs.rotation.x = -Math.PI / 2;
    cs.position.y = 0.04;
    group.add(cs);
  }

  return { group, wheels, headlightMeshes, sirenRed, sirenBlue, bodyMat };
}
