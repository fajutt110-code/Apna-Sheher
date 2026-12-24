import {
  ArmorDef,
  CityLocation,
  DailyMission,
  FoodItem,
  GangTerritoryDef,
  HairDef,
  HomeDef,
  OutfitDef,
  PhoneMessage,
  SavedVehicle,
  VehicleDef,
  VehicleType,
  WeaponDef,
} from './types';

export const WORLD_SIZE = 920; // Playable city spans -460..+460
export const WORLD_HALF = WORLD_SIZE / 2;
export const BEACH_Z = 275; // South of this is sand, then sea
export const SEA_Z = 335; // Ocean begins here

// Major road centers (X and Z grid)
export const ROAD_COORDS_X = [-300, -150, 0, 150, 300];
export const ROAD_COORDS_Z = [-300, -150, 0, 150, 260];
export const ROAD_WIDTH = 15;
export const SIDEWALK_WIDTH = 4;

export const PETROL_PRICE_PER_LITER = 5;
export const HOSPITAL_HEAL_COST = 50;
export const AMMO_BOX_PRICE = 100;
export const AMMO_BOX_ROUNDS = 50;
export const CRIME_TIMER_SECONDS = 90; // 1.5 minutes sustained crime before police chase triggers
export const RISKY_POLICE_SECONDS = 180; // 3 minutes police chase ONLY on risky missions
export const RISKY_MISSION_FINE = 1000; // $1,000 fine if caught during a risky mission

export interface RiskyItemDef {
  name: string;
  tier: 'Small' | 'Medium' | 'Big';
  reward: number;
}

export interface RiskyTargetDef {
  name: string;
  tier: 'Small' | 'Medium' | 'Big';
  hp: number;
  reward: number;
  jacketColor: number;
}

export const RISKY_CHORI_ITEMS: RiskyItemDef[] = [
  { name: 'Luxury Watch', tier: 'Small', reward: 450 },
  { name: 'Gold Ring Set', tier: 'Small', reward: 550 },
  { name: 'Cash Pouch', tier: 'Small', reward: 650 },
  { name: 'Encrypted Laptop', tier: 'Medium', reward: 900 },
  { name: 'Gold Chain Box', tier: 'Medium', reward: 1150 },
  { name: 'Shop Safe Box', tier: 'Medium', reward: 1400 },
  { name: 'Diamond Briefcase', tier: 'Big', reward: 1900 },
  { name: 'Bank Locker Key', tier: 'Big', reward: 2300 },
  { name: 'Royal Crown Case', tier: 'Big', reward: 2800 },
];

export const RISKY_KILL_TARGETS: RiskyTargetDef[] = [
  { name: 'Street Informer', tier: 'Small', hp: 70, reward: 600, jacketColor: 0x52525b },
  { name: 'Rival Broker', tier: 'Small', hp: 85, reward: 750, jacketColor: 0x0f766e },
  { name: 'Smuggler Guard', tier: 'Medium', hp: 110, reward: 1100, jacketColor: 0x7c2d12 },
  { name: 'Warehouse Boss', tier: 'Medium', hp: 130, reward: 1400, jacketColor: 0x581c87 },
  { name: 'Syndicate Captain', tier: 'Big', hp: 160, reward: 1950, jacketColor: 0x991b1b },
  { name: 'High-Value Kingpin', tier: 'Big', hp: 190, reward: 2600, jacketColor: 0x18181b },
];

export const RISKY_SMUGGLE_ITEMS: RiskyItemDef[] = [
  { name: 'Sealed Envelope', tier: 'Small', reward: 500 },
  { name: 'Mini Parcel Box', tier: 'Small', reward: 700 },
  { name: 'Locked Duffel Bag', tier: 'Medium', reward: 1050 },
  { name: 'Antique Crate', tier: 'Medium', reward: 1350 },
  { name: 'Heavy Gold Case', tier: 'Big', reward: 1850 },
  { name: 'Secret Cargo Trunk', tier: 'Big', reward: 2500 },
];

export const SHOWROOM_UNLOCK_PRICE = 1000;
export const SHOWROOM_MANAGER_HOURLY_RATE = 50; // $50 per real-life hour
export const GARAGE_MECHANIC_HOURLY_RATE = 40; // $40 per real-life hour

export interface ShowroomDecorDef {
  id: string;
  name: string;
  price: number;
  bonusPct: number;
  desc: string;
}

