// Synthesized sound only: every beep, ping and whoosh is built with the Web
// Audio API at run time. No audio files, no network, nothing to load.

export function createAudio() {
  let context = null;
  let thrustGain = null;
  let thrustOsc = null;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, volume, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    /** Unlock audio on the first user gesture; call from a click or key. */
    unlock() {
      ensure();
    },
    click() {
      tone(660, 0.07, 'square', 0.05);
    },
    scanPing(progress) {
      tone(880 + progress * 440, 0.09, 'sine', 0.06);
    },
    scanDone() {
      tone(523, 0.12, 'sine', 0.08);
      setTimeout(() => tone(784, 0.16, 'sine', 0.08), 110);
    },
    harvest() {
      tone(392, 0.08, 'triangle', 0.08);
      setTimeout(() => tone(587, 0.1, 'triangle', 0.07), 80);
    },
    discovery() {
      [523, 659, 784, 1046].forEach((freq, i) => setTimeout(() => tone(freq, 0.22, 'sine', 0.09), i * 120));
    },
    fragment() {
      [440, 554, 659].forEach((freq, i) => setTimeout(() => tone(freq, 0.18, 'triangle', 0.08), i * 100));
    },
    jump() {
      tone(180, 0.5, 'sawtooth', 0.06, 1200);
    },
    shoot() {
      tone(920, 0.12, 'square', 0.05, 240);
    },
    hit() {
      tone(140, 0.18, 'sawtooth', 0.1, 60);
    },
    alarm() {
      tone(220, 0.3, 'square', 0.07, 180);
      setTimeout(() => tone(220, 0.3, 'square', 0.07, 180), 350);
    },
    trade() {
      tone(988, 0.08, 'sine', 0.07);
      setTimeout(() => tone(1318, 0.12, 'sine', 0.07), 90);
    },
    victory() {
      [523, 659, 784, 1046, 1318].forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'sine', 0.09), i * 140));
    },
    /** A soft engine hum while thrusting; call every frame with 0 or 1. */
    thrust(level) {
      const ctx = ensure();
      if (!ctx) return;
      if (level > 0 && !thrustOsc) {
        thrustOsc = ctx.createOscillator();
        thrustGain = ctx.createGain();
        thrustOsc.type = 'sawtooth';
        thrustOsc.frequency.value = 55;
        thrustGain.gain.value = 0;
        thrustOsc.connect(thrustGain).connect(ctx.destination);
        thrustOsc.start();
      }
      if (!thrustOsc) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      thrustGain.gain.setTargetAtTime(level > 0 ? 0.035 : 0, ctx.currentTime, 0.08);
    },
  };
}
