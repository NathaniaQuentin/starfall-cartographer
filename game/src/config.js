// Starfall Cartographer: every tuning number, colour and name in one place.
// The playfield is a fixed 1280x720 logical view over a much larger star map;
// the renderer scales the view to the window, so no rule depends on screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 2800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  accel: 300,
  maxSpeed: 430,
  drag: 0.35,
  thrustFuel: 0.85,
  jumpFuel: 12,
  scanFuel: 0,
  harvestFuel: 1,
  fireFuel: 2,
  invulnerable: 1.0,
};

export const FUEL = { start: 100, baseMax: 100, tankBonus: 35, price: 2, buyAmount: 25 };
export const HULL = { start: 100, baseMax: 100, platingBonus: 25 };

export const SCAN = { range: 230, rangeBonus: 70, seconds: 1.6, data: 2, credits: 10 };
export const HARVEST = { range: 110, seconds: 0.8, baseYield: 3, cargoBonus: 20, cargoBase: 40 };
export const JUMP = { range: 150 };

export const PIRATE = { aggro: 540, fireRange: 260, speed: 210, shotEvery: 1.3, damage: 5, salvage: 25, respawn: 75 };
export const BOLT = { speed: 520, range: 480, shipDamage: 8 };
export const ASTEROID = { damage: 6, count: 14 };
export const FLARE = { everyMin: 38, everyMax: 55, warn: 4, damage: 10 };

export const PRICES = { he3: 6, titanium: 5, xeno: 14, bio: 4, relic: 22, data: 9 };
export const RESOURCES = [
  { key: 'he3', name: 'Helium-3', short: 'He3', color: '#8ef0ff' },
  { key: 'titanium', name: 'Titanium', short: 'Ti', color: '#c8ccd4' },
  { key: 'xeno', name: 'Xenocrystals', short: 'Xe', color: '#c9a7ff' },
  { key: 'bio', name: 'Biomass', short: 'Bio', color: '#5ce8b5' },
  { key: 'relic', name: 'Relics', short: 'Rel', color: '#f2c94c' },
  { key: 'data', name: 'Data', short: 'Dat', color: '#7fd4ff' },
];

export const UPGRADES = [
  { key: 'engine', name: 'Engine', desc: '+18% thrust, +top speed', cost: [40, 90, 160] },
  { key: 'tanks', name: 'Fuel Tanks', desc: '+35 max fuel', cost: [35, 80, 140] },
  { key: 'scanner', name: 'Scanner', desc: '+70 scan range, faster scan', cost: [35, 80, 140] },
  { key: 'shields', name: 'Shields', desc: 'blocks pirate shots, resists flares', cost: [50, 110, 190] },
  { key: 'cargo', name: 'Cargo', desc: '+20 cargo, +1 harvest yield', cost: [30, 70, 130] },
];

export const TECHS = [
  { key: 'deepScan', name: 'Deep Scan', desc: 'Scan 35% faster', data: 4, credits: 30 },
  { key: 'ionThrusters', name: 'Ion Thrusters', desc: 'Thrust uses 25% less fuel', data: 5, credits: 40 },
  { key: 'ablative', name: 'Ablative Plating', desc: '+25 max hull', data: 4, credits: 35 },
  { key: 'scoops', name: 'Efficient Scoops', desc: '+1 harvest yield', data: 5, credits: 40 },
  { key: 'comms', name: 'Long-Range Comms', desc: '+10 credits per survey', data: 3, credits: 25 },
  { key: 'rockPlating', name: 'Asteroid Plating', desc: 'Asteroid hits hurt half as much', data: 4, credits: 30 },
  { key: 'flareShield', name: 'Flare Shielding', desc: 'Solar flares cannot hurt you', data: 6, credits: 60 },
  { key: 'jumpCal', name: 'Jump Calibration', desc: 'Jumps cost 5 less fuel', data: 5, credits: 45 },
  { key: 'xenoRefine', name: 'Xenocrystal Refining', desc: 'Xenocrystals sell for +6', data: 6, credits: 55 },
  { key: 'bioRecycle', name: 'Bio-Recycling', desc: 'Biomass slowly refines into fuel', data: 5, credits: 40 },
  { key: 'relicLore', name: 'Relic Lore', desc: 'Relics sell for +10', data: 6, credits: 55 },
  { key: 'cartoEye', name: "Cartographer's Eye", desc: 'All sites show on the star map', data: 8, credits: 80 },
];

export const PALETTE = {
  backdrop: '#05070f',
  space: '#0a0e1e',
  nebulaA: '#1b2a55',
  nebulaB: '#3a1b4d',
  nebulaC: '#123f3a',
  lane: '#2c3d66',
  text: '#eef1f5',
  muted: '#9aa3b5',
  dim: '#6b7488',
  gold: '#f2c94c',
  cyan: '#7fd4ff',
  green: '#5ce8b5',
  red: '#ff6b5e',
  panel: '#10151f',
  panelEdge: '#2a3348',
  ship: '#ffd166',
  shipTrim: '#7fd4ff',
  pirate: '#ff5e7a',
  bolt: '#ffe066',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best charting score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-cartographer.best';
