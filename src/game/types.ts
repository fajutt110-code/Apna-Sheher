export type VehicleType =
  | 'bike'
  | 'rickshaw'
  | 'mehran'
  | 'corolla'
  | 'landcruiser'
  | 'thar';

export type WeaponId =
  | 'fists'
  | 'danda'
  | 'bat'
  | 'pistol'
  | 'shotgun'
  | 'rifle';

export type ArmorId = 'none' | 'light_jacket' | 'heavy_jacket' | 'full_body';

export type WeatherType = 'sunny' | 'rain' | 'fog';

export type LocationCategory =
  | 'home'
  | 'food'
  | 'shop'
  | 'service'
  | 'business'
  | 'job'
  | 'landmark';

export type JobId =
  | 'pizza_delivery'
  | 'parcel_delivery'
  | 'taxi'
  | 'mechanic'
  | 'city_run'
  | 'police'
  | 'house_heist'
  | 'car_heist'
  | 'risky_chori'
  | 'risky_kill'
  | 'risky_smuggle';

export interface Vec2 {
  x: number;
  z: number;
}

export interface CityLocation {
  id: string;
  name: string;
  category: LocationCategory;
  x: number;
  z: number;
  color: string;
  radius: number;
  description: string;
  subType?:
    | 'home'
    | 'hospital'
    | 'dhaba'
    | 'hotel'
    | 'burger'
    | 'mall'
    | 'bazaar'
    | 'police'
    | 'petrol'
    | 'mechanic'
    | 'gunshop'
    | 'armorshop'
    | 'clothes'
    | 'barber'
    | 'bank'
    | 'atm'
    | 'gym'
    | 'park'
    | 'beach'
    | 'chai'
    | 'bakery'
    | 'juice'
    | 'showroom'
    | 'showroom_garage'
    | 'new_cars'
    | 'used_cars'
    | 'pizza_job'
    | 'house_heist'
    | 'car_heist'
    | 'risky_hub'
    | 'job_hub';
  homeTier?: number;
  jobId?: JobId;
}

export interface FoodItem {
  id: string;
  name: string;
  price: number;
  hunger: number;
  energy: number;
  health: number;
  shops: string[];
  description: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  price: number;
  damage: number;
  range: number;
  cooldown: number;
  isMelee: boolean;
  isLegalShop: boolean;
  ammoPerShot: number;
  magSize: number;
  description: string;
}

export interface ArmorDef {
  id: ArmorId;
  name: string;
  price: number;
  maxArmor: number;
  description: string;
}

export interface OutfitDef {
  id: string;
  name: string;
  price: number;
  shirtColor: number;
  jacketColor: number;
  pantsColor: number;
  hasJacket: boolean;
  hasShades: boolean;
  description: string;
}

export interface HairDef {
  id: string;
  name: string;
  price: number;
  style: 'short' | 'fade' | 'slick' | 'long' | 'bald';
  beard: boolean;
  hairColor: number;
  description: string;
}

export interface VehicleDef {
  type: VehicleType;
  name: string;
  price: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  tankLiters: number;
  fuelBurnPerMeter: number;
  maxHealth: number;
  width: number;
  length: number;
  defaultColor: number;
  description: string;
}

export interface HomeDef {
  id: string;
  tier: number;
  name: string;
  price: number;
  x: number;
  z: number;
  garageX: number;
  garageZ: number;
  description: string;
}

export interface SavedVehicle {
  id: string;
  type: VehicleType;
  color: number;
  x: number;
  z: number;
  rotY: number;
  fuel: number;
  health: number;
  owned: boolean;
  stolen: boolean;
  inGarage?: boolean;
}

export interface GangTerritoryDef {
  id: string;
  name: string;
  gangName: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  reward: number;
  dailyIncome: number;
  enemyCount: number;
}

export interface PhoneMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  read: boolean;
}

export interface ShowroomCar {
  id: string;
  type: VehicleType;
  condition: 'new' | 'used';
  buyPrice: number;
  repairCost: number;
  needsRepair: boolean;
  salePrice: number;
}

export interface ShowroomOffer {
  id: string;
  kind: 'buy' | 'sell';
  carId?: string;
  vehicleType: VehicleType;
  condition: 'new' | 'used';
  price: number;
  repairCost?: number;
  salePrice?: number;
  customerName: string;
  expiresIn: number;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
  kind: 'pizza' | 'parcel' | 'taxi' | 'repair' | 'sell_car' | 'job';
}

export interface ActiveJob {
  id: JobId;
  title: string;
  description: string;
  targetX: number;
  targetZ: number;
  targetName: string;
  reward: number;
  progress: number;
  total: number;
  stage: 'pickup' | 'go' | 'deliver' | 'action' | 'return';
  timeLeft: number;
  requiresVehicle?: VehicleType;
  step?: number;
  stepsTotal?: number;
  dropX?: number;
  dropZ?: number;
  dropName?: string;
  stealth?: boolean;
  jobVehicleId?: string;
  isRisky?: boolean;
  riskyFine?: number;
  itemName?: string;
  itemTier?: 'Small' | 'Medium' | 'Big';
  policeTimerLeft?: number;
  targetActorId?: string;
}

