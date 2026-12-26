/**
 * Solo Leveling System — Holographic Web Audio Synthesizer
 * Zero external audio assets needed; cleanly respects user mute settings.
 */

class SystemAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  _ensureContext() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, { type = 'sine', gain = 0.08, delay = 0, freqEnd = null } = {}) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    vol.gain.setValueAtTime(0.0001, now);
    vol.gain.exponentialRampToValueAtTime(gain, now + 0.015);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(vol);
    vol.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTick() {
    this._tone(880, 0.06, { type: 'triangle', gain: 0.05, freqEnd: 1320 });
  }

  playQuestComplete() {
    this._tone(659.25, 0.11, { type: 'triangle', gain: 0.07, delay: 0 });
    this._tone(987.77, 0.16, { type: 'sine', gain: 0.08, delay: 0.07 });
    this._tone(1318.51, 0.22, { type: 'sine', gain: 0.06, delay: 0.14 });
  }

  playDailyAllClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this._tone(f, 0.24, { type: 'triangle', gain: 0.07, delay: idx * 0.065 });
    });
  }

  playBossHit() {
    this._tone(190, 0.14, { type: 'sawtooth', gain: 0.06, freqEnd: 95 });
    this._tone(520, 0.09, { type: 'triangle', gain: 0.05, delay: 0.04 });
  }

  playBossSlain() {
    this._tone(130.81, 0.35, { type: 'sawtooth', gain: 0.06, delay: 0 });
    [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this._tone(f, 0.32, { type: 'triangle', gain: 0.08, delay: 0.08 + idx * 0.075 });
    });
  }

  playRankAscension() {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      this._tone(f, 0.45, { type: 'sine', gain: 0.075, delay: idx * 0.07 });
    });
    this._tone(1567.98, 0.65, { type: 'triangle', gain: 0.06, delay: 0.52 });
  }

  playAlert() {
    this._tone(740, 0.12, { type: 'square', gain: 0.035, delay: 0 });
    this._tone(587.33, 0.16, { type: 'square', gain: 0.035, delay: 0.1 });
  }
}

export const systemAudio = new SystemAudioEngine();