export const SHOWROOM_DECOR_ITEMS: ShowroomDecorDef[] = [
  { id: 'decor_carpet', name: 'VIP Red Carpet', price: 250, bonusPct: 4, desc: 'Luxury red entrance carpet (+4% sale).' },
  { id: 'decor_palms', name: 'Gold Palm Pots', price: 320, bonusPct: 4, desc: 'Twin decorative palm planters (+4% sale).' },
  { id: 'decor_neon', name: 'Neon Roof Trim', price: 500, bonusPct: 6, desc: 'Glowing purple & gold neon frame (+6% sale).' },
  { id: 'decor_arches', name: 'LED Light Arches', price: 750, bonusPct: 7, desc: 'Bright showroom display arches (+7% sale).' },
  { id: 'decor_statue', name: 'Golden Trophy Pillar', price: 1100, bonusPct: 8, desc: 'Premium centerpiece trophy (+8% sale).' },
];

export const CUSTOMER_NAMES = [
  'Ali',
  'Bilal',
  'Usman',
  'Hamza',
  'Zain',
  'Sara',
  'Hina',
  'Omar',
  'Faisal',
  'Ayesha',
];

export const SHOWROOM_UPGRADES = [
  { level: 1, cost: 0, maxSlots: 2, saleBonusPct: 0, label: 'Basic Lot (2 slots)' },
  { level: 2, cost: 1500, maxSlots: 3, saleBonusPct: 10, label: 'Glass Front (3 slots, +10% sale)' },
  { level: 3, cost: 3500, maxSlots: 4, saleBonusPct: 25, label: 'Neon Plaza (4 slots, +25% sale)' },
  { level: 4, cost: 7000, maxSlots: 5, saleBonusPct: 40, label: 'VIP Hall (5 slots, +40% sale)' },
  { level: 5, cost: 12000, maxSlots: 6, saleBonusPct: 60, label: 'Grand Hub (6 slots, +60% sale)' },
];

export const GARAGE_UPGRADES = [
  { level: 1, cost: 0, discountPct: 0, label: 'Basic Bay (Standard cost)' },
  { level: 2, cost: 1200, discountPct: 25, label: 'Pro Lift (25% cheaper repair)' },
  { level: 3, cost: 2800, discountPct: 45, label: 'Master Shop (45% cheaper repair)' },
];

export interface MarketCarListing {
  type: VehicleType;
  condition: 'new' | 'used';
  price: number;
  repairCost: number;
  baseSalePrice: number; // used repaired = 2x buy price; new = ~1.4x buy price
}

export const NEW_CAR_LISTINGS: MarketCarListing[] = [
  { type: 'bike', condition: 'new', price: 600, repairCost: 0, baseSalePrice: 840 },
  { type: 'rickshaw', condition: 'new', price: 1000, repairCost: 0, baseSalePrice: 1400 },
  { type: 'mehran', condition: 'new', price: 1800, repairCost: 0, baseSalePrice: 2520 },
  { type: 'corolla', condition: 'new', price: 3500, repairCost: 0, baseSalePrice: 4900 },
  { type: 'thar', condition: 'new', price: 5200, repairCost: 0, baseSalePrice: 7280 },
  { type: 'landcruiser', condition: 'new', price: 8000, repairCost: 0, baseSalePrice: 11200 },
];

export const USED_CAR_LISTINGS: MarketCarListing[] = [
  { type: 'bike', condition: 'used', price: 250, repairCost: 60, baseSalePrice: 500 },
  { type: 'rickshaw', condition: 'used', price: 420, repairCost: 90, baseSalePrice: 840 },
  { type: 'mehran', condition: 'used', price: 750, repairCost: 140, baseSalePrice: 1500 },
  { type: 'corolla', condition: 'used', price: 1400, repairCost: 220, baseSalePrice: 2800 },
  { type: 'thar', condition: 'used', price: 2100, repairCost: 300, baseSalePrice: 4200 },
  { type: 'landcruiser', condition: 'used', price: 3200, repairCost: 420, baseSalePrice: 6400 },
];

export function createDailyMissions(): DailyMission[] {
  return [
    {
      id: 'm_pizza',
      title: 'Deliver 2 Pizzas',
      target: 2,
      progress: 0,
      reward: 350,
      claimed: false,
      kind: 'pizza',
    },
    {
      id: 'm_parcel',
      title: 'Complete 1 Parcel Delivery',
      target: 1,
      progress: 0,
      reward: 300,
      claimed: false,
      kind: 'parcel',
    },
    {
      id: 'm_taxi',
      title: 'Drop 3 Taxi Passengers',
      target: 3,
      progress: 0,
      reward: 450,
      claimed: false,
      kind: 'taxi',
    },
    {
      id: 'm_repair',
      title: 'Repair 1 Used Car at Garage',
      target: 1,
      progress: 0,
      reward: 300,
      claimed: false,
      kind: 'repair',
    },
    {
      id: 'm_sell',
      title: 'Sell 1 Car at Showroom',
      target: 1,
      progress: 0,
      reward: 500,
      claimed: false,
      kind: 'sell_car',
    },
  ];
}

