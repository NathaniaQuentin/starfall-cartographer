// Starfall Cartographer: the game's rules and state, with no drawing and no
// browser in it. Seven star systems linked by jump lanes hold 21 sites; the
// survey ship Kestrel flies with thrust and drift, scans sites, harvests six
// survey resources, trades at stations, researches 12 technologies, buys 5
// ship upgrades, dodges asteroids and solar flares, and fights three pirate
// clans. Chart all 7 systems and find the lost colony Meridian to win.
// step() advances one fixed step and returns what happened as bit flags.
import {
  ASTEROID, BOLT, FLARE, FUEL, HARVEST, HULL, JUMP, PIRATE, PRICES, RESOURCES,
  SCAN, SHIP, TECHS, UPGRADES, WORLD,
} from './config.js';
import { range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_HARVEST = 2;
export const EVENT_HIT = 4;
export const EVENT_PIRATE_DOWN = 8;
export const EVENT_JUMP = 16;
export const EVENT_FLARE = 32;
export const EVENT_DISCOVERY = 64;
export const EVENT_FRAGMENT = 128;
export const EVENT_WIN = 256;
export const EVENT_OVER = 512;
export const EVENT_DOCK = 1024;
export const EVENT_TRADE = 2048;

const KIND_PLANET = 'planet';
const KIND_MOON = 'moon';
const KIND_STATION = 'station';
const KIND_DERELICT = 'derelict';
const KIND_ANOMALY = 'anomaly';
const KIND_FIELD = 'field';
const KIND_COLONY = 'colony';

const CLANS = [
  { name: 'Red Wake', system: 1, color: '#ff5e7a' },
  { name: 'Hollow Teeth', system: 3, color: '#c9a7ff' },
  { name: 'Pale Court', system: 4, color: '#8ef0ff' },
];

// The Verge, laid out once: 7 systems, 3 sites each, 21 sites in all.
// Sites sit at fixed offsets from their system's centre so the map reads.
const SYSTEMS = [
  {
    name: 'Solace Reach', x: 520, y: 480, color: '#7fd4ff',
    sites: [
      { name: 'Verdant', kind: KIND_PLANET, dx: -140, dy: 90, r: 46, resource: 'bio', yield: 9 },
      { name: 'Little Kestrel', kind: KIND_MOON, dx: 130, dy: -110, r: 22, resource: 'titanium', yield: 7 },
      { name: 'Kestrel Anchorage', kind: KIND_STATION, dx: 170, dy: 120, r: 30, resource: null, yield: 0 },
    ],
  },
  {
    name: 'Ember Drift', x: 1560, y: 420, color: '#ff9a5c',
    sites: [
      { name: 'Cinderfall', kind: KIND_PLANET, dx: -150, dy: -80, r: 52, resource: 'he3', yield: 9 },
      { name: 'Ash Belt', kind: KIND_FIELD, dx: 120, dy: 110, r: 60, resource: 'titanium', yield: 8 },
      { name: 'SS Vesper', kind: KIND_DERELICT, dx: 170, dy: -130, r: 26, resource: 'relic', yield: 5, fragment: true },
    ],
  },
  {
    name: 'Tidewater', x: 2620, y: 560, color: '#5ce8b5',
    sites: [
      { name: 'Pelagia', kind: KIND_PLANET, dx: -130, dy: 100, r: 48, resource: 'bio', yield: 9 },
      { name: 'Moon Tern', kind: KIND_MOON, dx: 150, dy: -90, r: 20, resource: 'data', yield: 7 },
      { name: 'Whisper Well', kind: KIND_ANOMALY, dx: -40, dy: -160, r: 30, resource: 'data', yield: 6, anomaly: true },
    ],
  },
  {
    name: 'Hollow Choir', x: 3360, y: 1240, color: '#c9a7ff',
    sites: [
      { name: 'Choir Prime', kind: KIND_PLANET, dx: -140, dy: -100, r: 50, resource: 'xeno', yield: 9 },
      { name: 'Choir Bell', kind: KIND_DERELICT, dx: 140, dy: 90, r: 26, resource: 'relic', yield: 5, fragment: true },
      { name: 'Hollow Market', kind: KIND_STATION, dx: -30, dy: 170, r: 30, resource: null, yield: 0 },
    ],
  },
  {
    name: 'Glass Veil', x: 2920, y: 2140, color: '#8ef0ff',
    sites: [
      { name: 'Vitreous', kind: KIND_PLANET, dx: 130, dy: -110, r: 44, resource: 'xeno', yield: 9 },
      { name: 'Mirror Maw', kind: KIND_ANOMALY, dx: -150, dy: 80, r: 30, resource: 'data', yield: 6, anomaly: true },
      { name: 'Moon Shard', kind: KIND_MOON, dx: -60, dy: 150, r: 20, resource: 'titanium', yield: 7 },
    ],
  },
  {
    name: 'Rust Canticle', x: 1520, y: 2240, color: '#ff7d6b',
    sites: [
      { name: 'Ferrum', kind: KIND_PLANET, dx: -140, dy: 90, r: 50, resource: 'titanium', yield: 9 },
      { name: 'Rust Belt', kind: KIND_FIELD, dx: 130, dy: -100, r: 60, resource: 'he3', yield: 8 },
      { name: 'Canticle Husk', kind: KIND_DERELICT, dx: 160, dy: 120, r: 26, resource: 'relic', yield: 5, fragment: true },
    ],
  },
  {
    name: 'The Pale Verge', x: 620, y: 1520, color: '#e8e8f0',
    sites: [
      { name: 'Pale', kind: KIND_PLANET, dx: -130, dy: -90, r: 42, resource: 'he3', yield: 8 },
      { name: 'Moon Ashen', kind: KIND_MOON, dx: 140, dy: 110, r: 20, resource: 'relic', yield: 6 },
      { name: 'Meridian', kind: KIND_COLONY, dx: 60, dy: -160, r: 34, resource: 'data', yield: 10, hidden: true },
    ],
  },
];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const systems = SYSTEMS.map((def, index) => ({
    id: index,
    name: def.name,
    x: def.x,
    y: def.y,
    color: def.color,
    gate: { x: def.x + 210, y: def.y - 190 },
    charted: false,
    sites: def.sites.map((site, siteIndex) => ({
      id: index * 3 + siteIndex,
      system: index,
      name: site.name,
      kind: site.kind,
      x: def.x + site.dx,
      y: def.y + site.dy,
      r: site.r,
      resource: site.resource,
      yieldLeft: site.yield,
      surveyed: false,
      fragment: site.fragment === true,
      anomaly: site.anomaly === true,
      hidden: site.hidden === true,
    })),
  }));
  const sites = systems.flatMap((system) => system.sites);

  const asteroids = [];
  for (const systemIndex of [1, 5]) {
    const system = systems[systemIndex];
    for (let i = 0; i < ASTEROID.count; i += 1) {
      asteroids.push({
        x: system.x + range(random, -260, 260),
        y: system.y + range(random, -220, 220),
        r: range(random, 12, 30),
        vx: range(random, -14, 14),
        vy: range(random, -10, 10),
        spin: range(random, -0.6, 0.6),
        angle: range(random, 0, Math.PI * 2),
      });
    }
  }

  const pirates = [];
  for (const clan of CLANS) {
    const home = systems[clan.system];
    for (let i = 0; i < 2; i += 1) {
      pirates.push({
        clan: clan.name,
        color: clan.color,
        home: clan.system,
        x: home.x + range(random, -220, 220),
        y: home.y + range(random, -180, 180),
        vx: 0,
        vy: 0,
        angle: 0,
        hp: 2,
        alive: true,
        shotTimer: range(random, 0.5, 1.5),
        respawnTimer: 0,
      });
    }
  }

  const bolts = [];
  for (let i = 0; i < 24; i += 1) bolts.push({ active: false, friendly: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });

  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
  const cargo = {};
  for (const resource of RESOURCES) cargo[resource.key] = 0;

  const state = {
    ship,
    systems,
    sites,
    asteroids,
    pirates,
    bolts,
    cargo,
    credits: 120,
    fuel: FUEL.start,
    hull: HULL.start,
    upgrades: { engine: 0, tanks: 0, scanner: 0, shields: 0, cargo: 0 },
    techs: {},
    fragments: 0,
    log: [],
    elapsed: 0,
    score: 0,
    surveyedCount: 0,
    chartedCount: 0,
    flare: { system: -1, timer: FLARE.everyMin, warning: 0, active: false },
    docked: null,
    scanTarget: null,
    scanProgress: 0,
    harvestTarget: null,
    harvestProgress: 0,
    navTarget: null,
    message: '',
    messageTimer: 0,
    jumpFlash: 0,
    victory: false,
    over: false,
    overReason: '',
    scanBoost: 0,
  };

  function maxFuel() {
    return FUEL.baseMax + state.upgrades.tanks * FUEL.tankBonus;
  }
  function maxHull() {
    return HULL.baseMax + state.upgrades.tanks * 0 + (state.techs.ablative ? HULL.platingBonus : 0);
  }
  function scanRange() {
    return SCAN.range + state.upgrades.scanner * SCAN.rangeBonus + state.scanBoost;
  }
  function cargoCap() {
    return HARVEST.cargoBase + state.upgrades.cargo * HARVEST.cargoBonus;
  }
  function cargoUsed() {
    return RESOURCES.reduce((sum, resource) => sum + state.cargo[resource.key], 0);
  }
  function hasTech(key) {
    return state.techs[key] === true;
  }
  function thrustCost() {
    return SHIP.thrustFuel * (hasTech('ionThrusters') ? 0.75 : 1);
  }
  function jumpCost() {
    return Math.max(4, SHIP.jumpFuel - (hasTech('jumpCal') ? 5 : 0));
  }
  function sellPrice(key) {
    let price = PRICES[key];
    if (key === 'xeno' && hasTech('xenoRefine')) price += 6;
    if (key === 'relic' && hasTech('relicLore')) price += 10;
    return price;
  }

  function log(text) {
    const stamp = `${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`;
    state.log.push(`[${stamp}] ${text}`);
    if (state.log.length > 40) state.log.shift();
  }
  function announce(text) {
    state.message = text;
    state.messageTimer = 4;
  }
  function recomputeScore() {
    state.score = state.credits + state.surveyedCount * 50 + state.chartedCount * 75 + state.fragments * 100;
  }

  function reset() {
    ship.x = systems[0].x;
    ship.y = systems[0].y + 230;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    for (const site of sites) {
      site.surveyed = false;
      site.yieldLeft = SYSTEMS[site.system].sites[site.id % 3].yield;
    }
    for (const system of systems) system.charted = false;
    for (const key of Object.keys(cargo)) cargo[key] = 0;
    state.credits = 120;
    state.fuel = FUEL.start;
    state.hull = HULL.start;
    state.upgrades = { engine: 0, tanks: 0, scanner: 0, shields: 0, cargo: 0 };
    state.techs = {};
    state.fragments = 0;
    state.log = [];
    state.elapsed = 0;
    state.score = 0;
    state.surveyedCount = 0;
    state.chartedCount = 0;
    state.flare = { system: -1, timer: FLARE.everyMin, warning: 0, active: false };
    state.docked = null;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.harvestTarget = null;
    state.harvestProgress = 0;
    state.navTarget = null;
    state.message = '';
    state.messageTimer = 0;
    state.jumpFlash = 0;
    state.victory = false;
    state.over = false;
    state.overReason = '';
    state.scanBoost = 0;
    for (const bolt of bolts) bolt.active = false;
    for (const pirate of pirates) {
      pirate.alive = true;
      pirate.hp = 2;
      pirate.respawnTimer = 0;
    }
    log('Kestrel launched from Kestrel Anchorage. Chart the Verge.');
    log('7 systems, 21 sites. Find the lost colony Meridian.');
    recomputeScore();
  }

  function nearestSite(maxDistance, onlyUnsurveyed) {
    let best = null;
    let bestDistance = maxDistance;
    for (const site of sites) {
      if (site.hidden) continue;
      if (onlyUnsurveyed && site.surveyed) continue;
      const d = distance(ship.x, ship.y, site.x, site.y) - site.r;
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  function nearestStation(maxDistance) {
    for (const site of sites) {
      if (site.kind !== KIND_STATION) continue;
      if (distance(ship.x, ship.y, site.x, site.y) < maxDistance + site.r) return site;
    }
    return null;
  }

  function completeScan(site) {
    site.surveyed = true;
    state.surveyedCount += 1;
    state.cargo.data += SCAN.data;
    state.credits += SCAN.credits + (hasTech('comms') ? 10 : 0);
    const system = systems[site.system];
    if (!system.charted) {
      system.charted = true;
      state.chartedCount += 1;
      log(`System charted: ${system.name} (${state.chartedCount}/7).`);
    }
    const resource = RESOURCES.find((r) => r.key === site.resource);
    log(`Surveyed ${site.name} — ${resource ? resource.name : 'no cargo'} found.`);
    if (site.fragment) {
      state.fragments += 1;
      log(`Map fragment recovered (${state.fragments}/3) — a derelict star chart.`);
      if (state.fragments >= 3) {
        const meridian = sites.find((s) => s.kind === KIND_COLONY);
        meridian.hidden = false;
        log('The fragments align: MERIDIAN lies in The Pale Verge.');
        announce('Meridian revealed in The Pale Verge!');
        return EVENT_FRAGMENT | EVENT_DISCOVERY;
      }
      return EVENT_FRAGMENT;
    }
    if (site.anomaly) {
      state.scanBoost += 20;
      log('Anomaly attunes your scanner (+20 scan range).');
      return EVENT_DISCOVERY;
    }
    if (site.kind === KIND_COLONY) {
      state.victory = true;
      log('MERIDIAN FOUND — the lost colony lives. The Verge is charted.');
      return EVENT_DISCOVERY | EVENT_WIN;
    }
    return EVENT_SCAN;
  }

  function harvest(site) {
    const amount = HARVEST.baseYield + state.upgrades.cargo + (hasTech('scoops') ? 1 : 0);
    const room = cargoCap() - cargoUsed();
    const taken = Math.min(amount, site.yieldLeft, room);
    if (taken <= 0) {
      if (room <= 0) log('Cargo hold full — sell at a station (C).');
      return 0;
    }
    site.yieldLeft -= taken;
    state.cargo[site.resource] += taken;
    const resource = RESOURCES.find((r) => r.key === site.resource);
    log(`Harvested ${taken} ${resource.name} at ${site.name}.`);
    return taken;
  }

  function buyFuel() {
    const amount = Math.min(FUEL.buyAmount, maxFuel() - state.fuel);
    const cost = Math.ceil(amount * FUEL.price);
    if (amount <= 0) {
      log('Fuel tanks already full.');
      return false;
    }
    if (state.credits < cost) {
      log('Not enough credits for fuel — sell cargo (C).');
      return false;
    }
    state.credits -= cost;
    state.fuel += amount;
    log(`Bought ${amount} fuel for ${cost} credits.`);
    return true;
  }

  function sellCargo() {
    let earned = 0;
    let units = 0;
    for (const resource of RESOURCES) {
      const amount = state.cargo[resource.key];
      if (amount > 0) {
        earned += amount * sellPrice(resource.key);
        units += amount;
        state.cargo[resource.key] = 0;
      }
    }
    if (units === 0) {
      log('Cargo hold is empty — nothing to sell.');
      return false;
    }
    state.credits += earned;
    log(`Sold ${units} units of survey cargo for ${earned} credits.`);
    return true;
  }

  function buyUpgrade(key) {
    const def = UPGRADES.find((u) => u.key === key);
    const level = state.upgrades[key];
    if (level >= 3) {
      log(`${def.name} is already at max level.`);
      return false;
    }
    const cost = def.cost[level];
    if (state.credits < cost) {
      log(`Need ${cost} credits for ${def.name} Mk${level + 1}.`);
      return false;
    }
    state.credits -= cost;
    state.upgrades[key] = level + 1;
    log(`${def.name} upgraded to Mk${level + 1}.`);
    return true;
  }

  function researchTech(key) {
    const def = TECHS.find((t) => t.key === key);
    if (hasTech(key)) return false;
    if (state.cargo.data < def.data || state.credits < def.credits) {
      log(`Research ${def.name} needs ${def.data} Data and ${def.credits} credits.`);
      return false;
    }
    state.cargo.data -= def.data;
    state.credits -= def.credits;
    state.techs[key] = true;
    log(`Researched: ${def.name}.`);
    return true;
  }

  function damageHull(amount, cause) {
    if (state.over || state.victory) return 0;
    let dealt = amount;
    if (cause === 'pirate' && state.upgrades.shields >= 2) dealt = Math.max(0, amount - 3);
    else if (cause === 'pirate' && state.upgrades.shields >= 1) dealt = Math.max(0, amount - 1);
    if (cause === 'asteroid' && hasTech('rockPlating')) dealt = Math.ceil(amount / 2);
    if (cause === 'flare' && (hasTech('flareShield') || state.upgrades.shields >= 2)) dealt = 0;
    state.hull -= dealt;
    if (dealt > 0) announce(`${cause === 'pirate' ? 'Pirate fire' : cause === 'flare' ? 'Solar flare' : 'Asteroid impact'} — hull ${Math.max(0, Math.round(state.hull))}.`);
    if (state.hull <= 0) {
      state.hull = 0;
      state.over = true;
      state.overReason = cause === 'flare' ? 'consumed by a solar flare' : cause === 'asteroid' ? 'torn apart in an asteroid field' : 'destroyed by pirates';
      log(`Kestrel lost — ${state.overReason}.`);
      return EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function fireBolt(fromX, fromY, angle, friendly) {
    for (const bolt of bolts) {
      if (bolt.active) continue;
      bolt.active = true;
      bolt.friendly = friendly;
      bolt.x = fromX;
      bolt.y = fromY;
      bolt.vx = Math.cos(angle) * BOLT.speed;
      bolt.vy = Math.sin(angle) * BOLT.speed;
      bolt.life = BOLT.range / BOLT.speed;
      return;
    }
  }

  function stepPirates(dt, harmless) {
    let events = 0;
    for (const pirate of pirates) {
      if (!pirate.alive) {
        pirate.respawnTimer -= dt;
        if (pirate.respawnTimer <= 0) {
          pirate.alive = true;
          pirate.hp = 2;
          const home = systems[pirate.home];
          pirate.x = home.x + range(random, -220, 220);
          pirate.y = home.y + range(random, -180, 180);
        }
        continue;
      }
      const d = distance(ship.x, ship.y, pirate.x, pirate.y);
      if (d < PIRATE.aggro && !harmless && !state.over && !state.victory) {
        const angle = Math.atan2(ship.y - pirate.y, ship.x - pirate.x);
        pirate.vx = Math.cos(angle) * PIRATE.speed;
        pirate.vy = Math.sin(angle) * PIRATE.speed;
        pirate.angle = angle;
        pirate.shotTimer -= dt;
        if (d < PIRATE.fireRange && pirate.shotTimer <= 0) {
          pirate.shotTimer = PIRATE.shotEvery;
          fireBolt(pirate.x, pirate.y, angle, false);
        }
      } else {
        // Patrol drift around the home system.
        pirate.vx *= 0.98;
        pirate.vy *= 0.98;
        pirate.x += Math.sin(state.elapsed * 0.2 + pirate.home * 7) * 8 * dt;
        pirate.y += Math.cos(state.elapsed * 0.17 + pirate.home * 5) * 8 * dt;
      }
      pirate.x += pirate.vx * dt;
      pirate.y += pirate.vy * dt;
      pirate.x = Math.max(40, Math.min(WORLD.width - 40, pirate.x));
      pirate.y = Math.max(40, Math.min(WORLD.height - 40, pirate.y));
    }
    return events;
  }

  function stepBolts(dt, harmless) {
    let events = 0;
    for (const bolt of bolts) {
      if (!bolt.active) continue;
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (bolt.life <= 0) {
        bolt.active = false;
        continue;
      }
      if (bolt.friendly) {
        for (const pirate of pirates) {
          if (!pirate.alive) continue;
          if (distance(bolt.x, bolt.y, pirate.x, pirate.y) < 22) {
            bolt.active = false;
            pirate.hp -= 1;
            if (pirate.hp <= 0) {
              pirate.alive = false;
              pirate.respawnTimer = PIRATE.respawn;
              state.credits += PIRATE.salvage;
              log(`Pirate of the ${pirate.clan} destroyed — salvaged ${PIRATE.salvage} credits.`);
              events |= EVENT_PIRATE_DOWN;
            }
            break;
          }
        }
      } else if (!harmless && distance(bolt.x, bolt.y, ship.x, ship.y) < SHIP.radius + 4) {
        bolt.active = false;
        events |= damageHull(PIRATE.damage, 'pirate');
      }
    }
    return events;
  }

  function stepAsteroids(dt, harmless) {
    let events = 0;
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 30 || rock.x > WORLD.width - 30) rock.vx *= -1;
      if (rock.y < 30 || rock.y > WORLD.height - 30) rock.vy *= -1;
      if (harmless || state.over || state.victory) continue;
      if (ship.invulnerable > 0) continue;
      if (distance(ship.x, ship.y, rock.x, rock.y) < rock.r + SHIP.radius - 2) {
        const angle = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx = Math.cos(angle) * 260;
        ship.vy = Math.sin(angle) * 260;
        ship.invulnerable = SHIP.invulnerable;
        events |= damageHull(ASTEROID.damage, 'asteroid');
      }
    }
    return events;
  }

  function stepFlare(dt, harmless) {
    const flare = state.flare;
    if (flare.warning > 0) {
      flare.warning -= dt;
      if (flare.warning <= 0) {
        flare.active = true;
        const system = systems[flare.system];
        log(`Solar flare erupts in ${system.name}!`);
        if (!harmless && state.currentSystem === flare.system && !state.over && !state.victory) {
          return damageHull(FLARE.damage, 'flare') | EVENT_FLARE;
        }
        return EVENT_FLARE;
      }
      return 0;
    }
    flare.timer -= dt;
    if (flare.timer <= 0) {
      flare.system = Math.floor(random() * systems.length);
      flare.warning = FLARE.warn;
      flare.timer = FLARE.everyMin + random() * (FLARE.everyMax - FLARE.everyMin);
      log(`Solar flare warning: ${systems[flare.system].name} in ${FLARE.warn}s.`);
      return EVENT_FLARE;
    }
    return 0;
  }

  /**
   * One fixed step. `control` carries the held thrust, the mouse nav target,
   * and the one-shot actions the loop already consumed into flags. With
   * `harmless` set (the title screen's backdrop) things move but nothing
   * touches the ship and nothing ends the run.
   */
  function step(dt, control, harmless) {
    let events = 0;
    if (state.over || state.victory) return 0;
    state.elapsed += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.jumpFlash > 0) state.jumpFlash -= dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;

    // Which system the ship is flying through (nearest centre).
    let nearestSystem = 0;
    let nearestDistance = Infinity;
    for (const system of systems) {
      const d = distance(ship.x, ship.y, system.x, system.y);
      if (d < nearestDistance) {
        nearestDistance = d;
        nearestSystem = system.id;
      }
    }
    state.currentSystem = nearestSystem;

    // Thrust: keys steer directly; a mouse nav target steers itself.
    let tx = control.thrustX;
    let ty = control.thrustY;
    if (tx === 0 && ty === 0 && state.navTarget) {
      const d = distance(ship.x, ship.y, state.navTarget.x, state.navTarget.y);
      if (d < 26) {
        state.navTarget = null;
      } else {
        const angle = Math.atan2(state.navTarget.y - ship.y, state.navTarget.x - ship.x);
        const strength = Math.min(1, d / 160);
        tx = Math.cos(angle) * strength;
        ty = Math.sin(angle) * strength;
      }
    }
    const magnitude = Math.hypot(tx, ty);
    if (magnitude > 0 && state.fuel > 0) {
      const nx = tx / Math.max(1, magnitude);
      const ny = ty / Math.max(1, magnitude);
      const accel = SHIP.accel * (1 + state.upgrades.engine * 0.18);
      ship.vx += nx * accel * dt;
      ship.vy += ny * accel * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.thrusting = true;
      state.fuel = Math.max(0, state.fuel - thrustCost() * dt * Math.min(1, magnitude));
      if (state.fuel === 0) {
        state.navTarget = null;
        log('Fuel exhausted — drift only. Dock or buy fuel.');
      }
    } else {
      ship.thrusting = false;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    const maxSpeed = SHIP.maxSpeed * (1 + state.upgrades.engine * 0.12);
    if (speed > maxSpeed) {
      ship.vx = (ship.vx / speed) * maxSpeed;
      ship.vy = (ship.vy / speed) * maxSpeed;
    }
    ship.vx *= 1 - SHIP.drag * dt;
    ship.vy *= 1 - SHIP.drag * dt;
    ship.x = Math.max(30, Math.min(WORLD.width - 30, ship.x + ship.vx * dt));
    ship.y = Math.max(30, Math.min(WORLD.height - 30, ship.y + ship.vy * dt));

    // Bio-recycling trickles biomass into fuel.
    if (hasTech('bioRecycle') && state.cargo.bio > 0 && state.fuel < maxFuel()) {
      state.fuel = Math.min(maxFuel(), state.fuel + 0.25 * dt);
    }

    // Docking: near a station, E docks; leaving range undocks.
    const station = nearestStation(150);
    if (control.dock && station && !state.docked) {
      state.docked = station;
      log(`Docked at ${station.name}. Press F fuel, C sell, T research, 1-5 upgrades, E undock.`);
      events |= EVENT_DOCK;
    } else if (control.dock && state.docked) {
      state.docked = null;
      log('Undocked.');
    }
    if (state.docked && distance(ship.x, ship.y, state.docked.x, state.docked.y) > 320) state.docked = null;
    if (state.docked) {
      if (control.buyFuel && buyFuel()) events |= EVENT_TRADE;
      if (control.sell && sellCargo()) events |= EVENT_TRADE;
      if (control.research) {
        const next = TECHS.find((t) => !hasTech(t.key));
        if (next && researchTech(next.key)) events |= EVENT_TRADE;
      }
      if (control.upgrade >= 0 && control.upgrade < UPGRADES.length) {
        if (buyUpgrade(UPGRADES[control.upgrade].key)) events |= EVENT_TRADE;
      }
    }

    // Jump: near a gate, J hops to the next system's gate along the lanes.
    if (control.jump) {
      const system = systems[state.currentSystem];
      if (distance(ship.x, ship.y, system.gate.x, system.gate.y) < JUMP.range + 40) {
        const cost = jumpCost();
        if (state.fuel >= cost) {
          state.fuel -= cost;
          const next = systems[(state.currentSystem + 1) % systems.length];
          ship.x = next.gate.x;
          ship.y = next.gate.y;
          ship.vx = 0;
          ship.vy = 0;
          state.navTarget = null;
          state.jumpFlash = 0.6;
          log(`Jumped the lane to ${next.name} (−${cost} fuel).`);
          events |= EVENT_JUMP;
        } else {
          log(`Jump needs ${cost} fuel.`);
        }
      } else {
        log('No jump gate in range — fly to the ringed gate.');
      }
    }

    // Fire a pulse at the nearest pirate in range.
    if (control.fire) {
      let target = null;
      let best = BOLT.range;
      for (const pirate of pirates) {
        if (!pirate.alive) continue;
        const d = distance(ship.x, ship.y, pirate.x, pirate.y);
        if (d < best) {
          best = d;
          target = pirate;
        }
      }
      if (target && state.fuel >= SHIP.fireFuel) {
        state.fuel -= SHIP.fireFuel;
        fireBolt(ship.x, ship.y, Math.atan2(target.y - ship.y, target.x - ship.x), true);
      }
    }

    // Scanning: hold S near a site to chart it.
    if (control.scan) {
      const site = nearestSite(scanRange(), true);
      if (site) {
        if (state.scanTarget !== site) {
          state.scanTarget = site;
          state.scanProgress = 0;
        }
        const rate = (1 / SCAN.seconds) * (1 + state.upgrades.scanner * 0.25) * (hasTech('deepScan') ? 1.35 : 1);
        state.scanProgress += rate * dt;
        if (state.scanProgress >= 1) {
          state.scanProgress = 0;
          state.scanTarget = null;
          events |= completeScan(site);
        }
      } else {
        state.scanTarget = null;
        state.scanProgress = 0;
      }
    } else {
      state.scanTarget = null;
      state.scanProgress = 0;
    }

    // Harvesting: H near a surveyed site with yield left.
    if (control.harvest) {
      const site = nearestSite(HARVEST.range, false);
      if (site && site.surveyed && site.yieldLeft > 0 && site.resource) {
        if (state.harvestTarget !== site) {
          state.harvestTarget = site;
          state.harvestProgress = 0;
        }
        state.harvestProgress += dt / HARVEST.seconds;
        if (state.harvestProgress >= 1) {
          state.harvestProgress = 0;
          state.harvestTarget = null;
          if (harvest(site) > 0) {
            state.fuel = Math.max(0, state.fuel - HARVEST.harvestFuel);
            events |= EVENT_HARVEST;
          }
        }
      } else if (site && !site.surveyed) {
        log(`${site.name} must be surveyed first (hold S).`);
      }
    } else {
      state.harvestTarget = null;
      state.harvestProgress = 0;
    }

    events |= stepPirates(dt, harmless);
    events |= stepBolts(dt, harmless);
    events |= stepAsteroids(dt, harmless);
    events |= stepFlare(dt, harmless);

    // Stranded: no fuel, no credits to buy any, not docked.
    if (!harmless && !state.over && !state.victory && state.fuel <= 0 && state.credits < FUEL.price && !state.docked) {
      state.over = true;
      state.overReason = 'stranded with empty tanks and empty pockets';
      log('Kestrel lost — stranded with empty tanks and empty pockets.');
      events |= EVENT_OVER;
    }
    if (state.over) events |= EVENT_OVER;
    if (state.victory) events |= EVENT_WIN;
    recomputeScore();
    return events;
  }

  /** Staging helper for the victory screenshot: play the endgame forward through the real rules. */
  function stageDiscovery() {
    for (const site of sites) {
      if (site.kind === KIND_COLONY) continue;
      if (!site.surveyed) {
        site.surveyed = true;
        state.surveyedCount += 1;
        if (site.fragment) state.fragments += 1;
      }
    }
    for (const system of systems) system.charted = true;
    state.chartedCount = systems.length;
    const meridian = sites.find((s) => s.kind === KIND_COLONY);
    meridian.hidden = false;
    state.cargo.data += 12;
    state.cargo.xeno += 6;
    state.cargo.relic += 3;
    state.credits += 240;
    state.upgrades = { engine: 2, tanks: 2, scanner: 2, shields: 2, cargo: 1 };
    state.techs = { deepScan: true, ionThrusters: true, cartoEye: true };
    ship.x = meridian.x - 90;
    ship.y = meridian.y + 60;
    ship.vx = 0;
    ship.vy = 0;
    state.navTarget = null;
    log('The fragments align: MERIDIAN lies in The Pale Verge.');
    log('Charted 7/7 systems. 20/21 sites surveyed.');
    log('Surveying Meridian, the lost colony…');
    const events = completeScan(meridian);
    recomputeScore();
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    stageDiscovery,
    maxFuel,
    maxHull,
    scanRange,
    cargoCap,
    cargoUsed,
    sellPrice,
    hasTech,
  };
}
