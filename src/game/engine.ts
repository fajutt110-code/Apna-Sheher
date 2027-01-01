import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  CharacterModelKey,
  CharacterModelLibrary,
  HERO_MODEL_KEY,
  MeleeKind,
  NPC_MODEL_KEYS,
  updateGlbCharacterMotion,
} from './characterModels';
import {
  AMMO_BOX_PRICE,
  AMMO_BOX_ROUNDS,
  ARMORS,
  BEACH_Z,
  CITY_LOCATIONS,
  computeRoadRoute,
  createDailyMissions,
  CRIME_TIMER_SECONDS,
  FOOD_ITEMS,
  GANG_TERRITORIES,
  GARAGE_MECHANIC_HOURLY_RATE,
  GARAGE_UPGRADES,
  getBaseMaxHpForLevel,
  getLevelTitle,
  getXpForNextLevel,
  getZoneName,
  HAIRS,
  HOMES,
  HOSPITAL_HEAL_COST,
  NEW_CAR_LISTINGS,
  OUTFITS,
  PETROL_PRICE_PER_LITER,
  CUSTOMER_NAMES,
  RISKY_CHORI_ITEMS,
  RISKY_KILL_TARGETS,
  RISKY_MISSION_FINE,
  RISKY_POLICE_SECONDS,
  RISKY_SMUGGLE_ITEMS,
  ROAD_COORDS_X,
  ROAD_COORDS_Z,
  SEA_Z,
  SHOWROOM_DECOR_ITEMS,
  SHOWROOM_MANAGER_HOURLY_RATE,
  SHOWROOM_UNLOCK_PRICE,
  SHOWROOM_UPGRADES,
  USED_CAR_LISTINGS,
  VEHICLES,
  WEAPONS,
  WORLD_HALF,
} from './data';
import {
  applyCharacterAppearance,
  CharacterRig,
  createCharacterRig,
  createVehicleMesh,
  VehicleMeshBundle,
} from './models';
import { clearSave, createInitialSave, loadSave, writeSave } from './save';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ActiveJob,
  ArmorId,
  ControlInput,
  DailyMission,
  GameSaveData,
  HudSnapshot,
  JobId,
  MinimapEntity,
  NearbyPrompt,
  SavedVehicle,
  ShowroomCar,
  ShowroomOffer,
  VehicleType,
  WeaponId,
  WeatherType,
} from './types';
import { buildCityWorld, CityWorld } from './world';

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _tmpColor2 = new THREE.Color();

interface LiveVehicle {
  data: SavedVehicle;
  mesh: VehicleMeshBundle;
  speed: number;
  steer: number;
}

interface TrafficCar {
  type: VehicleType;
  color: number;
  mesh: VehicleMeshBundle;
  axis: 'x' | 'z';
  coord: number; // fixed lane coordinate on perpendicular axis
  pos: number;
  dir: 1 | -1;
  speed: number;
  maxSpeed: number;
  hp: number;
  angryTimer: number;
}

interface PedActor {
  rig: CharacterRig;
  x: number;
  z: number;
  rotY: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  speed: number;
  walkPhase: number;
  saluteTimer: number;
  fleeTimer: number;
  hp: number;
  hostile: boolean;
  attackCd: number;
  role: 'ped' | 'enemy' | 'police' | 'ally' | 'thief';
  territoryId?: string;
  riskyTarget?: boolean;
  targetMarker?: THREE.Group;
  modelKey?: CharacterModelKey;
  heightMul?: number;
  stationary?: boolean;
  meleeAnim?: number;
  hitFlash?: number;
}

interface PoliceCar {
  mesh: VehicleMeshBundle;
  x: number;
  z: number;
  rotY: number;
  speed: number;
  hp: number;
}

interface BulletTracer {
  line: THREE.Line;
  life: number;
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private world!: CityWorld;
  private sound = new SoundEngine();

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private playerRig!: CharacterRig;
  private charModels!: CharacterModelLibrary;

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudAccum = 0;
  private saveAccum = 0;
  private elapsed = 0;

  private save: GameSaveData;
  private mode: HudSnapshot['mode'] = 'title';
  private liveVehicles: LiveVehicle[] = [];
  private trafficCars: TrafficCar[] = [];
  private actors: PedActor[] = [];
  private policeCars: PoliceCar[] = [];
  private tracers: BulletTracer[] = [];

  private activeVehicle: LiveVehicle | null = null;
  private pushingVehicle: LiveVehicle | null = null;
  private walkPhase = 0;
  private camYaw = Math.PI; // behind player
  private attackCooldown = 0;
  private meleeAnim = 0;
  private meleeDuration = 0.30;
  private meleeKind: MeleeKind = 'punch_r';
  private meleeCombo = 0;
  private meleeHitPending = false;
  private meleeHitWeapon: WeaponId = 'fists';
  private hitFlash = 0;
  private hitInvulnTimer = 0;
  private crashCooldown = 0;
  private timeSinceLastHit = 10;
  private lowNeedWarnCd = 0;
  private playerY = 0;
  private playerVy = 0;
  private isCrouching = false;
  private isAiming = false;
  private reloadTimer = 0;
  private reloadWeaponId: WeaponId | null = null;
  private savedWeaponBeforeDrive: WeaponId | null = null;
  private hungerDecayAccum = 0;
  private sleepDecayAccum = 0;
  private policeSpawnTimer = 0;
  private phoneEventTimer = 135; // Minimum 2+ real-life minutes before first call
  private toast: string | null = null;
  private toastTone: HudSnapshot['toastTone'] = 'info';
  private toastTimer = 0;
  private incomingCall: HudSnapshot['incomingCall'] = null;
  private lastHospitalBill = 0;
  private lastHospitalSafe = false;
  private lastCashLost = 0;
  private isMobileTouch = false;
  private camFocus = new THREE.Vector3();
  private camFocusInit = false;
  private bikeLean = 0;
  private signalStates: boolean[] = [];
  private weather: WeatherType = 'sunny';
  private weatherTimer = 110;
  private rainLines: THREE.LineSegments | null = null;
  private rainBasePos: Float32Array | null = null;
  private showroomOffers: ShowroomOffer[] = [];
  private showroomOfferTimer = 12;
  private showroomManagerWorkTimer = 7;
  private garageMechanicWorkTimer = 4;
  private summonRideCooldown = 0;
  private showroomDisplaySig = '';

  public input: ControlInput = {
    moveX: 0,
    moveY: 0,
    steerLeft: false,
    steerRight: false,
    reverse: false,
    sprint: false,
    action: false,
    fire: false,
    brake: false,
    horn: false,
    jump: false,
    camDeltaX: 0,
  };