export const LEVEL_TITLES: Record<number, string> = {
  1: 'Newcomer',
  2: 'Driver',
  3: 'Courier',
  4: 'Hustler',
  5: 'Dealer',
  6: 'Builder',
  7: 'Manager',
  8: 'Executive',
  9: 'Tycoon',
  10: 'City Star',
};

export function getLevelTitle(level: number): string {
  const clamped = Math.max(1, Math.min(10, Math.floor(level)));
  return LEVEL_TITLES[clamped] || 'City Star';
}

export function getBaseMaxHpForLevel(level: number): number {
  if (level >= 10) return 350;
  if (level >= 5) return 300 + Math.floor((level - 5) * 10);
  return 250 + Math.floor((level - 1) * 12);
}

export function getXpForNextLevel(level: number): number {
  return 120 + (level - 1) * 100;
}

export const HOMES: HomeDef[] = [
  {
    id: 'home_kothri',
    tier: 1,
    name: 'Starter Room',
    price: 0,
    x: -225,
    z: 195,
    garageX: -206,
    garageZ: 210,
    description: 'Cozy starter room near the bazaar. Has bed, TV, wardrobe, safe & parking.',
  },
  {
    id: 'home_chota',
    tier: 2,
    name: 'City House',
    price: 2500,
    x: -75,
    z: -75,
    garageX: -54,
    garageZ: -55,
    description: 'Modern family house in central district with proper garage and safe.',
  },
  {
    id: 'home_bangla',
    tier: 3,
    name: 'Grand Bungalow',
    price: 7500,
    x: 225,
    z: -215,
    garageX: 205,
    garageZ: -195,
    description: 'Spacious walled bungalow with wide lawn, twin garage and reinforced vault.',
  },
  {
    id: 'home_haveli',
    tier: 4,
    name: 'Sea View Villa',
    price: 16000,
    x: 225,
    z: 205,
    garageX: 198,
    garageZ: 222,
    description: 'Luxury sea-view villa with grand garage and huge safe.',
  },
];

export const VEHICLES: Record<VehicleType, VehicleDef> = {
  bike: {
    type: 'bike',
    name: 'City Bike',
    price: 600,
    maxSpeed: 29,
    accel: 22,
    turnSpeed: 3.1,
    tankLiters: 5,
    fuelBurnPerMeter: 0.0022,
    maxHealth: 90,
    width: 0.9,
    length: 2.1,
    defaultColor: 0xc81e1e,
    description: 'Fast and nimble through city lanes. 5L tank ($25 full).',
  },
  rickshaw: {
    type: 'rickshaw',
    name: 'Auto Rickshaw',
    price: 1000,
    maxSpeed: 21,
    accel: 14,
    turnSpeed: 2.6,
    tankLiters: 12,
    fuelBurnPerMeter: 0.004,
    maxHealth: 130,
    width: 1.6,
    length: 2.8,
    defaultColor: 0x15803d,
    description: 'Classic 3-wheeler. Built for tight turns and quick rides.',
  },
  mehran: {
    type: 'mehran',
    name: 'Hatchback',
    price: 1800,
    maxSpeed: 26,
    accel: 16,
    turnSpeed: 2.4,
    tankLiters: 40,
    fuelBurnPerMeter: 0.007,
    maxHealth: 160,
    width: 1.85,
    length: 3.7,
    defaultColor: 0xf4f4f5,
    description: 'Compact city hatchback. Easy repairs, 40L tank ($200 full).',
  },
  corolla: {
    type: 'corolla',
    name: 'Sedan',
    price: 3500,
    maxSpeed: 34,
    accel: 22,
    turnSpeed: 2.35,
    tankLiters: 40,
    fuelBurnPerMeter: 0.008,
    maxHealth: 210,
    width: 2.0,
    length: 4.5,
    defaultColor: 0x94a3b8,
    description: 'Smooth executive sedan with high speed and solid handling.',
  },
  landcruiser: {
    type: 'landcruiser',
    name: 'Luxury SUV',
    price: 8000,
    maxSpeed: 36,
    accel: 21,
    turnSpeed: 2.0,
    tankLiters: 40,
    fuelBurnPerMeter: 0.011,
    maxHealth: 340,
    width: 2.35,
    length: 5.1,
    defaultColor: 0x111827,
    description: 'Heavy-body flagship SUV built for highways and comfort.',
  },
  thar: {
    type: 'thar',
    name: 'Offroad 4x4',
    price: 5200,
    maxSpeed: 32,
    accel: 24,
    turnSpeed: 2.45,
    tankLiters: 40,
    fuelBurnPerMeter: 0.0095,
    maxHealth: 290,
    width: 2.2,
    length: 4.3,
    defaultColor: 0xb91c1c,
    description: 'Open-top beach & street 4x4. Dominates sand and roads.',
  },
};

