import * as THREE from 'three';
import {
  BEACH_Z,
  CITY_LOCATIONS,
  GANG_TERRITORIES,
  HOMES,
  ROAD_COORDS_X,
  ROAD_COORDS_Z,
  ROAD_WIDTH,
  SEA_Z,
  SIDEWALK_WIDTH,
  WORLD_HALF,
  WORLD_SIZE,
} from './data';
import { CharacterRig, createCharacterRig } from './models';
import { createSignTexture, ProceduralTextureSet } from './textures';

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TrafficSignalObj {
  x: number;
  z: number;
  axis: 'x' | 'z';
  redMesh: THREE.Mesh;
  greenMesh: THREE.Mesh;
  phaseOffset: number;
}

export interface LocationMarkerObj {
  id: string;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
}

export interface CityWorld {
  colliders: BuildingCollider[];
  trafficSignals: TrafficSignalObj[];
  lampBulbs: THREE.MeshStandardMaterial;
  oceanMesh: THREE.Mesh;
  beachPartyLights: THREE.PointLight[];
  waypointGroup: THREE.Group;
  locationMarkers: Map<string, LocationMarkerObj>;
  territoryRings: Map<string, THREE.Mesh>;
  showroomDecorGroups: Map<string, THREE.Group>;
  showroomStatusMat: THREE.MeshBasicMaterial;
  showroomManagerRig: CharacterRig;
  garageMechanicRig: CharacterRig;
  fixerRig: CharacterRig;
  garageMechanicStatusMat: THREE.MeshBasicMaterial;
  gpsChevrons: THREE.Mesh[];
  gpsOverheadArrow: THREE.Group;
  showroomCarDisplayGroup: THREE.Group;
}

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildCityWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet
): CityWorld {
  const rand = seededRandom(4271);
  const colliders: BuildingCollider[] = [];
  const trafficSignals: TrafficSignalObj[] = [];
  const beachPartyLights: THREE.PointLight[] = [];
  const locationMarkers = new Map<string, LocationMarkerObj>();
  const territoryRings = new Map<string, THREE.Mesh>();

  // Extended terrain base (no void box edges!)
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 900, WORLD_SIZE + 900),
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      color: 0x7c9c6b,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.set(0, -0.04, -120);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Sandy beach strip
  const beach = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 700, 110),
    new THREE.MeshStandardMaterial({
      map: textures.sand,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, 0.0, BEACH_Z + 42);
  beach.receiveShadow = true;
  scene.add(beach);

  // Ocean extending far to horizon
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 1400, 720),
    new THREE.MeshStandardMaterial({
      map: textures.water,
      color: 0x0ea5e9,
      roughness: 0.16,
      metalness: 0.35,
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, -0.35, SEA_Z + 360);
  scene.add(oceanMesh);

  // Promenade seawall / boardwalk
  const boardwalk = new THREE.Mesh(
    new THREE.BoxGeometry(WORLD_SIZE + 80, 0.4, 14),
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      color: 0xc2b8a5,
      roughness: 0.82,
    })
  );
  boardwalk.position.set(0, 0.18, BEACH_Z + 2);
  boardwalk.receiveShadow = true;
  scene.add(boardwalk);

  // Outer coastal rolling hills (natural perimeter to North/East/West)
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x4d6b47,
    roughness: 0.96,
    metalness: 0,
  });
  for (let i = 0; i < 24; i++) {
    const side = i % 3; // 0 north, 1 west, 2 east
    const radius = 55 + rand() * 75;
    const height = 28 + rand() * 48;
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 7),
      hillMat
    );
    if (side === 0) {
      hill.position.set(-540 + rand() * 1080, height * 0.36, -540 - rand() * 110);
    } else if (side === 1) {
      hill.position.set(-550 - rand() * 90, height * 0.34, -420 + rand() * 680);
    } else {
      hill.position.set(550 + rand() * 90, height * 0.34, -420 + rand() * 680);
    }
    hill.rotation.y = rand() * Math.PI;
    scene.add(hill);
  }

  // City concrete base inside road bounds
  const cityPad = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 680),
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      color: 0xbcb8ad,
      roughness: 0.88,
    })
  );
  cityPad.rotation.x = -Math.PI / 2;
  cityPad.position.set(0, 0.01, -35);
  cityPad.receiveShadow = true;
  scene.add(cityPad);

  // Grid Roads
  const roadMatX = new THREE.MeshStandardMaterial({
    map: textures.asphaltX,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const roadMatZ = new THREE.MeshStandardMaterial({
    map: textures.asphaltZ,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  ROAD_COORDS_Z.forEach((rz) => {
    const tex = textures.asphaltX.clone();
    tex.repeat.set(36, 1);
    tex.needsUpdate = true;
    const m = roadMatX.clone();
    m.map = tex;
    const r = new THREE.Mesh(new THREE.PlaneGeometry(800, ROAD_WIDTH), m);
    r.rotation.x = -Math.PI / 2;
    r.position.set(0, 0.06, rz);
    r.receiveShadow = true;
    scene.add(r);
  });

  ROAD_COORDS_X.forEach((rx) => {
    const tex = textures.asphaltZ.clone();
    tex.repeat.set(1, 30);
    tex.needsUpdate = true;
    const m = roadMatZ.clone();
    m.map = tex;
    const r = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 660), m);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.08, -20);
    r.receiveShadow = true;
    scene.add(r);
  });

  // Intersections asphalt patches + traffic lights
  const interMat = new THREE.MeshStandardMaterial({
    color: 0x2c2f36,
    roughness: 0.86,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.7,
  });
  const lampBulbs = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.08,
    roughness: 0.2,
  });

  const signalHeadMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  ROAD_COORDS_X.forEach((rx, ix) => {
    ROAD_COORDS_Z.forEach((rz, iz) => {
      const patch = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_WIDTH + 0.5, ROAD_WIDTH + 0.5),
        interMat
      );
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(rx, 0.1, rz);
      patch.receiveShadow = true;
      scene.add(patch);

      // Traffic signal at inner major intersections
      if (ix > 0 && ix < ROAD_COORDS_X.length - 1 && iz > 0 && iz < ROAD_COORDS_Z.length - 1) {
        const post = new THREE.Group();
        post.position.set(rx + ROAD_WIDTH / 2 + 1.8, 0, rz + ROAD_WIDTH / 2 + 1.8);
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.18, 6.2, 6),
          poleMat
        );
        pole.position.y = 3.1;
        const head = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 1.45, 0.48),
          signalHeadMat
        );
        head.position.y = 5.8;
        const redMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xef4444,
            emissiveIntensity: 1.4,
          })
        );
        redMesh.position.set(0, 6.15, 0.24);
        const greenMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          new THREE.MeshStandardMaterial({
            color: 0x22c55e,
            emissive: 0x22c55e,
            emissiveIntensity: 0.15,
          })
        );
        greenMesh.position.set(0, 5.45, 0.24);
        post.add(pole, head, redMesh, greenMesh);
        scene.add(post);

        trafficSignals.push({
          x: rx,
          z: rz,
          axis: 'x',
          redMesh,
          greenMesh,
          phaseOffset: (ix + iz) * 3.1,
        });
      }
    });
  });

  // Street lamps along major roads (3 InstancedMeshes instead of ~120 draw calls!)
  const lampPositions: Array<{ x: number; z: number }> = [];
  ROAD_COORDS_X.forEach((rx) => {
    for (let z = -260; z <= 240; z += 75) {
      if (ROAD_COORDS_Z.some((rz) => Math.abs(z - rz) < 18)) continue;
      lampPositions.push({ x: rx + ROAD_WIDTH / 2 + SIDEWALK_WIDTH * 0.5, z });
    }
  });
  if (lampPositions.length > 0) {
    const lampPoleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.1, 0.15, 7.2, 6),
      poleMat,
      lampPositions.length
    );
    const lampArmInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.6, 0.12, 0.12),
      poleMat,
      lampPositions.length
    );
    const lampBulbInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.55, 0.16, 0.34),
      lampBulbs,
      lampPositions.length
    );
    const ld = new THREE.Object3D();
    lampPositions.forEach((lp, idx) => {
      ld.position.set(lp.x, 3.6, lp.z);
      ld.updateMatrix();
      lampPoleInst.setMatrixAt(idx, ld.matrix);
      ld.position.set(lp.x - 0.75, 7.0, lp.z);
      ld.updateMatrix();
      lampArmInst.setMatrixAt(idx, ld.matrix);
      ld.position.set(lp.x - 1.35, 6.86, lp.z);
      ld.updateMatrix();
      lampBulbInst.setMatrixAt(idx, ld.matrix);
    });
    lampPoleInst.instanceMatrix.needsUpdate = true;
    lampArmInst.instanceMatrix.needsUpdate = true;
    lampBulbInst.instanceMatrix.needsUpdate = true;
    lampPoleInst.computeBoundingSphere();
    lampArmInst.computeBoundingSphere();
    lampBulbInst.computeBoundingSphere();
    scene.add(lampPoleInst, lampArmInst, lampBulbInst);
  }

  // Central Park (around x=0, z=-15)
  const parkPad = new THREE.Mesh(
    new THREE.BoxGeometry(92, 0.26, 92),
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      color: 0x4f8a42,
      roughness: 0.94,
    })
  );
  parkPad.position.set(0, 0.12, -15);
  parkPad.receiveShadow = true;
  scene.add(parkPad);

  // Park Fountain
  const fountainBase = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 8.8, 0.85, 16),
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.72 })
  );
  fountainBase.position.set(0, 0.55, -15);
  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, 0.2, 16),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  fountainWater.position.set(0, 0.95, -15);
  const fountainSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.5, 4.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.65 })
  );
  fountainSpire.position.set(0, 2.5, -15);
  scene.add(fountainBase, fountainWater, fountainSpire);

  // Shared caches for building materials so mobile GPUs compile far fewer shaders
  const bodyMatCache = new Map<string, THREE.Material>();
  const roofMatCache = new Map<number, THREE.MeshLambertMaterial>();
  const awningMatCache = new Map<string, THREE.MeshLambertMaterial>();
  const tankMat = new THREE.MeshLambertMaterial({ color: 0x52525b });
  const doorFrameMat = new THREE.MeshLambertMaterial({ color: 0x27272a });
  const stepMat = new THREE.MeshLambertMaterial({ color: 0xd6d3d1 });

  const getBodyMat = (tex: THREE.Texture, tint: number, isLandmark: boolean) => {
    const key = `${tex.uuid}_${tint}_${isLandmark ? 's' : 'l'}`;
    let m = bodyMatCache.get(key);
    if (!m) {
      m = isLandmark
        ? new THREE.MeshStandardMaterial({ map: tex, color: tint, roughness: 0.72, metalness: 0.12 })
        : new THREE.MeshLambertMaterial({ map: tex, color: tint });
      bodyMatCache.set(key, m);
    }
    return m;
  };
  const getRoofMat = (color: number) => {
    let m = roofMatCache.get(color);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color });
      roofMatCache.set(color, m);
    }
    return m;
  };
  const getAwningMat = (color: string) => {
    let m = awningMatCache.get(color);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color });
      awningMatCache.set(color, m);
    }
    return m;
  };

  // Helper to build a named landmark building (or lighter filler skyline block)
  const addBuilding = (opts: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    tex: THREE.Texture;
    tint?: number;
    roofColor?: number;
    signTitle?: string;
    signSub?: string;
    signBg?: string;
    signAccent?: string;
    collide?: boolean;
  }) => {
    const isLandmark = Boolean(opts.signTitle);
    const g = new THREE.Group();
    g.position.set(opts.x, 0, opts.z);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w, opts.h, opts.d),
      getBodyMat(opts.tex, opts.tint ?? 0xffffff, isLandmark)
    );
    body.position.y = opts.h / 2;
    body.castShadow = isLandmark;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.6, 0.75, opts.d + 0.6),
      getRoofMat(opts.roofColor ?? 0x3f3f46)
    );
    roof.position.y = opts.h + 0.35;
    g.add(roof);

    // Rooftop AC / tank detail & signage only on named landmark buildings
    if (isLandmark) {
      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(3.5, opts.w * 0.25), 1.6, Math.min(3.5, opts.d * 0.25)),
        tankMat
      );
      tank.position.set(opts.w * 0.2, opts.h + 1.4, -opts.d * 0.18);
      g.add(tank);

      const signTex = createSignTexture(
        opts.signTitle!,
        opts.signSub ?? '',
        opts.signBg ?? '#111827',
        opts.signAccent ?? '#f59e0b'
      );
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0x222222,
        emissiveIntensity: 0.2,
        roughness: 0.35,
      });
      const sw = Math.min(opts.w * 0.88, 13);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(sw, 2.5, 0.32), signMat);
      sign.position.set(0, Math.min(opts.h - 1.4, 5.4), opts.d / 2 + 0.22);
      g.add(sign);

      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.05, 0.3), doorFrameMat);
      doorFrame.position.set(0, 1.52, opts.d / 2 + 0.08);
      const doorInner = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 2.75, 0.34),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: opts.signAccent ?? '#f59e0b',
          emissiveIntensity: 0.12,
          roughness: 0.3,
        })
      );
      doorInner.position.set(0, 1.38, opts.d / 2 + 0.1);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(opts.w * 0.72, 9.5), 0.28, 2.1),
        getAwningMat(opts.signAccent ?? '#f59e0b')
      );
      awning.position.set(0, 3.55, opts.d / 2 + 1.0);
      awning.rotation.x = 0.18;
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 1.8), stepMat);
      step.position.set(0, 0.08, opts.d / 2 + 0.9);
      g.add(doorFrame, doorInner, awning, step);
    }

    scene.add(g);
    if (opts.collide !== false) {
      colliders.push({
        minX: opts.x - opts.w / 2,
        maxX: opts.x + opts.w / 2,
        minZ: opts.z - opts.d / 2,
        maxZ: opts.z + opts.d / 2,
      });
    }
  };

  // Dedicated landmark buildings offset cleanly behind each location interaction pin
  // Homes
  HOMES.forEach((h) => {
    const scale = h.tier;
    const w = 12 + scale * 5;
    const d = 10 + scale * 4;
    const height = 5.5 + scale * 3.4;
    const tint =
      scale === 1
        ? 0xb8a38d
        : scale === 2
          ? 0xdfd8cc
          : scale === 3
            ? 0xf4f4f5
            : 0xfef3c7;
    addBuilding({
      x: h.x,
      z: h.z - (d / 2 + 6),
      w,
      h: height,
      d,
      tex: scale >= 3 ? textures.facadeConcrete : textures.facadeWarm,
      tint,
      roofColor: scale === 4 ? 0x92400e : 0x3f3f46,
      signTitle: h.name,
      signSub: scale === 1 ? 'HOME' : `TIER ${scale} HOME`,
      signBg: '#064e3b',
      signAccent: '#34d399',
    });
  });

  // Key city landmarks
  addBuilding({
    x: -75,
    z: 64,
    w: 24,
    h: 18,
    d: 18,
    tex: textures.facadeConcrete,
    tint: 0xf8fafc,
    roofColor: 0x991b1b,
    signTitle: 'CITY HOSPITAL',
    signSub: 'HEAL $50',
    signBg: '#7f1d1d',
    signAccent: '#fca5a5',
  });
  addBuilding({
    x: 75,
    z: -95,
    w: 24,
    h: 16,
    d: 18,
    tex: textures.facadeConcrete,
    tint: 0xdbeafe,
    roofColor: 0x1e3a8a,
    signTitle: 'POLICE STATION',
    signSub: 'JAIL & BAIL',
    signBg: '#1e3a8a',
    signAccent: '#93c5fd',
  });
  addBuilding({
    x: 75,
    z: 48,
    w: 22,
    h: 22,
    d: 18,
    tex: textures.facadeGlass,
    tint: 0xfef3c7,
    roofColor: 0x713f12,
    signTitle: 'CENTRAL BANK',
    signSub: 'SAFE DEPOSITS',
    signBg: '#422006',
    signAccent: '#facc15',
  });
  addBuilding({
    x: 205,
    z: -36,
    w: 36,
    h: 24,
    d: 26,
    tex: textures.facadeGlass,
    tint: 0xfce7f3,
    roofColor: 0x831843,
    signTitle: 'GRAND MALL',
    signSub: 'SHOP & FOOD COURT',
    signBg: '#500724',
    signAccent: '#f472b6',
  });
  addBuilding({
    x: -180,
    z: 174,
    w: 16,
    h: 7,
    d: 12,
    tex: textures.facadeBazaar,
    tint: 0xfed7aa,
    signTitle: 'BISMILLAH DHABA',
    signSub: 'PARATHA · CHAYE',
    signBg: '#7c2d12',
    signAccent: '#fb923c',
  });
  addBuilding({
    x: -60,
    z: 188,
    w: 20,
    h: 13,
    d: 14,
    tex: textures.facadeWarm,
    tint: 0xffedd5,
    signTitle: 'BIRYANI HOTEL',
    signSub: 'BIRYANI · JUICE',
    signBg: '#78350f',
    signAccent: '#fbbf24',
  });
  addBuilding({
    x: 68,
    z: 178,
    w: 18,
    h: 10,
    d: 14,
    tex: textures.facadeBazaar,
    tint: 0xfef08a,
    signTitle: 'BURGER & PIZZA',
    signSub: 'FAST FOOD',
    signBg: '#451a03',
    signAccent: '#facc15',
  });
  addBuilding({
    x: -215,
    z: -72,
    w: 18,
    h: 11,
    d: 14,
    tex: textures.facadeConcrete,
    tint: 0xd6d3d1,
    signTitle: 'RAJA GUN HOUSE',
    signSub: 'LEGAL WEAPONS',
    signBg: '#450a0a',
    signAccent: '#ef4444',
  });
  addBuilding({
    x: 120,
    z: -212,
    w: 16,
    h: 10,
    d: 13,
    tex: textures.facadeGlass,
    tint: 0xcffafe,
    signTitle: 'SHIELD ARMOR',
    signSub: 'JACKETS & VESTS',
    signBg: '#083344',
    signAccent: '#22d3ee',
  });
  addBuilding({
    x: 75,
    z: -232,
    w: 20,
    h: 11,
    d: 15,
    tex: textures.facadeConcrete,
    tint: 0x99f6e4,
    signTitle: 'FITNESS GYM',
    signSub: 'BOOST HP TO 400',
    signBg: '#042f2e',
    signAccent: '#2dd4bf',
  });
  addBuilding({
    x: -225,
    z: 58,
    w: 20,
    h: 9,
    d: 14,
    tex: textures.facadeConcrete,
    tint: 0xfdba74,
    signTitle: 'USTAD MECHANIC',
    signSub: 'REPAIR & JOBS',
    signBg: '#431407',
    signAccent: '#fb923c',
  });
  addBuilding({
    x: -115,
    z: 26,
    w: 16,
    h: 10,
    d: 12,
    tex: textures.facadeWarm,
    tint: 0xffe4e6,
    signTitle: 'KAPRON KI DUKAAN',
    signSub: 'OUTFITS & SUITS',
    signBg: '#4c0519',
    signAccent: '#fb7185',
  });
  addBuilding({
    x: 42,
    z: 102,
    w: 15,
    h: 9,
    d: 12,
    tex: textures.facadeWarm,
    tint: 0xe0f2fe,
    signTitle: 'VIP BARBER',
    signSub: 'CUTS & BEARDS',
    signBg: '#0c4a6e',
    signAccent: '#38bdf8',
  });
  addBuilding({
    x: -200,
    z: -234,
    w: 24,
    h: 11,
    d: 16,
    tex: textures.facadeGlass,
    tint: 0xe9d5ff,
    signTitle: 'NEW CAR MARKET',
    signSub: 'BUY NEW CARS',
    signBg: '#0c4a6e',
    signAccent: '#38bdf8',
  });
  addBuilding({
    x: -105,
    z: 105,
    w: 22,
    h: 10,
    d: 14,
    tex: textures.facadeGlass,
    tint: 0xe9d5ff,
    signTitle: 'MY SHOWROOM',
    signSub: 'UNLOCK $1,000',
    signBg: '#3b0764',
    signAccent: '#c084fc',
  });

  // Showroom OPEN/CLOSED glowing orb above entrance
  const showroomStatusMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const srStatusOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 10),
    showroomStatusMat
  );
  srStatusOrb.position.set(-105, 10.9, 112.2);
  scene.add(srStatusOrb);

  // Showroom Manager Desk & standing 3D Manager NPC
  const mgrDesk = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.0, 1.2),
    new THREE.MeshLambertMaterial({ color: 0x27272a })
  );
  mgrDesk.position.set(-113.5, 0.5, 114.2);
  const mgrDeskTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.14, 1.35),
    new THREE.MeshLambertMaterial({ color: 0xa855f7 })
  );
  mgrDeskTop.position.set(-113.5, 1.05, 114.2);
  scene.add(mgrDesk, mgrDeskTop);

  const showroomManagerRig = createCharacterRig({
    shirtColor: 0xf4f4f5,
    jacketColor: 0x3b0764,
    pantsColor: 0x18181b,
    hasJacket: true,
    hasShades: false,
    contactShadowTex: textures.contactShadow,
  });
  showroomManagerRig.group.position.set(-113.5, 0, 113.0);
  showroomManagerRig.group.rotation.y = 0; // facing +Z toward showroom lot
  scene.add(showroomManagerRig.group);

  // Showroom live parked cars container
  const showroomCarDisplayGroup = new THREE.Group();
  scene.add(showroomCarDisplayGroup);

  // Toggleable 3D Showroom Decoration items
  const showroomDecorGroups = new Map<string, THREE.Group>();

  // 1. VIP Red Carpet
  const gCarpet = new THREE.Group();
  const carpetMesh = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.08, 12),
    new THREE.MeshLambertMaterial({ color: 0xb91c1c })
  );
  carpetMesh.position.set(-105, 0.09, 118.5);
  const carpetTrim = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 0.05, 12.4),
    new THREE.MeshLambertMaterial({ color: 0xfbbf24 })
  );
  carpetTrim.position.set(-105, 0.07, 118.5);
  gCarpet.add(carpetTrim, carpetMesh);
  gCarpet.visible = false;
  scene.add(gCarpet);
  showroomDecorGroups.set('decor_carpet', gCarpet);

  // 2. Gold Palm Pots
  const gPalms = new THREE.Group();
  [-115.5, -94.5].forEach((px) => {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.48, 1.0, 8),
      new THREE.MeshLambertMaterial({ color: 0xd97706 })
    );
    pot.position.set(px, 0.5, 114.8);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 2.2, 6),
      new THREE.MeshLambertMaterial({ color: 0x6b4b31 })
    );
    stem.position.set(px, 1.8, 114.8);
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.15, 0),
      new THREE.MeshLambertMaterial({ color: 0x16a34a })
    );
    crown.position.set(px, 3.0, 114.8);
    gPalms.add(pot, stem, crown);
  });
  gPalms.visible = false;
  scene.add(gPalms);
  showroomDecorGroups.set('decor_palms', gPalms);

  // 3. Neon Roof Trim
  const gNeon = new THREE.Group();
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  const neonGoldMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const neonBarFront = new THREE.Mesh(new THREE.BoxGeometry(22.8, 0.35, 0.35), neonMat);
  neonBarFront.position.set(-105, 10.2, 112.2);
  const neonBarLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 14.6), neonGoldMat);
  neonBarLeft.position.set(-116.2, 10.2, 105);
  const neonBarRight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 14.6), neonGoldMat);
  neonBarRight.position.set(-93.8, 10.2, 105);
  gNeon.add(neonBarFront, neonBarLeft, neonBarRight);
  gNeon.visible = false;
  scene.add(gNeon);
  showroomDecorGroups.set('decor_neon', gNeon);

  // 4. LED Light Arches
  const gArches = new THREE.Group();
  const archMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  [-111, -99].forEach((ax) => {
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 0.3), archMat);
    legL.position.set(ax - 2.6, 2.2, 121.8);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 0.3), archMat);
    legR.position.set(ax + 2.6, 2.2, 121.8);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.3, 0.3), archMat);
    topBar.position.set(ax, 4.4, 121.8);
    gArches.add(legL, legR, topBar);
  });
  gArches.visible = false;
  scene.add(gArches);
  showroomDecorGroups.set('decor_arches', gArches);

  // 5. Golden Trophy Pillar
  const gStatue = new THREE.Group();
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.5, 1.6),
    new THREE.MeshLambertMaterial({ color: 0xf4f4f5 })
  );
  plinth.position.set(-96.8, 0.75, 118.5);
  const trophy = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    })
  );
  trophy.position.set(-96.8, 2.35, 118.5);
  gStatue.add(plinth, trophy);
  gStatue.visible = false;
  scene.add(gStatue);
  showroomDecorGroups.set('decor_statue', gStatue);
  addBuilding({
    x: -76,
    z: 106,
    w: 18,
    h: 8,
    d: 12,
    tex: textures.facadeConcrete,
    tint: 0xfdba74,
    signTitle: 'REPAIR GARAGE',
    signSub: 'AUTO MECHANIC',
    signBg: '#431407',
    signAccent: '#fb923c',
  });

  // Garage Auto-Mechanic NPC + Red Tool Box + Status Orb outside Showroom Repair Garage
  const garageMechanicStatusMat = new THREE.MeshBasicMaterial({ color: 0x71717a });
  const mechOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 10, 10),
    garageMechanicStatusMat
  );
  mechOrb.position.set(-76, 8.9, 112.2);
  const mechToolbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.95, 0.85),
    new THREE.MeshLambertMaterial({ color: 0xdc2626 })
  );
  mechToolbox.position.set(-80.2, 0.48, 113.5);
  const mechToolboxTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.14, 0.9),
    new THREE.MeshLambertMaterial({ color: 0x18181b })
  );
  mechToolboxTop.position.set(-80.2, 1.0, 113.5);
  scene.add(mechOrb, mechToolbox, mechToolboxTop);

  const garageMechanicRig = createCharacterRig({
    shirtColor: 0x2563eb,
    jacketColor: 0x1d4ed8,
    pantsColor: 0x1e3a8a,
    hasJacket: true,
    hasShades: false,
    bandanaColor: 0xfbbf24,
    contactShadowTex: textures.contactShadow,
  });
  garageMechanicRig.group.position.set(-78.5, 0, 113.6);
  garageMechanicRig.group.rotation.y = 0; // facing +Z toward garage apron
  scene.add(garageMechanicRig.group);
  addBuilding({
    x: 112,
    z: -136,
    w: 22,
    h: 9,
    d: 14,
    tex: textures.facadeConcrete,
    tint: 0xfef3c7,
    signTitle: 'USED CAR MARKET',
    signSub: 'CHEAP DEALS',
    signBg: '#78350f',
    signAccent: '#fbbf24',
  });
  addBuilding({
    x: 84,
    z: 179,
    w: 10,
    h: 6,
    d: 8,
    tex: textures.facadeBazaar,
    tint: 0xfecaca,
    signTitle: 'PIZZA JOB',
    signSub: 'DELIVERY BIKE',
    signBg: '#7f1d1d',
    signAccent: '#fca5a5',
  });
  addBuilding({
    x: 115,
    z: 178,
    w: 18,
    h: 10,
    d: 13,
    tex: textures.facadeWarm,
    tint: 0xe4e4e7,
    signTitle: 'PRIVATE VILLA',
    signSub: 'STEALTH HEIST',
    signBg: '#18181b',
    signAccent: '#ef4444',
  });
  addBuilding({
    x: 195,
    z: -74,
    w: 14,
    h: 7,
    d: 11,
    tex: textures.facadeBazaar,
    tint: 0xfde68a,
    signTitle: 'CHAI KHANA',
    signSub: 'CHAYE · ENERGY',
    signBg: '#451a03',
    signAccent: '#f59e0b',
  });
  addBuilding({
    x: -75,
    z: -230,
    w: 16,
    h: 8,
    d: 12,
    tex: textures.facadeWarm,
    tint: 0xfef3c7,
    signTitle: 'MADINA BAKERY',
    signSub: 'PARATHA · PIZZA',
    signBg: '#78350f',
    signAccent: '#fbbf24',
  });

  // Risky Missions Hideout Building + Steel Door + Standing Fixer NPC at (205, -85)
  addBuilding({
    x: 205,
    z: -101,
    w: 18,
    h: 9.5,
    d: 14,
    tex: textures.facadeConcrete,
    tint: 0x3f3f46,
    signTitle: 'RISKY MISSIONS',
    signSub: 'OPTIONAL · HIGH PAY',
    signBg: '#450a0a',
    signAccent: '#f87171',
  });
  // Visible steel door on the +Z front wall facing the player marker
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 4.4, 0.35),
    new THREE.MeshLambertMaterial({ color: 0x18181b })
  );
  doorFrame.position.set(205, 2.2, -93.9);
  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 3.9, 0.25),
    new THREE.MeshLambertMaterial({ color: 0x7f1d1d })
  );
  doorPanel.position.set(205, 1.95, -93.75);
  const doorKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  doorKnob.position.set(205.85, 1.8, -93.55);
  const doorLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  doorLamp.position.set(205, 4.85, -93.5);
  const doorLight = new THREE.PointLight(0xef4444, 1.4, 18);
  doorLight.position.set(205, 4.6, -92.5);
  scene.add(doorFrame, doorPanel, doorKnob, doorLamp, doorLight);

  // Standing mission-giver NPC outside the door
  const fixerRig = createCharacterRig({
    shirtColor: 0x18181b,
    jacketColor: 0x7f1d1d,
    pantsColor: 0x18181b,
    hasJacket: true,
    hasShades: true,
    beard: true,
    bandanaColor: 0xef4444,
    contactShadowTex: textures.contactShadow,
  });
  fixerRig.group.position.set(205, 0, -90.8);
  fixerRig.group.rotation.y = 0; // facing +Z toward marker/player
  scene.add(fixerRig.group);

  // Petrol pump canopies (West & East)
  const canopyRoofMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
  const canopyColMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f5 });
  const canopySignTex = createSignTexture('GAS STATION', '$5 / LITER', '#78350f', '#fde047');
  const canopySignMat = new THREE.MeshLambertMaterial({ map: canopySignTex });
  [
    { x: -150, z: 95 },
    { x: 150, z: -120 },
  ].forEach((p) => {
    const canopy = new THREE.Group();
    canopy.position.set(p.x + 19, 0, p.z);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, 14), canopyRoofMat);
    roof.position.y = 5.4;
    canopy.add(roof);
    [-4.5, 4.5].forEach((px) => {
      [-4.5, 4.5].forEach((pz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 5.4, 7), canopyColMat);
        col.position.set(px, 2.7, pz);
        canopy.add(col);
      });
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 0.3), canopySignMat);
    sign.position.set(0, 6.2, 7.1);
    canopy.add(sign);
    scene.add(canopy);
  });

  // Procedural background skyline & district blocks (dense city feel!)
  const facadeList = [
    textures.facadeWarm,
    textures.facadeConcrete,
    textures.facadeGlass,
    textures.facadeBazaar,
  ];
  const blockTints = [0xe7e5e4, 0xd6d3d1, 0xfde68a, 0xcbd5e1, 0xe2e8f0, 0xf5d0a9];
  const reservedPoints: Array<{ x: number; z: number; r: number }> = [
    ...CITY_LOCATIONS.map((l) => ({ x: l.x, z: l.z, r: Math.max(l.radius + 16, 28) })),
    ...HOMES.map((h) => ({ x: h.garageX, z: h.garageZ, r: 16 })),
    { x: 0, z: -15, r: 58 }, // park
  ];

  const blockX = [-375, -225, -75, 75, 225, 375];
  const blockZ = [-365, -225, -75, 75, 205];
  blockX.forEach((bx) => {
    blockZ.forEach((bz) => {
      for (let k = 0; k < 3; k++) {
        const ox = bx + (rand() - 0.5) * 76;
        const oz = bz + (rand() - 0.5) * 72;
        if (oz > BEACH_Z - 26) continue;
        // Keep away from roads
        if (ROAD_COORDS_X.some((rx) => Math.abs(ox - rx) < ROAD_WIDTH / 2 + 16)) continue;
        if (ROAD_COORDS_Z.some((rz) => Math.abs(oz - rz) < ROAD_WIDTH / 2 + 16)) continue;
        // Keep clear of interactive landmarks
        if (reservedPoints.some((rp) => Math.hypot(ox - rp.x, oz - rp.z) < rp.r)) continue;

        const w = 16 + rand() * 18;
        const d = 16 + rand() * 18;
        const distCenter = Math.hypot(ox, oz);
        const h = distCenter < 220 ? 18 + rand() * 38 : 10 + rand() * 24;
        const tex = facadeList[Math.floor(rand() * facadeList.length)];
        const tint = blockTints[Math.floor(rand() * blockTints.length)];
        addBuilding({ x: ox, z: oz, w, h, d, tex, tint });
      }
    });
  });

  // Instanced Trees (Park + Street + Coastal Palms)
  const treePositions: Array<{ x: number; z: number; s: number; palm: boolean }> = [];
  for (let i = 0; i < 65; i++) {
    const px = -40 + rand() * 80;
    const pz = -55 + rand() * 80;
    if (Math.hypot(px, pz + 15) < 12) continue;
    treePositions.push({ x: px, z: pz, s: 0.85 + rand() * 0.4, palm: false });
  }
  for (let i = 0; i < 42; i++) {
    treePositions.push({
      x: -360 + rand() * 720,
      z: BEACH_Z + 8 + rand() * 22,
      s: 0.9 + rand() * 0.4,
      palm: true,
    });
  }
  // Outer forest fringe
  for (let i = 0; i < 90; i++) {
    const side = i % 3;
    const x =
      side === 0
        ? -450 + rand() * 900
        : side === 1
          ? -440 - rand() * 65
          : 440 + rand() * 65;
    const z = side === 0 ? -430 - rand() * 70 : -360 + rand() * 580;
    treePositions.push({ x, z, s: 1.0 + rand() * 0.55, palm: false });
  }

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.48, 5.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4b31, roughness: 0.92 }),
    treePositions.length
  );
  const canopyInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(2.8, 0),
    new THREE.MeshStandardMaterial({ color: 0x3b7a3c, roughness: 0.85 }),
    treePositions.length
  );
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, 2.5 * tp.s, tp.z);
    dummy.scale.set(tp.s, tp.s * (tp.palm ? 1.5 : 1.0), tp.s);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, (tp.palm ? 7.2 : 5.4) * tp.s, tp.z);
    dummy.scale.set(
      tp.s * (tp.palm ? 1.15 : 1.0),
      tp.s * (tp.palm ? 0.55 : 0.95),
      tp.s * (tp.palm ? 1.15 : 1.0)
    );
    dummy.updateMatrix();
    canopyInst.setMatrixAt(idx, dummy.matrix);
    cTmp.setHSL(0.28 + (rand() - 0.5) * 0.06, 0.46, 0.34 + rand() * 0.12);
    canopyInst.setColorAt(idx, cTmp);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  scene.add(trunkInst, canopyInst);

  // Beach night party lights (glow vividly at night!)
  [-28, 0, 28].forEach((bx, idx) => {
    const col = idx === 0 ? 0xf59e0b : idx === 1 ? 0xec4899 : 0x38bdf8;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 5.5, 6),
      poleMat
    );
    pole.position.set(bx, 2.75, BEACH_Z + 18);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshBasicMaterial({ color: col })
    );
    orb.position.set(bx, 5.7, BEACH_Z + 18);
    const pl = new THREE.PointLight(col, 0, 38);
    pl.position.set(bx, 5.8, BEACH_Z + 18);
    beachPartyLights.push(pl);
    scene.add(pole, orb, pl);
  });

  // Ground location markers (subtle glowing rings for interactive spots)
  CITY_LOCATIONS.forEach((loc) => {
    const ringGeo = new THREE.RingGeometry(loc.radius * 0.38, loc.radius * 0.48, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: loc.color,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(loc.x, 0.18, loc.z);
    scene.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 6.5, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: loc.color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beacon.position.set(loc.x, 3.3, loc.z);
    scene.add(beacon);

    locationMarkers.set(loc.id, { id: loc.id, ring, beacon });
  });

  // Gang Territory ground rings
  GANG_TERRITORIES.forEach((t) => {
    const tRing = new THREE.Mesh(
      new THREE.RingGeometry(t.radius - 2.2, t.radius, 40),
      new THREE.MeshBasicMaterial({
        color: t.color,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    tRing.rotation.x = -Math.PI / 2;
    tRing.position.set(t.x, 0.2, t.z);
    scene.add(tRing);
    territoryRings.set(t.id, tRing);
  });

  // GPS Waypoint 3D Beacon
  const waypointGroup = new THREE.Group();
  const wpPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.8, 120, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  wpPillar.position.y = 60;
  const wpRing = new THREE.Mesh(
    new THREE.RingGeometry(3.2, 4.4, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      depthWrite: false,
      transparent: true,
      opacity: 0.85,
    })
  );
  wpRing.rotation.x = -Math.PI / 2;
  wpRing.position.y = 0.28;
  const wpDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.2, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.6,
    })
  );
  wpDiamond.position.y = 10;
  waypointGroup.add(wpPillar, wpRing, wpDiamond);
  waypointGroup.visible = false;
  scene.add(waypointGroup);

  // 3D Ground GPS Route Chevrons (flat bright arrows laid along the road path)
  const gpsChevrons: THREE.Mesh[] = [];
  const chevShape = new THREE.Shape();
  chevShape.moveTo(0, 1.4);
  chevShape.lineTo(1.25, -0.7);
  chevShape.lineTo(0.5, -0.7);
  chevShape.lineTo(0, 0.25);
  chevShape.lineTo(-0.5, -0.7);
  chevShape.lineTo(-1.25, -0.7);
  chevShape.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevShape);
  chevGeo.rotateX(-Math.PI / 2); // now lies flat in XZ pointing +Z when rotY=0, wait Shape Y maps to -Z
  // Flip so arrow points strictly along +Z at rotation.y = 0
  chevGeo.rotateY(Math.PI);
  for (let i = 0; i < 6; i++) {
    const chevMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const chev = new THREE.Mesh(chevGeo, chevMat);
    chev.position.y = 0.26;
    chev.visible = false;
    scene.add(chev);
    gpsChevrons.push(chev);
  }

  // Overhead floating 3D direction arrow right above player/car
  const gpsOverheadArrow = new THREE.Group();
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.7), arrowMat);
  arrowShaft.position.set(0, 0, -0.2);
  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.72, 4), arrowMat);
  arrowHead.rotation.x = Math.PI / 2;
  arrowHead.position.set(0, 0, 0.42);
  gpsOverheadArrow.add(arrowShaft, arrowHead);
  gpsOverheadArrow.visible = false;
  scene.add(gpsOverheadArrow);

  // Also ensure world boundary clamps nicely
  void WORLD_HALF;

  return {
    colliders,
    trafficSignals,
    lampBulbs,
    oceanMesh,
    beachPartyLights,
    waypointGroup,
    locationMarkers,
    territoryRings,
    showroomDecorGroups,
    showroomStatusMat,
    showroomManagerRig,
    garageMechanicRig,
    fixerRig,
    garageMechanicStatusMat,
    gpsChevrons,
    gpsOverheadArrow,
    showroomCarDisplayGroup,
  };
}
