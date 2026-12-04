// The screenshot scenes behind ?shot=chart|survey|danger|discovery. Each one
// plays the real rules forward from a fresh seeded world, steered by a simple
// autopilot (set a nav target, scan when in range, harvest when surveyed,
// fire at pirates in range), so the frame is what a short game really looks
// like and the same seed always gives the same frame. The discovery scene
// plays the endgame forward through the world's own staging helper.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';

const CHART_SECONDS = 6;
const SURVEY_SECONDS = 90;
const DANGER_SECONDS = 45;
/** The ship's pulse only reaches this far: the autopilot fires inside it. */
const BOLT_RANGE = 460;
const SAMPLE = STEP;

/** Steer the ship: nav-target toward the given point, scan and harvest when close. */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  // Prefer an unsurveyed site in the current system; else the nearest site anywhere.
  let target = null;
  let best = Infinity;
  for (const site of state.sites) {
    if (site.hidden || site.surveyed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < best) {
      best = d;
      target = site;
    }
  }
  if (!target) return { thrustX: 0, thrustY: 0, scan: false, harvest: false, fire: false, dock: false, jump: false, buyFuel: false, sell: false, research: false, upgrade: -1 };
  const scanRange = world.scanRange();
  const near = Math.hypot(target.x - ship.x, target.y - ship.y) - target.r;
  if (near < scanRange && !target.surveyed) {
    state.navTarget = { x: target.x, y: target.y };
    return { thrustX: 0, thrustY: 0, scan: true, harvest: false, fire: false, dock: false, jump: false, buyFuel: false, sell: false, research: false, upgrade: -1 };
  }
  if (near < 100 && target.surveyed && target.yieldLeft > 0 && target.resource) {
    return { thrustX: 0, thrustY: 0, scan: false, harvest: true, fire: false, dock: false, jump: false, buyFuel: false, sell: false, research: false, upgrade: -1 };
  }
  state.navTarget = { x: target.x, y: target.y };
  return { thrustX: 0, thrustY: 0, scan: false, harvest: false, fire: false, dock: false, jump: false, buyFuel: false, sell: false, research: false, upgrade: -1 };
}

function idleControl() {
  return { thrustX: 0, thrustY: 0, scan: false, harvest: false, fire: false, dock: false, jump: false, buyFuel: false, sell: false, research: false, upgrade: -1 };
}

/**
 * Set `world` to the named scene (chart, survey, danger or discovery; any
 * other name is chart) and return the screen to draw over it and the best
 * score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'survey' && name !== 'danger' && name !== 'discovery') {
    // Title over a busy stretch of the Verge: park the Kestrel off Ember
    // Drift, so the ship, its planets and the jump gate read beside the panel.
    state.ship.x = 1700;
    state.ship.y = 620;
    state.ship.vx = 0;
    state.ship.vy = 0;
    for (let i = 0; i < CHART_SECONDS / STEP; i += 1) world.step(STEP, idleControl(), true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'survey') {
    for (let i = 0; i < SURVEY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world));
      if (events & EVENT_OVER) break;
      if (state.surveyedCount >= 3) break;
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'danger') {
    // Drop the Kestrel into the Ash Belt of Ember Drift, pirates closing in.
    const system = state.systems[1];
    state.ship.x = system.x + 60;
    state.ship.y = system.y + 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    // A veteran's ship: some upgrades bought, some cargo aboard, hull scarred.
    state.upgrades = { engine: 2, tanks: 1, scanner: 1, shields: 2, cargo: 1 };
    state.hull = 62;
    state.cargo.he3 = 6;
    state.cargo.titanium = 4;
    state.cargo.data = 5;
    state.credits = 210;
    // A Red Wake pirate closes in from the belt, so the frame shows the fight.
    const hunter = state.pirates.find((p) => p.alive);
    if (hunter) {
      hunter.x = state.ship.x + 320;
      hunter.y = state.ship.y - 180;
      hunter.vx = 0;
      hunter.vy = 0;
    }
    for (let i = 0; i < DANGER_SECONDS / STEP; i += 1) {
      const control = autopilot(world);
      control.fire = state.pirates.some((p) => p.alive && Math.hypot(p.x - state.ship.x, p.y - state.ship.y) < BOLT_RANGE);
      const events = world.step(STEP, control);
      if (events & EVENT_OVER) break;
      if (state.surveyedCount >= 2) break;
    }
    // No blink on the still: the ship must read in the frame.
    state.ship.invulnerable = 0;
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  // Discovery: play the endgame forward — fragments, the reveal, Meridian.
  world.stageDiscovery();
  // Park the Kestrel clear of the victory panel so ship and colony both read.
  const meridian = state.sites.find((s) => s.kind === 'colony');
  state.ship.x = meridian.x + 320;
  state.ship.y = meridian.y + 180;
  state.ship.vx = 0;
  state.ship.vy = 0;
  for (let i = 0; i < 2 / STEP; i += 1) world.step(STEP, idleControl());
  return { screen: state.victory ? SCREEN_VICTORY : SCREEN_PLAY, best: state.score };
}