export const FOOD_ITEMS: FoodItem[] = [
  {
    id: 'chaye',
    name: 'Milk Tea',
    price: 10,
    hunger: 10,
    energy: 35,
    health: 15,
    shops: ['dhaba', 'chai', 'mall'],
    description: 'Warm street tea to restore energy fast.',
  },
  {
    id: 'sharbat',
    name: 'Cold Drink',
    price: 15,
    hunger: 12,
    energy: 30,
    health: 20,
    shops: ['dhaba', 'juice', 'burger', 'beach'],
    description: 'Chilled drink to refresh stamina.',
  },
  {
    id: 'paratha',
    name: 'Egg Paratha',
    price: 20,
    hunger: 32,
    energy: 25,
    health: 28,
    shops: ['dhaba', 'hotel', 'bakery'],
    description: 'Crispy hot breakfast straight from the grill.',
  },
  {
    id: 'juice',
    name: 'Fresh Mango Juice',
    price: 25,
    hunger: 20,
    energy: 40,
    health: 35,
    shops: ['juice', 'hotel', 'mall', 'beach'],
    description: 'Fresh pressed juice for quick health & energy.',
  },
  {
    id: 'burger',
    name: 'Crispy Burger',
    price: 45,
    hunger: 48,
    energy: 30,
    health: 48,
    shops: ['burger', 'mall'],
    description: 'Loaded crispy burger meal.',
  },
  {
    id: 'biryani',
    name: 'Chicken Biryani',
    price: 55,
    hunger: 65,
    energy: 40,
    health: 65,
    shops: ['hotel', 'mall'],
    description: 'Full plate biryani. Best everyday meal.',
  },
  {
    id: 'pizza',
    name: 'Large Pizza',
    price: 85,
    hunger: 90,
    energy: 55,
    health: 95,
    shops: ['burger', 'mall', 'bakery'],
    description: 'Cheesy feast that boosts hunger, energy and HP.',
  },
];

export const WEAPONS: Record<string, WeaponDef> = {
  fists: {
    id: 'fists',
    name: 'Fists',
    price: 0,
    damage: 5,
    range: 3.1,
    cooldown: 0.42,
    isMelee: true,
    isLegalShop: true,
    ammoPerShot: 0,
    magSize: 0,
    description: 'Bare knuckles.',
  },
  danda: {
    id: 'danda',
    name: 'Wooden Stick',
    price: 60,
    damage: 10,
    range: 3.6,
    cooldown: 0.48,
    isMelee: true,
    isLegalShop: true,
    ammoPerShot: 0,
    magSize: 0,
    description: 'Simple wooden stick.',
  },
  bat: {
    id: 'bat',
    name: 'Baseball Bat',
    price: 120,
    damage: 16,
    range: 3.9,
    cooldown: 0.54,
    isMelee: true,
    isLegalShop: true,
    ammoPerShot: 0,
    magSize: 0,
    description: 'Heavy swing for close range.',
  },
  pistol: {
    id: 'pistol',
    name: '9mm Pistol',
    price: 450,
    damage: 26,
    range: 48,
    cooldown: 0.34,
    isMelee: false,
    isLegalShop: true,
    ammoPerShot: 1,
    magSize: 12,
    description: 'Compact handgun usable on foot and inside cars.',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Pump Shotgun',
    price: 1400,
    damage: 55,
    range: 26,
    cooldown: 0.78,
    isMelee: false,
    isLegalShop: true,
    ammoPerShot: 2,
    magSize: 6,
    description: 'Heavy close-range stopping power.',
  },
  rifle: {
    id: 'rifle',
    name: 'Rifle',
    price: 2800,
    damage: 42,
    range: 85,
    cooldown: 0.16,
    isMelee: false,
    isLegalShop: true,
    ammoPerShot: 1,
    magSize: 30,
    description: 'Long-range rapid fire.',
  },
};

export const ARMORS: ArmorDef[] = [
  {
    id: 'none',
    name: 'No Armor',
    price: 0,
    maxArmor: 0,
    description: 'Normal clothes only.',
  },
  {
    id: 'light_jacket',
    name: 'Light Vest',
    price: 250,
    maxArmor: 50,
    description: '50 Armor · Halves bullet damage.',
  },
  {
    id: 'heavy_jacket',
    name: 'Heavy Vest',
    price: 600,
    maxArmor: 100,
    description: '100 Armor · Halves bullet damage.',
  },
  {
    id: 'full_body',
    name: 'Full Armor',
    price: 1200,
    maxArmor: 150,
    description: '150 Armor · Maximum protection.',
  },
];