  private keys = new Set<string>();
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.save = loadSave() ?? createInitialSave();
    this.sound.setMuted(this.save.muted);
    this.isMobileTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    this.initScene();
    this.bindEvents();
    this.lastTime = performance.now();
    this.emitHud();
    this.tick();
  }

  public hasExistingSave(): boolean {
    return loadSave() !== null;
  }

  private detectSoftwareGl(): boolean {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initScene() {
    this.isSoftwareGl = this.detectSoftwareGl();
    const lowPower = this.isSoftwareGl || this.isMobileTouch;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !lowPower,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : this.isMobileTouch ? Math.min(dpr, 1.25) : Math.min(dpr, 1.75)
    );
    // Mobile phones use crisp per-entity contact shadows instead of costly per-frame PCF shadow maps
    this.renderer.shadowMap.enabled = !lowPower;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88b4d8);
    this.scene.fog = new THREE.Fog(
      0x9bc0de,
      this.isMobileTouch ? 85 : 105,
      this.isMobileTouch ? 340 : 440
    );

    // Studio environment reflections (PMREM RoomEnvironment)
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(
        new RoomEnvironment(),
        0.04
      ).texture;
      pmrem.dispose();
    } catch {
      // safe fallback
    }

    this.camera = new THREE.PerspectiveCamera(
      60,
      w / h,
      0.5,
      this.isMobileTouch ? 380 : 520
    );

    // Lighting rig: warm directional sun + cool hemisphere sky/ground
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x5c4b37, this.isMobileTouch ? 0.9 : 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, this.isMobileTouch ? 1.45 : 1.55);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = !lowPower;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const maxAniso = this.isMobileTouch
      ? 2
      : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    this.world = buildCityWorld(this.scene, this.textures);

    // Build player character
    this.playerRig = createCharacterRig({
      contactShadowTex: this.textures.contactShadow,
    });
    this.syncPlayerAppearance();
    this.playerRig.group.position.set(this.save.playerX, 0, this.save.playerZ);
    this.playerRig.group.rotation.y = this.save.playerRotY;
    this.scene.add(this.playerRig.group);
    this.camYaw = this.save.playerRotY + Math.PI;
    this.camFocus.set(this.save.playerX, 1.75, this.save.playerZ);
    this.camFocusInit = true;

    // Spawn saved vehicles
    this.rebuildVehicles();
    // Spawn ambient traffic
    this.spawnTraffic();
    // Spawn pedestrians & landmark citizens with all 12 uploaded NPC models
    this.spawnInitialActors();

    // Load realistic GLB character models asynchronously (hero first, then 12 NPCs)
    this.charModels = new CharacterModelLibrary({
      isMobileTouch: this.isMobileTouch,
      isSoftwareGl: this.isSoftwareGl,
      maxAniso,
    });
    void this.charModels.preloadAll((key) => this.onCharacterModelLoaded(key));

    this.syncTerritoryColors();
    this.updateWaypointVisual();
    this.initRainParticles();
    this.syncShowroomVisuals();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
  }

  private getPlayerX(): number {
    return this.activeVehicle ? this.activeVehicle.mesh.group.position.x : this.playerRig.group.position.x;
  }

  private getPlayerZ(): number {
    return this.activeVehicle ? this.activeVehicle.mesh.group.position.z : this.playerRig.group.position.z;
  }

  private getPlayerRotY(): number {
    return this.activeVehicle ? this.activeVehicle.data.rotY : this.playerRig.group.rotation.y;
  }

  private applyBikeRiderPose(shootingPistol: boolean) {
    if (this.playerRig.hasGlb && this.playerRig.glbBones) {
      updateGlbCharacterMotion(this.playerRig, {
        speedNorm: 0,
        walkPhase: 0,
        elapsed: this.elapsed,
        seated: true,
        aiming: shootingPistol,
      });
      return;
    }
    // Seated straddling saddle with bent knees and hands gripping handlebars
    this.playerRig.leftLeg.rotation.set(-1.12, 0, -0.34);
    this.playerRig.rightLeg.rotation.set(-1.12, 0, 0.34);
    this.playerRig.leftShin.rotation.set(1.22, 0, 0);
    this.playerRig.rightShin.rotation.set(1.22, 0, 0);
    this.playerRig.leftArm.rotation.set(-1.14, 0, 0.14);
    this.playerRig.rightArm.rotation.set(shootingPistol ? -1.48 : -1.14, 0, shootingPistol ? 0 : -0.14);
  }

  private attachPlayerToBike(lv: LiveVehicle) {
    lv.mesh.group.add(this.playerRig.group);
    this.playerRig.group.visible = true;
    if (this.playerRig.hasGlb) {
      this.playerRig.group.position.set(0, 0.18, -0.26);
      this.playerRig.group.rotation.set(0, 0, 0);
      this.playerRig.glbRoot.position.set(0, 0, 0);
      this.playerRig.glbRoot.rotation.set(0, 0, 0);
      this.playerRig.glbRoot.scale.setScalar(this.playerRig.glbBaseScale);
    } else {
      this.playerRig.group.position.set(0, 0.04, -0.24);
      this.playerRig.group.rotation.set(0.16, 0, 0);
    }
    this.playerRig.group.scale.set(1, 1, 1);
    if (this.playerRig.contactShadow) {
      this.playerRig.contactShadow.visible = false;
    }
    this.bikeLean = 0;
    this.applyBikeRiderPose(false);
  }

  private detachPlayerFromVehicle(wx?: number, wz?: number, rotY?: number) {
    const px = wx ?? this.getPlayerX();
    const pz = wz ?? this.getPlayerZ();
    const ry = rotY ?? this.getPlayerRotY();
    if (this.activeVehicle) {
      this.activeVehicle.mesh.group.rotation.z = 0;
    }
    if (this.playerRig.group.parent !== this.scene) {
      this.scene.add(this.playerRig.group);
    }
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(px, 0, pz);
    this.playerRig.group.rotation.set(0, ry, 0);
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.glbRoot.position.set(0, 0, 0);
    this.playerRig.glbRoot.rotation.set(0, 0, 0);
    this.playerRig.glbRoot.scale.setScalar(this.playerRig.glbBaseScale);
    if (this.playerRig.glbBones) {
      const b = this.playerRig.glbBones;
      const relaxZ = this.playerRig.glbArmRelaxZ ?? 0;
      const legRelaxZ = this.playerRig.glbLegRelaxZ ?? 0;
      b.root.position.y = b.restRootY;
      b.root.rotation.set(0, 0, 0);
      b.spine.rotation.set(0, 0, 0);
      b.head.rotation.set(0, 0, 0);
      b.leftUpperLeg.rotation.set(0, 0, -legRelaxZ);
      b.rightUpperLeg.rotation.set(0, 0, legRelaxZ);
      b.leftLowerLeg.rotation.set(0, 0, 0);
      b.rightLowerLeg.rotation.set(0, 0, 0);
      b.leftArm.rotation.set(0, 0, -relaxZ);
      b.rightArm.rotation.set(0, 0, relaxZ);
      if (b.leftForearm) b.leftForearm.rotation.set(-0.1, 0, 0);
      if (b.rightForearm) b.rightForearm.rotation.set(-0.1, 0, 0);
    }
    this.meleeAnim = 0;
    this.meleeHitPending = false;
    this.playerRig.leftLeg.rotation.set(0, 0, 0);
    this.playerRig.rightLeg.rotation.set(0, 0, 0);
    this.playerRig.leftShin.rotation.set(0, 0, 0);
    this.playerRig.rightShin.rotation.set(0, 0, 0);
    this.playerRig.leftArm.rotation.set(0, 0, 0);
    this.playerRig.rightArm.rotation.set(0, 0, 0);
    if (this.playerRig.contactShadow) {
      this.playerRig.contactShadow.visible = true;
    }
    this.bikeLean = 0;
  }

  private rebuildVehicles() {
    if (this.activeVehicle) {
      this.detachPlayerFromVehicle(this.save.playerX, this.save.playerZ, this.save.playerRotY);
    }
    this.liveVehicles.forEach((lv) => this.scene.remove(lv.mesh.group));
    this.liveVehicles = [];
    this.activeVehicle = null;
    this.pushingVehicle = null;

    this.save.vehicles.forEach((v) => {
      if (v.inGarage) return;
      const mesh = createVehicleMesh(v.type, v.color, this.textures.contactShadow);
      mesh.group.position.set(v.x, 0, v.z);
      mesh.group.rotation.y = v.rotY;
      this.scene.add(mesh.group);
      this.liveVehicles.push({ data: v, mesh, speed: 0, steer: 0 });
    });
  }

  private spawnTraffic() {
    const types: VehicleType[] = ['mehran', 'corolla', 'rickshaw', 'bike', 'thar'];
    const colors = [0xf8fafc, 0x94a3b8, 0xdc2626, 0x2563eb, 0xfacc15, 0x15803d, 0x334155];
    const count = this.isMobileTouch ? 18 : 24;
    for (let i = 0; i < count; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const coordArr = axis === 'x' ? ROAD_COORDS_Z : ROAD_COORDS_X;
      const coord = coordArr[i % coordArr.length] + (dir === 1 ? 3.6 : -3.6);
      const pos = -280 + ((i * 59) % 540);
      const type = types[i % types.length];
      const color = colors[i % colors.length];
      const mesh = createVehicleMesh(type, color, this.textures.contactShadow, false, true);
      const x = axis === 'x' ? pos : coord;
      const z = axis === 'x' ? coord : pos;
      mesh.group.position.set(x, 0, z);
      mesh.group.rotation.y =
        axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI;
      this.scene.add(mesh.group);
      this.trafficCars.push({
        type,
        color,
        mesh,
        axis,
        coord,
        pos,
        dir,
        speed: 10 + (i % 5) * 1.6,
        maxSpeed: 11 + (i % 5) * 2.1,
        hp: 100,
        angryTimer: 0,
      });
    }
  }

  private onCharacterModelLoaded(key: CharacterModelKey) {
    if (this.disposed) return;
    if (key === HERO_MODEL_KEY) {
      if (this.charModels.applyToRig(this.playerRig, HERO_MODEL_KEY, 1.0)) {
        this.syncPlayerAppearance();
        if (this.activeVehicle && this.activeVehicle.data.type === 'bike') {
          this.playerRig.group.position.set(0, 0.18, -0.26);
          this.playerRig.group.rotation.set(0, 0, 0);
          this.applyBikeRiderPose(false);
        }
      }
      return;
    }

    // Dedicated key world staff
    if (key === 'arab_man') {
      this.charModels.applyToRig(this.world.showroomManagerRig, 'arab_man', 1.0);
    } else if (key === 'village_man_2') {
      this.charModels.applyToRig(this.world.garageMechanicRig, 'village_man_2', 1.0);
    } else if (key === 'realistic_man') {
      this.charModels.applyToRig(this.world.fixerRig, 'realistic_man', 1.02);
    }

    // Apply loaded model to all matching pedestrians, landmark citizens, & role actors
    for (const a of this.actors) {
      if (a.modelKey === key) {
        this.charModels.applyToRig(a.rig, key, a.heightMul ?? 1.0);
      }
    }
  }

  private spawnInitialActors() {
    const shirtPalette = [0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899, 0xe5e7eb, 0x6366f1];
    // Lively sidewalk pedestrians using ALL 12 NPC models with natural height variety & duplicates
    const pedCount = this.isMobileTouch ? 32 : 44;
    for (let i = 0; i < pedCount; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const rx = ROAD_COORDS_X[i % ROAD_COORDS_X.length];
      const rz = ROAD_COORDS_Z[i % ROAD_COORDS_Z.length];
      const x = axis === 'x' ? -240 + (i * 41) % 480 : rx + (dir === 1 ? 9.8 : -9.8);
      const z = axis === 'x' ? rz + (dir === 1 ? 9.8 : -9.8) : -240 + (i * 47) % 440;
      const modelKey = NPC_MODEL_KEYS[i % NPC_MODEL_KEYS.length];
      const heightMul = 0.94 + ((i * 17) % 11) * 0.01;
      const rig = createCharacterRig({
        shirtColor: shirtPalette[i % shirtPalette.length],
        pantsColor: 0x1f2937,
        contactShadowTex: this.textures.contactShadow,
      });
      rig.group.position.set(x, 0, z);
      this.scene.add(rig.group);
      this.actors.push({
        rig,
        x,
        z,
        rotY: 0,
        axis,
        dir,
        speed: 2.0 + (i % 4) * 0.38,
        walkPhase: Math.random() * 6,
        saluteTimer: 0,
        fleeTimer: 0,
        hp: 50,
        hostile: false,
        attackCd: 0,
        role: 'ped',
        modelKey,
        heightMul,
      });
    }

    // Dedicated landmark citizens so key city spots always feel lively & realistic
    const landmarkNpcs: Array<{
      x: number;
      z: number;
      rotY: number;
      modelKey: CharacterModelKey;
      heightMul?: number;
    }> = [
      { x: -75, z: 75, rotY: 0, modelKey: 'doctor', heightMul: 1.0 }, // Outside City Hospital
      { x: -18, z: -12, rotY: 0.4, modelKey: 'molvi', heightMul: 1.0 }, // Central Park / Masjid area
      { x: -140, z: 175, rotY: 1.2, modelKey: 'molvi', heightMul: 0.98 }, // Old Market
      { x: 202, z: -4, rotY: -0.6, modelKey: 'city_woman', heightMul: 0.95 }, // Grand City Mall
      { x: 196, z: -4, rotY: 0.9, modelKey: 'female_city', heightMul: 0.94 }, // Grand City Mall
      { x: -10, z: 288, rotY: 3.1, modelKey: 'woman_city', heightMul: 0.95 }, // Sunset Beach
      { x: 14, z: 290, rotY: 2.8, modelKey: 'city_woman', heightMul: 0.96 }, // Sunset Beach
      { x: 12, z: -14, rotY: -1.1, modelKey: 'woman_village', heightMul: 0.94 }, // Central Park
      { x: -172, z: 186, rotY: 0.5, modelKey: 'village_man', heightMul: 1.0 }, // Corner Cafe
      { x: -90, z: 166, rotY: 1.6, modelKey: 'village_man_2', heightMul: 0.99 }, // Central Job Hub
      { x: -194, z: -206, rotY: 0.2, modelKey: 'arab_man', heightMul: 1.01 }, // New Car Market
      { x: 112, z: -112, rotY: 0, modelKey: 'realistic_man', heightMul: 1.0 }, // Used Car Market
      { x: 74, z: 58, rotY: -0.4, modelKey: 'npc', heightMul: 0.98 }, // Central Bank
      { x: 70, z: 188, rotY: 0.3, modelKey: 'a_pose_male', heightMul: 1.0 }, // Burger & Pizza Shop
      { x: 24, z: 18, rotY: -0.8, modelKey: 'village_man', heightMul: 0.99 }, // Taxi Stand
      { x: -64, z: 198, rotY: 0.1, modelKey: 'female_city', heightMul: 0.95 }, // Biryani Hotel
    ];

    landmarkNpcs.forEach((npc) => {
      const rig = createCharacterRig({
        shirtColor: 0x64748b,
        pantsColor: 0x1e293b,
        contactShadowTex: this.textures.contactShadow,
      });
      rig.group.position.set(npc.x, 0, npc.z);
      rig.group.rotation.y = npc.rotY;
      this.scene.add(rig.group);
      this.actors.push({
        rig,
        x: npc.x,
        z: npc.z,
        rotY: npc.rotY,
        axis: 'x',
        dir: 1,
        speed: 0,
        walkPhase: Math.random() * 6,
        saluteTimer: 0,
        fleeTimer: 0,
        hp: 65,
        hostile: false,
        attackCd: 0,
        role: 'ped',
        modelKey: npc.modelKey,
        heightMul: npc.heightMul ?? 1.0,
        stationary: true,
      });
    });

    // Spawn gang enemies in unowned territories
    this.respawnTerritoryEnemies();
  }

  private respawnTerritoryEnemies() {
    // Remove old enemies
    this.actors = this.actors.filter((a) => {
      if (a.role === 'enemy') {
        this.scene.remove(a.rig.group);
        return false;
      }
      return true;
    });
    GANG_TERRITORIES.forEach((t) => {
      if (this.save.ownedTerritories.includes(t.id)) return;
      const bColor = new THREE.Color(t.color).getHex();
      for (let i = 0; i < t.enemyCount; i++) {
        const ang = (i / t.enemyCount) * Math.PI * 2;
        const dist = 10 + (i % 2) * 8;
        const ex = t.x + Math.cos(ang) * dist;
        const ez = t.z + Math.sin(ang) * dist;
        const rig = createCharacterRig({
          shirtColor: 0x18181b,
          jacketColor: bColor,
          hasJacket: true,
          hasShades: true,
          beard: i % 2 === 0,
          bandanaColor: bColor,
          contactShadowTex: this.textures.contactShadow,
        });
        applyCharacterAppearance(
          rig,
          {
            id: 'enemy',
            name: '',
            price: 0,
            shirtColor: 0x18181b,
            jacketColor: bColor,
            pantsColor: 0x111827,
            hasJacket: true,
            hasShades: true,
            description: '',
          },
          HAIRS[1],
          'none',
          i % 2 === 0 ? 'pistol' : 'bat'
        );
        rig.group.position.set(ex, 0, ez);
        this.scene.add(rig.group);
        this.actors.push({
          rig,
          x: ex,
          z: ez,
          rotY: ang,
          axis: 'x',
          dir: 1,
          speed: 3.6,
          walkPhase: 0,
          saluteTimer: 0,
          fleeTimer: 0,
          hp: 75,
          hostile: false,
          attackCd: 1.0,
          role: 'enemy',
          territoryId: t.id,
        });
      }
    });
  }

  private syncTerritoryColors() {
    GANG_TERRITORIES.forEach((t) => {
      const ring = this.world.territoryRings.get(t.id);
      if (!ring) return;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.color.set(this.save.ownedTerritories.includes(t.id) ? '#10b981' : t.color);
    });
  }

  private syncPlayerAppearance() {
    const outfit =
      OUTFITS.find((o) => o.id === this.save.equippedOutfit) ?? OUTFITS[0];
    const hair =
      HAIRS.find((h) => h.id === this.save.equippedHair) ?? HAIRS[0];
    applyCharacterAppearance(
      this.playerRig,
      outfit,
      hair,
      this.save.armor > 0 ? this.save.armorId : 'none',
      this.save.equippedWeapon
    );
  }

  private getActiveTarget(): { x: number; z: number; label: string; color: string } | null {
    if (this.save.waypoint) {
      return {
        x: this.save.waypoint.x,
        z: this.save.waypoint.z,
        label: this.save.waypointLabel ?? 'Waypoint',
        color: this.save.activeJob?.isRisky ? '#ef4444' : '#fbbf24',
      };
    }
    if (this.save.activeJob) {
      return {
        x: this.save.activeJob.targetX,
        z: this.save.activeJob.targetZ,
        label: this.save.activeJob.targetName,
        color: this.save.activeJob.isRisky ? '#ef4444' : '#f97316',
      };
    }
    return null;
  }

  private updateWaypointVisual() {
    const tgt = this.getActiveTarget();
    if (tgt) {
      this.world.waypointGroup.visible = true;
      this.world.waypointGroup.position.set(tgt.x, 0, tgt.z);
    } else {
      this.world.waypointGroup.visible = false;
      this.world.gpsChevrons.forEach((c) => (c.visible = false));
      this.world.gpsOverheadArrow.visible = false;
    }
  }

  private updateGpsGuideVisuals(px: number, pz: number) {
    const tgt = this.getActiveTarget();
    const chevrons = this.world.gpsChevrons;
    const overhead = this.world.gpsOverheadArrow;
    if (!tgt) {
      for (let i = 0; i < chevrons.length; i++) chevrons[i].visible = false;
      overhead.visible = false;
      return;
    }

    const totalDirect = Math.hypot(tgt.x - px, tgt.z - pz);
    if (totalDirect < 7) {
      for (let i = 0; i < chevrons.length; i++) chevrons[i].visible = false;
      overhead.visible = false;
      return;
    }

    const route = computeRoadRoute(px, pz, tgt.x, tgt.z);
    const hexColor = tgt.color === '#ef4444' ? 0xef4444 : tgt.color === '#f97316' ? 0xf97316 : 0xfbbf24;

    // Sample cumulative arc lengths along route
    const cum: number[] = [0];
    for (let i = 1; i < route.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z));
    }
    const maxLen = cum[cum.length - 1];

    const sampleAt = (dist: number) => {
      const clamped = Math.max(0, Math.min(maxLen - 0.1, dist));
      let seg = 0;
      while (seg < cum.length - 2 && cum[seg + 1] < clamped) seg++;
      const segLen = Math.max(0.001, cum[seg + 1] - cum[seg]);
      const t = (clamped - cum[seg]) / segLen;
      const a = route[seg];
      const b = route[seg + 1];
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        yaw: Math.atan2(b.x - a.x, b.z - a.z),
      };
    };

    // Place 6 animated ground chevrons marching forward from player along road path
    const spacing = 8.5;
    const scroll = (this.elapsed * 9.0) % spacing;
    for (let i = 0; i < chevrons.length; i++) {
      const d = 5.5 + i * spacing + scroll;
      const chev = chevrons[i];
      if (d < maxLen - 2) {
        const pt = sampleAt(d);
        chev.position.set(pt.x, 0.28, pt.z);
        chev.rotation.y = pt.yaw;
        (chev.material as THREE.MeshBasicMaterial).color.setHex(hexColor);
        (chev.material as THREE.MeshBasicMaterial).opacity = Math.max(0.32, 0.92 - i * 0.1);
        chev.visible = true;
      } else {
        chev.visible = false;
      }
    }

    // Place floating overhead arrow right above player/car pointing toward next turn
    const ahead = sampleAt(Math.min(12, maxLen));
    overhead.position.set(px, this.activeVehicle ? 3.55 : 3.05 + this.playerY, pz);
    overhead.rotation.y = ahead.yaw;
    overhead.children.forEach((ch) => {
      const m = (ch as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (m) m.color.setHex(hexColor);
    });
    overhead.visible = true;
  }

  public showToast(
    msg: string,
    tone: HudSnapshot['toastTone'] = 'info',
    duration = 3.2
  ) {
    this.toast = msg;
    this.toastTone = tone;
    this.toastTimer = duration;
    this.emitHud();
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    window.addEventListener('resize', this.onViewportChange);
    window.addEventListener('orientationchange', this.onViewportChange);
    document.addEventListener('fullscreenchange', this.onViewportChange);
  }

  private onViewportChange = () => {
    this.handleResize();
    window.setTimeout(() => this.handleResize(), 120);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.sound.unlock();
    const k = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) {
      e.preventDefault();
    }
    this.keys.add(k);
    if (this.mode !== 'playing') return;

    if (k === 'KeyF') {
      this.toggleVehicle();
    } else if (k === 'KeyP') {
      this.togglePushVehicle();
    } else if (k === 'KeyH') {
      this.honkHorn();
    } else if (k === 'KeyQ') {
      this.cycleWeapon();
    } else if (k === 'KeyR') {
      this.reloadWeapon();
    } else if (k === 'KeyC') {
      this.toggleCrouch();
    } else if (k === 'Space' && !this.activeVehicle) {
      this.triggerJump();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBeforeUnload = () => {
    this.persistNow();
  };

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // Public Game Lifecycle API
  public startGame(newGame = false) {
    this.sound.unlock();
    if (newGame) {
      clearSave();
      this.save = createInitialSave();
      this.rebuildVehicles();
      this.respawnTerritoryEnemies();
      this.syncPlayerAppearance();
      this.syncTerritoryColors();
      this.detachPlayerFromVehicle(this.save.playerX, this.save.playerZ, this.save.playerRotY);
      this.camYaw = this.save.playerRotY + Math.PI;
      this.camFocusInit = false;
      this.updateWaypointVisual();
      this.clearPolice();
      this.persistNow();
    }
    if (this.save.inJail) {
      this.mode = 'jail';
    } else {
      this.mode = 'playing';
    }
    this.emitHud();
    this.showToast(
      newGame
        ? 'Apna Sheher mein khush aamdeed! Map se waypoint mark karo.'
        : 'Welcome back! Game loaded.',
      'success'
    );
  }

  public setPaused(paused: boolean) {
    if (this.mode === 'playing' && paused) {
      this.mode = 'paused';
      this.sound.updateEngine(false, 0, false);
      this.persistNow();
    } else if (this.mode === 'paused' && !paused) {
      this.mode = 'playing';
    }
    this.emitHud();
  }

  public toggleMute() {
    const next = !this.save.muted;
    this.save.muted = next;
    this.sound.setMuted(next);
    this.persistNow();
    this.emitHud();
  }

  public persistNow(): boolean {
    this.save.playerX = this.getPlayerX();
    this.save.playerZ = this.getPlayerZ();
    this.save.playerRotY = this.getPlayerRotY();
    return writeSave(this.save);
  }

  public setWaypoint(x: number, z: number, label: string) {
    this.save.waypoint = { x, z };
    this.save.waypointLabel = label;
    this.updateWaypointVisual();
    this.persistNow();
    this.showToast(`GPS Waypoint set: ${label}`, 'info');
    this.emitHud();
  }

  public clearWaypoint() {
    this.save.waypoint = null;
    this.save.waypointLabel = null;
    this.updateWaypointVisual();
    this.persistNow();
    this.emitHud();
  }

  private getMagAmmo(id: WeaponId): number {
    const w = WEAPONS[id];
    if (!w || w.isMelee) return 0;
    const stored = this.save.magAmmo[id];
    if (typeof stored === 'number' && Number.isFinite(stored)) {
      return Math.max(0, Math.min(w.magSize, Math.floor(stored)));
    }
    // Backwards-compat for older saves with reserve ammo
    if (this.save.ammo > 0) {
      const load = Math.min(w.magSize, this.save.ammo);
      this.save.magAmmo[id] = load;
      this.save.ammo -= load;
      return load;
    }
    return 0;
  }

  public reloadWeapon() {
    if (this.mode !== 'playing' || this.reloadTimer > 0) return;
    const wid = this.save.equippedWeapon;
    const w = WEAPONS[wid];
    if (!w || w.isMelee || w.magSize <= 0) return;
    const cur = this.getMagAmmo(wid);
    if (cur >= w.magSize) return;
    if (this.save.ammo <= 0) {
      this.showToast('Reserve goliyan khatam! Gun shop se dabba lo.', 'warn', 2.2);
      return;
    }
    this.reloadTimer = wid === 'rifle' ? 1.2 : wid === 'shotgun' ? 1.05 : 0.78;
    this.reloadWeaponId = wid;
    this.sound.playReload();
    this.showToast(`Reloading ${w.name}...`, 'info', 1.1);
    this.emitHud();
  }

  public toggleAim() {
    if (this.activeVehicle) {
      this.isAiming = false;
      return;
    }
    const w = WEAPONS[this.save.equippedWeapon] ?? WEAPONS.fists;
    if (w.isMelee) {
      this.isAiming = false;
      return;
    }
    this.isAiming = !this.isAiming;
    this.emitHud();
  }

  public toggleCrouch() {
    if (this.activeVehicle) return;
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  public triggerJump() {
    if (this.activeVehicle || this.mode !== 'playing') return;
    if (this.playerY <= 0.02) {
      this.isCrouching = false;
      this.playerVy = 8.4;
      this.sound.playJump();
      this.emitHud();
    }
  }

  public cycleWeapon() {
    const allowed: WeaponId[] = this.activeVehicle
      ? this.save.weaponsCarried.filter((w) => w === 'pistol' || w === 'fists')
      : this.save.weaponsCarried;
    if (allowed.length <= 1) return;
    const idx = allowed.indexOf(this.save.equippedWeapon);
    const next = allowed[(idx + 1) % allowed.length];
    this.equipWeapon(next);
  }

  public equipWeapon(id: WeaponId) {
    if (!this.save.weaponsCarried.includes(id)) return;
    if (this.activeVehicle && id !== 'pistol' && id !== 'fists') {
      this.showToast('Gaari mein sirf Pistol use ho sakti hai!', 'warn', 2.0);
      return;
    }
    this.save.equippedWeapon = id;
    this.reloadTimer = 0;
    this.reloadWeaponId = null;
    if ((WEAPONS[id] ?? WEAPONS.fists).isMelee) {
      this.isAiming = false;
    }
    this.syncPlayerAppearance();
    this.persistNow();
    this.emitHud();
  }

  public honkHorn() {
    if (!this.activeVehicle) return;
    this.sound.playHorn();
    // Scare nearby peds slightly
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    this.actors.forEach((a) => {
      if (a.role === 'ped') {
        const d = Math.hypot(a.x - px, a.z - pz);
        if (d < 12) a.fleeTimer = 2.0;
      }
    });
  }

  private getNearestTrafficCar(maxDist: number): TrafficCar | null {
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    let best: TrafficCar | null = null;
    let bestD = maxDist;
    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];
      const d = Math.hypot(tc.mesh.group.position.x - px, tc.mesh.group.position.z - pz);
      if (d < bestD) {
        bestD = d;
        best = tc;
      }
    }
    return best;
  }

  private convertTrafficCarToLive(tc: TrafficCar): LiveVehicle {
    const idx = this.trafficCars.indexOf(tc);
    if (idx !== -1) this.trafficCars.splice(idx, 1);

    // Keep total live vehicles bounded on Android phones by recycling oldest far unowned street car
    if (this.liveVehicles.length >= 14) {
      const px = this.getPlayerX();
      const pz = this.getPlayerZ();
      let victimIdx = -1;
      let farthest = 0;
      for (let i = 0; i < this.liveVehicles.length; i++) {
        const lv = this.liveVehicles[i];
        if (lv.data.owned || lv === this.activeVehicle) continue;
        const d = Math.hypot(lv.data.x - px, lv.data.z - pz);
        if (d > farthest) {
          farthest = d;
          victimIdx = i;
        }
      }
      if (victimIdx !== -1) {
        const [removed] = this.liveVehicles.splice(victimIdx, 1);
        this.scene.remove(removed.mesh.group);
        this.save.vehicles = this.save.vehicles.filter((v) => v.id !== removed.data.id);
      }
    }

    const def = VEHICLES[tc.type];
    const x = tc.mesh.group.position.x;
    const z = tc.mesh.group.position.z;
    const rotY = tc.mesh.group.rotation.y;
    const saved: SavedVehicle = {
      id: `v_npc_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      type: tc.type,
      color: tc.color,
      x,
      z,
      rotY,
      fuel: Math.round(def.tankLiters * 0.8 * 10) / 10,
      health: def.maxHealth,
      owned: false,
      stolen: true,
    };
    this.save.vehicles.push(saved);
    const live: LiveVehicle = { data: saved, mesh: tc.mesh, speed: 0, steer: 0 };
    this.liveVehicles.push(live);
    return live;
  }

  public summonNearestRide() {
    if (this.activeVehicle) {
      this.showToast('Aap pehle se gaari mein ho!', 'info', 2.0);
      return;
    }
    if (this.summonRideCooldown > 0) {
      this.showToast(`Ride ${Math.ceil(this.summonRideCooldown)}s mein bula sakte ho.`, 'warn', 2.0);
      return;
    }
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    const rot = this.getPlayerRotY();
    const spawnRes = this.resolveCollisions(px + Math.cos(rot) * 3.5, pz - Math.sin(rot) * 3.5, 1.4);

    // Prefer closest owned vehicle (refuel slightly if empty so player isn't stranded)
    let ride: LiveVehicle | null = null;
    let bestD = Infinity;
    for (const lv of this.liveVehicles) {
      if (!lv.data.owned) continue;
      const d = Math.hypot(lv.mesh.group.position.x - px, lv.mesh.group.position.z - pz);
      if (d < bestD) {
        bestD = d;
        ride = lv;
      }
    }

    if (ride) {
      const def = VEHICLES[ride.data.type];
      ride.data.x = spawnRes.x;
      ride.data.z = spawnRes.z;
      ride.data.rotY = rot;
      ride.speed = 0;
      ride.steer = 0;
      ride.data.fuel = Math.max(ride.data.fuel, Math.min(def.tankLiters, 4));
      ride.data.health = Math.max(ride.data.health, def.maxHealth * 0.6);
      ride.mesh.group.position.set(spawnRes.x, 0, spawnRes.z);
      ride.mesh.group.rotation.y = rot;
      this.showToast(`${def.name} paas aa gayi! Enter dabao.`, 'success', 2.6);
    } else {
      const bikeData: SavedVehicle = {
        id: `v_ride_${Date.now()}`,
        type: 'bike',
        color: 0xdc2626,
        x: spawnRes.x,
        z: spawnRes.z,
        rotY: rot,
        fuel: VEHICLES.bike.tankLiters,
        health: VEHICLES.bike.maxHealth,
        owned: true,
        stolen: false,
      };
      this.save.vehicles.push(bikeData);
      const mesh = createVehicleMesh('bike', bikeData.color, this.textures.contactShadow);
      mesh.group.position.set(spawnRes.x, 0, spawnRes.z);
      mesh.group.rotation.y = rot;
      this.scene.add(mesh.group);
      this.liveVehicles.push({ data: bikeData, mesh, speed: 0, steer: 0 });
      this.showToast('City Bike paas aa gayi! Enter dabao.', 'success', 2.6);
    }
    this.summonRideCooldown = 5;
    this.sound.playHorn();
    this.persistNow();
    this.emitHud();
  }

  public toggleVehicle() {
    if (this.activeVehicle) {
      // Exit vehicle safely (collision-resolved)
      const lv = this.activeVehicle;
      lv.speed = 0;
      lv.steer = 0;
      lv.data.x = lv.mesh.group.position.x;
      lv.data.z = lv.mesh.group.position.z;
      lv.data.rotY = lv.mesh.group.rotation.y;
      const sideX = Math.cos(lv.data.rotY) * -2.3;
      const sideZ = -Math.sin(lv.data.rotY) * -2.3;
      const safe = this.resolveCollisions(lv.data.x + sideX, lv.data.z + sideZ, 0.65);
      this.detachPlayerFromVehicle(safe.x, safe.z, lv.data.rotY);
      this.activeVehicle = null;
      this.isAiming = false;
      if (this.savedWeaponBeforeDrive && this.save.weaponsCarried.includes(this.savedWeaponBeforeDrive)) {
        this.save.equippedWeapon = this.savedWeaponBeforeDrive;
      }
      this.savedWeaponBeforeDrive = null;
      this.syncPlayerAppearance();
      this.sound.updateEngine(false, 0, false);
      this.persistNow();
      this.emitHud();
      return;
    }

    // Enter nearest parked/live vehicle OR any NPC street traffic car within 5.2m!
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    let best: LiveVehicle | null = null;
    let bestDist = 5.2;
    for (const lv of this.liveVehicles) {
      const d = Math.hypot(lv.mesh.group.position.x - px, lv.mesh.group.position.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = lv;
      }
    }
    const nearTraffic = this.getNearestTrafficCar(bestDist);
    let tookStreetCar = false;
    if (nearTraffic) {
      best = this.convertTrafficCarToLive(nearTraffic);
      tookStreetCar = true;
    }
    if (!best) return;
    this.pushingVehicle = null;
    this.isCrouching = false;
    this.isAiming = false;
    this.input.sprint = false;
    this.playerY = 0;
    this.playerVy = 0;
    this.activeVehicle = best;
    this.savedWeaponBeforeDrive = this.save.equippedWeapon;
    // Only pistol is allowed inside vehicles / on bikes
    if (this.save.weaponsCarried.includes('pistol')) {
      this.save.equippedWeapon = 'pistol';
    } else {
      this.save.equippedWeapon = 'fists';
    }
    this.syncPlayerAppearance();
    if (best.data.type === 'bike') {
      this.attachPlayerToBike(best);
    } else {
      this.playerRig.group.visible = false;
    }
    if (tookStreetCar) {
      this.addCrimeHeat(8, 'Street car le li! Araam se chalao.');
      this.showToast(`Driving ${VEHICLES[best.data.type].name} (Street Car)`, 'info', 2.2);
    } else {
      if (!best.data.owned && !best.data.stolen) {
        best.data.stolen = true;
        this.addCrimeHeat(8, 'Car borrowed — keep driving safely to avoid alert.');
      }
      this.showToast(`Driving ${VEHICLES[best.data.type].name}`, 'info', 2.0);
    }
    this.emitHud();
  }

  public togglePushVehicle() {
    if (this.activeVehicle) return;
    if (this.pushingVehicle) {
      this.pushingVehicle = null;
      this.showToast('Stopped pushing vehicle.', 'info', 1.6);
      this.emitHud();
      return;
    }
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    let best: LiveVehicle | null = null;
    let bestDist = 4.6;
    for (const lv of this.liveVehicles) {
      const d = Math.hypot(lv.mesh.group.position.x - px, lv.mesh.group.position.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = lv;
      }
    }
    if (best) {
      this.pushingVehicle = best;
      this.showToast(`Pushing ${VEHICLES[best.data.type].name} (Dhakka)...`, 'warn', 2.4);
      this.emitHud();
    }
  }

  // Economy & XP helpers
  private addXp(amount: number) {
    this.save.xp += amount;
    let next = getXpForNextLevel(this.save.level);
    while (this.save.xp >= next && this.save.level < 10) {
      this.save.xp -= next;
      this.save.level += 1;
      this.save.respect += 20;
      const baseHp = getBaseMaxHpForLevel(this.save.level);
      this.save.maxHealth = Math.min(400, Math.max(this.save.maxHealth, baseHp + Math.min(50, this.save.gymBonusHp)));
      this.save.health = this.save.maxHealth;
      this.sound.playCash();
      this.showToast(
        `Level Up! Level ${this.save.level} — ${getLevelTitle(this.save.level)} (Max HP: ${this.save.maxHealth})`,
        'success',
        4.2
      );
      next = getXpForNextLevel(this.save.level);
    }
  }

  private addCrimeHeat(seconds: number, reason?: string) {
    this.save.stats.crimesCommitted += 1;
    this.save.crimeHeatSeconds = Math.min(CRIME_TIMER_SECONDS + 120, this.save.crimeHeatSeconds + seconds);
    // Police only trigger after sustained crime (~90-120 seconds), never instantly!
    const prevStars = this.save.wantedStars;
    if (this.save.crimeHeatSeconds >= 120) {
      this.save.wantedStars = Math.min(
        5,
        Math.max(1, Math.floor((this.save.crimeHeatSeconds - 90) / 25) + 1)
      );
    } else if (this.save.crimeHeatSeconds >= CRIME_TIMER_SECONDS && this.save.wantedStars === 0) {
      this.save.wantedStars = 1;
    }
    if (this.save.wantedStars > prevStars) {
      this.showToast(
        `Police Alert ${this.save.wantedStars} Star! Police peeche aa rahi hai!`,
        'danger',
        3.8
      );
    } else if (reason && this.save.wantedStars === 0) {
      const pct = Math.min(99, Math.round((this.save.crimeHeatSeconds / CRIME_TIMER_SECONDS) * 100));
      this.showToast(`${reason} (Alert ${pct}%)`, 'warn', 2.2);
    }
  }

  private clearPolice() {
    this.policeCars.forEach((p) => this.scene.remove(p.mesh.group));
    this.policeCars = [];
    this.actors = this.actors.filter((a) => {
      if (a.role === 'police') {
        this.scene.remove(a.rig.group);
        return false;
      }
      return true;
    });
    this.save.wantedStars = 0;
    this.save.crimeHeatSeconds = 0;
  }

  // Shop / Home / Bank / Job Actions (called by UI Modals)
  public buyFood(foodId: string): boolean {
    const item = FOOD_ITEMS.find((f) => f.id === foodId);
    if (!item) return false;
    if (this.save.cash < item.price) {
      this.showToast('Itnay paise nahi hain!', 'danger');
      return false;
    }
    this.save.cash -= item.price;
    this.save.hunger = Math.min(100, this.save.hunger + item.hunger);
    this.save.energy = Math.min(100, this.save.energy + item.energy);
    this.save.health = Math.min(this.save.maxHealth, this.save.health + item.health);
    this.sound.playCash();
    this.showToast(`${item.name} khaya! +${item.hunger} Bhook, +${item.health} HP`, 'success');
    this.persistNow();
    this.emitHud();
    return true;
  }

  public buyWeapon(id: WeaponId): boolean {
    const w = WEAPONS[id];
    if (!w) return false;
    if (this.save.weaponsCarried.includes(id) || this.save.weaponsHidden.includes(id)) {
      if (this.save.weaponsCarried.includes(id)) this.equipWeapon(id);
      this.showToast('Yeh hathiyar pehlay se tumhare paas hai.', 'info');
      return true;
    }
    if (this.save.cash < w.price) {
      this.showToast('Cash kam hai! Bank se nikaalo ya kaam karo.', 'danger');
      return false;
    }
    this.save.cash -= w.price;
    this.save.weaponsCarried.push(id);
    // Bought legally from Gun Shop -> NO police chase, remove from stolen list
    this.save.stolenWeapons = this.save.stolenWeapons.filter((sw) => sw !== id);
    if (!w.isMelee && this.save.ammo < 20) this.save.ammo += 20;
    if (!w.isMelee && w.magSize > 0) {
      const load = Math.min(w.magSize, this.save.ammo);
      this.save.magAmmo[id] = load;
      this.save.ammo = Math.max(0, this.save.ammo - load);
    }
    this.save.equippedWeapon = id;
    this.syncPlayerAppearance();
    this.sound.playCash();
    this.showToast(`${w.name} legal khareed liya (Police safe).`, 'success');
    this.persistNow();
    this.emitHud();
    return true;
  }

  public buyAmmoBox(): boolean {
    if (this.save.cash < AMMO_BOX_PRICE) {
      this.showToast(`$${AMMO_BOX_PRICE.toLocaleString()} chahiye ammo box ke liye.`, 'danger');
      return false;
    }
    this.save.cash -= AMMO_BOX_PRICE;
    this.save.ammo += AMMO_BOX_ROUNDS;
    const eq = WEAPONS[this.save.equippedWeapon];
    if (eq && !eq.isMelee && eq.magSize > 0 && (this.save.magAmmo[eq.id] ?? 0) === 0) {
      const load = Math.min(eq.magSize, this.save.ammo);
      this.save.magAmmo[eq.id] = load;
      this.save.ammo -= load;
    }
    this.sound.playCash();
    this.showToast(`+${AMMO_BOX_ROUNDS} goliyan mil gayin!`, 'success');
    this.persistNow();
    this.emitHud();
    return true;
  }

  public buyArmor(id: ArmorId): boolean {
    const def = ARMORS.find((a) => a.id === id);
    if (!def || id === 'none') return false;
    if (this.save.cash < def.price) {
      this.showToast('Armor ke liye cash kam hai!', 'danger');
      return false;
    }
    this.save.cash -= def.price;
    this.save.armorId = id;
    this.save.armor = def.maxArmor;
    this.syncPlayerAppearance();
    this.sound.playCash();
    this.showToast(`${def.name} pehen li! (${def.maxArmor} Armor)`, 'success');
    this.persistNow();
    this.emitHud();
    return true;
  }

  public buyOrEquipOutfit(id: string): boolean {
    const def = OUTFITS.find((o) => o.id === id);
    if (!def) return false;
    if (!this.save.ownedOutfits.includes(id)) {
      if (this.save.cash < def.price) {
        this.showToast('Itna cash nahi hai!', 'danger');
        return false;
      }
      this.save.cash -= def.price;
      this.save.ownedOutfits.push(id);
      this.save.respect += 5;
      this.sound.playCash();
      this.showToast(`${def.name} khareed kar pehen liya!`, 'success');
    } else {
      this.showToast(`${def.name} pehen liya!`, 'info');
    }
    this.save.equippedOutfit = id;
    this.syncPlayerAppearance();
    this.persistNow();
    this.emitHud();
    return true;
  }

  public buyOrEquipHair(id: string): boolean {
    const def = HAIRS.find((h) => h.id === id);
    if (!def) return false;
    if (!this.save.ownedHairs.includes(id)) {
      if (this.save.cash < def.price) {
        this.showToast('Barber bill ke liye cash kam hai!', 'danger');
        return false;
      }
      this.save.cash -= def.price;
      this.save.ownedHairs.push(id);
      this.save.respect += 3;
      this.sound.playCash();
    }
    this.save.equippedHair = id;
    this.syncPlayerAppearance();
    this.showToast(`New hairstyle: ${def.name}`, 'success');
    this.persistNow();
    this.emitHud();
    return true;
  }

  public storeWeaponInAlmari(id: WeaponId) {
    if (id === 'fists') return;
    if (!this.save.weaponsCarried.includes(id)) return;
    this.save.weaponsCarried = this.save.weaponsCarried.filter((w) => w !== id);
    if (!this.save.weaponsHidden.includes(id)) this.save.weaponsHidden.push(id);
    if (this.save.equippedWeapon === id) {
      this.save.equippedWeapon = this.save.weaponsCarried[0] ?? 'fists';
      this.syncPlayerAppearance();
    }
    this.showToast(`${WEAPONS[id].name} almari mein chhupa diya (Police safe).`, 'success');
    this.persistNow();
    this.emitHud();
  }

  public takeWeaponFromAlmari(id: WeaponId) {
    if (!this.save.weaponsHidden.includes(id)) return;
    this.save.weaponsHidden = this.save.weaponsHidden.filter((w) => w !== id);
    if (!this.save.weaponsCarried.includes(id)) this.save.weaponsCarried.push(id);
    this.save.equippedWeapon = id;
    this.syncPlayerAppearance();
    this.showToast(`${WEAPONS[id].name} nikaal liya.`, 'info');
    this.persistNow();
    this.emitHud();
  }

  public buyHome(homeId: string): boolean {
    const h = HOMES.find((hm) => hm.id === homeId);
    if (!h) return false;
    if (this.save.ownedHomes.includes(homeId)) {
      this.save.activeHomeId = homeId;
      this.showToast(`${h.name} active home set!`, 'info');
      this.persistNow();
      this.emitHud();
      return true;
    }
    const totalAvailable = this.save.cash + this.save.bank;
    if (totalAvailable < h.price) {
      this.showToast(`$${h.price.toLocaleString()} chahiye ${h.name} ke liye.`, 'danger');
      return false;
    }
    let remain = h.price;
    const fromCash = Math.min(this.save.cash, remain);
    this.save.cash -= fromCash;
    remain -= fromCash;
    if (remain > 0) this.save.bank -= remain;
    this.save.ownedHomes.push(homeId);
    this.save.activeHomeId = homeId;
    this.save.respect += h.tier * 20;
    this.addXp(80 * h.tier);
    this.sound.playCash();
    this.showToast(`Mubarak ho! ${h.name} khareed liya!`, 'success', 4.0);
    this.persistNow();
    this.emitHud();
    return true;
  }

  public sleepAtHome() {
    this.save.sleep = 100;
    this.save.energy = 100;
    this.save.health = this.save.maxHealth;
    this.save.hunger = Math.max(20, this.save.hunger - 8);
    // Advance to next morning
    this.save.day += 1;
    this.save.stats.daysSurvived += 1;
    this.save.timeMinutes = 7 * 60 + 30;
    // Daily mission reset & optional passive income
    let passive = 0;
    this.save.ownedTerritories.forEach((tid) => {
      const t = GANG_TERRITORIES.find((gt) => gt.id === tid);
      if (t) passive += t.dailyIncome;
    });
    if (passive > 0) {
      this.save.bank += passive;
      this.save.stats.totalEarned += passive;
    }
    this.save.wantedStars = Math.max(0, this.save.wantedStars - 1);
    this.save.dailyMissions = createDailyMissions();
    this.showToast(
      'Achi neend aa gayi! Health, Energy full aur naye Daily Missions aa gaye.',
      'success',
      3.8
    );
    this.persistNow();
    this.emitHud();
  }

  public watchTvAtHome() {
    this.save.energy = Math.min(100, this.save.energy + 35);
    this.save.sleep = Math.min(100, this.save.sleep + 10);
    this.showToast('TV dekh kar relax kiya! +Energy', 'info');
    this.persistNow();
    this.emitHud();
  }

  public bankTransfer(kind: 'deposit' | 'withdraw' | 'safe_in' | 'safe_out', amount: number) {
    const amt = Math.max(0, Math.floor(amount));
    if (amt <= 0) return;
    if (kind === 'deposit') {
      if (this.save.cash < amt) {
        this.showToast('Haath mein itna cash nahi hai.', 'danger');
        return;
      }
      this.save.cash -= amt;
      this.save.bank += amt;
      this.showToast(`$${amt.toLocaleString()} Bank mein jama! (Safe)`, 'success');
    } else if (kind === 'withdraw') {
      if (this.save.bank < amt) {
        this.showToast('Bank mein itne paise nahi hain.', 'danger');
        return;
      }
      this.save.bank -= amt;
      this.save.cash += amt;
      this.showToast(`$${amt.toLocaleString()} ATM/Bank se nikaale.`, 'info');
    } else if (kind === 'safe_in') {
      if (this.save.cash < amt) {
        this.showToast('Haath mein itna cash nahi hai.', 'danger');
        return;
      }
      this.save.cash -= amt;
      this.save.safeCash += amt;
      this.showToast(`$${amt.toLocaleString()} ghar ke Safe mein rakh diye.`, 'success');
    } else if (kind === 'safe_out') {
      if (this.save.safeCash < amt) {
        this.showToast('Safe mein itne paise nahi hain.', 'danger');
        return;
      }
      this.save.safeCash -= amt;
      this.save.cash += amt;
      this.showToast(`$${amt.toLocaleString()} Safe se nikaal liye.`, 'info');
    }
    this.sound.playCash();
    this.persistNow();
    this.emitHud();
  }

  public healAtHospital(): boolean {
    if (this.save.health >= this.save.maxHealth) {
      this.showToast('Health pehlay se full hai.', 'info');
      return false;
    }
    if (this.save.cash >= HOSPITAL_HEAL_COST) {
      this.save.cash -= HOSPITAL_HEAL_COST;
    } else if (this.save.safeCash >= HOSPITAL_HEAL_COST) {
      this.save.safeCash -= HOSPITAL_HEAL_COST;
    } else {
      this.showToast(`Hospital bill $${HOSPITAL_HEAL_COST} ke liye paise kam hain!`, 'danger');
      return false;
    }
    this.save.health = this.save.maxHealth;
    this.sound.playCash();
    this.showToast('Hospital treatment done! Health 100% full.', 'success');
    this.persistNow();
    this.emitHud();
    return true;
  }

  public trainAtGym() {
    if (this.save.energy < 22) {
      this.showToast('Energy kam hai! Chaye ya khana khao pehlay.', 'warn');
      return;
    }
    this.save.energy -= 22;
    this.save.hunger = Math.max(0, this.save.hunger - 8);
    this.save.gymBonusHp = Math.min(50, this.save.gymBonusHp + 10);
    const baseHp = getBaseMaxHpForLevel(this.save.level);
    this.save.maxHealth = Math.min(400, Math.max(this.save.maxHealth, baseHp + this.save.gymBonusHp));
    this.save.health = Math.min(this.save.maxHealth, this.save.health + 25);
    this.addXp(35);
    this.sound.playMelee();
    this.showToast(`Gym complete! Max Health: ${this.save.maxHealth} HP`, 'success');
    this.persistNow();
    this.emitHud();
  }

  public refuelNearestVehicle(liters: number) {
    const target = this.getNearestVehicle(18);
    if (!target) {
      this.showToast('Koi bike ya gaari pump ke qareeb nahi hai.', 'warn');
      return;
    }
    const def = VEHICLES[target.data.type];
    const space = def.tankLiters - target.data.fuel;
    if (space <= 0.1) {
      this.showToast('Tank pehlay se full hai.', 'info');
      return;
    }
    const actualL = Math.min(space, liters);
    const cost = Math.round(actualL * PETROL_PRICE_PER_LITER);
    if (this.save.cash < cost) {
      this.showToast(`$${cost.toLocaleString()} chahiye fuel ke liye.`, 'danger');
      return;
    }
    this.save.cash -= cost;
    target.data.fuel = Math.min(def.tankLiters, target.data.fuel + actualL);
    this.sound.playCash();
    this.showToast(
      `${def.name}: +${actualL.toFixed(1)}L fuel ($${cost.toLocaleString()})`,
      'success'
    );
    this.persistNow();
    this.emitHud();
  }

  public repairNearestVehicle() {
    const target = this.getNearestVehicle(18);
    if (!target) {
      this.showToast('Koi gaari workshop ke qareeb nahi hai.', 'warn');
      return;
    }
    const def = VEHICLES[target.data.type];
    const dmg = def.maxHealth - target.data.health;
    if (dmg <= 2) {
      this.showToast('Gaari bilkul theek hai.', 'info');
      return;
    }
    const cost = Math.max(40, Math.round(dmg * 0.8));
    if (this.save.cash < cost) {
      this.showToast(`Repair cost $${cost.toLocaleString()} hai.`, 'danger');
      return;
    }
    this.save.cash -= cost;
    target.data.health = def.maxHealth;
    this.sound.playCash();
    this.showToast(`${def.name} bilkul nayi jaisi ho gayi!`, 'success');
    this.persistNow();
    this.emitHud();
  }

  private spendCashOrBank(amount: number): boolean {
    const total = this.save.cash + this.save.bank;
    if (total < amount) return false;
    let rem = amount;
    const fc = Math.min(this.save.cash, rem);
    this.save.cash -= fc;
    rem -= fc;
    if (rem > 0) this.save.bank -= rem;
    return true;
  }

  private advanceMission(kind: DailyMission['kind'], amount = 1) {
    let notified = false;
    this.save.dailyMissions.forEach((m) => {
      if (m.kind === kind && !m.claimed && m.progress < m.target) {
        m.progress = Math.min(m.target, m.progress + amount);
        if (m.progress >= m.target && !notified) {
          notified = true;
          this.showToast(`Mission Ready: ${m.title}! Phone se $${m.reward} claim karo.`, 'success', 3.8);
        }
      }
    });
  }

  public claimDailyMission(id: string) {
    const m = this.save.dailyMissions.find((x) => x.id === id);
    if (!m || m.claimed || m.progress < m.target) return;
    m.claimed = true;
    this.save.cash += m.reward;
    this.save.stats.totalEarned += m.reward;
    this.addXp(55);
    this.sound.playCash();
    this.showToast(`Mission Reward! +$${m.reward.toLocaleString()}`, 'success', 3.2);
    this.persistNow();
    this.emitHud();
  }

  // Car Showroom Business + Built-in Repair Garage
  public unlockShowroom(): boolean {
    if (this.save.showroomOwned) return true;
    if (!this.spendCashOrBank(SHOWROOM_UNLOCK_PRICE)) {
      this.showToast(`Showroom kholne ke liye $${SHOWROOM_UNLOCK_PRICE.toLocaleString()} chahiye!`, 'danger');
      return false;
    }
    this.save.showroomOwned = true;
    this.save.showroomLevel = 1;
    this.save.showroomGarageLevel = 1;
    this.save.showroomOpen = true;
    this.syncShowroomVisuals();
    this.addXp(100);
    this.sound.playCash();
    this.showToast('Mubarak! Apna Car Showroom & Garage unlock ho gaya!', 'success', 4.0);
    this.persistNow();
    this.emitHud();
    return true;
  }

  public upgradeShowroom(): boolean {
    if (!this.save.showroomOwned) return this.unlockShowroom();
    const next = SHOWROOM_UPGRADES.find((u) => u.level === this.save.showroomLevel + 1);
    if (!next) {
      this.showToast('Showroom already max level par hai!', 'info');
      return false;
    }
    if (!this.spendCashOrBank(next.cost)) {
      this.showToast(`Upgrade ke liye $${next.cost.toLocaleString()} chahiye.`, 'danger');
      return false;
    }
    this.save.showroomLevel = next.level;
    this.syncShowroomVisuals();
    this.addXp(90);
    this.sound.playCash();
    this.showToast(`Showroom Lv ${next.level}! ${next.label}`, 'success', 3.6);
    this.persistNow();
    this.emitHud();
    return true;
  }

  public upgradeShowroomGarage(): boolean {
    if (!this.save.showroomOwned) {
      this.showToast('Pehle Car Showroom ($1,000) unlock karo!', 'warn');
      return false;
    }
    const next = GARAGE_UPGRADES.find((u) => u.level === this.save.showroomGarageLevel + 1);
    if (!next) {
      this.showToast('Garage already max level par hai!', 'info');
      return false;
    }
    if (!this.spendCashOrBank(next.cost)) {
      this.showToast(`Garage upgrade ke liye $${next.cost.toLocaleString()} chahiye.`, 'danger');
      return false;
    }
    this.save.showroomGarageLevel = next.level;
    this.addXp(65);
    this.sound.playCash();
    this.showToast(`Garage Lv ${next.level}! ${next.label}`, 'success', 3.6);
    this.persistNow();
    this.emitHud();
    return true;
  }

  public buyMarketCar(type: VehicleType, condition: 'new' | 'used'): boolean {
    if (!this.save.showroomOwned) {
      this.showToast('Pehle My Car Showroom ($1,000) unlock karo!', 'warn');
      return false;
    }
    const up = SHOWROOM_UPGRADES.find((u) => u.level === this.save.showroomLevel) ?? SHOWROOM_UPGRADES[0];
    if (this.save.showroomCars.length >= up.maxSlots) {
      this.showToast(`Showroom full hai (${up.maxSlots}/${up.maxSlots})! Pehle car becho ya upgrade karo.`, 'warn');
      return false;
    }
    const list = condition === 'new' ? NEW_CAR_LISTINGS : USED_CAR_LISTINGS;
    const listing = list.find((x) => x.type === type);
    if (!listing) return false;
    if (!this.spendCashOrBank(listing.price)) {
      this.showToast(`$${listing.price.toLocaleString()} chahiye is car ke liye.`, 'danger');
      return false;
    }
    const garageUp =
      GARAGE_UPGRADES.find((u) => u.level === this.save.showroomGarageLevel) ?? GARAGE_UPGRADES[0];
    const discount = 1 - garageUp.discountPct / 100;
    const repairCost = condition === 'used' ? Math.round(listing.repairCost * discount) : 0;
    const salePrice = Math.round(listing.baseSalePrice * (1 + up.saleBonusPct / 100));

    const entry: ShowroomCar = {
      id: `sc_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      type,
      condition,
      buyPrice: listing.price,
      repairCost,
      needsRepair: condition === 'used',
      salePrice,
    };
    this.save.showroomCars.push(entry);
    this.syncShowroomVisuals();
    this.sound.playCash();
    if (condition === 'used') {
      this.setWaypoint(-76, 122, 'Showroom Repair Garage');
      this.showToast(
        `Used ${VEHICLES[type].name} khareed li! Garage le ja kar repair karo phir 2x sale ($${salePrice})!`,
        'success',
        4.2
      );
    } else {
      this.setWaypoint(-105, 122, 'My Car Showroom');
      this.showToast(
        `New ${VEHICLES[type].name} showroom bhej di! Sale price: $${salePrice.toLocaleString()}.`,
        'success',
        3.8
      );
    }
    this.persistNow();
    this.emitHud();
    return true;
  }

  public repairShowroomCar(carId: string): boolean {
    const car = this.save.showroomCars.find((c) => c.id === carId);
    if (!car || !car.needsRepair) return false;
    if (!this.spendCashOrBank(car.repairCost)) {
      this.showToast(`Repair ke liye $${car.repairCost.toLocaleString()} chahiye.`, 'danger');
      return false;
    }
    car.needsRepair = false;
    this.advanceMission('repair', 1);
    this.addXp(30);
    this.syncShowroomVisuals();
    this.sound.playCash();
    this.showToast(
      `${VEHICLES[car.type].name} repair ho gayi! Ab Showroom mein $${car.salePrice.toLocaleString()} par becho!`,
      'success',
      3.8
    );
    this.persistNow();
    this.emitHud();
    return true;
  }

  public sellShowroomCar(carId: string, overridePrice?: number): boolean {
    const idx = this.save.showroomCars.findIndex((c) => c.id === carId);
    if (idx === -1) return false;
    const car = this.save.showroomCars[idx];
    if (car.needsRepair) {
      this.showToast('Pehle is Used Car ko Garage mein repair karwao!', 'warn');
      return false;
    }
    const price = overridePrice ?? car.salePrice;
    this.save.showroomCars.splice(idx, 1);
    this.save.cash += price;
    this.save.stats.totalEarned += price;
    this.save.totalCarsSold += 1;
    this.save.respect += 12;
    this.addXp(50);
    this.advanceMission('sell_car', 1);
    this.showroomOffers = this.showroomOffers.filter((o) => o.carId !== carId);
    this.syncShowroomVisuals();
    this.sound.playCash();
    this.showToast(
      `Sold ${VEHICLES[car.type].name} for $${price.toLocaleString()}!`,
      'success',
      3.6
    );
    this.persistNow();
    this.emitHud();
    return true;
  }

  public getShowroomBonusPct(): number {
    const up = SHOWROOM_UPGRADES.find((u) => u.level === this.save.showroomLevel) ?? SHOWROOM_UPGRADES[0];
    const decorBonus = (this.save.showroomDecorOwned || []).reduce((sum, id) => {
      const d = SHOWROOM_DECOR_ITEMS.find((x) => x.id === id);
      return sum + (d ? d.bonusPct : 0);
    }, 0);
    return up.saleBonusPct + decorBonus;
  }

  public toggleShowroomOpen() {
    if (!this.save.showroomOwned) {
      this.showToast('Pehle My Car Showroom ($1,000) unlock karo!', 'warn');
      return;
    }
    this.save.showroomOpen = !this.save.showroomOpen;
    this.syncShowroomVisuals();
    this.showToast(
      this.save.showroomOpen
        ? 'Showroom OPEN! Customers buy & sell ke liye aa rahe hain.'
        : 'Showroom CLOSED! Offers aur manager kaam band.',
      this.save.showroomOpen ? 'success' : 'info',
      3.2
    );
    this.persistNow();
    this.emitHud();
  }

  public hireShowroomManager(hours: number): boolean {
    if (!this.save.showroomOwned) {
      this.showToast('Pehle My Car Showroom ($1,000) unlock karo!', 'warn');
      return false;
    }
    const cost = hours * SHOWROOM_MANAGER_HOURLY_RATE;
    if (!this.spendCashOrBank(cost)) {
      this.showToast(`Manager hire karne ke liye $${cost} chahiye ($50/real hr).`, 'danger');
      return false;
    }
    const now = Date.now();
    const base = Math.max(now, this.save.showroomManagerEndsAt || 0);
    this.save.showroomManagerEndsAt = base + hours * 3600 * 1000;
    this.save.showroomManagerHoursLeft = (this.save.showroomManagerEndsAt - now) / 3600000;
    this.syncShowroomVisuals();
    this.sound.playCash();
    this.showToast(
      `Manager ${hours} real-life hour ke liye active hai! ($${cost})`,
      'success',
      3.8
    );
    this.persistNow();
    this.emitHud();
    return true;
  }

  public hireGarageMechanic(hours: number): boolean {
    if (!this.save.showroomOwned) {
      this.showToast('Pehle My Car Showroom ($1,000) unlock karo!', 'warn');
      return false;
    }
    const cost = hours * GARAGE_MECHANIC_HOURLY_RATE;
    if (!this.spendCashOrBank(cost)) {
      this.showToast(`Mechanic hire karne ke liye $${cost} chahiye ($${GARAGE_MECHANIC_HOURLY_RATE}/real hr).`, 'danger');
      return false;
    }
    const now = Date.now();
    const base = Math.max(now, this.save.garageMechanicEndsAt || 0);
    this.save.garageMechanicEndsAt = base + hours * 3600 * 1000;
    this.syncShowroomVisuals();
    this.sound.playCash();
    this.showToast(
      `Auto-Mechanic ${hours} real-life hour ke liye ready hai! Repair cost account se katega.`,
      'success',
      4.0
    );
    this.persistNow();
    this.emitHud();
    return true;
  }

  public buyShowroomDecor(decorId: string): boolean {
    if (!this.save.showroomOwned) {
      this.showToast('Pehle My Car Showroom ($1,000) unlock karo!', 'warn');
      return false;
    }
    const item = SHOWROOM_DECOR_ITEMS.find((d) => d.id === decorId);
    if (!item) return false;
    if (this.save.showroomDecorOwned.includes(decorId)) return false;
    if (!this.spendCashOrBank(item.price)) {
      this.showToast(`${item.name} ke liye $${item.price} chahiye.`, 'danger');
      return false;
    }
    this.save.showroomDecorOwned.push(decorId);
    // Boost sale price on all stocked cars!
    const mult = 1 + item.bonusPct / 100;
    this.save.showroomCars.forEach((c) => {
      c.salePrice = Math.round(c.salePrice * mult);
    });
    this.syncShowroomVisuals();
    this.addXp(35);
    this.sound.playCash();
    this.showToast(
      `${item.name} lag gaya! Showroom sale +${item.bonusPct}% barh gayi.`,
      'success',
      3.6
    );
    this.persistNow();
    this.emitHud();
    return true;
  }

  public acceptShowroomOffer(offerId: string, silent = false): boolean {
    const idx = this.showroomOffers.findIndex((o) => o.id === offerId);
    if (idx === -1) return false;
    const offer = this.showroomOffers[idx];

    if (offer.kind === 'buy') {
      if (!offer.carId) return false;
      this.showroomOffers.splice(idx, 1);
      const ok = this.sellShowroomCar(offer.carId, offer.price);
      if (ok && silent) {
        this.showToast(
          `Manager ne ${offer.customerName} ko ${VEHICLES[offer.vehicleType].name} bech di! +$${offer.price}`,
          'success',
          3.8
        );
      }
      return ok;
    }

    // Customer SELLING their used car to our showroom!
    const up = SHOWROOM_UPGRADES.find((u) => u.level === this.save.showroomLevel) ?? SHOWROOM_UPGRADES[0];
    if (this.save.showroomCars.length >= up.maxSlots) {
      if (!silent) {
        this.showToast(`Showroom full hai (${up.maxSlots}/${up.maxSlots})! Pehle car becho.`, 'warn');
      }
      return false;
    }
    if (!this.spendCashOrBank(offer.price)) {
      if (!silent) {
        this.showToast(`Is deal ke liye $${offer.price} chahiye.`, 'danger');
      }
      return false;
    }
    this.showroomOffers.splice(idx, 1);
    const bonusMult = 1 + this.getShowroomBonusPct() / 100;
    const entry: ShowroomCar = {
      id: `sc_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      type: offer.vehicleType,
      condition: 'used',
      buyPrice: offer.price,
      repairCost: offer.repairCost ?? 120,
      needsRepair: true,
      salePrice: Math.round((offer.salePrice ?? offer.price * 2) * bonusMult),
    };
    this.save.showroomCars.push(entry);
    this.syncShowroomVisuals();
    this.sound.playCash();
    this.showToast(
      silent
        ? `Manager ne ${offer.customerName} se used ${VEHICLES[offer.vehicleType].name} le li ($${offer.price})! Garage mein repair karo.`
        : `${offer.customerName} se used ${VEHICLES[offer.vehicleType].name} khareed li ($${offer.price})! Garage mein repair karo.`,
      'success',
      4.0
    );
    this.persistNow();
    this.emitHud();
    return true;
  }

  public declineShowroomOffer(offerId: string) {
    this.showroomOffers = this.showroomOffers.filter((o) => o.id !== offerId);
    this.emitHud();
  }

  public cycleWeather() {
    const order: WeatherType[] = ['sunny', 'rain', 'fog'];
    const nextIdx = (order.indexOf(this.weather) + 1) % order.length;
    this.weather = order[nextIdx];
    this.weatherTimer = 110;
    const label =
      this.weather === 'rain' ? 'Barish (Rain)' : this.weather === 'fog' ? 'Dhund (Fog)' : 'Dhoop (Sunny)';
    this.showToast(`Weather: ${label}`, 'info', 2.4);
    this.emitHud();
  }

  private initRainParticles() {
    const count = this.isMobileTouch ? 180 : 320;
    const pos = new Float32Array(count * 6);
    this.rainBasePos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 38;
      const rz = (Math.random() - 0.5) * 90;
      this.rainBasePos[i * 3] = rx;
      this.rainBasePos[i * 3 + 1] = ry;
      this.rainBasePos[i * 3 + 2] = rz;
      pos[i * 6] = rx;
      pos[i * 6 + 1] = ry;
      pos[i * 6 + 2] = rz;
      pos[i * 6 + 3] = rx - 0.15;
      pos[i * 6 + 4] = ry - 1.5;
      pos[i * 6 + 5] = rz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe3ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private updateWeather(dt: number) {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const r = Math.random();
      this.weather = r < 0.5 ? 'sunny' : r < 0.8 ? 'rain' : 'fog';
      this.weatherTimer = 95 + Math.random() * 45;
    }

    if (this.rainLines && this.rainBasePos) {
      const isRain = this.weather === 'rain';
      this.rainLines.visible = isRain;
      if (isRain) {
        const px = this.getPlayerX();
        const pz = this.getPlayerZ();
        const arr = this.rainLines.geometry.attributes.position.array as Float32Array;
        const count = this.rainBasePos.length / 3;
        const fallSpeed = 30;
        for (let i = 0; i < count; i++) {
          let ry = this.rainBasePos[i * 3 + 1] - fallSpeed * dt;
          if (ry < 0) ry += 38;
          this.rainBasePos[i * 3 + 1] = ry;
          const x = px + this.rainBasePos[i * 3];
          const z = pz + this.rainBasePos[i * 3 + 2];
          arr[i * 6] = x;
          arr[i * 6 + 1] = ry;
          arr[i * 6 + 2] = z;
          arr[i * 6 + 3] = x - 0.18;
          arr[i * 6 + 4] = ry - 1.55;
          arr[i * 6 + 5] = z;
        }
        this.rainLines.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  private syncShowroomVisuals() {
    // Open / Closed orb light
    this.world.showroomStatusMat.color.setHex(
      !this.save.showroomOwned ? 0x71717a : this.save.showroomOpen ? 0x10b981 : 0xef4444
    );

    // Garage Auto-Mechanic orb light
    const mechActive = this.save.showroomOwned && this.save.garageMechanicEndsAt > Date.now();
    this.world.garageMechanicStatusMat.color.setHex(
      !this.save.showroomOwned ? 0x71717a : mechActive ? 0x22c55e : 0xf97316
    );

    // Decorations visibility
    const owned = this.save.showroomDecorOwned || [];
    this.world.showroomDecorGroups.forEach((grp, id) => {
      grp.visible = this.save.showroomOwned && owned.includes(id);
    });

    // Live 3D parked display cars (up to 4 bays right in front of showroom)
    const sig = `${this.save.showroomOwned}|${this.save.showroomCars
      .slice(0, 4)
      .map((c) => `${c.id}:${c.type}:${c.needsRepair ? 1 : 0}`)
      .join(',')}`;
    if (sig === this.showroomDisplaySig) return;
    this.showroomDisplaySig = sig;

    const grp = this.world.showroomCarDisplayGroup;
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
    if (!this.save.showroomOwned) return;

    const bays = [
      { x: -111, z: 117.5 },
      { x: -99, z: 117.5 },
      { x: -111, z: 122.5 },
      { x: -99, z: 122.5 },
    ];
    this.save.showroomCars.slice(0, 4).forEach((car, i) => {
      const col = car.needsRepair ? 0x78716c : VEHICLES[car.type].defaultColor;
      const bundle = createVehicleMesh(car.type, col, this.textures.contactShadow);
      bundle.group.position.set(bays[i].x, 0, bays[i].z);
      bundle.group.rotation.y = 0;
      grp.add(bundle.group);
    });
  }

  private updateShowroom(dt: number) {
    // Keep Risky Missions Fixer breathing naturally regardless of showroom ownership
    if (this.world.fixerRig.hasGlb) {
      updateGlbCharacterMotion(this.world.fixerRig, {
        speedNorm: 0,
        walkPhase: 0,
        elapsed: this.elapsed,
        dt,
      });
    }
    if (!this.save.showroomOwned) {
      if (this.world.showroomManagerRig.hasGlb) {
        updateGlbCharacterMotion(this.world.showroomManagerRig, {
          speedNorm: 0,
          walkPhase: 0,
          elapsed: this.elapsed,
          dt,
        });
      }
      if (this.world.garageMechanicRig.hasGlb) {
        updateGlbCharacterMotion(this.world.garageMechanicRig, {
          speedNorm: 0,
          walkPhase: 0,
          elapsed: this.elapsed,
          dt,
        });
      }
      return;
    }

    const now = Date.now();

    // Manager NPC real-life hourly shift check & work animation
    const mgr = this.world.showroomManagerRig;
    const mgrSecLeft = Math.max(0, (this.save.showroomManagerEndsAt - now) / 1000);
    if (this.save.showroomManagerEndsAt > 0 && mgrSecLeft <= 0) {
      this.save.showroomManagerEndsAt = 0;
      this.save.showroomManagerHoursLeft = 0;
      mgr.rightArm.rotation.x = 0;
      mgr.group.rotation.y = 0;
      this.showToast(
        'Showroom Manager ki 1-hour shift poori ho gayi! Dobara hire karo ($50/hr).',
        'warn',
        4.5
      );
      this.persistNow();
    } else {
      this.save.showroomManagerHoursLeft = mgrSecLeft / 3600;
    }

    const isWorking = this.save.showroomOpen && mgrSecLeft > 0;
    if (mgr.hasGlb) {
      updateGlbCharacterMotion(mgr, {
        speedNorm: 0,
        walkPhase: 0,
        elapsed: this.elapsed,
        dt,
        working: isWorking,
      });
      mgr.group.rotation.y = isWorking ? Math.sin(this.elapsed * 1.4) * 0.25 : 0;
    } else if (isWorking) {
      mgr.rightArm.rotation.x = -0.35 + Math.sin(this.elapsed * 4.5) * 0.28;
      mgr.group.rotation.y = Math.sin(this.elapsed * 1.4) * 0.35;
    } else {
      mgr.rightArm.rotation.x *= Math.max(0, 1 - dt * 5);
      mgr.group.rotation.y *= Math.max(0, 1 - dt * 5);
    }

    // Risky Missions Fixer breathing idle animation
    if (this.world.fixerRig.hasGlb) {
      updateGlbCharacterMotion(this.world.fixerRig, {
        speedNorm: 0,
        walkPhase: 0,
        elapsed: this.elapsed,
        dt,
      });
    }

    // Garage Auto-Mechanic NPC real-life hourly shift & auto-repair work!
    const mech = this.world.garageMechanicRig;
    const mechSecLeft = Math.max(0, (this.save.garageMechanicEndsAt - now) / 1000);
    if (mech.hasGlb) {
      updateGlbCharacterMotion(mech, {
        speedNorm: 0,
        walkPhase: 0,
        elapsed: this.elapsed,
        dt,
        working: mechSecLeft > 0,
      });
    }
    if (this.save.garageMechanicEndsAt > 0 && mechSecLeft <= 0) {
      this.save.garageMechanicEndsAt = 0;
      this.world.garageMechanicStatusMat.color.setHex(0xf97316);
      mech.rightArm.rotation.x = 0;
      mech.group.rotation.y = 0;
      this.showToast(
        `Garage Auto-Mechanic ki shift poori ho gayi! Dobara hire karo ($${GARAGE_MECHANIC_HOURLY_RATE}/hr).`,
        'warn',
        4.2
      );
      this.persistNow();
    } else if (mechSecLeft > 0) {
      this.world.garageMechanicStatusMat.color.setHex(0x22c55e);
      if (!mech.hasGlb) {
        mech.rightArm.rotation.x = -0.45 + Math.sin(this.elapsed * 5.2) * 0.32;
      }
      mech.group.rotation.y = Math.sin(this.elapsed * 1.2) * 0.24;
      this.garageMechanicWorkTimer -= dt;
      if (this.garageMechanicWorkTimer <= 0) {
        this.garageMechanicWorkTimer = 4.5;
        // 1) Auto-repair any used showroom car waiting for repair
        const brokenCar = this.save.showroomCars.find((c) => c.needsRepair);
        if (brokenCar) {
          if (this.spendCashOrBank(brokenCar.repairCost)) {
            brokenCar.needsRepair = false;
            this.advanceMission('repair', 1);
            this.addXp(25);
            this.syncShowroomVisuals();
            this.sound.playReload();
            this.showToast(
              `Auto-Mechanic ne used ${VEHICLES[brokenCar.type].name} repair kar di! -$${brokenCar.repairCost}`,
              'success',
              3.8
            );
            this.persistNow();
          }
        } else {
          // 2) Auto-repair any damaged vehicle parked near the Showroom Repair Garage (-76, 122)
          for (const lv of this.liveVehicles) {
            const dGarage = Math.hypot(lv.mesh.group.position.x + 76, lv.mesh.group.position.z - 122);
            const def = VEHICLES[lv.data.type];
            if (dGarage < 24 && lv.data.health < def.maxHealth * 0.98) {
              const missingRatio = (def.maxHealth - lv.data.health) / def.maxHealth;
              const garageUp =
                GARAGE_UPGRADES.find((u) => u.level === this.save.showroomGarageLevel) ?? GARAGE_UPGRADES[0];
              const cost = Math.max(15, Math.round(missingRatio * 140 * (1 - garageUp.discountPct / 100)));
              if (this.spendCashOrBank(cost)) {
                lv.data.health = def.maxHealth;
                this.sound.playReload();
                this.showToast(
                  `Auto-Mechanic ne ${def.name} full repair kar di! -$${cost}`,
                  'success',
                  3.5
                );
                this.persistNow();
                break;
              }
            }
          }
        }
      }
    } else {
      mech.rightArm.rotation.x *= Math.max(0, 1 - dt * 5);
      mech.group.rotation.y *= Math.max(0, 1 - dt * 5);
    }

    // Expire old offers
    for (let i = this.showroomOffers.length - 1; i >= 0; i--) {
      this.showroomOffers[i].expiresIn -= dt;
      if (this.showroomOffers[i].expiresIn <= 0) {
        this.showroomOffers.splice(i, 1);
      }
    }

    if (!this.save.showroomOpen) return;

    // Spawn customer BUY and SELL offers periodically
    this.showroomOfferTimer -= dt;
    if (this.showroomOfferTimer <= 0 && this.showroomOffers.length < 3) {
      this.showroomOfferTimer = 14 + Math.random() * 8;
      const readyCars = this.save.showroomCars.filter((c) => !c.needsRepair);
      const up = SHOWROOM_UPGRADES.find((u) => u.level === this.save.showroomLevel) ?? SHOWROOM_UPGRADES[0];
      const hasFreeSlot = this.save.showroomCars.length < up.maxSlots;
      const name = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];

      const pickBuy = readyCars.length > 0 && (!hasFreeSlot || Math.random() < 0.55);
      if (pickBuy) {
        const car = readyCars[Math.floor(Math.random() * readyCars.length)];
        const mult = 0.96 + Math.random() * 0.14; // customer offers 96% to 110% of showroom price
        const offerPrice = Math.round(car.salePrice * mult);
        const offer: ShowroomOffer = {
          id: `off_${Date.now()}_${Math.floor(Math.random() * 999)}`,
          kind: 'buy',
          carId: car.id,
          vehicleType: car.type,
          condition: car.condition,
          price: offerPrice,
          customerName: name,
          expiresIn: 85,
        };
        this.showroomOffers.push(offer);
        this.showToast(
          `Showroom Buyer: ${name} wants ${VEHICLES[car.type].name} for $${offerPrice}!`,
          'info',
          3.4
        );
      } else if (hasFreeSlot) {
        const listing =
          USED_CAR_LISTINGS[Math.floor(Math.random() * Math.min(USED_CAR_LISTINGS.length, 4 + (this.save.showroomLevel >= 3 ? 2 : 0)))];
        const sellerPrice = Math.round(listing.price * (0.85 + Math.random() * 0.18));
        const garageUp =
          GARAGE_UPGRADES.find((u) => u.level === this.save.showroomGarageLevel) ?? GARAGE_UPGRADES[0];
        const repairCost = Math.round(listing.repairCost * (1 - garageUp.discountPct / 100));
        const offer: ShowroomOffer = {
          id: `off_${Date.now()}_${Math.floor(Math.random() * 999)}`,
          kind: 'sell',
          vehicleType: listing.type,
          condition: 'used',
          price: sellerPrice,
          repairCost,
          salePrice: listing.baseSalePrice,
          customerName: name,
          expiresIn: 85,
        };
        this.showroomOffers.push(offer);
        this.showToast(
          `Showroom Seller: ${name} apni used ${VEHICLES[listing.type].name} $${sellerPrice} mein bech raha hai!`,
          'info',
          3.4
        );
      }
    }

    // Manager auto-accepts customer BUY offers & affordable SELL deals
    if (isWorking && this.showroomOffers.length > 0) {
      this.showroomManagerWorkTimer -= dt;
      if (this.showroomManagerWorkTimer <= 0) {
        this.showroomManagerWorkTimer = 8;
        const buyOff = this.showroomOffers.find((o) => o.kind === 'buy');
        if (buyOff) {
          this.acceptShowroomOffer(buyOff.id, true);
        } else {
          const sellOff = this.showroomOffers.find(
            (o) => o.kind === 'sell' && this.save.cash + this.save.bank >= o.price + 200
          );
          if (sellOff) this.acceptShowroomOffer(sellOff.id, true);
        }
      }
    }
  }

  public attemptHouseHeist() {
    const isStealth = this.isCrouching;
    const chance = isStealth ? 0.85 : 0.55;
    if (Math.random() < chance) {
      const loot = 350 + Math.floor(Math.random() * 300);
      this.save.cash += loot;
      this.save.stats.totalEarned += loot;
      this.addXp(55);
      this.sound.playCash();
      this.showToast(`Stealth successful! Bhaag nikle +$${loot} loot!`, 'success', 4.0);
    } else {
      const fine = Math.min(this.save.cash, 80);
      this.save.cash -= fine;
      this.addCrimeHeat(32, 'Pakre gaye! Guard ne dekh liya');
      this.showToast(`Alarm baj gaya! -$${fine} aur bhaagna para!`, 'danger', 3.8);
    }
    this.persistNow();
    this.emitHud();
  }

  public buyVehicle(type: VehicleType): boolean {
    const def = VEHICLES[type];
    if (!this.spendCashOrBank(def.price)) {
      this.showToast(`$${def.price.toLocaleString()} chahiye ${def.name} ke liye.`, 'danger');
      return false;
    }

    const home = HOMES.find((h) => h.id === this.save.activeHomeId) ?? HOMES[0];
    const spawnX = this.getPlayerX() + 7;
    const spawnZ = this.getPlayerZ() + 4;
    const res = this.resolveCollisions(
      Math.abs(spawnX) < 380 ? spawnX : home.garageX,
      Math.min(BEACH_Z - 6, spawnZ),
      1.6
    );
    const newVeh: SavedVehicle = {
      id: `v_own_${Date.now()}`,
      type,
      color: def.defaultColor,
      x: res.x,
      z: res.z,
      rotY: 0,
      fuel: def.tankLiters,
      health: def.maxHealth,
      owned: true,
      stolen: false,
    };
    this.save.vehicles.push(newVeh);
    const mesh = createVehicleMesh(newVeh.type, newVeh.color, this.textures.contactShadow);
    mesh.group.position.set(newVeh.x, 0, newVeh.z);
    this.scene.add(mesh.group);
    this.liveVehicles.push({ data: newVeh, mesh, speed: 0, steer: 0 });
    this.save.respect += 10;
    this.sound.playCash();
    this.showToast(`${def.name} khareed li! Bahar park kar di hai.`, 'success');
    this.persistNow();
    this.emitHud();
    return true;
  }

  public summonGarageVehicle(vehicleId: string) {
    const lv = this.liveVehicles.find((v) => v.data.id === vehicleId);
    const home = HOMES.find((h) => h.id === this.save.activeHomeId) ?? HOMES[0];
    if (lv) {
      lv.data.x = home.garageX;
      lv.data.z = home.garageZ;
      lv.data.rotY = 0;
      lv.speed = 0;
      lv.mesh.group.position.set(home.garageX, 0, home.garageZ);
      lv.mesh.group.rotation.y = 0;
      this.showToast(`${VEHICLES[lv.data.type].name} ghar ke garage mein aa gayi.`, 'success');
    }
    this.persistNow();
    this.emitHud();
  }

  private getNearestVehicle(maxDist: number): LiveVehicle | null {
    if (this.activeVehicle) return this.activeVehicle;
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    let best: LiveVehicle | null = null;
    let bestD = maxDist;
    this.liveVehicles.forEach((lv) => {
      const d = Math.hypot(lv.mesh.group.position.x - px, lv.mesh.group.position.z - pz);
      if (d < bestD) {
        bestD = d;
        best = lv;
      }
    });
    return best;
  }

  // Phone Actions
  public handlePhoneContact(action: string, cost: number) {
    if (cost > 0 && this.save.cash < cost) {
      this.showToast(`$${cost.toLocaleString()} cash chahiye.`, 'danger');
      return;
    }
    if (cost > 0) this.save.cash -= cost;

    if (action === 'summon_ally') {
      const allies = this.actors.filter((a) => a.role === 'ally');
      if (allies.length >= 2) {
        this.showToast('2 dost pehlay se tumhare sath hain!', 'info');
        return;
      }
      const ax = this.getPlayerX() + 3.5;
      const az = this.getPlayerZ() + 2.5;
      const rig = createCharacterRig({
        shirtColor: 0x10b981,
        jacketColor: 0x064e3b,
        hasJacket: true,
        hasShades: true,
        beard: true,
        contactShadowTex: this.textures.contactShadow,
      });
      this.charModels?.applyToRig(rig, 'arab_man', 1.0);
      applyCharacterAppearance(
        rig,
        OUTFITS[2],
        HAIRS[1],
        'light_jacket',
        'pistol'
      );
      rig.group.position.set(ax, 0, az);
      this.scene.add(rig.group);
      this.actors.push({
        rig,
        x: ax,
        z: az,
        rotY: 0,
        axis: 'x',
        dir: 1,
        speed: 5.5,
        walkPhase: 0,
        saluteTimer: 0,
        fleeTimer: 0,
        hp: 140,
        hostile: false,
        attackCd: 0.6,
        role: 'ally',
        modelKey: 'arab_man',
      });
      this.sound.playPhoneRing();
      this.showToast('Ali (Dost) madad ke liye aa gaya!', 'success');
    } else if (action === 'summon_car') {
      const own =
        this.liveVehicles.find((v) => v.data.owned) ?? this.liveVehicles[0];
      if (own) {
        const def = VEHICLES[own.data.type];
        own.data.x = this.getPlayerX() + 5;
        own.data.z = this.getPlayerZ() + 4;
        own.data.fuel = Math.max(own.data.fuel, def.tankLiters * 0.5);
        own.mesh.group.position.set(own.data.x, 0, own.data.z);
        own.speed = 0;
        this.showToast(`Zain ne ${def.name} la kar khari kar di!`, 'success');
      }
    } else if (action === 'roadside_fuel') {
      const near = this.getNearestVehicle(35);
      if (near) {
        const def = VEHICLES[near.data.type];
        near.data.fuel = Math.min(def.tankLiters, near.data.fuel + 5);
        near.data.health = Math.min(def.maxHealth, near.data.health + 80);
        this.showToast('Ustad Mechanic ne 5L petrol daal kar fix kar diya!', 'success');
      } else {
        this.save.cash += cost;
        this.showToast('Koi gaari qareeb nahi mili.', 'warn');
      }
    } else if (action === 'mission_pizza') {
      this.startJob('pizza_delivery');
    } else if (action === 'mission_parcel') {
      this.startJob('parcel_delivery');
    } else if (action === 'mission_taxi') {
      this.startJob('taxi');
    } else if (action === 'clear_heat') {
      this.save.wantedStars = Math.max(0, this.save.wantedStars - 2);
      if (this.save.wantedStars === 0) {
        this.clearPolice();
      } else {
        this.save.crimeHeatSeconds = Math.max(0, this.save.crimeHeatSeconds - 60);
      }
      this.sound.playCash();
      this.showToast('Wakeel Saab ne police case thanda kar diya!', 'success');
    }
    this.persistNow();
    this.emitHud();
  }

  public answerIncomingCall(accept: boolean) {
    if (!this.incomingCall) return;
    const call = this.incomingCall;
    this.incomingCall = null;
    this.phoneEventTimer = Math.max(this.phoneEventTimer, 125 + Math.floor(Math.random() * 35));
    if (accept && call.jobId) {
      this.startJob(call.jobId);
    }
    this.emitHud();
  }

  public markMessagesRead() {
    this.save.messages.forEach((m) => (m.read = true));
    this.persistNow();
    this.emitHud();
  }

  public resetInputs() {
    this.input.moveX = 0;
    this.input.moveY = 0;
    this.input.steerLeft = false;
    this.input.steerRight = false;
    this.input.reverse = false;
    this.input.camDeltaX = 0;
    this.input.sprint = false;
    this.input.fire = false;
    this.input.brake = false;
    this.input.jump = false;
  }

  private spawnJobVehicle(type: VehicleType, color: number, tag: string): LiveVehicle {
    const def = VEHICLES[type];
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    const rotY = this.getPlayerRotY();
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const desiredX = px + fwdX * 4.5 + 2.2;
    const desiredZ = pz + fwdZ * 4.5 + 1.5;
    const res = this.resolveCollisions(desiredX, Math.min(BEACH_Z - 6, desiredZ), 1.6);

    // Replace previous temporary vehicle with same tag if any
    const existingIdx = this.liveVehicles.findIndex((lv) => lv.data.id.startsWith(`v_job_${tag}_`));
    if (existingIdx !== -1 && this.activeVehicle !== this.liveVehicles[existingIdx]) {
      const old = this.liveVehicles[existingIdx];
      this.scene.remove(old.mesh.group);
      this.liveVehicles.splice(existingIdx, 1);
      this.save.vehicles = this.save.vehicles.filter((v) => v.id !== old.data.id);
    }

    const vData: SavedVehicle = {
      id: `v_job_${tag}_${Date.now()}`,
      type,
      color,
      x: res.x,
      z: res.z,
      rotY,
      fuel: def.tankLiters,
      health: def.maxHealth,
      owned: false,
      stolen: false,
    };
    this.save.vehicles.push(vData);
    const mesh = createVehicleMesh(vData.type, vData.color, this.textures.contactShadow);
    mesh.group.position.set(vData.x, 0, vData.z);
    mesh.group.rotation.y = vData.rotY;
    this.scene.add(mesh.group);
    const lv: LiveVehicle = { data: vData, mesh, speed: 0, steer: 0 };
    this.liveVehicles.push(lv);
    return lv;
  }

  private pickFarSpot(minDist = 80, excludeName?: string) {
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    const pool = CITY_LOCATIONS.filter(
      (l) =>
        (l.category === 'food' || l.category === 'shop' || l.category === 'landmark' || l.category === 'home' || l.category === 'service') &&
        l.name !== excludeName
    );
    const far = pool.filter((l) => Math.hypot(l.x - px, l.z - pz) >= minDist);
    const list = far.length > 0 ? far : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  // Jobs & Earning Missions ($ economy)
  public startJob(jobId: JobId) {
    let job: ActiveJob;
    if (jobId === 'pizza_delivery') {
      const s = this.pickFarSpot(75, 'Pizza Delivery Desk');
      const bike = this.spawnJobVehicle('bike', 0xdc2626, 'pizza');
      job = {
        id: 'pizza_delivery',
        title: 'Pizza Delivery',
        description: `Pizza Bike se garam pizza ${s.name} tak pohchao!`,
        targetX: s.x,
        targetZ: s.z,
        targetName: s.name,
        reward: 180,
        progress: 0,
        total: 1,
        stage: 'deliver',
        timeLeft: 180,
        requiresVehicle: 'bike',
        jobVehicleId: bike.data.id,
      };
      this.showToast(`Pizza Bike paas khari hai! GPS: ${s.name} ($180)`, 'success', 4.0);
    } else if (jobId === 'parcel_delivery') {
      const pickup = this.pickFarSpot(60);
      const drop = this.pickFarSpot(95, pickup.name);
      job = {
        id: 'parcel_delivery',
        title: 'Parcel Delivery (1/2)',
        description: `Pehle ${pickup.name} se parcel uthao, phir map khud drop location lagayega.`,
        targetX: pickup.x,
        targetZ: pickup.z,
        targetName: pickup.name,
        reward: 240,
        progress: 0,
        total: 2,
        stage: 'pickup',
        step: 1,
        stepsTotal: 2,
        dropX: drop.x,
        dropZ: drop.z,
        dropName: drop.name,
        timeLeft: 240,
      };
      this.showToast(`Parcel Call accepted! Pehle ${pickup.name} se parcel lo.`, 'success', 4.0);
    } else if (jobId === 'taxi') {
      const s = this.pickFarSpot(85);
      const taxi = this.spawnJobVehicle('corolla', 0xfacc15, 'taxi');
      job = {
        id: 'taxi',
        title: 'Taxi Duty (Sawari 1/3)',
        description: `Yellow Taxi mein betho aur pehli sawari ko ${s.name} drop karo.`,
        targetX: s.x,
        targetZ: s.z,
        targetName: s.name,
        reward: 140,
        progress: 0,
        total: 3,
        stage: 'deliver',
        step: 1,
        stepsTotal: 3,
        requiresVehicle: 'corolla',
        jobVehicleId: taxi.data.id,
        timeLeft: 220,
      };
      this.showToast(`Yellow Taxi paas aa gayi! Sawari 1/3: ${s.name}`, 'success', 4.0);
    } else if (jobId === 'mechanic') {
      const s = this.pickFarSpot(70);
      job = {
        id: 'mechanic',
        title: 'Mechanic Rescue',
        description: `${s.name} ke paas kharab gaari theek karo.`,
        targetX: s.x,
        targetZ: s.z,
        targetName: s.name,
        reward: 200,
        progress: 0,
        total: 1,
        stage: 'go',
        timeLeft: 200,
      };
      this.showToast(`Mechanic call: ${s.name} ($200)`, 'success', 3.6);
    } else if (jobId === 'city_run') {
      const s = this.pickFarSpot(90);
      job = {
        id: 'city_run',
        title: 'City Express Run',
        description: `Tezi se ${s.name} tak documents pohchao.`,
        targetX: s.x,
        targetZ: s.z,
        targetName: s.name,
        reward: 220,
        progress: 0,
        total: 1,
        stage: 'go',
        timeLeft: 180,
      };
      this.showToast(`Express Run: ${s.name} ($220)`, 'success', 3.6);
    } else if (jobId === 'house_heist') {
      const villa = CITY_LOCATIONS.find((l) => l.id === 'house_heist') ?? this.pickFarSpot(60);
      job = {
        id: 'house_heist',
        title: 'Villa Stealth Heist',
        description: `${villa.name} par pohncho (C/Sit crouch se 85% safe loot!).`,
        targetX: villa.x,
        targetZ: villa.z,
        targetName: villa.name,
        reward: 500,
        progress: 0,
        total: 1,
        stage: 'action',
        stealth: true,
        timeLeft: 240,
      };
      this.showToast(`Heist mark lag gaya: ${villa.name}`, 'warn', 3.6);
    } else if (jobId === 'car_heist') {
      const buyer = CITY_LOCATIONS.find((l) => l.id === 'car_heist') ?? this.pickFarSpot(110);
      const stolenCar = this.spawnJobVehicle('thar', 0x18181b, 'heist');
      stolenCar.data.stolen = true;
      job = {
        id: 'car_heist',
        title: 'Steal Car Delivery',
        description: `Chori ki black 4x4 ${buyer.name} tak pohchao!`,
        targetX: buyer.x,
        targetZ: buyer.z,
        targetName: buyer.name,
        reward: 700,
        progress: 0,
        total: 1,
        stage: 'deliver',
        stealth: true,
        timeLeft: 220,
        jobVehicleId: stolenCar.data.id,
      };
      this.showToast(`Black 4x4 paas aa gayi! ${buyer.name} tak le jao ($700).`, 'warn', 4.0);
    } else if (jobId === 'risky_chori') {
      const item =
        RISKY_CHORI_ITEMS[Math.floor(Math.random() * RISKY_CHORI_ITEMS.length)];
      const spot = this.pickFarSpot(95, 'Risky Missions Door');
      const door = CITY_LOCATIONS.find((l) => l.id === 'risky_hub') ?? {
        x: 205,
        z: -85,
        name: 'Risky Missions Door',
      };
      job = {
        id: 'risky_chori',
        title: `Chori: ${item.name}`,
        description: `${spot.name} se ${item.name} (${item.tier}) churao aur Door wapis lao! 3 min Police chase.`,
        targetX: spot.x,
        targetZ: spot.z,
        targetName: spot.name,
        dropX: door.x,
        dropZ: door.z,
        dropName: door.name,
        reward: item.reward,
        progress: 0,
        total: 2,
        stage: 'pickup',
        step: 1,
        stepsTotal: 2,
        timeLeft: 300,
        isRisky: true,
        riskyFine: RISKY_MISSION_FINE,
        itemName: item.name,
        itemTier: item.tier,
        policeTimerLeft: RISKY_POLICE_SECONDS,
      };
      this.save.wantedStars = item.tier === 'Big' ? 3 : 2;
      this.save.crimeHeatSeconds = RISKY_POLICE_SECONDS;
      this.policeSpawnTimer = 1.5;
      this.showToast(
        `Chori: ${item.name} (${item.tier}) · $${item.reward}! 3 min Police Alert!`,
        'warn',
        4.5
      );
    } else if (jobId === 'risky_kill') {
      const target =
        RISKY_KILL_TARGETS[Math.floor(Math.random() * RISKY_KILL_TARGETS.length)];
      const spot = this.pickFarSpot(90, 'Risky Missions Door');
      // Remove any old risky target NPC
      this.actors = this.actors.filter((a) => {
        if (a.riskyTarget) {
          this.scene.remove(a.rig.group);
          return false;
        }
        return true;
      });
      const rig = createCharacterRig({
        shirtColor: 0x18181b,
        jacketColor: target.jacketColor,
        pantsColor: 0x18181b,
        hasJacket: true,
        hasShades: true,
        bandanaColor: 0xf59e0b,
        contactShadowTex: this.textures.contactShadow,
      });
      const tx = spot.x + 5;
      const tz = spot.z + 5;
      rig.group.position.set(tx, 0, tz);

      // Mandatory floating 3D red marker directly above the Killing Target's head!
      const targetMarker = new THREE.Group();
      const arrowCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.0, 4),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      arrowCone.rotation.x = Math.PI; // point straight down at head
      arrowCone.position.y = 0.25;
      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.78, 16),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      haloRing.rotation.x = -Math.PI / 2;
      haloRing.position.y = 0.95;
      targetMarker.add(arrowCone, haloRing);
      targetMarker.position.y = 2.75;
      rig.group.add(targetMarker);

      this.charModels?.applyToRig(rig, 'npc', 1.02);
      this.scene.add(rig.group);
      this.actors.push({
        rig,
        x: tx,
        z: tz,
        rotY: 0,
        axis: 'x',
        dir: 1,
        speed: 2.8,
        walkPhase: 0,
        saluteTimer: 0,
        fleeTimer: 0,
        hp: target.hp,
        hostile: true,
        attackCd: 1.5,
        role: 'enemy',
        riskyTarget: true,
        targetMarker,
        modelKey: 'npc',
      });
      job = {
        id: 'risky_kill',
        title: `Kill: ${target.name}`,
        description: `${spot.name} par ${target.name} (${target.tier}) ko khatam karo! 3 min Police chase.`,
        targetX: tx,
        targetZ: tz,
        targetName: spot.name,
        reward: target.reward,
        progress: 0,
        total: 1,
        stage: 'action',
        timeLeft: 300,
        isRisky: true,
        riskyFine: RISKY_MISSION_FINE,
        itemName: target.name,
        itemTier: target.tier,
        policeTimerLeft: RISKY_POLICE_SECONDS,
      };
      this.save.wantedStars = target.tier === 'Big' ? 3 : 2;
      this.save.crimeHeatSeconds = RISKY_POLICE_SECONDS;
      this.policeSpawnTimer = 1.5;
      this.showToast(
        `Target: ${target.name} (${target.tier}) · $${target.reward}! 3 min Police Alert!`,
        'warn',
        4.5
      );
    } else if (jobId === 'risky_smuggle') {
      const item =
        RISKY_SMUGGLE_ITEMS[Math.floor(Math.random() * RISKY_SMUGGLE_ITEMS.length)];
      const pickup = this.pickFarSpot(75, 'Risky Missions Door');
      const drop = this.pickFarSpot(115, pickup.name);
      job = {
        id: 'risky_smuggle',
        title: `Smuggle: ${item.name}`,
        description: `${pickup.name} se ${item.name} (${item.tier}) uthao aur ${drop.name} deliver karo!`,
        targetX: pickup.x,
        targetZ: pickup.z,
        targetName: pickup.name,
        dropX: drop.x,
        dropZ: drop.z,
        dropName: drop.name,
        reward: item.reward,
        progress: 0,
        total: 2,
        stage: 'pickup',
        step: 1,
        stepsTotal: 2,
        timeLeft: 300,
        isRisky: true,
        riskyFine: RISKY_MISSION_FINE,
        itemName: item.name,
        itemTier: item.tier,
        policeTimerLeft: RISKY_POLICE_SECONDS,
      };
      this.save.wantedStars = item.tier === 'Big' ? 3 : 2;
      this.save.crimeHeatSeconds = RISKY_POLICE_SECONDS;
      this.policeSpawnTimer = 1.5;
      this.showToast(
        `Smuggle: ${item.name} (${item.tier}) · $${item.reward}! 3 min Police Alert!`,
        'warn',
        4.5
      );
    } else {
      // police patrol
      const s = this.pickFarSpot(75);
      const rig = createCharacterRig({
        shirtColor: 0x09090b,
        pantsColor: 0x27272a,
        hasShades: true,
        bandanaColor: 0xef4444,
        contactShadowTex: this.textures.contactShadow,
      });
      rig.group.position.set(s.x + 4, 0, s.z + 4);
      this.charModels?.applyToRig(rig, 'a_pose_male', 1.0);
      this.scene.add(rig.group);
      this.actors.push({
        rig,
        x: s.x + 4,
        z: s.z + 4,
        rotY: 0,
        axis: 'x',
        dir: 1,
        speed: 3.1,
        walkPhase: 0,
        saluteTimer: 0,
        fleeTimer: 0,
        hp: 60,
        hostile: false,
        attackCd: 1,
        role: 'thief',
        modelKey: 'a_pose_male',
      });
      job = {
        id: 'police',
        title: 'Patrol: Catch Thief',
        description: `${s.name} ke paas chor ko pakro ya roko.`,
        targetX: s.x,
        targetZ: s.z,
        targetName: s.name,
        reward: 320,
        progress: 0,
        total: 1,
        stage: 'go',
        timeLeft: 220,
      };
      this.showToast(`Patrol Duty: ${s.name} ($320)`, 'success', 3.6);
    }

    this.save.activeJob = job;
    this.save.waypoint = { x: job.targetX, z: job.targetZ };
    this.save.waypointLabel = job.targetName;
    this.updateWaypointVisual();
    this.sound.playPhoneRing();
    this.persistNow();
    this.emitHud();
  }

  public cancelJob() {
    const wasRisky = Boolean(this.save.activeJob?.isRisky);
    this.actors = this.actors.filter((a) => {
      if (a.riskyTarget) {
        this.scene.remove(a.rig.group);
        return false;
      }
      return true;
    });
    if (wasRisky) {
      this.clearPolice();
    }
    this.save.activeJob = null;
    this.save.waypoint = null;
    this.save.waypointLabel = null;
    this.phoneEventTimer = Math.max(this.phoneEventTimer, 120);
    this.updateWaypointVisual();
    this.persistNow();
    this.emitHud();
  }

  private completeActiveJob() {
    const job = this.save.activeJob;
    if (!job) return;

    // Stage 1 -> Stage 2 for Parcel Delivery (auto sets drop GPS!)
    if (job.id === 'parcel_delivery' && job.stage === 'pickup') {
      const dropX = job.dropX ?? 0;
      const dropZ = job.dropZ ?? 0;
      const dropName = job.dropName ?? 'Customer House';
      job.stage = 'deliver';
      job.step = 2;
      job.progress = 1;
      job.title = 'Parcel Delivery (2/2)';
      job.description = `Parcel mil gaya! Ab isay ${dropName} pohchao.`;
      job.targetX = dropX;
      job.targetZ = dropZ;
      job.targetName = dropName;
      job.timeLeft = 200;
      this.save.waypoint = { x: dropX, z: dropZ };
      this.save.waypointLabel = dropName;
      this.updateWaypointVisual();
      this.sound.playPhoneRing();
      this.showToast(`Parcel utha liya! Auto GPS set: ${dropName}`, 'success', 4.0);
      this.persistNow();
      this.emitHud();
      return;
    }

    // Multi-passenger Taxi job: 3 separate drops ($140, $140, $220)
    if (job.id === 'taxi') {
      const step = job.step ?? 1;
      const pay = step < 3 ? 140 : 220;
      this.save.cash += pay;
      this.save.stats.totalEarned += pay;
      this.addXp(25);
      this.advanceMission('taxi', 1);
      this.sound.playCash();
      if (step < 3) {
        const nextSpot = this.pickFarSpot(85, job.targetName);
        const nextStep = step + 1;
        job.step = nextStep;
        job.progress = step;
        job.title = `Taxi Duty (Sawari ${nextStep}/3)`;
        job.description = `Sawari ${nextStep} ko ${nextSpot.name} drop karo.`;
        job.targetX = nextSpot.x;
        job.targetZ = nextSpot.z;
        job.targetName = nextSpot.name;
        job.reward = nextStep < 3 ? 140 : 220;
        job.timeLeft = 200;
        this.save.waypoint = { x: nextSpot.x, z: nextSpot.z };
        this.save.waypointLabel = nextSpot.name;
        this.updateWaypointVisual();
        this.showToast(
          `Sawari ${step}/3 drop! +$${pay} · Next: ${nextSpot.name}`,
          'success',
          4.0
        );
        this.persistNow();
        this.emitHud();
        return;
      }
      this.save.stats.jobsDone += 1;
      this.save.respect += 10;
      this.showToast(`All 3 Taxi Drops Complete! Last +$${pay}`, 'success', 4.0);
      this.save.activeJob = null;
      this.save.waypoint = null;
      this.save.waypointLabel = null;
      this.phoneEventTimer = Math.max(this.phoneEventTimer, 125);
      this.updateWaypointVisual();
      this.persistNow();
      this.emitHud();
      return;
    }

    // House stealth heist
    if (job.id === 'house_heist') {
      this.save.activeJob = null;
      this.save.waypoint = null;
      this.save.waypointLabel = null;
      this.updateWaypointVisual();
      this.attemptHouseHeist();
      return;
    }

    // Car theft delivery (75% clean escape, 25% alert)
    if (job.id === 'car_heist') {
      const clean = Math.random() < 0.75;
      const payout = clean ? 700 : 450;
      this.save.cash += payout;
      this.save.stats.jobsDone += 1;
      this.save.stats.totalEarned += payout;
      this.save.respect += 15;
      this.addXp(65);
      this.sound.playCash();
      if (clean) {
        this.showToast(`Clean escape! Gaari deliver +$${payout}!`, 'success', 4.0);
      } else {
        this.addCrimeHeat(45, 'Buyer alert! Thori heat barhi.');
        this.showToast(`Bhaag nikle +$${payout}, lekin camera ne pakad liya!`, 'warn', 4.2);
      }
      this.save.activeJob = null;
      this.save.waypoint = null;
      this.save.waypointLabel = null;
      this.phoneEventTimer = Math.max(this.phoneEventTimer, 125);
      this.updateWaypointVisual();
      this.persistNow();
      this.emitHud();
      return;
    }

    // Stage 1 -> Stage 2 for Risky Chori & Risky Smuggle (auto GPS to drop/door)
    if (
      (job.id === 'risky_chori' || job.id === 'risky_smuggle') &&
      job.stage === 'pickup'
    ) {
      const dropX = job.dropX ?? 205;
      const dropZ = job.dropZ ?? -85;
      const dropName = job.dropName ?? 'Risky Missions Door';
      job.stage = 'deliver';
      job.step = 2;
      job.progress = 1;
      job.targetX = dropX;
      job.targetZ = dropZ;
      job.targetName = dropName;
      job.description = `${job.itemName ?? 'Item'} mil gaya! Ab police se bach kar ${dropName} pohchao.`;
      job.timeLeft = 240;
      this.save.waypoint = { x: dropX, z: dropZ };
      this.save.waypointLabel = dropName;
      this.updateWaypointVisual();
      this.sound.playPhoneRing();
      this.showToast(
        `${job.itemName ?? 'Item'} utha liya! Auto GPS: ${dropName}`,
        'warn',
        4.2
      );
      this.persistNow();
      this.emitHud();
      return;
    }

    // Standard single/final completion (pizza, parcel step 2, mechanic, city_run, police, risky missions)
    const wasRisky = Boolean(job.isRisky);
    this.save.cash += job.reward;
    this.save.stats.jobsDone += 1;
    this.save.stats.totalEarned += job.reward;
    this.save.respect += wasRisky ? 25 : 8;
    this.addXp(wasRisky ? 95 : 40);
    if (job.id === 'pizza_delivery') this.advanceMission('pizza', 1);
    if (job.id === 'parcel_delivery') this.advanceMission('parcel', 1);
    this.advanceMission('job', 1);
    if (wasRisky) {
      this.save.stats.crimesCommitted += 1;
      this.clearPolice();
    }

    this.sound.playCash();
    this.showToast(
      wasRisky
        ? `Risky Mission Complete! +$${job.reward.toLocaleString()} (Police cleared!)`
        : `Job Complete! +$${job.reward.toLocaleString()}`,
      'success',
      4.0
    );
    this.save.activeJob = null;
    this.save.waypoint = null;
    this.save.waypointLabel = null;
    this.phoneEventTimer = Math.max(this.phoneEventTimer, 125);
    this.updateWaypointVisual();
    this.persistNow();
    this.emitHud();
  }

  public payBail(): boolean {
    const bailCost = Math.max(100, this.save.wantedStars * 100);
    if (this.save.cash >= bailCost) {
      this.save.cash -= bailCost;
    } else if (this.save.bank >= bailCost) {
      this.save.bank -= bailCost;
    } else if (this.save.safeCash >= bailCost) {
      this.save.safeCash -= bailCost;
    } else {
      this.showToast(`Bail $${bailCost.toLocaleString()} ke liye paise nahi hain. Timer wait karo.`, 'danger');
      return false;
    }
    this.releaseFromJail();
    this.sound.playCash();
    this.showToast(`Bail manzoor! $${bailCost.toLocaleString()} ada kar diye.`, 'success');
    return true;
  }

  public releaseFromJail() {
    this.save.inJail = false;
    this.save.jailTimeLeft = 0;
    this.clearPolice();
    this.detachPlayerFromVehicle(75, -72, 0);
    this.camFocusInit = false;
    this.mode = 'playing';
    this.persistNow();
    this.emitHud();
  }

  public leaveHospital() {
    this.save.health = this.save.maxHealth;
    this.save.hunger = Math.max(45, this.save.hunger);
    this.save.sleep = Math.max(50, this.save.sleep);
    this.save.energy = 100;
    this.hitInvulnTimer = 2.0;
    this.crashCooldown = 1.5;
    this.timeSinceLastHit = 10;
    this.input.sprint = false;
    this.detachPlayerFromVehicle(-75, 86, 0);
    this.camFocusInit = false;
    this.mode = 'playing';
    this.persistNow();
    this.emitHud();
  }

  private handlePlayerDeath() {
    // Exit vehicle if inside
    if (this.activeVehicle) {
      this.detachPlayerFromVehicle();
      this.activeVehicle = null;
    }
    this.sound.updateEngine(false, 0, false);
    this.clearPolice();

    // Lose HALF of cash on hand (Bank & Safe are protected!)
    const cashLost = Math.floor(this.save.cash * 0.5);
    this.save.cash -= cashLost;
    this.lastCashLost = cashLost;

    // Hospital bill $50 (paid from cash, else home safe!)
    this.lastHospitalBill = HOSPITAL_HEAL_COST;
    this.lastHospitalSafe = false;
    if (this.save.cash >= HOSPITAL_HEAL_COST) {
      this.save.cash -= HOSPITAL_HEAL_COST;
    } else if (this.save.safeCash >= HOSPITAL_HEAL_COST) {
      this.save.safeCash -= HOSPITAL_HEAL_COST;
      this.lastHospitalSafe = true;
    } else {
      this.save.cash = 0;
    }

    this.mode = 'hospital';
    this.persistNow();
    this.emitHud();
  }

  private handleBusted() {
    if (this.activeVehicle) {
      this.detachPlayerFromVehicle();
      this.activeVehicle = null;
    }
    this.sound.updateEngine(false, 0, false);

    // Risky mission arrest: straight $1,000 jurmana, cancel mission, clear police
    if (this.save.activeJob?.isRisky) {
      const fine = this.save.activeJob.riskyFine ?? RISKY_MISSION_FINE;
      let paid = 0;
      const fromCash = Math.min(this.save.cash, fine);
      this.save.cash -= fromCash;
      paid += fromCash;
      if (paid < fine) {
        const fromBank = Math.min(this.save.bank, fine - paid);
        this.save.bank -= fromBank;
        paid += fromBank;
      }
      if (paid < fine) {
        const fromSafe = Math.min(this.save.safeCash, fine - paid);
        this.save.safeCash -= fromSafe;
        paid += fromSafe;
      }
      this.actors = this.actors.filter((a) => {
        if (a.riskyTarget) {
          this.scene.remove(a.rig.group);
          return false;
        }
        return true;
      });
      this.save.activeJob = null;
      this.save.waypoint = null;
      this.save.waypointLabel = null;
      this.updateWaypointVisual();
      this.clearPolice();
      this.detachPlayerFromVehicle(75, -72, 0);
      this.camFocusInit = false;
      this.mode = 'playing';
      this.persistNow();
      this.emitHud();
      this.showToast(
        `Pakre gaye! Risky Mission fail — $${paid.toLocaleString()} jurmana kat gaya.`,
        'danger',
        4.6
      );
      return;
    }

    // Confiscate carried weapons (except fists). Weapons hidden in Home Almari stay 100% SAFE!
    const confiscated = this.save.weaponsCarried.filter((w) => w !== 'fists');
    this.save.weaponsCarried = ['fists'];
    this.save.stolenWeapons = [];
    this.save.equippedWeapon = 'fists';
    this.syncPlayerAppearance();

    this.save.inJail = true;
    this.save.jailTimeLeft = Math.max(20, this.save.wantedStars * 15);
    this.mode = 'jail';
    this.persistNow();
    this.emitHud();
    if (confiscated.length > 0) {
      this.showToast(
        'Police ne haath ke hathiyar zabt kar liye! Almari wale safe hain.',
        'danger',
        4.2
      );
    }
  }

  private applyDamageToPlayer(rawDmg: number, isBullet: boolean, isCrash = false) {
    if (this.mode !== 'playing') return;
    if (isCrash ? this.crashCooldown > 0 : this.hitInvulnTimer > 0) return;
    if (isCrash) this.crashCooldown = 1.6;
    else this.hitInvulnTimer = 0.55;
    this.timeSinceLastHit = 0;

    let dmg = rawDmg;
    // Armor halves bullet damage and absorbs first!
    if (this.save.armor > 0) {
      if (isBullet) dmg = rawDmg * 0.5;
      const absorbed = Math.min(this.save.armor, dmg);
      this.save.armor -= absorbed;
      dmg -= absorbed;
      if (this.save.armor <= 0) {
        this.save.armor = 0;
        this.save.armorId = 'none';
        this.syncPlayerAppearance();
        this.showToast('Armor toot gaya! Nayi jacket khareedo.', 'warn');
      }
    }
    this.save.health = Math.max(0, this.save.health - dmg);
    this.hitFlash = 0.35;
    if (this.save.health <= 0) {
      this.handlePlayerDeath();
    }
  }

  public performFireOrAttack() {
    if (this.mode !== 'playing' || this.attackCooldown > 0 || this.reloadTimer > 0) return;
    if (this.activeVehicle && this.save.equippedWeapon !== 'pistol') return;
    const w = WEAPONS[this.save.equippedWeapon] ?? WEAPONS.fists;

    if (!w.isMelee) {
      const mag = this.getMagAmmo(w.id);
      if (mag < w.ammoPerShot) {
        if (this.save.ammo > 0) {
          this.reloadWeapon();
        } else {
          this.showToast(`Ammo khatam! Shop se dabba lo ($${AMMO_BOX_PRICE.toLocaleString()}).`, 'warn');
          this.attackCooldown = 0.4;
        }
        return;
      }
      this.save.magAmmo[w.id] = Math.max(0, mag - w.ammoPerShot);
      this.attackCooldown = w.cooldown;
      this.sound.playShot(w.id as 'pistol' | 'shotgun' | 'rifle');

      // Firing weapon raises crime heat (more if stolen gun)
      const isStolen = this.save.stolenWeapons.includes(w.id);
      this.addCrimeHeat(isStolen ? 32 : 18);

      const px = this.getPlayerX();
      const pz = this.getPlayerZ();
      const rot = this.getPlayerRotY();
      const dirX = Math.sin(rot);
      const dirZ = Math.cos(rot);
      const shootY = this.activeVehicle ? 1.15 : this.isCrouching ? 0.92 : 1.32 + this.playerY;

      // Visual tracer
      const endX = px + dirX * w.range;
      const endZ = pz + dirZ * w.range;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(px + dirX * 0.6, shootY, pz + dirZ * 0.6),
        new THREE.Vector3(endX, shootY - 0.05, endZ),
      ]);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 })
      );
      this.scene.add(line);
      this.tracers.push({ line, life: 0.08 });

      // Check hit on nearest enemy/police/thief/ped in cone (tighter when aiming!)
      const minDot = this.isAiming ? 0.94 : 0.85;
      let bestTarget: PedActor | null = null;
      let bestDist = w.range;
      this.actors.forEach((a) => {
        if (a.role === 'ally') return;
        const dx = a.x - px;
        const dz = a.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist > bestDist || dist < 0.5) return;
        const dot = (dx / dist) * dirX + (dz / dist) * dirZ;
        if (dot > minDot) {
          bestDist = dist;
          bestTarget = a;
        }
      });
      if (bestTarget) {
        this.damageActor(bestTarget, this.isAiming ? Math.round(w.damage * 1.2) : w.damage);
      }
      // Scare nearby peds
      this.actors.forEach((a) => {
        if (a.role === 'ped' && Math.hypot(a.x - px, a.z - pz) < 22) {
          a.fleeTimer = 5;
        }
      });
    } else {
      // Alternating Left Jab / Right Cross boxing punch or diagonal bat/danda swing
      const isFists = w.id === 'fists';
      if (isFists) {
        this.meleeKind = this.meleeCombo % 2 === 0 ? 'punch_l' : 'punch_r';
        this.meleeCombo = (this.meleeCombo + 1) % 2;
        this.meleeDuration = 0.32;
        this.attackCooldown = Math.max(w.cooldown, 0.34);
      } else {
        this.meleeKind = 'swing';
        this.meleeDuration = 0.38;
        this.attackCooldown = w.cooldown;
      }
      this.meleeAnim = this.meleeDuration;
      this.meleeHitPending = true;
      this.meleeHitWeapon = w.id;

      // Gently turn player toward nearest target right in front/nearby for snappy combat
      const px = this.getPlayerX();
      const pz = this.getPlayerZ();
      let snapTarget: PedActor | null = null;
      let snapDist = w.range + 0.9;
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i];
        if (a.role === 'ally') continue;
        const d = Math.hypot(a.x - px, a.z - pz);
        if (d < snapDist && d > 0.2) {
          snapDist = d;
          snapTarget = a;
        }
      }
      if (snapTarget && !this.activeVehicle) {
        const toTargetYaw = Math.atan2(snapTarget.x - px, snapTarget.z - pz);
        const yDiff = Math.atan2(
          Math.sin(toTargetYaw - this.playerRig.group.rotation.y),
          Math.cos(toTargetYaw - this.playerRig.group.rotation.y)
        );
        if (Math.abs(yDiff) < 1.35) {
          this.playerRig.group.rotation.y += yDiff * 0.72;
        }
      }
      // Immediate light whoosh on swing launch; solid impact thud fires at extension frame
      this.sound.playMelee(false);
    }
  }

  private resolveMeleeHit() {
    const w = WEAPONS[this.meleeHitWeapon] ?? WEAPONS.fists;
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    const rot = this.getPlayerRotY();
    const dirX = Math.sin(rot);
    const dirZ = Math.cos(rot);
    const knock = w.id === 'fists' ? 0.48 : 0.72;
    let landed = false;

    const hits = this.actors.filter((a) => {
      if (a.role === 'ally') return false;
      const dx = a.x - px;
      const dz = a.z - pz;
      const d = Math.hypot(dx, dz);
      if (d > w.range) return false;
      if (d < 1.2) return true;
      const dot = (dx / d) * dirX + (dz / d) * dirZ;
      return dot > 0.18;
    });

    hits.forEach((a) => {
      landed = true;
      const dx = a.x - px;
      const dz = a.z - pz;
      const d = Math.max(0.01, Math.hypot(dx, dz));
      // Knock target slightly back along impact direction for weighty feel
      const push = this.resolveCollisions(a.x + (dx / d) * knock, a.z + (dz / d) * knock, 0.45);
      a.x = push.x;
      a.z = push.z;
      a.hitFlash = 0.22;
      this.damageActor(a, w.damage);
      if (a.role === 'ped') this.addCrimeHeat(14);
      if (a.role === 'police') this.addCrimeHeat(38);
    });

    if (landed) {
      this.sound.playMelee(true);
    }
  }

  private damageActor(a: PedActor, dmg: number) {
    a.hp -= dmg;
    if (a.role === 'enemy' || a.role === 'police') {
      a.hostile = true;
    } else if (a.role === 'ped') {
      a.fleeTimer = 6;
    }
    if (a.hp <= 0) {
      this.scene.remove(a.rig.group);
      this.actors = this.actors.filter((x) => x !== a);
      this.save.stats.enemiesDefeated += 1;

      if (a.role === 'enemy') {
        if (a.riskyTarget && this.save.activeJob?.id === 'risky_kill') {
          this.completeActiveJob();
          return;
        }
        this.save.cash += 80;
        this.save.stats.totalEarned += 80;
        this.addXp(25);
        this.sound.playCash();
        this.showToast('+$80', 'success', 2.0);
      } else if (a.role === 'thief') {
        if (this.save.activeJob?.id === 'police') {
          this.completeActiveJob();
        }
      } else if (a.role === 'police') {
        this.addCrimeHeat(22, 'Police officer par hamla!');
      } else {
        this.save.cash += 25;
        this.addCrimeHeat(14, 'Crime reported');
      }
    }
  }

  private resolveCollisions(nx: number, nz: number, radius: number): { x: number; z: number; hit: boolean } {
    let x = Math.max(-WORLD_HALF + 25, Math.min(WORLD_HALF - 25, nx));
    let z = Math.max(-WORLD_HALF + 25, Math.min(SEA_Z - 6, nz));
    let hit = false;
    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        const dl = Math.abs(x + radius - c.minX);
        const dr = Math.abs(c.maxX - (x - radius));
        const dt = Math.abs(z + radius - c.minZ);
        const db = Math.abs(c.maxZ - (z - radius));
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) x = c.minX - radius;
        else if (m === dr) x = c.maxX + radius;
        else if (m === dt) z = c.minZ - radius;
        else z = c.maxZ + radius;
        hit = true;
      }
    }
    return { x, z, hit };
  }

  private hasLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax;
    const dz = bz - az;
    const minSegX = Math.min(ax, bx);
    const maxSegX = Math.max(ax, bx);
    const minSegZ = Math.min(az, bz);
    const maxSegZ = Math.max(az, bz);
    const cols = this.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.maxX < minSegX || c.minX > maxSegX || c.maxZ < minSegZ || c.minZ > maxSegZ) continue;
      let tmin = 0;
      let tmax = 1;
      if (Math.abs(dx) < 1e-6) {
        if (ax < c.minX || ax > c.maxX) continue;
      } else {
        const invX = 1 / dx;
        let t1 = (c.minX - ax) * invX;
        let t2 = (c.maxX - ax) * invX;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(dz) < 1e-6) {
        if (az < c.minZ || az > c.maxZ) continue;
      } else {
        const invZ = 1 / dz;
        let t1 = (c.minZ - az) * invZ;
        let t2 = (c.maxZ - az) * invZ;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      return false;
    }
    return true;
  }

  private updateDayNight(dt: number) {
    // 1 real second = 2 in-game minutes (~12 min full day/night cycle)
    this.save.timeMinutes += dt * 2.0;
    if (this.save.timeMinutes >= 1440) {
      this.save.timeMinutes -= 1440;
      this.save.day += 1;
      this.save.stats.daysSurvived += 1;
      this.save.dailyMissions = createDailyMissions();
      this.showToast(`Day ${this.save.day}! Naye Daily Missions aa gaye.`, 'success', 3.5);
    }

    const hour = this.save.timeMinutes / 60;
    // Day factor: 0 midnight .. 1 noon
    const sunArc = Math.sin(((hour - 6) / 12) * Math.PI);
    const dayAmt = THREE.MathUtils.clamp(sunArc * 1.15, 0, 1);
    const duskAmt =
      hour > 16.5 && hour < 19.5
        ? Math.sin(((hour - 16.5) / 3) * Math.PI)
        : hour > 5 && hour < 7.5
          ? Math.sin(((hour - 5) / 2.5) * Math.PI)
          : 0;

    _tmpColor.setHex(0x0b1222).lerp(_tmpColor2.setHex(0x78b0dc), dayAmt);
    if (duskAmt > 0) _tmpColor.lerp(_tmpColor2.setHex(0xea8c55), duskAmt * 0.65);
    if (this.weather === 'rain') {
      _tmpColor.lerp(_tmpColor2.setHex(0x3b495e), 0.55);
    } else if (this.weather === 'fog') {
      _tmpColor.lerp(_tmpColor2.setHex(0x9eaab8), 0.6);
    }

    (this.scene.background as THREE.Color).copy(_tmpColor);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(_tmpColor);
      const targetNear = this.weather === 'fog' ? 35 : this.weather === 'rain' ? 68 : 140;
      const targetFar = this.weather === 'fog' ? 150 : this.weather === 'rain' ? 235 : 420;
      this.scene.fog.near += (targetNear - this.scene.fog.near) * Math.min(1, dt * 1.5);
      this.scene.fog.far += (targetFar - this.scene.fog.far) * Math.min(1, dt * 1.5);
    }

    const angle = ((hour - 6) / 12) * Math.PI;
    // Snap shadow target to a 4m grid so shadow edges never shimmer/crawl when walking
    const snapX = Math.round(this.getPlayerX() / 4) * 4;
    const snapZ = Math.round(this.getPlayerZ() / 4) * 4;
    this.sunLight.position.set(
      Math.cos(angle) * 160 + snapX,
      Math.max(25, Math.sin(angle) * 190),
      80 + snapZ
    );
    this.sunLight.target.position.set(snapX, 0, snapZ);
    const weatherDim = this.weather === 'rain' ? 0.62 : this.weather === 'fog' ? 0.72 : 1.0;
    this.sunLight.intensity = (0.28 + dayAmt * 1.35) * weatherDim;
    this.sunLight.color.setHex(
      this.weather === 'rain'
        ? 0xa5b4fc
        : duskAmt > 0.3
          ? 0xffb36b
          : dayAmt > 0.2
            ? 0xfff3d6
            : 0x7aa2f7
    );
    this.hemiLight.intensity = (this.isMobileTouch ? 0.44 : 0.36) + dayAmt * 0.48;

    const isNight = hour < 6.2 || hour >= 18.8;
    this.world.lampBulbs.emissiveIntensity = isNight || this.weather === 'rain' ? 1.8 : 0.08;
    this.world.beachPartyLights.forEach((pl, idx) => {
      pl.intensity = isNight ? 2.4 + Math.sin(this.elapsed * 3 + idx * 2) * 0.7 : 0;
    });
  }

  private updateTraffic(dt: number) {
    // Cycle traffic signals once per frame and cache green states
    const sigs = this.world.trafficSignals;
    if (this.signalStates.length !== sigs.length) {
      this.signalStates = new Array(sigs.length).fill(true);
    }
    for (let i = 0; i < sigs.length; i++) {
      const sig = sigs[i];
      const isGreen = ((this.elapsed + sig.phaseOffset) % 12) < 6.5;
      if (this.signalStates[i] !== isGreen) {
        this.signalStates[i] = isGreen;
        (sig.greenMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = isGreen ? 1.6 : 0.1;
        (sig.redMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = isGreen ? 0.1 : 1.6;
      }
    }

    const px = this.getPlayerX();
    const pz = this.getPlayerZ();

    for (let k = 0; k < this.trafficCars.length; k++) {
      const tc = this.trafficCars[k];
      let stopped = false;
      const cx = tc.axis === 'x' ? tc.pos : tc.coord;
      const cz = tc.axis === 'x' ? tc.coord : tc.pos;

      // Obey traffic lights
      for (let i = 0; i < sigs.length; i++) {
        if (this.signalStates[i]) continue;
        const sig = sigs[i];
        const dxS = cx - sig.x;
        const dzS = cz - sig.z;
        const dSq = dxS * dxS + dzS * dzS;
        if (dSq < 400 && dSq > 81) {
          stopped = true;
          break;
        }
      }

      const dxP = cx - px;
      const dzP = cz - pz;
      const distPlayerSq = dxP * dxP + dzP * dzP;

      // Dynamic GTA-style traffic recycling so roads around the player stay busy
      if (this.mode === 'playing' && distPlayerSq > 175 * 175) {
        const axis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        const coordArr = axis === 'x' ? ROAD_COORDS_Z : ROAD_COORDS_X;
        const playerCross = axis === 'x' ? pz : px;
        const nearCoords = coordArr.filter((v) => Math.abs(v - playerCross) <= 135);
        const pickCoord =
          nearCoords.length > 0
            ? nearCoords[Math.floor(Math.random() * nearCoords.length)]
            : coordArr[Math.floor(Math.random() * coordArr.length)];
        const playerAlong = axis === 'x' ? px : pz;
        const offset = (55 + Math.random() * 90) * (Math.random() < 0.5 ? 1 : -1);
        let newPos = Math.max(-330, Math.min(axis === 'x' ? 330 : BEACH_Z - 14, playerAlong + offset));
        tc.axis = axis;
        tc.dir = dir;
        tc.coord = pickCoord + (dir === 1 ? 3.6 : -3.6);
        tc.pos = newPos;
        tc.mesh.group.rotation.y =
          axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI;
        tc.mesh.group.position.set(axis === 'x' ? newPos : tc.coord, 0, axis === 'x' ? tc.coord : newPos);
        continue;
      }

      if (distPlayerSq < (this.activeVehicle ? 20.25 : 42.25) && !stopped) {
        if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 16) {
          this.sound.playCrash();
          this.applyDamageToPlayer(6, false, true);
          this.activeVehicle.data.health = Math.max(0, this.activeVehicle.data.health - 12);
          this.activeVehicle.speed *= -0.35;
          this.addCrimeHeat(14, 'Gaari takra gayi! Driver naraz ho gaya!');
        }
        stopped = true;
      }

      // Same-lane vehicle spacing so traffic cars don't merge inside each other
      if (!stopped) {
        for (let j = 0; j < this.trafficCars.length; j++) {
          if (j === k) continue;
          const other = this.trafficCars[j];
          if (other.axis !== tc.axis || other.dir !== tc.dir) continue;
          if (Math.abs(other.coord - tc.coord) > 1.8) continue;
          const ahead = (other.pos - tc.pos) * tc.dir;
          if (ahead > 0 && ahead < 9.5) {
            stopped = true;
            break;
          }
        }
      }

      if (!stopped) {
        tc.pos += tc.dir * tc.maxSpeed * dt;
        const maxPos = tc.axis === 'x' ? 340 : BEACH_Z - 14;
        if (tc.pos > maxPos) tc.pos = -340;
        if (tc.pos < -340) tc.pos = maxPos;
        if (distPlayerSq < 16900) {
          const rotDelta = tc.maxSpeed * dt * 2.2;
          for (let w = 0; w < tc.mesh.wheels.length; w++) {
            tc.mesh.wheels[w].rotation.x += rotDelta;
          }
        }
      }
      const nx = tc.axis === 'x' ? tc.pos : tc.coord;
      const nz = tc.axis === 'x' ? tc.coord : tc.pos;
      tc.mesh.group.position.set(nx, 0, nz);
    }
  }

  private updateActors(dt: number) {
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();

    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      const dx = px - a.x;
      const dz = pz - a.z;
      const dist = Math.hypot(dx, dz);

      if (a.role === 'ally') {
        // Follow player & engage nearby hostile enemies/police
        let target: PedActor | null = null;
        let td = 26;
        this.actors.forEach((o) => {
          if (o === a) return;
          if ((o.role === 'enemy' && o.hostile) || o.role === 'police' || o.role === 'thief') {
            const d = Math.hypot(o.x - a.x, o.z - a.z);
            if (d < td) {
              td = d;
              target = o;
            }
          }
        });
        if (target) {
          const tActor = target as PedActor;
          a.rotY = Math.atan2(tActor.x - a.x, tActor.z - a.z);
          a.attackCd -= dt;
          if (a.attackCd <= 0) {
            a.attackCd = 0.7;
            this.sound.playShot('pistol');
            this.damageActor(tActor, 18);
          }
        } else if (dist > 4.5) {
          a.rotY = Math.atan2(dx, dz);
          a.x += Math.sin(a.rotY) * a.speed * dt;
          a.z += Math.cos(a.rotY) * a.speed * dt;
          a.walkPhase += dt * 7;
        }
      } else if (a.role === 'enemy') {
        if (a.riskyTarget) {
          if (a.targetMarker) {
            a.targetMarker.position.y = 2.8 + Math.sin(this.elapsed * 5.2) * 0.28;
            a.targetMarker.rotation.y += dt * 3.0;
          }
          if (this.save.activeJob?.id === 'risky_kill') {
            this.save.activeJob.targetX = a.x;
            this.save.activeJob.targetZ = a.z;
            if (this.save.waypoint) {
              this.save.waypoint.x = a.x;
              this.save.waypoint.z = a.z;
            }
            this.world.waypointGroup.position.set(a.x, 0, a.z);
          }
        }
        // Only fight back if player actually attacks them first (or is a risky hit target)
        if (a.hostile) {
          a.rotY = Math.atan2(dx, dz);
          if (dist > 10) {
            a.x += Math.sin(a.rotY) * a.speed * dt;
            a.z += Math.cos(a.rotY) * a.speed * dt;
            a.walkPhase += dt * 6;
          }
          a.attackCd -= dt;
          if (
            a.attackCd <= 0 &&
            dist < 20 &&
            this.mode === 'playing' &&
            (dist < 5 || this.hasLineOfSight(a.x, a.z, px, pz))
          ) {
            a.attackCd = 1.7;
            if (dist >= 5) {
              this.sound.playShot('pistol');
            } else {
              a.meleeAnim = 0.34;
            }
            this.applyDamageToPlayer(dist < 5 ? 2 : 5, dist >= 5);
          }
        }
      } else if (a.role === 'police') {
        a.rotY = Math.atan2(dx, dz);
        if (dist > 3.2) {
          a.x += Math.sin(a.rotY) * 4.8 * dt;
          a.z += Math.cos(a.rotY) * 4.8 * dt;
          a.walkPhase += dt * 7.5;
        }
        a.attackCd -= dt;
        if (dist < 2.6 && this.save.wantedStars > 0 && this.mode === 'playing' && !this.activeVehicle) {
          this.handleBusted();
          return;
        } else if (
          a.attackCd <= 0 &&
          dist < 22 &&
          this.save.wantedStars >= 2 &&
          this.mode === 'playing' &&
          this.hasLineOfSight(a.x, a.z, px, pz)
        ) {
          a.attackCd = 1.65;
          this.sound.playShot('pistol');
          this.applyDamageToPlayer(5, true);
        } else if (a.attackCd <= 0 && dist < 4.5 && this.mode === 'playing') {
          a.attackCd = 1.3;
          a.meleeAnim = 0.36;
          this.applyDamageToPlayer(2, false); // danda hit
        }
      } else if (a.role === 'thief') {
        if (dist < 3.4 && this.save.activeJob?.id === 'police') {
          this.scene.remove(a.rig.group);
          this.actors.splice(i, 1);
          this.completeActiveJob();
          continue;
        }
        if (dist < 22) {
          a.rotY = Math.atan2(-dx, -dz);
          a.x += Math.sin(a.rotY) * 3.2 * dt;
          a.z += Math.cos(a.rotY) * 3.2 * dt;
          a.walkPhase += dt * 6;
        }
      } else {
        // Vehicle ramming a pedestrian gently builds crime heat (no instant police)
        if (
          this.activeVehicle &&
          this.mode === 'playing' &&
          dist < 2.4 &&
          Math.abs(this.activeVehicle.speed) > 6 &&
          a.fleeTimer <= 0
        ) {
          a.fleeTimer = 5;
          a.hp -= 35;
          this.addCrimeHeat(14, 'Hit NPC!');
          if (a.hp <= 0) {
            this.scene.remove(a.rig.group);
            this.actors.splice(i, 1);
            continue;
          }
        }
        // Recycle distant civilian pedestrians onto sidewalks near the player
        // Stationary landmark citizens stand & breathe naturally (and flee if hit by car)
        if (a.stationary && a.fleeTimer <= 0) {
          if (dist < 10) {
            const targetRot = Math.atan2(dx, dz);
            const rDiff = Math.atan2(Math.sin(targetRot - a.rotY), Math.cos(targetRot - a.rotY));
            a.rotY += rDiff * Math.min(1, 3.2 * dt);
          }
        } else if (dist > 115 && this.mode === 'playing') {
          const axis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
          const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
          const coordArr = axis === 'x' ? ROAD_COORDS_Z : ROAD_COORDS_X;
          const playerCross = axis === 'x' ? pz : px;
          const nearCoords = coordArr.filter((v) => Math.abs(v - playerCross) <= 95);
          const pickCoord =
            nearCoords.length > 0
              ? nearCoords[Math.floor(Math.random() * nearCoords.length)]
              : coordArr[Math.floor(Math.random() * coordArr.length)];
          const sideOff = Math.random() < 0.5 ? 9.8 : -9.8;
          const alongOff = (28 + Math.random() * 68) * (Math.random() < 0.5 ? 1 : -1);
          a.axis = axis;
          a.dir = dir;
          a.fleeTimer = 0;
          if (axis === 'x') {
            a.x = Math.max(-320, Math.min(320, px + alongOff));
            a.z = Math.max(-300, Math.min(BEACH_Z - 12, pickCoord + sideOff));
          } else {
            a.x = Math.max(-320, Math.min(320, pickCoord + sideOff));
            a.z = Math.max(-300, Math.min(BEACH_Z - 12, pz + alongOff));
          }
        } else if (a.fleeTimer > 0) {
          a.fleeTimer -= dt;
          a.rotY = Math.atan2(-dx, -dz);
          a.x += Math.sin(a.rotY) * 4.4 * dt;
          a.z += Math.cos(a.rotY) * 4.4 * dt;
          a.walkPhase += dt * 8;
        } else if (dist < 8 && this.save.level >= 4) {
          // Salaam wave!
          a.rotY = Math.atan2(dx, dz);
          a.rig.rightArm.rotation.x = -Math.PI * 0.72;
          a.saluteTimer = 0.2;
        } else {
          if (a.axis === 'x') {
            a.x += a.dir * a.speed * dt;
            if (Math.abs(a.x) > 320) a.dir = a.dir === 1 ? -1 : 1;
            a.rotY = a.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            a.z += a.dir * a.speed * dt;
            if (a.z > BEACH_Z - 12 || a.z < -300) a.dir = a.dir === 1 ? -1 : 1;
            a.rotY = a.dir === 1 ? 0 : Math.PI;
          }
          a.walkPhase += dt * 5;
        }
      }

      // Clamp to playable bounds
      a.x = Math.max(-WORLD_HALF + 30, Math.min(WORLD_HALF - 30, a.x));
      a.z = Math.max(-WORLD_HALF + 30, Math.min(SEA_Z - 10, a.z));
      a.rig.group.position.set(a.x, 0, a.z);
      a.rig.group.rotation.y = a.rotY;

      // Tick per-actor melee swing & hit recoil timers
      if (a.meleeAnim && a.meleeAnim > 0) a.meleeAnim = Math.max(0, a.meleeAnim - dt);
      if (a.hitFlash && a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);

      // Animate realistic GLB or procedural rig only when within visible range
      if (dist < 105) {
        if (a.rig.hasGlb) {
          const isMoving =
            a.fleeTimer > 0 ||
            (!a.stationary && a.saluteTimer <= 0 && a.speed > 0.2);
          const speedNorm =
            a.fleeTimer > 0 || a.role === 'police'
              ? 0.95
              : isMoving
                ? 0.55
                : 0;
          const actorMeleeP =
            a.meleeAnim && a.meleeAnim > 0
              ? Math.max(0, Math.min(1, 1 - a.meleeAnim / 0.36))
              : undefined;
          updateGlbCharacterMotion(a.rig, {
            speedNorm,
            walkPhase: a.walkPhase,
            elapsed: this.elapsed,
            dt,
            saluting: a.saluteTimer > 0,
            meleeProgress: actorMeleeP,
            meleeKind: a.role === 'police' ? 'swing' : 'punch_r',
            hitRecoil: (a.hitFlash ?? 0) > 0,
          });
          if (a.saluteTimer > 0) a.saluteTimer -= dt;
        } else {
          const swing = a.stationary && a.fleeTimer <= 0 ? 0 : Math.sin(a.walkPhase) * 0.45;
          a.rig.leftLeg.rotation.x = swing;
          a.rig.rightLeg.rotation.x = -swing;
          if (a.saluteTimer > 0) {
            a.saluteTimer -= dt;
          } else {
            a.rig.leftArm.rotation.x = -swing * 0.6;
            a.rig.rightArm.rotation.x = swing * 0.6;
          }
        }
      } else if (a.saluteTimer > 0) {
        a.saluteTimer -= dt;
      }
    }
  }

  private updatePolice(dt: number) {
    this.sound.updateSiren(dt, this.save.wantedStars);

    // During risky mission, run an exact 3-minute (180s) police activity timer
    if (this.save.activeJob?.isRisky && (this.save.activeJob.policeTimerLeft ?? 0) > 0) {
      this.save.activeJob.policeTimerLeft = Math.max(
        0,
        (this.save.activeJob.policeTimerLeft ?? 0) - dt
      );
      this.save.crimeHeatSeconds = this.save.activeJob.policeTimerLeft;
      if (this.save.activeJob.policeTimerLeft === 0) {
        this.clearPolice();
        this.showToast('3 min police chase khatam! Ab mission poora karo.', 'info', 4.0);
      }
    } else if (this.save.crimeHeatSeconds > 0) {
      // Slowly cool crime heat when out of trouble
      this.save.crimeHeatSeconds = Math.max(
        0,
        this.save.crimeHeatSeconds - dt * (this.save.wantedStars > 0 ? 0.5 : 0.45)
      );
      if (this.save.crimeHeatSeconds === 0 && this.save.wantedStars > 0) {
        this.clearPolice();
        this.showToast('Police chase khatam ho gayi!', 'info');
      }
    }

    if (this.save.wantedStars <= 0) return;

    const px = this.getPlayerX();
    const pz = this.getPlayerZ();

    // Spawn police officers / cruisers up to wantedStars count
    this.policeSpawnTimer -= dt;
    const officerCount = this.actors.filter((a) => a.role === 'police').length;
    if (this.policeSpawnTimer <= 0 && officerCount < Math.min(5, this.save.wantedStars + 1)) {
      this.policeSpawnTimer = 6.5;
      const ang = Math.random() * Math.PI * 2;
      const ox = Math.max(-360, Math.min(360, px + Math.cos(ang) * 42));
      const oz = Math.max(-360, Math.min(BEACH_Z - 8, pz + Math.sin(ang) * 42));
      const rig = createCharacterRig({
        isPolice: true,
        contactShadowTex: this.textures.contactShadow,
      });
      rig.group.position.set(ox, 0, oz);
      this.charModels?.applyToRig(rig, 'realistic_man', 1.02);
      this.scene.add(rig.group);
      this.actors.push({
        rig,
        x: ox,
        z: oz,
        rotY: 0,
        axis: 'x',
        dir: 1,
        speed: 4.8,
        walkPhase: 0,
        saluteTimer: 0,
        fleeTimer: 0,
        hp: 85,
        hostile: true,
        attackCd: 1.0,
        role: 'police',
        modelKey: 'realistic_man',
      });
    }

    if (this.policeCars.length < Math.min(3, Math.ceil(this.save.wantedStars / 2))) {
      const ang = Math.random() * Math.PI * 2;
      const cx = Math.max(-360, Math.min(360, px + Math.cos(ang) * 70));
      const cz = Math.max(-360, Math.min(BEACH_Z - 10, pz + Math.sin(ang) * 70));
      const mesh = createVehicleMesh('corolla', 0xffffff, this.textures.contactShadow, true);
      mesh.group.position.set(cx, 0, cz);
      this.scene.add(mesh.group);
      this.policeCars.push({ mesh, x: cx, z: cz, rotY: 0, speed: 0, hp: 160 });
    }

    const flash = Math.floor(this.elapsed * 8) % 2 === 0;
    this.policeCars.forEach((pc) => {
      if (pc.mesh.sirenRed && pc.mesh.sirenBlue) {
        (pc.mesh.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.4 : 0.2;
        (pc.mesh.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 2.4;
      }
      const dx = px - pc.x;
      const dz = pz - pc.z;
      const dist = Math.hypot(dx, dz);
      pc.rotY = Math.atan2(dx, dz);
      const spd = dist > 10 ? 15 + this.save.wantedStars * 1.4 : 0;
      pc.x += Math.sin(pc.rotY) * spd * dt;
      pc.z += Math.cos(pc.rotY) * spd * dt;
      pc.mesh.group.position.set(pc.x, 0, pc.z);
      pc.mesh.group.rotation.y = pc.rotY;
      pc.mesh.wheels.forEach((w) => (w.rotation.x += spd * dt * 2));
      if (dist < 4.2 && this.mode === 'playing') {
        if (!this.activeVehicle || Math.abs(this.activeVehicle.speed) < 2.2) {
          this.handleBusted();
        } else {
          this.applyDamageToPlayer(2 * dt, false);
        }
      }
    });
  }

  private updatePlayerAndVehicle(dt: number) {
    // Finish active reload timer
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0 && this.reloadWeaponId) {
        const w = WEAPONS[this.reloadWeaponId];
        if (w && !w.isMelee && w.magSize > 0) {
          const cur = this.getMagAmmo(w.id);
          const need = w.magSize - cur;
          const take = Math.min(need, this.save.ammo);
          this.save.magAmmo[w.id] = cur + take;
          this.save.ammo -= take;
        }
        this.reloadWeaponId = null;
        this.reloadTimer = 0;
        this.persistNow();
        this.emitHud();
      }
    }

    // Combine keyboard + touch joystick + dedicated steering/reverse buttons
    let mx = this.input.moveX;
    let my = this.input.moveY;
    if (this.input.steerLeft) mx -= 1;
    if (this.input.steerRight) mx += 1;
    if (this.input.reverse) my -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my -= 1;
    const len = Math.hypot(mx, my);
    if (len < 0.12) {
      // Deadzone stops resting thumb micro-jitter
      mx = 0;
      my = 0;
    } else if (len > 1) {
      mx /= len;
      my /= len;
    }

    const sprinting = this.input.sprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const braking = this.input.brake;
    if (this.input.jump) {
      this.triggerJump();
      this.input.jump = false;
    }
    if (this.input.fire) {
      this.performFireOrAttack();
    }

    if (this.input.camDeltaX !== 0) {
      this.camYaw -= this.input.camDeltaX * 0.006;
      this.input.camDeltaX = 0;
    }

    // Active driving
    if (this.activeVehicle) {
      const lv = this.activeVehicle;
      const def = VEHICLES[lv.data.type];
      const outOfFuel = lv.data.fuel <= 0;
      const broken = lv.data.health <= 0;

      if (!outOfFuel && !broken) {
        if (Math.abs(my) > 0.05) {
          lv.speed += my * def.accel * dt;
        } else {
          lv.speed *= Math.max(0, 1 - 2.2 * dt);
        }
        if (braking) {
          lv.speed *= Math.max(0, 1 - 6.5 * dt);
        }
        lv.speed = Math.max(-def.maxSpeed * 0.48, Math.min(def.maxSpeed, lv.speed));
      } else {
        lv.speed *= Math.max(0, 1 - 3.5 * dt);
        if (Math.abs(my) > 0.4 && this.toastTimer <= 0) {
          this.showToast(
            outOfFuel
              ? 'Petrol khatam! Utar kar Push dabao aur pump le jao.'
              : 'Gaari kharab ho gayi! Mechanic se theek karwao.',
            'warn',
            2.8
          );
        }
      }

      // Frame-rate-independent smooth steering interpolation for mobile & keyboard
      const steerDamp = 1 - Math.exp(-10 * dt);
      lv.steer += (mx - lv.steer) * steerDamp;

      if (Math.abs(lv.speed) > 0.35 || Math.abs(lv.steer) > 0.15) {
        const dirSign = lv.speed >= -0.05 ? 1 : -1;
        const speedFactor = Math.max(0.32, Math.min(1, Math.abs(lv.speed) / 8));
        lv.data.rotY -= lv.steer * def.turnSpeed * dirSign * speedFactor * dt;
      }

      const distMoved = Math.abs(lv.speed) * dt;
      const nx = lv.mesh.group.position.x + Math.sin(lv.data.rotY) * lv.speed * dt;
      const nz = lv.mesh.group.position.z + Math.cos(lv.data.rotY) * lv.speed * dt;
      const res = this.resolveCollisions(nx, nz, def.width * 0.72);
      if (res.hit && Math.abs(lv.speed) > 16) {
        this.sound.playCrash();
        this.applyDamageToPlayer(6, false, true);
        lv.data.health = Math.max(0, lv.data.health - 14);
        lv.speed *= -0.35;
      }
      lv.data.x = res.x;
      lv.data.z = res.z;
      lv.mesh.group.position.set(res.x, 0, res.z);
      lv.mesh.group.rotation.y = lv.data.rotY;
      lv.mesh.wheels.forEach((w) => (w.rotation.x += lv.speed * dt * 2.1));

      if (!outOfFuel && distMoved > 0.01) {
        lv.data.fuel = Math.max(0, lv.data.fuel - distMoved * def.fuelBurnPerMeter);
      }

      if (lv.data.type === 'bike') {
        // Gentle bike lean into turns with rider visibly gripping handlebars
        const speedLean = Math.min(1, Math.abs(lv.speed) / 14);
        const targetLean = -lv.steer * 0.24 * speedLean;
        this.bikeLean += (targetLean - this.bikeLean) * (1 - Math.exp(-9 * dt));
        lv.mesh.group.rotation.z = this.bikeLean;
        const shootingPistol = this.input.fire && this.save.equippedWeapon === 'pistol';
        this.applyBikeRiderPose(shootingPistol);
      } else {
        // Keep hidden player rig synced for cars/rickshaw
        this.playerRig.group.position.set(res.x, 0, res.z);
        this.playerRig.group.rotation.y = lv.data.rotY;
      }

      // Smooth frame-rate-independent chase camera behind vehicle
      const targetYaw = lv.data.rotY + Math.PI;
      const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
      this.camYaw += diff * (1 - Math.exp(-5.2 * dt));
      this.sound.updateEngine(!outOfFuel && !broken, lv.speed / def.maxSpeed, lv.data.type === 'bike');
    } else {
      this.sound.updateEngine(false, 0, false);
      // On-foot jump gravity physics
      if (this.playerY > 0 || this.playerVy > 0) {
        this.playerY += this.playerVy * dt;
        this.playerVy -= 22 * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.playerVy = 0;
        }
      }

      // On-foot movement relative to camera yaw
      const camForwardX = -Math.sin(this.camYaw);
      const camForwardZ = -Math.cos(this.camYaw);
      const camRightX = Math.cos(this.camYaw);
      const camRightZ = -Math.sin(this.camYaw);

      const moveWorldX = camRightX * mx + camForwardX * my;
      const moveWorldZ = camRightZ * mx + camForwardZ * my;
      const moving = Math.hypot(moveWorldX, moveWorldZ) > 0.08;

      const pushing = this.pushingVehicle !== null;
      const canSprint = sprinting && this.save.energy > 5 && !pushing && !this.isCrouching && !this.isAiming;
      const speed = pushing ? 3.2 : this.isCrouching ? 3.1 : this.isAiming ? 3.9 : canSprint ? 10.5 : 6.4;

      if (moving) {
        const moveYaw = this.isAiming ? this.camYaw + Math.PI : Math.atan2(moveWorldX, moveWorldZ);
        const yawDiff = Math.atan2(
          Math.sin(moveYaw - this.playerRig.group.rotation.y),
          Math.cos(moveYaw - this.playerRig.group.rotation.y)
        );
        this.playerRig.group.rotation.y += yawDiff * (1 - Math.exp(-15 * dt));
        const nx = this.playerRig.group.position.x + moveWorldX * speed * dt;
        const nz = this.playerRig.group.position.z + moveWorldZ * speed * dt;
        const res = this.resolveCollisions(nx, nz, 0.55);
        this.playerRig.group.position.set(res.x, this.playerY, res.z);

        if (pushing && this.pushingVehicle) {
          const pv = this.pushingVehicle;
          pv.data.x = res.x + Math.sin(moveYaw) * 2.8;
          pv.data.z = res.z + Math.cos(moveYaw) * 2.8;
          pv.data.rotY = moveYaw;
          pv.mesh.group.position.set(pv.data.x, 0, pv.data.z);
          pv.mesh.group.rotation.y = moveYaw;
          pv.mesh.wheels.forEach((w) => (w.rotation.x += speed * dt * 1.8));
          this.save.energy = Math.max(0, this.save.energy - 5 * dt);
        }

        if (canSprint) {
          this.save.energy = Math.max(0, this.save.energy - 4.5 * dt);
        } else {
          this.save.energy = Math.min(100, this.save.energy + 2.5 * dt);
        }
        this.walkPhase += dt * (canSprint ? 13 : 8.5);
        if (this.playerY <= 0.05) this.sound.playStep(dt, canSprint);
        const swing = this.playerY > 0.08 ? 0.5 : Math.sin(this.walkPhase) * (canSprint ? 0.65 : 0.42);
        this.playerRig.leftLeg.rotation.set(swing, 0, 0);
        this.playerRig.rightLeg.rotation.set(-swing, 0, 0);
        this.playerRig.leftShin.rotation.x = this.playerY > 0.08 ? 0.45 : Math.max(0, -swing * 0.45);
        this.playerRig.rightShin.rotation.x = this.playerY > 0.08 ? 0.45 : Math.max(0, swing * 0.45);
        this.playerRig.leftArm.rotation.set(-swing * 0.6, 0, 0);
        if (this.meleeAnim <= 0 && !this.isAiming) {
          this.playerRig.rightArm.rotation.set(swing * 0.6, 0, 0);
        }
      } else {
        this.playerRig.group.position.y = this.playerY;
        if (this.isAiming) {
          this.playerRig.group.rotation.y = this.camYaw + Math.PI;
        }
        const idleLeg = this.playerY > 0.08 ? 0.35 : this.isCrouching ? 0.42 : 0;
        const idleKnee = this.playerY > 0.08 ? 0.4 : this.isCrouching ? 0.55 : 0;
        const dampIdle = Math.min(1, 10 * dt);
        this.playerRig.leftLeg.rotation.x += (idleLeg - this.playerRig.leftLeg.rotation.x) * dampIdle;
        this.playerRig.rightLeg.rotation.x += (-idleLeg * 0.35 - this.playerRig.rightLeg.rotation.x) * dampIdle;
        this.playerRig.leftLeg.rotation.z *= 1 - dampIdle;
        this.playerRig.rightLeg.rotation.z *= 1 - dampIdle;
        this.playerRig.leftShin.rotation.x += (idleKnee - this.playerRig.leftShin.rotation.x) * dampIdle;
        this.playerRig.rightShin.rotation.x += (idleKnee - this.playerRig.rightShin.rotation.x) * dampIdle;
        this.playerRig.leftArm.rotation.x *= 1 - dampIdle;
        this.playerRig.leftArm.rotation.z *= 1 - dampIdle;
        if (this.meleeAnim <= 0 && !this.isAiming) {
          this.playerRig.rightArm.rotation.x *= 1 - dampIdle;
          this.playerRig.rightArm.rotation.z *= 1 - dampIdle;
        }
        this.save.energy = Math.min(100, this.save.energy + (this.isCrouching ? 6.5 : 4.5) * dt);
      }

      // Advance punch / melee animation and trigger damage right at peak extension impact
      let meleeProgress: number | undefined = undefined;
      if (this.meleeAnim > 0) {
        this.meleeAnim = Math.max(0, this.meleeAnim - dt);
        meleeProgress = Math.max(0, Math.min(1, 1 - this.meleeAnim / Math.max(0.1, this.meleeDuration)));
        if (this.meleeHitPending && meleeProgress >= 0.3) {
          this.meleeHitPending = false;
          this.resolveMeleeHit();
        }
        if (this.meleeAnim <= 0) {
          if (this.meleeHitPending) {
            this.meleeHitPending = false;
            this.resolveMeleeHit();
          }
          meleeProgress = undefined;
        }
      }

      // Smooth crouch/sit posture scale (procedural vs realistic GLB)
      if (this.playerRig.hasGlb) {
        const isMovingOnFoot = moving && this.playerY <= 0.08;
        updateGlbCharacterMotion(this.playerRig, {
          speedNorm: isMovingOnFoot ? (canSprint ? 1.0 : pushing ? 0.35 : 0.58) : 0,
          walkPhase: this.walkPhase,
          elapsed: this.elapsed,
          dt,
          crouching: this.isCrouching,
          inAir: this.playerY > 0.08,
          pushing,
          meleeProgress,
          meleeKind: this.meleeKind,
          aiming: this.isAiming,
          hitRecoil: this.hitFlash > 0.14,
        });
        this.playerRig.group.scale.y = 1.0;
      } else {
        const targetScaleY = this.isCrouching ? 0.78 : 1.0;
        this.playerRig.group.scale.y += (targetScaleY - this.playerRig.group.scale.y) * Math.min(1, 10 * dt);

        if (this.isAiming && meleeProgress === undefined) {
          this.playerRig.rightArm.rotation.x = -1.48;
        }

        if (meleeProgress !== undefined) {
          const snap =
            meleeProgress < 0.38
              ? meleeProgress / 0.38
              : Math.max(0, 1 - (meleeProgress - 0.38) / 0.62);
          if (this.meleeKind === 'punch_l') {
            this.playerRig.leftArm.rotation.x = -1.55 * snap;
          } else {
            this.playerRig.rightArm.rotation.x = -1.55 * snap;
          }
        }
      }
    }

    const px = this.getPlayerX();
    const pz = this.getPlayerZ();

    // Check active job arrival (skip auto-arrival for police catch & risky_kill target elimination)
    if (
      this.save.activeJob &&
      this.save.activeJob.id !== 'police' &&
      this.save.activeJob.id !== 'risky_kill'
    ) {
      const j = this.save.activeJob;
      j.timeLeft = Math.max(0, j.timeLeft - dt);
      const d = Math.hypot(px - j.targetX, pz - j.targetZ);
      if (d < 12) {
        this.completeActiveJob();
      } else if (j.timeLeft <= 0) {
        const wasRisky = Boolean(j.isRisky);
        if (wasRisky) this.clearPolice();
        this.showToast('Job time khatam ho gaya!', 'danger');
        this.save.activeJob = null;
        this.clearWaypoint();
        this.updateWaypointVisual();
      }
    } else if (this.save.activeJob?.id === 'risky_kill') {
      this.save.activeJob.timeLeft = Math.max(0, this.save.activeJob.timeLeft - dt);
      if (this.save.activeJob.timeLeft <= 0) {
        this.actors = this.actors.filter((a) => {
          if (a.riskyTarget) {
            this.scene.remove(a.rig.group);
            return false;
          }
          return true;
        });
        this.clearPolice();
        this.showToast('Target bhaag gaya! Mission time khatam.', 'danger');
        this.save.activeJob = null;
        this.clearWaypoint();
        this.updateWaypointVisual();
      }
    }

    // Clear custom waypoint when arrived (do NOT clear active job GPS!)
    if (this.save.waypoint && !this.save.activeJob) {
      const dw = Math.hypot(px - this.save.waypoint.x, pz - this.save.waypoint.z);
      if (dw < 9) {
        this.showToast(`Manzil aa gayi: ${this.save.waypointLabel ?? 'Waypoint'}`, 'success');
        this.save.waypoint = null;
        this.save.waypointLabel = null;
        this.updateWaypointVisual();
      }
    }

    // Update 3D ground GPS chevrons & overhead direction arrow along the roads
    this.updateGpsGuideVisuals(px, pz);

    // Rock-solid chase camera: single smoothed focus point + rigid offset stops all vertical pitch bobbing!
    const isBike = this.activeVehicle?.data.type === 'bike';
    const dist = this.activeVehicle ? (isBike ? 7.6 : 9.6) : this.isAiming ? 3.9 : 6.4;
    const focusY = this.activeVehicle
      ? (isBike ? 1.45 : 1.6)
      : (this.isCrouching ? 1.3 : 1.75) + this.playerY * 0.45;
    const camHeightOffset = this.activeVehicle
      ? (isBike ? 1.65 : 2.35)
      : this.isAiming
        ? 0.42
        : 1.45;
    const shoulder = this.isAiming && !this.activeVehicle ? 0.65 : 0;
    const rightX = Math.cos(this.camYaw) * shoulder;
    const rightZ = -Math.sin(this.camYaw) * shoulder;

    _camTarget.set(px + rightX * 0.55, focusY, pz + rightZ * 0.55);
    if (!this.camFocusInit || this.camFocus.distanceToSquared(_camTarget) > 256) {
      this.camFocus.copy(_camTarget);
      this.camFocusInit = true;
    } else {
      const damp = 1 - Math.exp(-13.5 * dt);
      this.camFocus.x += (_camTarget.x - this.camFocus.x) * damp;
      this.camFocus.z += (_camTarget.z - this.camFocus.z) * damp;
      // Keep vertical focus rock-steady with frame-rate-independent damping
      this.camFocus.y += (_camTarget.y - this.camFocus.y) * (1 - Math.exp(-8.5 * dt));
    }

    _camDesired.set(
      this.camFocus.x + Math.sin(this.camYaw) * dist + rightX * 0.45,
      this.camFocus.y + camHeightOffset,
      this.camFocus.z + Math.cos(this.camYaw) * dist + rightZ * 0.45
    );
    this.camera.position.copy(_camDesired);
    this.camera.lookAt(this.camFocus);
  }

  private updateSurvival(dt: number) {
    const isNight = this.save.timeMinutes < 360 || this.save.timeMinutes >= 1200;
    // Gentle survival decay so player feels realism without frustrating rapid death
    this.save.hunger = Math.max(0, this.save.hunger - dt * 0.14);
    this.save.sleep = Math.max(0, this.save.sleep - dt * (isNight ? 0.16 : 0.08));

    // GTA 5 Michael-style automatic health regeneration when out of combat
    if (this.timeSinceLastHit >= 3.5 && this.save.health > 0 && this.save.health < this.save.maxHealth) {
      const wellFed = this.save.hunger > 0 && this.save.sleep > 0;
      const cap = wellFed ? this.save.maxHealth : this.save.maxHealth * 0.5;
      if (this.save.health < cap) {
        this.save.health = Math.min(cap, this.save.health + (wellFed ? 14 : 6) * dt);
      }
    }

    // Warn early when hunger or sleep drops below 15%
    if (this.lowNeedWarnCd <= 0 && (this.save.hunger < 15 || this.save.sleep < 15)) {
      this.lowNeedWarnCd = 45;
      if (this.save.hunger < 15) {
        this.showToast('Bhook kam ho gayi hai! Dhaba se khana khao.', 'warn', 3.5);
      } else {
        this.showToast('Neend aa rahi hai! Ghar ja kar rest karo.', 'warn', 3.5);
      }
    }

    // Exact rule: Hunger 0 or Sleep 0 loses 5 HP per minute!
    if (this.save.hunger <= 0) {
      this.hungerDecayAccum += dt;
      if (this.hungerDecayAccum >= 60) {
        this.hungerDecayAccum = 0;
        this.applyDamageToPlayer(5, false);
        this.showToast('Bhook 0 hai! -5 HP. Dhaba ya Hotel se khao.', 'danger');
      }
    } else {
      this.hungerDecayAccum = 0;
    }

    if (this.save.sleep <= 0) {
      this.sleepDecayAccum += dt;
      if (this.sleepDecayAccum >= 60) {
        this.sleepDecayAccum = 0;
        this.applyDamageToPlayer(5, false);
        this.showToast('Neend 0 hai! -5 HP. Ghar ja kar so jao.', 'danger');
      }
    } else {
      this.sleepDecayAccum = 0;
    }

    // Periodic ambient phone call with missions (minimum 2 real-life minutes between calls)
    this.phoneEventTimer -= dt;
    if (this.phoneEventTimer <= 0 && !this.incomingCall && !this.save.activeJob) {
      this.phoneEventTimer = 125 + Math.floor(Math.random() * 35);
      const calls: Array<{ sender: string; line: string; jobId: JobId }> = [
        {
          sender: 'Parcel Express',
          line: 'Ek urgent parcel pickup + drop hai! $240 cash milega, accept karo?',
          jobId: 'parcel_delivery',
        },
        {
          sender: 'Pizza Shop',
          line: 'Garma-garam Pizza Delivery ready hai! Bike sath milegi — $180 cash.',
          jobId: 'pizza_delivery',
        },
        {
          sender: 'Taxi Control',
          line: '3 alag sawariyan hain sheher mein! Taxi ready hai — $500 total fare.',
          jobId: 'taxi',
        },
        {
          sender: 'Secret Buyer',
          line: 'Optional car theft offer hai! Buyer tak deliver kar ke $700 kamao.',
          jobId: 'car_heist',
        },
      ];
      const pick = calls[Math.floor(Math.random() * calls.length)];
      this.incomingCall = pick;
      this.save.messages.unshift({
        id: `m_${Date.now()}`,
        sender: pick.sender,
        text: pick.line,
        time: this.formatTime(this.save.timeMinutes),
        read: false,
      });
      this.save.messages = this.save.messages.slice(0, 18);
      this.sound.playPhoneRing();
    }
  }

  private formatTime(mins: number): string {
    const h = Math.floor(mins / 60) % 24;
    const m = Math.floor(mins % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  private computePrompt(): NearbyPrompt | null {
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();

    // Nearby live vehicle OR street NPC traffic car when on foot
    if (!this.activeVehicle) {
      for (const lv of this.liveVehicles) {
        const d = Math.hypot(lv.mesh.group.position.x - px, lv.mesh.group.position.z - pz);
        if (d < 5.2) {
          const def = VEHICLES[lv.data.type];
          return {
            id: `veh_${lv.data.id}`,
            label: `Enter ${def.name}`,
            sublabel: `${lv.data.fuel.toFixed(1)}/${def.tankLiters}L · ${Math.round(lv.data.health)} HP`,
            kind: 'vehicle',
            vehicleId: lv.data.id,
          };
        }
      }
      const tc = this.getNearestTrafficCar(5.2);
      if (tc) {
        const def = VEHICLES[tc.type];
        return {
          id: `traffic_veh`,
          label: `Drive ${def.name}`,
          sublabel: 'Street Car · Ready to drive',
          kind: 'vehicle',
        };
      }
    }

    // Nearby city location — show Enter precisely at entrance
    for (const loc of CITY_LOCATIONS) {
      const d = Math.hypot(loc.x - px, loc.z - pz);
      const triggerDist =
        loc.subType === 'petrol'
          ? 12
          : loc.subType === 'park' || loc.subType === 'beach'
            ? Math.min(loc.radius, 18)
            : Math.min(loc.radius, 8.8);
      if (d <= triggerDist) {
        return {
          id: `loc_${loc.id}`,
          label: `Enter ${loc.name}`,
          sublabel:
            loc.subType === 'petrol'
              ? `Refuel $${PETROL_PRICE_PER_LITER}/L`
              : loc.subType === 'home'
                ? 'Bed · Safe · Wardrobe · Parking'
                : loc.description.slice(0, 42),
          kind: 'location',
          locationId: loc.id,
        };
      }
    }
    return null;
  }

  private buildMinimapEntities(): MinimapEntity[] {
    const list: MinimapEntity[] = [];
    this.liveVehicles.forEach((lv) => {
      if (lv === this.activeVehicle) return;
      list.push({
        x: lv.mesh.group.position.x,
        z: lv.mesh.group.position.z,
        type: 'vehicle',
        color: lv.data.owned ? '#10b981' : '#e4e4e7',
      });
    });
    this.policeCars.forEach((pc) => {
      list.push({ x: pc.x, z: pc.z, type: 'police', color: '#3b82f6' });
    });
    this.actors.forEach((a) => {
      if (a.role === 'enemy') {
        list.push({ x: a.x, z: a.z, type: 'enemy', color: '#ef4444' });
      } else if (a.role === 'police') {
        list.push({ x: a.x, z: a.z, type: 'police', color: '#3b82f6' });
      } else if (a.role === 'ally') {
        list.push({ x: a.x, z: a.z, type: 'ally', color: '#10b981' });
      }
    });
    return list;
  }

  private emitHud() {
    const px = this.getPlayerX();
    const pz = this.getPlayerZ();
    const armorDef = ARMORS.find((a) => a.id === this.save.armorId) ?? ARMORS[0];
    const tgt = this.getActiveTarget();
    const wp = this.save.waypoint;
    const wpDist = tgt ? Math.round(Math.hypot(tgt.x - px, tgt.z - pz)) : 0;
    const vDef = this.activeVehicle ? VEHICLES[this.activeVehicle.data.type] : null;
    const nearLiveVeh = !this.activeVehicle ? this.getNearestVehicle(5.2) : null;
    const nearTraffic = !this.activeVehicle && !nearLiveVeh ? this.getNearestTrafficCar(5.2) : null;
    const nearDef = nearLiveVeh
      ? VEHICLES[nearLiveVeh.data.type]
      : nearTraffic
        ? VEHICLES[nearTraffic.type]
        : null;
    const mgrSecLeft = this.save.showroomOwned
      ? Math.max(0, Math.floor((this.save.showroomManagerEndsAt - Date.now()) / 1000))
      : 0;
    const mechSecLeft = this.save.showroomOwned
      ? Math.max(0, Math.floor((this.save.garageMechanicEndsAt - Date.now()) / 1000))
      : 0;
    const isNight = this.save.timeMinutes < 372 || this.save.timeMinutes >= 1128;

    this.onHudUpdate({
      mode: this.mode,
      health: Math.round(this.save.health),
      maxHealth: this.save.maxHealth,
      armor: Math.round(this.save.armor),
      maxArmor: armorDef.maxArmor || 0,
      hunger: Math.round(this.save.hunger),
      sleep: Math.round(this.save.sleep),
      energy: Math.round(this.save.energy),
      cash: Math.round(this.save.cash),
      bank: Math.round(this.save.bank),
      safeCash: Math.round(this.save.safeCash),
      level: this.save.level,
      levelTitle: getLevelTitle(this.save.level),
      xp: this.save.xp,
      xpNext: getXpForNextLevel(this.save.level),
      respect: this.save.respect,
      day: this.save.day,
      timeMinutes: this.save.timeMinutes,
      isNight,
      wantedStars: this.save.wantedStars,
      crimeHeatSeconds: Math.round(this.save.crimeHeatSeconds),
      zoneName: getZoneName(px, pz),
      playerX: px,
      playerZ: pz,
      playerRotY: this.getPlayerRotY(),
      equippedWeapon: this.save.equippedWeapon,
      weaponName: (WEAPONS[this.save.equippedWeapon] ?? WEAPONS.fists).name,
      ammo: this.save.ammo,
      magAmmo: this.getMagAmmo(this.save.equippedWeapon),
      magSize: (WEAPONS[this.save.equippedWeapon] ?? WEAPONS.fists).magSize,
      isReloading: this.reloadTimer > 0,
      isAiming: this.isAiming,
      isCrouching: this.isCrouching,
      isJumping: this.playerY > 0.05,
      isEquippedStolen: this.save.stolenWeapons.includes(this.save.equippedWeapon),
      weaponsCarried: [...this.save.weaponsCarried],
      inVehicle: this.activeVehicle !== null,
      vehicleName: vDef?.name ?? '',
      vehicleType: this.activeVehicle?.data.type ?? null,
      vehicleSpeedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.4) : 0,
      vehicleFuel: this.activeVehicle?.data.fuel ?? 0,
      vehicleTankLiters: vDef?.tankLiters ?? 0,
      vehicleHealth: this.activeVehicle?.data.health ?? 0,
      vehicleMaxHealth: vDef?.maxHealth ?? 0,
      pushingVehicle: this.pushingVehicle !== null,
      nearVehicle: nearLiveVeh !== null || nearTraffic !== null,
      nearVehicleName: nearDef?.name ?? '',
      nearVehicleFuel: nearLiveVeh?.data.fuel ?? (nearDef ? nearDef.tankLiters * 0.8 : 0),
      nearVehicleTank: nearDef?.tankLiters ?? 0,
      nearVehicleHealth: nearLiveVeh?.data.health ?? (nearDef?.maxHealth ?? 0),
      nearVehicleMaxHealth: nearDef?.maxHealth ?? 0,
      nearVehicleStalled: nearLiveVeh ? nearLiveVeh.data.fuel <= 0.1 || nearLiveVeh.data.health <= 5 : false,
      activeJob: this.save.activeJob ? { ...this.save.activeJob } : null,
      waypoint: wp ? { ...wp } : null,
      waypointLabel: this.save.waypointLabel,
      waypointDistance: wpDist,
      prompt: this.mode === 'playing' ? this.computePrompt() : null,
      toast: this.toast,
      toastTone: this.toastTone,
      incomingCall: this.incomingCall,
      unreadMessages: this.save.messages.filter((m) => !m.read).length,
      jailTimeLeft: Math.ceil(this.save.jailTimeLeft),
      jailBailCost: Math.max(100, this.save.wantedStars * 100),
      hospitalBill: this.lastHospitalBill,
      hospitalPaidFromSafe: this.lastHospitalSafe,
      cashLostOnDeath: this.lastCashLost,
      minimapEntities: this.buildMinimapEntities(),
      saveSnapshot: { ...this.save },
      isMobileTouch: this.isMobileTouch,
      muted: this.save.muted,
      alliesCount: this.actors.filter((a) => a.role === 'ally').length,
      hitFlash: this.hitFlash > 0,
      weather: this.weather,
      showroomOffers: this.showroomOffers.map((o) => ({ ...o })),
      showroomOpen: this.save.showroomOpen,
      showroomManagerHoursLeft: mgrSecLeft / 3600,
      showroomManagerSecondsLeft: mgrSecLeft,
      garageMechanicSecondsLeft: mechSecLeft,
      activeTargetX: tgt?.x ?? null,
      activeTargetZ: tgt?.z ?? null,
      activeTargetLabel: tgt?.label ?? null,
      activeTargetColor: tgt?.color ?? '#fbbf24',
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Subtle ocean ripple scroll
    this.textures.water.offset.x += dt * 0.03;
    this.textures.water.offset.y += dt * 0.02;

    // Spin waypoint diamond
    if (this.world.waypointGroup.visible) {
      this.world.waypointGroup.children[2].rotation.y += dt * 2.1;
      this.world.waypointGroup.children[2].position.y =
        10 + Math.sin(this.elapsed * 3) * 1.4;
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.hitInvulnTimer > 0) this.hitInvulnTimer -= dt;
    if (this.crashCooldown > 0) this.crashCooldown -= dt;
    if (this.lowNeedWarnCd > 0) this.lowNeedWarnCd -= dt;
    if (this.summonRideCooldown > 0) this.summonRideCooldown -= dt;
    this.timeSinceLastHit += dt;

    // Update bullet tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        (this.tracers[i].line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    if (this.mode === 'title') {
      // Smooth golden-hour city flyover behind title screen
      const a = this.elapsed * 0.08;
      this.camera.position.set(Math.cos(a) * 165, 68, Math.sin(a) * 165 - 10);
      this.camera.lookAt(0, 8, 0);
      this.updateTraffic(dt);
    } else if (this.mode === 'playing') {
      this.updateWeather(dt);
      this.updateDayNight(dt);
      this.updatePlayerAndVehicle(dt);
      this.updateTraffic(dt);
      this.updateActors(dt);
      this.updatePolice(dt);
      this.updateShowroom(dt);
      this.updateSurvival(dt);

      this.saveAccum += dt;
      if (this.saveAccum >= 10) {
        this.saveAccum = 0;
        this.persistNow();
      }
    } else if (this.mode === 'jail') {
      this.save.jailTimeLeft = Math.max(0, this.save.jailTimeLeft - dt);
      if (this.save.jailTimeLeft <= 0) {
        this.releaseFromJail();
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.hudAccum += dt;
    if (this.hudAccum >= (this.isMobileTouch ? 0.18 : 0.12)) {
      this.hudAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    window.removeEventListener('resize', this.onViewportChange);
    window.removeEventListener('orientationchange', this.onViewportChange);
    document.removeEventListener('fullscreenchange', this.onViewportChange);
    this.resizeObserver?.disconnect();
    this.persistNow();
    this.charModels?.dispose();
    this.sound.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
