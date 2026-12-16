// Synthesized Web Audio sound effects for Grid Shift (zero external audio asset dependencies)

const MUTE_STORAGE_KEY = 'uquiz_grid_game_muted';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (isGameAudioMuted()) return null;

  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;

    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function isGameAudioMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setGameAudioMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delaySec = 0,
  endFreq?: number
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (typeof endFreq === 'number' && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // ignore Web Audio autoplay restrictions
  }
}

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

export const gameAudio = {
  step() {
    playTone(210, 0.055, 'triangle', 0.045, 0, 165);
  },

  collect(combo = 1) {
    const idx = Math.min(Math.max(0, combo - 1), PENTATONIC_HZ.length - 1);
    const freq = PENTATONIC_HZ[idx];
    playTone(freq, 0.11, 'sine', 0.075, 0, freq * 1.12);
  },

  heal() {
    playTone(440, 0.09, 'sine', 0.06, 0);
    playTone(554.37, 0.14, 'sine', 0.065, 0.06);
  },

  shield() {
    playTone(329.63, 0.08, 'triangle', 0.07, 0);
    playTone(493.88, 0.14, 'triangle', 0.06, 0.05);
  },

  blade() {
    playTone(392, 0.06, 'sawtooth', 0.04, 0, 720);
  },

  attack() {
    playTone(280, 0.08, 'square', 0.045, 0, 130);
    playTone(540, 0.09, 'triangle', 0.055, 0.03, 310);
  },

  hurt() {
    playTone(170, 0.14, 'sawtooth', 0.07, 0, 78);
  },

  bomb() {
    playTone(135, 0.24, 'sawtooth', 0.085, 0, 42);
    playTone(220, 0.16, 'square', 0.05, 0.02, 68);
  },

  freeze() {
    playTone(880, 0.1, 'sine', 0.055, 0);
    playTone(1174.66, 0.16, 'sine', 0.05, 0.05, 1318.5);
  },

  warp() {
    playTone(320, 0.18, 'sine', 0.06, 0, 860);
  },

  waveClear() {
    playTone(523.25, 0.1, 'triangle', 0.07, 0);
    playTone(659.25, 0.1, 'triangle', 0.07, 0.08);
    playTone(783.99, 0.12, 'triangle', 0.075, 0.16);
    playTone(1046.5, 0.22, 'sine', 0.08, 0.24);
  },

  gameOver() {
    playTone(311.13, 0.14, 'sawtooth', 0.055, 0);
    playTone(261.63, 0.16, 'sawtooth', 0.055, 0.12);
    playTone(196.0, 0.26, 'sawtooth', 0.06, 0.25, 130);
  },
};