export const OUTFITS: OutfitDef[] = [
  {
    id: 'street_tee',
    name: 'City Tee',
    price: 0,
    shirtColor: 0xe5e7eb,
    jacketColor: 0x1f2937,
    pantsColor: 0x1e3a5f,
    hasJacket: false,
    hasShades: false,
    description: 'Everyday starter outfit.',
  },
  {
    id: 'black_kurta',
    name: 'Black Kurta',
    price: 120,
    shirtColor: 0x18181b,
    jacketColor: 0x27272a,
    pantsColor: 0x18181b,
    hasJacket: false,
    hasShades: true,
    description: 'Classic black kurta with shades.',
  },
  {
    id: 'leather_boss',
    name: 'Biker Jacket',
    price: 280,
    shirtColor: 0xdc2626,
    jacketColor: 0x1c1917,
    pantsColor: 0x111827,
    hasJacket: true,
    hasShades: true,
    description: 'Rugged leather jacket over red tee.',
  },
  {
    id: 'white_don',
    name: 'White Suit',
    price: 650,
    shirtColor: 0xf59e0b,
    jacketColor: 0xf4f4f5,
    pantsColor: 0xe4e4e7,
    hasJacket: true,
    hasShades: true,
    description: 'Clean white business suit.',
  },
  {
    id: 'crimson_mafia',
    name: 'Maroon Coat',
    price: 950,
    shirtColor: 0x18181b,
    jacketColor: 0x7f1d1d,
    pantsColor: 0x09090b,
    hasJacket: true,
    hasShades: true,
    description: 'Classic executive maroon coat.',
  },
];

export const HAIRS: HairDef[] = [
  {
    id: 'classic_short',
    name: 'Classic Short',
    price: 0,
    style: 'short',
    beard: false,
    hairColor: 0x1c1917,
    description: 'Clean everyday trim.',
  },
  {
    id: 'gangster_fade',
    name: 'Sharp Fade + Beard',
    price: 40,
    style: 'fade',
    beard: true,
    hairColor: 0x171717,
    description: 'Tight fade with trimmed beard.',
  },
  {
    id: 'don_slick',
    name: 'Slick Back + Beard',
    price: 80,
    style: 'slick',
    beard: true,
    hairColor: 0x111111,
    description: 'Executive slicked-back look.',
  },
  {
    id: 'long_rebel',
    name: 'Long Style',
    price: 60,
    style: 'long',
    beard: false,
    hairColor: 0x292524,
    description: 'Long casual hair.',
  },
  {
    id: 'clean_buzz',
    name: 'Clean Buzz',
    price: 30,
    style: 'bald',
    beard: true,
    hairColor: 0x18181b,
    description: 'Zero cut with neat beard.',
  },
];

// Kept empty so no random hostile gangs attack the player unprovoked
export const GANG_TERRITORIES: GangTerritoryDef[] = [];

