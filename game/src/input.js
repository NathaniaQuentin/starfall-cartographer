// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (scan is held, harvest / dock / jump / fire / trade keys are edges) are queued
// as flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. A mouse click sets a nav target the ship flies
// to on its own; the loop converts the click to world coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const THRUST_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toWorld) {
  const held = new Set();
  let actions = 0;
  let scanHeld = false;
  let harvest = false;
  let dock = false;
  let jump = false;
  let fire = false;
  let buyFuel = false;
  let sell = false;
  let research = false;
  let upgrade = -1;
  let navTarget = null;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyS' && !event.repeat) {
      // S is both down-thrust and scan: scan wins while held.
      scanHeld = true;
      held.add(event.code);
    } else if (THRUST_KEYS[event.code]) {
      held.add(event.code);
    } else if (event.code === 'KeyH' && !event.repeat) harvest = true;
    else if (event.code === 'KeyE' && !event.repeat) dock = true;
    else if (event.code === 'KeyJ' && !event.repeat) jump = true;
    else if (event.code === 'KeyX' && !event.repeat) fire = true;
    else if (event.code === 'KeyF' && !event.repeat) buyFuel = true;
    else if (event.code === 'KeyC' && !event.repeat) sell = true;
    else if (event.code === 'KeyT' && !event.repeat) research = true;
    else if (/^Digit[1-5]$/.test(event.code) && !event.repeat) upgrade = Number(event.code.slice(5)) - 1;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (event.code === 'KeyS') scanHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    held.clear();
    scanHeld = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    navTarget = toWorld(event.clientX - rect.left, event.clientY - rect.top);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The held thrust vector, each component -1, 0 or 1. */
    thrust() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        // Holding S alone scans instead of thrusting down.
        if (code === 'KeyS' && scanHeld) continue;
        const [dx, dy] = THRUST_KEYS[code];
        x += dx;
        y += dy;
      }
      return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    },
    /** Is the scan key held right now. */
    scanning() {
      return scanHeld;
    },
    /** The mouse nav target, or null. Cleared when the ship arrives. */
    takeNavTarget() {
      const target = navTarget;
      navTarget = null;
      return target;
    },
    /** One-shot presses since the last call, then cleared. */
    takeEdges() {
      const edges = { harvest, dock, jump, fire, buyFuel, sell, research, upgrade };
      harvest = false;
      dock = false;
      jump = false;
      fire = false;
      buyFuel = false;
      sell = false;
      research = false;
      upgrade = -1;
      return edges;
    },
    /** The one-shot confirm/pause presses since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
