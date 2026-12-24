import {
  createDailyMissions,
  getBaseMaxHpForLevel,
  INITIAL_MESSAGES,
  INITIAL_VEHICLES,
} from './data';
import { GameSaveData, JobId } from './types';

const SAVE_KEY = 'apna_sheher_save_v1';
const LEGACY_SAVE_KEY = 'sheher_e_don_save_v1';

const VALID_JOBS: JobId[] = [
  'pizza_delivery',
  'parcel_delivery',
  'taxi',
  'mechanic',
  'city_run',
  'police',
  'house_heist',
  'car_heist',
];

export function createInitialSave(): GameSaveData {
  return {
    version: 2,
    playerX: -214,
    playerZ: 204,
    playerRotY: Math.PI / 2,
    health: 250,
    maxHealth: 250,
    gymBonusHp: 0,
    armor: 0,
    armorId: 'none',
    hunger: 92,
    sleep: 95,
    energy: 100,
    cash: 1500,
    bank: 2000,
    safeCash: 500,
    level: 1,
    xp: 0,
    respect: 10,
    day: 1,
    timeMinutes: 9 * 60 + 30, // 09:30 AM sunny morning start
    wantedStars: 0,
    crimeHeatSeconds: 0,
    weaponsCarried: ['fists'],
    weaponsHidden: [],
    stolenWeapons: [],
    equippedWeapon: 'fists',
    ammo: 0,
    magAmmo: {},
    ownedOutfits: ['street_tee'],
    equippedOutfit: 'street_tee',
    ownedHairs: ['classic_short'],
    equippedHair: 'classic_short',
    ownedHomes: ['home_kothri'],
    activeHomeId: 'home_kothri',
    ownedTerritories: [],
    showroomOwned: false,
    showroomLevel: 1,
    showroomGarageLevel: 1,
    showroomOpen: true,
    showroomManagerHoursLeft: 0,
    showroomManagerEndsAt: 0,
    garageMechanicEndsAt: 0,
    showroomDecorOwned: [],
    showroomCars: [],
    totalCarsSold: 0,
    dailyMissions: createDailyMissions(),
    vehicles: INITIAL_VEHICLES.map((v) => ({ ...v })),
    waypoint: null,
    waypointLabel: null,
    messages: INITIAL_MESSAGES.map((m) => ({ ...m })),
    activeJob: null,
    inJail: false,
    jailTimeLeft: 0,
    muted: false,
    stats: {
      jobsDone: 0,
      crimesCommitted: 0,
      enemiesDefeated: 0,
      totalEarned: 0,
      daysSurvived: 1,
    },
  };
}

export function loadSave(): GameSaveData | null {
  try {
    const raw =
      window.localStorage.getItem(SAVE_KEY) ||
      window.localStorage.getItem(LEGACY_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createInitialSave();
    const lv = typeof parsed.level === 'number' ? parsed.level : 1;
    const gym = typeof parsed.gymBonusHp === 'number' ? parsed.gymBonusHp : 0;
    const minMaxHp = Math.min(400, getBaseMaxHpForLevel(lv) + Math.min(50, gym));
    const oldMaxHp = typeof parsed.maxHealth === 'number' ? parsed.maxHealth : minMaxHp;
    const upgradedMaxHp = Math.max(oldMaxHp, minMaxHp);
    const oldHp = typeof parsed.health === 'number' ? parsed.health : upgradedMaxHp;
    const upgradedHp = oldMaxHp < minMaxHp ? upgradedMaxHp : Math.min(upgradedMaxHp, oldHp);
    const activeJob =
      parsed.activeJob && VALID_JOBS.includes(parsed.activeJob.id)
        ? parsed.activeJob
        : null;
    return {
      ...base,
      ...parsed,
      version: 2,
      maxHealth: upgradedMaxHp,
      health: upgradedHp,
      wantedStars: 0,
      crimeHeatSeconds: 0,
      activeJob,
      showroomOwned: Boolean(parsed.showroomOwned),
      showroomLevel: Math.max(1, Math.min(5, Number(parsed.showroomLevel) || 1)),
      showroomGarageLevel: Math.max(1, Math.min(3, Number(parsed.showroomGarageLevel) || 1)),
      showroomOpen: parsed.showroomOpen !== undefined ? Boolean(parsed.showroomOpen) : true,
      showroomManagerHoursLeft: Math.max(0, Number(parsed.showroomManagerHoursLeft) || 0),
      showroomManagerEndsAt:
        typeof parsed.showroomManagerEndsAt === 'number' && parsed.showroomManagerEndsAt > 0
          ? parsed.showroomManagerEndsAt
          : Number(parsed.showroomManagerHoursLeft) > 0
            ? Date.now() + Number(parsed.showroomManagerHoursLeft) * 3600 * 1000
            : 0,
      garageMechanicEndsAt:
        typeof parsed.garageMechanicEndsAt === 'number' && parsed.garageMechanicEndsAt > 0
          ? parsed.garageMechanicEndsAt
          : 0,
      showroomDecorOwned: Array.isArray(parsed.showroomDecorOwned) ? parsed.showroomDecorOwned : [],
      showroomCars: Array.isArray(parsed.showroomCars) ? parsed.showroomCars : [],
      totalCarsSold: Number(parsed.totalCarsSold) || 0,
      dailyMissions:
        Array.isArray(parsed.dailyMissions) && parsed.dailyMissions.length > 0
          ? parsed.dailyMissions
          : base.dailyMissions,
      stats: { ...base.stats, ...(parsed.stats || {}) },
      vehicles:
        Array.isArray(parsed.vehicles) && parsed.vehicles.length > 0
          ? parsed.vehicles
          : base.vehicles,
      messages:
        Array.isArray(parsed.messages) && parsed.messages.length > 0
          ? parsed.messages
          : base.messages,
      weaponsCarried:
        Array.isArray(parsed.weaponsCarried) && parsed.weaponsCarried.length > 0
          ? parsed.weaponsCarried
          : base.weaponsCarried,
      weaponsHidden: Array.isArray(parsed.weaponsHidden)
        ? parsed.weaponsHidden
        : [],
      stolenWeapons: Array.isArray(parsed.stolenWeapons)
        ? parsed.stolenWeapons
        : [],
      magAmmo:
        parsed.magAmmo && typeof parsed.magAmmo === 'object'
          ? { ...parsed.magAmmo }
          : {},
      ownedOutfits:
        Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length > 0
          ? parsed.ownedOutfits
          : base.ownedOutfits,
      ownedHairs:
        Array.isArray(parsed.ownedHairs) && parsed.ownedHairs.length > 0
          ? parsed.ownedHairs
          : base.ownedHairs,
      ownedHomes:
        Array.isArray(parsed.ownedHomes) && parsed.ownedHomes.length > 0
          ? parsed.ownedHomes
          : base.ownedHomes,
      ownedTerritories: [],
    };
  } catch {
    return null;
  }
}

export function writeSave(data: GameSaveData): boolean {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    window.localStorage.removeItem(LEGACY_SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}