export const CITY_LOCATIONS: CityLocation[] = [
  // Homes
  ...HOMES.map((h) => ({
    id: h.id,
    name: h.name,
    category: 'home' as const,
    x: h.x,
    z: h.z,
    color: '#10b981',
    radius: 10,
    description: h.description,
    subType: 'home' as const,
    homeTier: h.tier,
  })),
  // Player Business & Car Markets
  {
    id: 'showroom',
    name: 'My Car Showroom',
    category: 'business',
    x: -105,
    z: 122,
    color: '#a855f7',
    radius: 12,
    description: 'Unlock for $1,000! Sell new & repaired used cars for up to 2x profit.',
    subType: 'showroom',
  },
  {
    id: 'showroom_garage',
    name: 'Showroom Repair Garage',
    category: 'business',
    x: -76,
    z: 122,
    color: '#fb923c',
    radius: 10,
    description: 'Repair used showroom cars & your own vehicles for a small fee.',
    subType: 'showroom_garage',
  },
  {
    id: 'new_cars',
    name: 'New Car Market',
    category: 'business',
    x: -200,
    z: -215,
    color: '#38bdf8',
    radius: 12,
    description: 'Buy brand-new cars to drive or stock at your Showroom.',
    subType: 'new_cars',
  },
  {
    id: 'used_cars',
    name: 'Used Car Market',
    category: 'business',
    x: 112,
    z: -120,
    color: '#f59e0b',
    radius: 12,
    description: 'Buy cheap used cars! Repair at your Garage, then sell for 2x profit.',
    subType: 'used_cars',
  },
  // Stealth Theft / Heist spots
  {
    id: 'house_heist',
    name: 'Villa Burglary Spot',
    category: 'business',
    x: 115,
    z: 195,
    color: '#ef4444',
    radius: 10,
    description: 'Optional stealth heist! Sneak in for loot — escape or risk getting caught.',
    subType: 'house_heist',
  },
  {
    id: 'car_heist',
    name: 'Secret Car Buyer',
    category: 'business',
    x: -255,
    z: -190,
    color: '#dc2626',
    radius: 11,
    description: 'Optional showroom car theft contract — deliver stolen cars here.',
    subType: 'car_heist',
  },
  // Optional Risky Crime Missions Door (dedicated map spot)
  {
    id: 'risky_hub',
    name: 'Risky Missions Door',
    category: 'job',
    x: 205,
    z: -85,
    color: '#dc2626',
    radius: 12,
    description: 'Optional! Fixer standing at the door offers Chori, Killing & Smuggling. 3-min police chase, $1,000 fine if caught.',
    subType: 'risky_hub',
  },
  // Health & Police & Services
  {
    id: 'hospital',
    name: 'City Hospital',
    category: 'service',
    x: -75,
    z: 82,
    color: '#ef4444',
    radius: 11,
    description: 'Full health recovery for $50. Respawn point after death.',
    subType: 'hospital',
  },
  {
    id: 'police',
    name: 'Police Station',
    category: 'service',
    x: 75,
    z: -75,
    color: '#3b82f6',
    radius: 11,
    description: 'Peacekeeper patrol job and bail desk.',
    subType: 'police',
  },
  {
    id: 'petrol_west',
    name: 'Gas Station (West)',
    category: 'service',
    x: -150,
    z: 95,
    color: '#f59e0b',
    radius: 12,
    description: 'Refuel bike or car at $5 per liter.',
    subType: 'petrol',
  },
  {
    id: 'petrol_east',
    name: 'Gas Station (East)',
    category: 'service',
    x: 150,
    z: -120,
    color: '#f59e0b',
    radius: 12,
    description: 'Highway gas station · $5 per liter.',
    subType: 'petrol',
  },
  {
    id: 'mechanic',
    name: 'City Mechanic',
    category: 'service',
    x: -225,
    z: 75,
    color: '#fb923c',
    radius: 11,
    description: 'Repair damaged vehicles & take roadside rescue jobs.',
    subType: 'mechanic',
  },
  {
    id: 'bank',
    name: 'Central Bank',
    category: 'service',
    x: 75,
    z: 65,
    color: '#eab308',
    radius: 10,
    description: 'Deposit or withdraw cash. Bank balance is always safe.',
    subType: 'bank',
  },
  {
    id: 'atm_bazaar',
    name: 'Market ATM',
    category: 'service',
    x: -125,
    z: 195,
    color: '#eab308',
    radius: 6,
    description: 'Quick cash withdraw & deposit.',
    subType: 'atm',
  },
  {
    id: 'atm_beach',
    name: 'Beach ATM',
    category: 'service',
    x: 35,
    z: 270,
    color: '#eab308',
    radius: 6,
    description: 'Seaside cash ATM.',
    subType: 'atm',
  },
  {
    id: 'gym',
    name: 'Fitness Gym',
    category: 'service',
    x: 75,
    z: -215,
    color: '#14b8a6',
    radius: 10,
    description: 'Train to permanently push Max Health up to 400 HP + XP.',
    subType: 'gym',
  },
  // Food spots
  {
    id: 'dhaba',
    name: 'Corner Cafe',
    category: 'food',
    x: -180,
    z: 190,
    color: '#f97316',
    radius: 9,
    description: 'Paratha, milk tea & cold drinks.',
    subType: 'dhaba',
  },
  {
    id: 'hotel',
    name: 'Royal Biryani Hotel',
    category: 'food',
    x: -60,
    z: 205,
    color: '#fb923c',
    radius: 10,
    description: 'Biryani, paratha & fresh mango juice.',
    subType: 'hotel',
  },
  {
    id: 'burger',
    name: 'Burger & Pizza Shop',
    category: 'food',
    x: 68,
    z: 195,
    color: '#facc15',
    radius: 9,
    description: 'Crispy burger, pizza & cold drinks. Pizza delivery job right next door!',
    subType: 'burger',
  },
  {
    id: 'pizza_job',
    name: 'Pizza Delivery Job',
    category: 'job',
    x: 84,
    z: 195,
    color: '#ef4444',
    radius: 8,
    description: 'Accept to spawn a Pizza Bike beside you and deliver hot orders!',
    subType: 'pizza_job',
    jobId: 'pizza_delivery',
  },
  {
    id: 'chai',
    name: 'Tea Corner',
    category: 'food',
    x: 195,
    z: -60,
    color: '#d97706',
    radius: 8,
    description: 'Late-night tea & energy spot.',
    subType: 'chai',
  },
  {
    id: 'juice',
    name: 'Fresh Juice Corner',
    category: 'food',
    x: -45,
    z: 270,
    color: '#84cc16',
    radius: 8,
    description: 'Mango juice & cold drinks on the boardwalk.',
    subType: 'juice',
  },
  {
    id: 'bakery',
    name: 'City Bakery',
    category: 'food',
    x: -75,
    z: -215,
    color: '#f59e0b',
    radius: 9,
    description: 'Fresh snacks, paratha & pizza.',
    subType: 'bakery',
  },
  // Shops
  {
    id: 'mall',
    name: 'Grand City Mall',
    category: 'shop',
    x: 205,
    z: -15,
    color: '#ec4899',
    radius: 13,
    description: 'Food court, outfits & armor under one roof.',
    subType: 'mall',
  },
  {
    id: 'gunshop',
    name: 'Sporting Goods Shop',
    category: 'shop',
    x: -215,
    z: -55,
    color: '#dc2626',
    radius: 10,
    description: 'Gear & ammo boxes.',
    subType: 'gunshop',
  },
  {
    id: 'armorshop',
    name: 'Safety Gear Shop',
    category: 'shop',
    x: 120,
    z: -195,
    color: '#06b6d4',
    radius: 9,
    description: 'Light Vest (50), Heavy Vest (100), Full Armor (150).',
    subType: 'armorshop',
  },
  {
    id: 'clothes',
    name: 'Clothing Store',
    category: 'shop',
    x: -115,
    z: 42,
    color: '#f43f5e',
    radius: 9,
    description: 'Buy new suits, kurtas & jackets.',
    subType: 'clothes',
  },
  {
    id: 'barber',
    name: 'Barber Shop',
    category: 'shop',
    x: 42,
    z: 118,
    color: '#38bdf8',
    radius: 8,
    description: 'Fresh fades, slick back & neat beards.',
    subType: 'barber',
  },
  // Jobs
  {
    id: 'bazaar',
    name: 'Central Job Hub',
    category: 'job',
    x: -95,
    z: 170,
    color: '#f59e0b',
    radius: 12,
    description: 'Pizza Delivery, Parcel Delivery, Taxi (3 stops), Mechanic & City Run.',
    subType: 'bazaar',
    jobId: 'parcel_delivery',
  },
  {
    id: 'taxi_stand',
    name: 'Central Taxi Stand',
    category: 'job',
    x: 30,
    z: 15,
    color: '#eab308',
    radius: 10,
    description: 'Spawns a Taxi beside you — drop 3 passengers across the city!',
    subType: 'job_hub',
    jobId: 'taxi',
  },
  // Landmarks
  {
    id: 'park',
    name: 'Central City Park',
    category: 'landmark',
    x: 0,
    z: -15,
    color: '#22c55e',
    radius: 24,
    description: 'Lush park with central fountain. Recover energy peacefully.',
    subType: 'park',
  },
  {
    id: 'beach',
    name: 'Sunset Beach',
    category: 'landmark',
    x: 0,
    z: 308,
    color: '#0ea5e9',
    radius: 28,
    description: 'Open sea promenade. Daytime relaxation & night lights.',
    subType: 'beach',
  },
];

