// Scan feedback: a little "quack-quack" followed by a bright "ding",
// synthesized with the Web Audio API so there's no audio file to ship.
// Pitch is nudged randomly each time so repeated scans don't sound identical.

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

// Browsers (iOS Safari especially) only allow audio once it's been started
// from a user gesture. Call this from a click handler, e.g. the Scan button,
// so the later detection callback is allowed to play.
export function unlockScanSound() {
  const c = getContext();
  if (c && c.state === "suspended") void c.resume();
}

function quack(c: AudioContext, start: number, pitch: number) {
  const osc = c.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(560 * pitch, start);
  osc.frequency.exponentialRampToValueAtTime(380 * pitch, start + 0.12);

  // Nasal "quack" character: a resonant band that sweeps down with the pitch.
  const formant = c.createBiquadFilter();
  formant.type = "bandpass";
  formant.Q.value = 4;
  formant.frequency.setValueAtTime(1500 * pitch, start);
  formant.frequency.exponentialRampToValueAtTime(900 * pitch, start + 0.12);

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.9, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);

  osc.connect(formant).connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + 0.15);
}

function ding(c: AudioContext, start: number, pitch: number) {
  // Two bell-ish partials (G6 + C7) for a bright, satisfying chime.
  for (const [freq, level] of [[1568, 0.25], [2093, 0.15]] as const) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq * pitch;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);

    osc.connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(start + 0.65);
  }
}

export function playScanSound() {
  try {
    const c = getContext();
    if (!c) return;
    if (c.state === "suspended") void c.resume();

    const pitch = 0.92 + Math.random() * 0.18;
    const t = c.currentTime + 0.02;
    quack(c, t, pitch);
    quack(c, t + 0.16, pitch * 1.08);
    ding(c, t + 0.34, pitch);

    // A small buzz too, on phones that support it (Android; iOS ignores it).
    navigator.vibrate?.([30, 40, 30]);
  } catch {
    // Sound is a nicety — never let it break scanning.
  }
}
