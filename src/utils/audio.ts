const MUTE_KEY = 'codecomp_sfx_muted_v1';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'square',
  gainPeak = 0.08,
  endFreq?: number,
  delay = 0
): void {
  if (isSfxMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  click() {
    playTone(520, 0.05, 'triangle', 0.04, 680);
  },
  hit() {
    playTone(220, 0.12, 'sawtooth', 0.08, 70);
    playTone(440, 0.08, 'square', 0.05, 180, 0.03);
  },
  crit() {
    playTone(180, 0.16, 'sawtooth', 0.11, 55);
    playTone(523.25, 0.12, 'triangle', 0.08, 783.99, 0.02);
    playTone(783.99, 0.18, 'square', 0.07, 1046.5, 0.09);
  },
  miss() {
    playTone(190, 0.18, 'sawtooth', 0.08, 95);
    playTone(130, 0.22, 'triangle', 0.07, 65, 0.08);
  },
  shieldBlock() {
    playTone(600, 0.1, 'sine', 0.07, 920);
    playTone(920, 0.14, 'triangle', 0.06, 1200, 0.06);
  },
  streak() {
    playTone(523.25, 0.09, 'triangle', 0.07, 523.25, 0);
    playTone(659.25, 0.09, 'triangle', 0.07, 659.25, 0.07);
    playTone(783.99, 0.14, 'triangle', 0.08, 1046.5, 0.14);
  },
  tick() {
    playTone(880, 0.035, 'square', 0.03, 660);
  },
  powerUp() {
    playTone(440, 0.08, 'sine', 0.07, 880, 0);
    playTone(660, 0.12, 'triangle', 0.08, 1320, 0.07);
  },
  ko() {
    playTone(300, 0.25, 'sawtooth', 0.12, 48);
    playTone(523.25, 0.12, 'square', 0.08, 659.25, 0.12);
    playTone(659.25, 0.12, 'square', 0.08, 783.99, 0.24);
    playTone(1046.5, 0.35, 'triangle', 0.1, 1046.5, 0.36);
  },
  defeat() {
    playTone(280, 0.2, 'sawtooth', 0.08, 180, 0);
    playTone(220, 0.22, 'sawtooth', 0.08, 130, 0.18);
    playTone(150, 0.4, 'sawtooth', 0.09, 65, 0.36);
  },
};