export const INITIAL_VEHICLES: SavedVehicle[] = [
  {
    id: 'v_starter_bike',
    type: 'bike',
    color: 0xdc2626,
    x: -206,
    z: 204,
    rotY: 0,
    fuel: 5,
    health: 90,
    owned: true,
    stolen: false,
  },
  {
    id: 'v_rickshaw_1',
    type: 'rickshaw',
    color: 0x15803d,
    x: -130,
    z: 180,
    rotY: Math.PI / 2,
    fuel: 9,
    health: 130,
    owned: false,
    stolen: false,
  },
  {
    id: 'v_mehran_1',
    type: 'mehran',
    color: 0xf4f4f5,
    x: -15,
    z: 185,
    rotY: 0,
    fuel: 28,
    health: 160,
    owned: false,
    stolen: false,
  },
  {
    id: 'v_corolla_1',
    type: 'corolla',
    color: 0x64748b,
    x: 42,
    z: 25,
    rotY: -Math.PI / 2,
    fuel: 32,
    health: 210,
    owned: false,
    stolen: false,
  },
  {
    id: 'v_lc_1',
    type: 'landcruiser',
    color: 0x111827,
    x: 205,
    z: 12,
    rotY: Math.PI,
    fuel: 34,
    health: 340,
    owned: false,
    stolen: false,
  },
  {
    id: 'v_thar_1',
    type: 'thar',
    color: 0xb91c1c,
    x: -25,
    z: 274,
    rotY: Math.PI / 2,
    fuel: 30,
    health: 290,
    owned: false,
    stolen: false,
  },
];

export const INITIAL_MESSAGES: PhoneMessage[] = [
  {
    id: 'msg_welcome',
    sender: 'City Guide',
    text: 'Welcome to Apna Sheher! $1,000 se apna Car Showroom kholo, sasti Used Cars Garage mein repair kar ke 2x price par becho, ya Pizza/Parcel/Taxi jobs karo.',
    time: '08:00',
    read: false,
  },
  {
    id: 'msg_jobs',
    sender: 'City Dispatch',
    text: 'Burger & Pizza Shop ke paas Pizza Delivery job hai, aur Phone se Taxi ya Parcel Delivery call le kar paise kama sakte ho!',
    time: '08:15',
    read: false,
  },
];