export interface GameSaveData {
  version: number;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  health: number;
  maxHealth: number;
  gymBonusHp: number;
  armor: number;
  armorId: ArmorId;
  hunger: number;
  sleep: number;
  energy: number;
  cash: number;
  bank: number;
  safeCash: number;
  level: number;
  xp: number;
  respect: number;
  day: number;
  timeMinutes: number; // 0..1440
  wantedStars: number;
  crimeHeatSeconds: number;
  weaponsCarried: WeaponId[];
  weaponsHidden: WeaponId[]; // stored safely in home Almari
  stolenWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  ammo: number;
  magAmmo: Record<string, number>;
  ownedOutfits: string[];
  equippedOutfit: string;
  ownedHairs: string[];
  equippedHair: string;
  ownedHomes: string[];
  activeHomeId: string;
  ownedTerritories: string[];
  showroomOwned: boolean;
  showroomLevel: number;
  showroomGarageLevel: number;
  showroomOpen: boolean;
  showroomManagerHoursLeft: number;
  showroomManagerEndsAt: number;
  garageMechanicEndsAt: number;
  showroomDecorOwned: string[];
  showroomCars: ShowroomCar[];
  totalCarsSold: number;
  dailyMissions: DailyMission[];
  vehicles: SavedVehicle[];
  waypoint: Vec2 | null;
  waypointLabel: string | null;
  messages: PhoneMessage[];
  activeJob: ActiveJob | null;
  inJail: boolean;
  jailTimeLeft: number;
  muted: boolean;
  stats: {
    jobsDone: number;
    crimesCommitted: number;
    enemiesDefeated: number;
    totalEarned: number;
    daysSurvived: number;
  };
}

export interface NearbyPrompt {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'location' | 'vehicle' | 'push' | 'job';
  locationId?: string;
  vehicleId?: string;
}

export interface MinimapEntity {
  x: number;
  z: number;
  type: 'player' | 'vehicle' | 'police' | 'enemy' | 'ally' | 'ped' | 'job';
  color?: string;
}

export interface HudSnapshot {
  mode: 'title' | 'playing' | 'hospital' | 'jail' | 'paused';
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  hunger: number;
  sleep: number;
  energy: number;
  cash: number;
  bank: number;
  safeCash: number;
  level: number;
  levelTitle: string;
  xp: number;
  xpNext: number;
  respect: number;
  day: number;
  timeMinutes: number;
  isNight: boolean;
  wantedStars: number;
  crimeHeatSeconds: number;
  zoneName: string;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  equippedWeapon: WeaponId;
  weaponName: string;
  ammo: number;
  magAmmo: number;
  magSize: number;
  isReloading: boolean;
  isAiming: boolean;
  isCrouching: boolean;
  isJumping: boolean;
  isEquippedStolen: boolean;
  weaponsCarried: WeaponId[];
  inVehicle: boolean;
  vehicleName: string;
  vehicleType: VehicleType | null;
  vehicleSpeedKmh: number;
  vehicleFuel: number;
  vehicleTankLiters: number;
  vehicleHealth: number;
  vehicleMaxHealth: number;
  pushingVehicle: boolean;
  nearVehicle: boolean;
  nearVehicleName: string;
  nearVehicleFuel: number;
  nearVehicleTank: number;
  nearVehicleHealth: number;
  nearVehicleMaxHealth: number;
  nearVehicleStalled: boolean;
  activeJob: ActiveJob | null;
  waypoint: Vec2 | null;
  waypointLabel: string | null;
  waypointDistance: number;
  prompt: NearbyPrompt | null;
  toast: string | null;
  toastTone: 'info' | 'success' | 'danger' | 'warn';
  incomingCall: { sender: string; line: string; jobId?: JobId } | null;
  unreadMessages: number;
  jailTimeLeft: number;
  jailBailCost: number;
  hospitalBill: number;
  hospitalPaidFromSafe: boolean;
  cashLostOnDeath: number;
  minimapEntities: MinimapEntity[];
  saveSnapshot: GameSaveData;
  isMobileTouch: boolean;
  muted: boolean;
  alliesCount: number;
  hitFlash: boolean;
  weather: WeatherType;
  showroomOffers: ShowroomOffer[];
  showroomOpen: boolean;
  showroomManagerHoursLeft: number;
  showroomManagerSecondsLeft: number;
  garageMechanicSecondsLeft: number;
  activeTargetX: number | null;
  activeTargetZ: number | null;
  activeTargetLabel: string | null;
  activeTargetColor: string;
}

export interface ControlInput {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  steerLeft: boolean;
  steerRight: boolean;
  reverse: boolean;
  sprint: boolean;
  action: boolean;
  fire: boolean;
  brake: boolean;
  horn: boolean;
  jump: boolean;
  camDeltaX: number;
}
