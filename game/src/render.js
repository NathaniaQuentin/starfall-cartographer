// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 view is a camera over the 4200x2800 star map, scaled to fit
// the window. Planets, stations, derelicts and anomalies are drawn as distinct
// places; the HUD carries the resource figure, the Survey Log of what was
// found, the upgrade strip, and a minimap of the Verge.
import { FONT, PALETTE, RESOURCES, TECHS, UPGRADES, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

const STAR_COUNT = 260;
const NEBULAE = [
  { x: 900, y: 500, r: 620, color: '#1b2a55' },
  { x: 2900, y: 900, r: 700, color: '#3a1b4d' },
  { x: 1800, y: 2200, r: 650, color: '#123f3a' },
  { x: 600, y: 1900, r: 480, color: '#2a1b4d' },
];

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const cam = { x: 0, y: 0 };
  const starRandom = createRandom(20261204);
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      x: starRandom() * WORLD.width,
      y: starRandom() * WORLD.height,
      r: 0.6 + starRandom() * 1.6,
      twinkle: starRandom() * Math.PI * 2,
    });
  }

  const fuelLabel = cachedLabel('FUEL ');
  const hullLabel = cachedLabel('HULL ');
  const creditsLabel = cachedLabel('◈ ');
  const systemsLabel = cachedLabel('SYSTEMS ');
  const sitesLabel = cachedLabel('SITES ');
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, w, h, fraction, fill, back) {
    context.fillStyle = back || '#1a2233';
    context.fillRect(x, y, w, h);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * w, h);
  }

  /** Convert a point on the canvas (CSS pixels) to world coordinates. */
  function toWorld(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX * ratio - view.x) / view.scale + cam.x;
    const py = (clientY * ratio - view.y) / view.scale + cam.y;
    return { x: px, y: py };
  }

  function drawStarfield(time) {
    context.fillStyle = PALETTE.space;
    context.fillRect(cam.x - 40, cam.y - 40, VIEW.width + 80, VIEW.height + 80);
    for (const nebula of NEBULAE) {
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(5,7,15,0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      if (star.x < cam.x - 10 || star.x > cam.x + VIEW.width + 10) continue;
      if (star.y < cam.y - 10 || star.y > cam.y + VIEW.height + 10) continue;
      const alpha = 0.5 + 0.5 * Math.sin(time * 1.4 + star.twinkle);
      context.fillStyle = `rgba(238,241,245,${0.35 + 0.55 * alpha})`;
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawLanes(state) {
    context.strokeStyle = PALETTE.lane;
    context.lineWidth = 2;
    context.setLineDash([10, 12]);
    context.beginPath();
    for (let i = 0; i < state.systems.length; i += 1) {
      const a = state.systems[i];
      const b = state.systems[(i + 1) % state.systems.length];
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
    }
    context.stroke();
    context.setLineDash([]);
  }

  function drawGate(gate, color, time) {
    const pulse = 1 + 0.08 * Math.sin(time * 2);
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(gate.x, gate.y, 34 * pulse, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(127,212,255,0.4)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(gate.x, gate.y, 26, 0, Math.PI * 2);
    context.stroke();
    if (gate.y - cam.y - 48 > 56) text('GATE', gate.x, gate.y - 48, 12, PALETTE.muted, 'center');
  }

  function drawSite(site, time, cartoEye) {
    if (site.hidden) return;
    const x = site.x;
    const y = site.y;
    const surveyed = site.surveyed;
    if (site.kind === 'planet') {
      const gradient = context.createRadialGradient(x - site.r * 0.35, y - site.r * 0.4, site.r * 0.1, x, y, site.r);
      gradient.addColorStop(0, '#7fb8a8');
      gradient.addColorStop(0.55, '#3f7d6e');
      gradient.addColorStop(1, '#1d3a33');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, site.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(127,212,255,0.16)';
      context.beginPath();
      context.arc(x - site.r * 0.3, y - site.r * 0.35, site.r * 0.55, 0, Math.PI * 2);
      context.fill();
      if (site.name === 'Vitreous' || site.name === 'Choir Prime') {
        context.strokeStyle = 'rgba(238,241,245,0.5)';
        context.lineWidth = 2;
        context.beginPath();
        context.ellipse(x, y, site.r * 1.5, site.r * 0.32, -0.35, 0, Math.PI * 2);
        context.stroke();
      }
    } else if (site.kind === 'moon') {
      context.fillStyle = '#b9bec9';
      context.beginPath();
      context.arc(x, y, site.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#8b93a3';
      context.beginPath();
      context.arc(x - site.r * 0.3, y - site.r * 0.2, site.r * 0.25, 0, Math.PI * 2);
      context.arc(x + site.r * 0.35, y + site.r * 0.3, site.r * 0.18, 0, Math.PI * 2);
      context.fill();
    } else if (site.kind === 'station') {
      context.fillStyle = '#3a4358';
      context.fillRect(x - site.r, y - site.r * 0.5, site.r * 2, site.r);
      context.fillStyle = '#7fd4ff';
      context.fillRect(x - site.r * 0.5, y - site.r * 0.9, site.r, site.r * 1.8);
      context.fillStyle = PALETTE.gold;
      for (let i = -1; i <= 1; i += 1) context.fillRect(x + i * site.r * 0.6 - 2, y - 2, 4, 4);
    } else if (site.kind === 'derelict') {
      context.strokeStyle = '#9aa3b5';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x - site.r, y);
      context.lineTo(x + site.r, y);
      context.moveTo(x, y - site.r * 0.5);
      context.lineTo(x, y + site.r * 0.5);
      context.stroke();
      context.fillStyle = '#6b7488';
      context.beginPath();
      context.arc(x - site.r * 0.6, y, 6, 0, Math.PI * 2);
      context.fill();
    } else if (site.kind === 'anomaly') {
      const spin = time * 0.8;
      context.strokeStyle = '#c9a7ff';
      context.lineWidth = 2.5;
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.arc(x, y, site.r * (0.4 + i * 0.3), spin + i, spin + i + Math.PI * 1.2);
        context.stroke();
      }
      context.fillStyle = '#e9dcff';
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
    } else if (site.kind === 'field') {
      context.fillStyle = '#8b93a3';
      for (let i = 0; i < 14; i += 1) {
        const angle = (i / 14) * Math.PI * 2;
        const rr = site.r * (0.3 + ((i * 37) % 10) / 16);
        context.beginPath();
        context.arc(x + Math.cos(angle) * rr, y + Math.sin(angle) * rr, 3 + ((i * 13) % 5), 0, Math.PI * 2);
        context.fill();
      }
    } else if (site.kind === 'colony') {
      const glow = context.createRadialGradient(x, y, 0, x, y, site.r * 1.8);
      glow.addColorStop(0, 'rgba(242,201,76,0.55)');
      glow.addColorStop(1, 'rgba(242,201,76,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(x, y, site.r * 1.8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.arc(x, y, site.r * 0.55, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const angle = (i * Math.PI) / 2 + time * 0.2;
        context.beginPath();
        context.moveTo(x + Math.cos(angle) * site.r * 0.7, y + Math.sin(angle) * site.r * 0.7);
        context.lineTo(x + Math.cos(angle) * site.r * 1.3, y + Math.sin(angle) * site.r * 1.3);
        context.stroke();
      }
    }
    // Surveyed tick, or a pulsing ring on the next unsurveyed site.
    if (surveyed) {
      context.strokeStyle = PALETTE.green;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, site.r + 8, 0, Math.PI * 2);
      context.stroke();
      text('✓', x + site.r + 4, y - site.r - 2, 16, PALETTE.green, 'left');
    }
    const showLabel = surveyed || cartoEye || site.kind === 'station';
    if (showLabel) {
      // Keep labels out from under the HUD bar and off the screen edges.
      const labelY = y - cam.y + site.r + 18;
      const labelX = x - cam.x;
      if (labelY > 58 && labelY < 712 && labelX > 40 && labelX < VIEW.width - 40) {
        text(site.name.toUpperCase(), x, y + site.r + 18, 13, surveyed ? PALETTE.muted : PALETTE.text, 'center');
      }
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flame = 16 + Math.random() * 10;
      context.fillStyle = '#ff9a3c';
      context.beginPath();
      context.moveTo(-6, 12);
      context.lineTo(0, 12 + flame);
      context.lineTo(6, 12);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(0, -18);
    context.lineTo(11, 12);
    context.lineTo(0, 6);
    context.lineTo(-11, 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipTrim;
    context.beginPath();
    context.arc(0, -4, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Scan ring while scanning.
    if (state.scanTarget) {
      const site = state.scanTarget;
      context.strokeStyle = PALETTE.cyan;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(site.x, site.y, site.r + 14, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
      context.stroke();
      text(`SCANNING ${site.name.toUpperCase()} ${Math.round(state.scanProgress * 100)}%`, site.x, site.y - site.r - 24, 14, PALETTE.cyan, 'center');
    }
    if (state.harvestTarget) {
      const site = state.harvestTarget;
      text(`HARVESTING ${Math.round(state.harvestProgress * 100)}%`, site.x, site.y - site.r - 24, 14, PALETTE.green, 'center');
    }
    // Nav target marker.
    if (state.navTarget) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(state.navTarget.x, state.navTarget.y, 12, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(state.navTarget.x - 18, state.navTarget.y);
      context.lineTo(state.navTarget.x + 18, state.navTarget.y);
      context.moveTo(state.navTarget.x, state.navTarget.y - 18);
      context.lineTo(state.navTarget.x, state.navTarget.y + 18);
      context.stroke();
    }
  }

  function drawPirates(state) {
    for (const pirate of state.pirates) {
      if (!pirate.alive) continue;
      context.save();
      context.translate(pirate.x, pirate.y);
      context.rotate(pirate.angle + Math.PI / 2);
      context.fillStyle = pirate.color;
      context.beginPath();
      context.moveTo(0, -14);
      context.lineTo(10, 10);
      context.lineTo(0, 5);
      context.lineTo(-10, 10);
      context.closePath();
      context.fill();
      context.restore();
      text(pirate.clan.toUpperCase(), pirate.x, pirate.y - 22, 11, pirate.color, 'center');
      if (pirate.hp === 1) {
        context.fillStyle = '#ff6b5e';
        context.beginPath();
        context.arc(pirate.x, pirate.y, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    for (const bolt of state.bolts) {
      if (!bolt.active) continue;
      context.strokeStyle = bolt.friendly ? PALETTE.cyan : PALETTE.bolt;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(bolt.x - bolt.vx * 0.02, bolt.y - bolt.vy * 0.02);
      context.lineTo(bolt.x, bolt.y);
      context.stroke();
    }
  }

  function drawAsteroids(state) {
    context.fillStyle = '#7d8494';
    for (const rock of state.asteroids) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.angle);
      context.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2;
        const rr = rock.r * (0.75 + ((i * 29) % 10) / 28);
        if (i === 0) context.moveTo(Math.cos(angle) * rr, Math.sin(angle) * rr);
        else context.lineTo(Math.cos(angle) * rr, Math.sin(angle) * rr);
      }
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function drawHud(state, screen, best) {
    // Top bar: fuel, hull, credits, six resources, chart progress.
    context.fillStyle = 'rgba(10,14,30,0.88)';
    context.fillRect(0, 0, VIEW.width, 46);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, 46);
    context.lineTo(VIEW.width, 46);
    context.stroke();
    const maxFuel = world.maxFuel();
    const maxHull = world.maxHull();
    text(fuelLabel(`${Math.round(state.fuel)}/${maxFuel}`), 16, 14, 13, state.fuel < 20 ? PALETTE.red : PALETTE.text, 'left', 'top');
    bar(130, 16, 110, 9, state.fuel / maxFuel, state.fuel < 20 ? PALETTE.red : PALETTE.cyan);
    text(hullLabel(`${Math.round(state.hull)}/${maxHull}`), 260, 14, 13, state.hull < 30 ? PALETTE.red : PALETTE.text, 'left', 'top');
    bar(380, 16, 110, 9, state.hull / maxHull, state.hull < 30 ? PALETTE.red : PALETTE.green);
    text(creditsLabel(`${state.credits} CR`), 520, 14, 15, PALETTE.gold, 'left', 'top');
    let rx = 630;
    for (const resource of RESOURCES) {
      const amount = state.cargo[resource.key];
      text(`${resource.short} ${amount}`, rx, 14, 13, amount > 0 ? resource.color : PALETTE.dim, 'left', 'top');
      rx += 52;
    }
    text(systemsLabel(`${state.chartedCount}/7`), 990, 14, 13, PALETTE.text, 'left', 'top');
    text(sitesLabel(`${state.surveyedCount}/21`), 990, 32, 13, PALETTE.text, 'left', 'top');
    text(scoreLabel(`${state.score}`), 1120, 14, 13, PALETTE.muted, 'left', 'top');
    text(bestLabel(`${best}`), 1120, 32, 13, PALETTE.muted, 'left', 'top');

    // Survey Log: the record of what was found.
    const logLines = state.log.slice(-7);
    const logHeight = 26 + logLines.length * 18 + 10;
    context.fillStyle = 'rgba(10,14,30,0.82)';
    context.fillRect(12, 58, 318, logHeight);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(12, 58, 318, logHeight);
    text('SURVEY LOG', 24, 78, 13, PALETTE.gold, 'left', 'top');
    for (let i = 0; i < logLines.length; i += 1) {
      const line = logLines[i].length > 46 ? logLines[i].slice(0, 45) + '…' : logLines[i];
      text(line, 24, 96 + i * 18, 12, i === logLines.length - 1 ? PALETTE.text : PALETTE.muted, 'left', 'top');
    }

    // Upgrade strip: five upgrades, level pips.
    const stripY = VIEW.height - 30;
    context.fillStyle = 'rgba(10,14,30,0.82)';
    context.fillRect(12, stripY - 14, 430, 30);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(12, stripY - 14, 430, 30);
    text('SHIP', 22, stripY + 4, 12, PALETTE.gold, 'left', 'top');
    let ux = 66;
    for (const def of UPGRADES) {
      const level = state.upgrades[def.key];
      text(def.name.slice(0, 4).toUpperCase(), ux, stripY + 4, 11, PALETTE.muted, 'left', 'top');
      for (let p = 0; p < 3; p += 1) {
        context.fillStyle = p < level ? PALETTE.cyan : '#2a3348';
        context.fillRect(ux + 34 + p * 9, stripY + 4, 7, 7);
      }
      ux += 72;
    }
    text(`TECH ${Object.keys(state.techs).length}/12`, 388, stripY + 4, 11, PALETTE.muted, 'left', 'top');

    // Minimap of the Verge.
    const mapW = 190;
    const mapH = 126;
    const mapX = VIEW.width - mapW - 12;
    const mapY = VIEW.height - mapH - 12;
    context.fillStyle = 'rgba(10,14,30,0.82)';
    context.fillRect(mapX, mapY, mapW, mapH);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mapX, mapY, mapW, mapH);
    const sx = mapW / WORLD.width;
    const sy = mapH / WORLD.height;
    for (const system of state.systems) {
      context.fillStyle = system.charted ? system.color : '#4a5468';
      context.beginPath();
      context.arc(mapX + system.x * sx, mapY + system.y * sy, system.charted ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    const meridian = state.sites.find((s) => s.kind === 'colony');
    if (meridian && !meridian.hidden) {
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.arc(mapX + meridian.x * sx, mapY + meridian.y * sy, 4, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.arc(mapX + state.ship.x * sx, mapY + state.ship.y * sy, 3.5, 0, Math.PI * 2);
    context.fill();
    text('THE VERGE', mapX + 6, mapY + 12, 10, PALETTE.muted, 'left', 'top');

    // Controls hint.
    text('WASD thrust · Click set course · S scan · H harvest · E dock · J jump · X pulse · P pause', VIEW.width / 2, VIEW.height - 8, 12, PALETTE.dim, 'center', 'top');

    // Flare warning banner.
    if (state.flare.warning > 0) {
      const system = state.systems[state.flare.system];
      context.fillStyle = 'rgba(120,30,20,0.85)';
      context.fillRect(VIEW.width / 2 - 260, 54, 520, 30);
      text(`⚠ SOLAR FLARE IN ${system.name.toUpperCase()} — ${Math.ceil(state.flare.warning)}s`, VIEW.width / 2, 74, 15, '#ffd9d4', 'center', 'top');
    }

    // Transient announcement.
    if (state.messageTimer > 0 && state.message) {
      text(state.message, VIEW.width / 2, 92, 16, PALETTE.gold, 'center', 'top');
    }

    // Docked station panel.
    if (state.docked) drawStationPanel(state);
  }

  function drawStationPanel(state) {
    const x = VIEW.width - 380;
    const y = 58;
    const w = 368;
    const h = 400;
    context.fillStyle = 'rgba(16,21,31,0.96)';
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 1.5;
    context.strokeRect(x, y, w, h);
    text(`${state.docked.name.toUpperCase()} — STATION`, x + 16, y + 26, 15, PALETTE.gold, 'left', 'top');
    text(`Fuel ${Math.round(state.fuel)}/${world.maxFuel()} — F buy 25 fuel (${FUEL_PRICE} cr)`, x + 16, y + 52, 13, PALETTE.text, 'left', 'top');
    text(`Cargo ${world.cargoUsed()}/${world.cargoCap()} — C sell all cargo`, x + 16, y + 72, 13, PALETTE.text, 'left', 'top');
    const nextTech = TECHS.find((t) => !world.hasTech(t.key));
    if (nextTech) text(`T research: ${nextTech.name} (${nextTech.data} Data, ${nextTech.credits} cr)`, x + 16, y + 92, 13, PALETTE.text, 'left', 'top');
    else text('All 12 technologies researched.', x + 16, y + 92, 13, PALETTE.green, 'left', 'top');
    text('SHIP UPGRADES  (keys 1–5)', x + 16, y + 122, 13, PALETTE.cyan, 'left', 'top');
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const def = UPGRADES[i];
      const level = state.upgrades[def.key];
      const cost = level >= 3 ? 'MAX' : `${def.cost[level]} cr`;
      text(`${i + 1}  ${def.name} Mk${level} — ${def.desc} — ${cost}`, x + 16, y + 146 + i * 22, 13, level >= 3 ? PALETTE.dim : PALETTE.text, 'left', 'top');
    }
    text('TECHNOLOGIES', x + 16, y + 268, 13, PALETTE.cyan, 'left', 'top');
    const known = TECHS.filter((t) => world.hasTech(t.key)).map((t) => t.name);
    text(known.length ? known.join(', ') : 'None researched yet.', x + 16, y + 290, 12, PALETTE.muted, 'left', 'top');
    text('E undock', x + 16, y + h - 24, 13, PALETTE.gold, 'left', 'top');
  }

  // `pos` puts the panel somewhere other than the centre: the title and
  // victory panels sit low-left so the ship and the world stay visible.
  function drawPanel(title, lines, prompt, accent, pos) {
    const width = pos && pos.width ? pos.width : 640;
    const height = 150 + lines.length * 30 + 70;
    const x = pos ? pos.x : (VIEW.width - width) / 2;
    const y = pos ? pos.y : (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(10,14,30,0.94)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    const centre = x + width / 2;
    text(title, centre, y + 64, 44, accent || PALETTE.text, 'center', 'top');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], centre, y + 124 + i * 30, 18, PALETTE.muted, 'center', 'top');
    }
    text(prompt, centre, y + height - 44, 20, PALETTE.gold, 'center', 'top');
  }

  /** Paint one frame: the star map, then the HUD or a panel for the screen. */
  function draw(state, screen, best, time) {
    const ship = state.ship;
    cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // World space, translated by the camera.
    context.save();
    context.translate(-cam.x, -cam.y);
    drawStarfield(time);
    drawLanes(state);
    for (const system of state.systems) {
      const nameY = system.y - 235 - cam.y;
      if (nameY > 56 && nameY < VIEW.height - 8) {
        text(system.name.toUpperCase(), system.x, system.y - 235, 16, system.charted ? system.color : PALETTE.dim, 'center', 'top');
      }
      drawGate(system.gate, system.color, time);
      for (const site of system.sites) drawSite(site, time, world.hasTech('cartoEye'));
    }
    drawAsteroids(state);
    drawPirates(state);
    drawShip(state, time);
    context.restore();
    if (state.jumpFlash > 0) {
      context.fillStyle = `rgba(127,212,255,${state.jumpFlash * 0.5})`;
      context.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (screen === SCREEN_TITLE) {
      drawHud(state, screen, best);
      const lines = [
        'Pilot the survey ship Kestrel across the Verge.',
        'Scan 21 sites in 7 systems. Harvest Helium-3,',
        'Titanium, Xenocrystals, Biomass, Relics, Data.',
        'Recover 3 map fragments to find the lost colony.',
        'Fuel is every decision — thrust and jumps cost.',
        'Pirates of the Red Wake hunt these lanes.',
        '',
        `BEST ${best}`,
      ];
      drawPanel('STARFALL CARTOGRAPHER', lines, 'Press Space or click to launch', PALETTE.gold, { x: 40, y: 230, width: 560 });
      return;
    }
    drawHud(state, screen, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The Verge waits for you.'], 'Press P to resume', PALETTE.cyan);
    } else if (screen === SCREEN_OVER) {
      drawPanel('KESTREL LOST', [
        `The survey ends ${state.overReason}.`,
        `Systems charted ${state.chartedCount}/7 · Sites surveyed ${state.surveyedCount}/21`,
        `Score ${state.score} · Best ${best}`,
      ], 'Press Space or click to fly again', PALETTE.red);
    } else if (screen === SCREEN_VICTORY) {
      drawPanel('MERIDIAN FOUND', [
        'The lost colony lives — lights in the dark of the Pale Verge.',
        `All 7 systems charted · All 21 sites surveyed · ${state.fragments}/3 map fragments`,
        `Score ${state.score} · Best ${best}`,
      ], 'Press Space or click to chart again', PALETTE.gold, { x: 40, y: 350, width: 560 });
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}

/** 25 fuel at 2 credits a unit: the station panel's fuel price line. */
const FUEL_PRICE = 50;