export const CONTACTS = [
  {
    id: 'pizza_dispatch',
    name: 'Pizza Dispatch',
    role: 'Delivery Job',
    action: 'mission_pizza' as const,
    cost: 0,
    desc: 'Spawns a Pizza Bike beside you with customer GPS.',
  },
  {
    id: 'parcel_dispatch',
    name: 'Parcel Express',
    role: 'Courier Job',
    action: 'mission_parcel' as const,
    cost: 0,
    desc: 'Pick up parcel from sender, then auto-GPS drop-off.',
  },
  {
    id: 'taxi_ctrl',
    name: 'Taxi Control',
    role: '3-Passenger Ride',
    action: 'mission_taxi' as const,
    cost: 0,
    desc: 'Spawns a Taxi with 3 separate passenger stops.',
  },
  {
    id: 'friend_zain',
    name: 'Zain (Friend)',
    role: 'Vehicle Drop',
    action: 'summon_car' as const,
    cost: 25,
    desc: 'Brings your best car or bike right beside you.',
  },
  {
    id: 'ustad_mech',
    name: 'Roadside Mechanic',
    role: 'Fuel & Rescue',
    action: 'roadside_fuel' as const,
    cost: 40,
    desc: 'Emergency 5L gas & minor fix if stuck.',
  },
  {
    id: 'city_lawyer',
    name: 'City Lawyer',
    role: 'Clear Alert',
    action: 'clear_heat' as const,
    cost: 150,
    desc: 'Clears up to 2 Police Alert stars immediately.',
  },
];

export function getZoneName(x: number, z: number): string {
  if (z >= SEA_Z - 6) return 'Ocean';
  if (z >= BEACH_Z - 8) return 'Sunset Beach';
  if (Math.abs(x) < 42 && Math.abs(z + 15) < 42) return 'Central Park';
  if (x < -120 && z > 120) return 'Old Market';
  if (x > 120 && z > 120) return 'Seafront Villas';
  if (x < -120 && z < -60) return 'Auto District';
  if (x > 120 && z < -60) return 'Uptown Plaza';
  if (x > 120 && z >= -60 && z <= 120) return 'Harbor Side';
  if (z < -180) return 'North Avenue';
  return 'Central City';
}

function nearestRoadCoord(val: number, coords: number[]): number {
  let best = coords[0];
  let bestDist = Math.abs(val - best);
  for (let i = 1; i < coords.length; i++) {
    const d = Math.abs(val - coords[i]);
    if (d < bestDist) {
      bestDist = d;
      best = coords[i];
    }
  }
  return best;
}

/**
 * Returns a clean road-aligned polyline from (x1, z1) to (x2, z2) so GPS lines
 * follow city streets instead of cutting blindly through buildings.
 */
export function computeRoadRoute(
  x1: number,
  z1: number,
  x2: number,
  z2: number
): Array<{ x: number; z: number }> {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  if (dist < 38) {
    return [
      { x: x1, z: z1 },
      { x: x2, z: z2 },
    ];
  }

  // Option A: walk to nearest X road, travel Z to destination Z road, then finish
  const rx1 = nearestRoadCoord(x1, ROAD_COORDS_X);
  const rz2 = nearestRoadCoord(z2, ROAD_COORDS_Z);
  const ptsA = [
    { x: x1, z: z1 },
    { x: rx1, z: z1 },
    { x: rx1, z: rz2 },
    { x: x2, z: rz2 },
    { x: x2, z: z2 },
  ];

  // Option B: walk to nearest Z road, travel X to destination X road, then finish
  const rz1 = nearestRoadCoord(z1, ROAD_COORDS_Z);
  const rx2 = nearestRoadCoord(x2, ROAD_COORDS_X);
  const ptsB = [
    { x: x1, z: z1 },
    { x: x1, z: rz1 },
    { x: rx2, z: rz1 },
    { x: rx2, z: z2 },
    { x: x2, z: z2 },
  ];

  const pathLen = (pts: Array<{ x: number; z: number }>) => {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    return total;
  };

  const chosen = pathLen(ptsA) <= pathLen(ptsB) ? ptsA : ptsB;
  // Deduplicate near-identical consecutive points
  const clean: Array<{ x: number; z: number }> = [chosen[0]];
  for (let i = 1; i < chosen.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(chosen[i].x - prev.x, chosen[i].z - prev.z) > 2.5) {
      clean.push(chosen[i]);
    }
  }
  if (clean.length === 1) {
    clean.push({ x: x2, z: z2 });
  }
  return clean;
}
