/* Procedural Web Audio API SFX Engine for Astro Blaze */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      try {
        this.muted = localStorage.getItem('astroBlazeMuted') === '1';
      } catch (_) {
        this.muted = false;
      }
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuffer = this._createNoiseBuffer(0.6);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      try {
        localStorage.setItem('astroBlazeMuted', this.muted ? '1' : '0');
      } catch (_) {}
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    _ready() {
      return !this.muted && this.ctx && this.ctx.state === 'running';
    }

    _createNoiseBuffer(seconds) {
      const len = Math.floor(this.ctx.sampleRate * seconds);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    _tone(type, startFreq, endFreq, duration, gainVal, delay = 0) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise(duration, filterFreq, endFilterFreq, gainVal, filterType = 'lowpass', delay = 0) {
      if (!this._ready() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      if (endFilterFreq !== filterFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFilterFreq), now + duration);
      }

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    playShoot(isTriple, isRapid) {
      const pitchBoost = isRapid ? 1.2 : 1;
      if (isTriple) {
        this._tone('triangle', 840 * pitchBoost, 220, 0.09, 0.055);
        this._tone('sine', 1180 * pitchBoost, 340, 0.08, 0.04, 0.01);
      } else {
        this._tone('sawtooth', 680 * pitchBoost, 190, 0.075, 0.036);
      }
    }

    playEnemyShoot() {
      this._tone('square', 360, 120, 0.12, 0.032);
    }

    playRockHit() {
      this._tone('triangle', 220, 95, 0.06, 0.04);
      this._noise(0.05, 1600, 600, 0.035, 'bandpass');
    }

    playAsteroidBreak(sizeTier) {
      const dur = sizeTier === 3 ? 0.34 : sizeTier === 2 ? 0.24 : 0.15;
      const gain = sizeTier === 3 ? 0.12 : sizeTier === 2 ? 0.09 : 0.065;
      this._noise(dur, sizeTier === 3 ? 720 : 1100, 120, gain, 'lowpass');
      this._tone('sawtooth', sizeTier === 3 ? 130 : 190, 42, dur * 0.85, gain * 0.65);
    }

    playEnemyBreak() {
      this._noise(0.42, 1300, 100, 0.14, 'lowpass');
      this._tone('sawtooth', 260, 50, 0.32, 0.09);
      this._tone('triangle', 520, 95, 0.24, 0.055, 0.03);
    }

    playPlayerHit() {
      this._noise(0.45, 900, 80, 0.18, 'lowpass');
      this._tone('sawtooth', 180, 48, 0.38, 0.14);
      this._tone('square', 95, 42, 0.28, 0.08, 0.04);
    }

    playShieldDeflect() {
      this._tone('sine', 520, 980, 0.09, 0.045);
    }

    playPowerup(kind) {
      if (kind === 'bomb') {
        this._noise(0.75, 1600, 65, 0.24, 'lowpass');
        this._tone('sine', 160, 32, 0.72, 0.22);
        this._tone('sawtooth', 420, 75, 0.36, 0.1, 0.02);
        return;
      }
      if (kind === 'stealth') {
        [523, 659, 880, 1175].forEach((f, i) => {
          this._tone('sine', f, f * 1.06, 0.18, 0.06, i * 0.045);
        });
        return;
      }
      if (kind === 'repair') {
        [440, 554, 659, 880].forEach((f, i) => {
          this._tone('triangle', f, f, 0.14, 0.065, i * 0.05);
        });
        return;
      }
      // triple / rapid
      [587, 784, 1046].forEach((f, i) => {
        this._tone('triangle', f, f * 1.04, 0.14, 0.065, i * 0.045);
      });
    }

    playLevelUp() {
      [523, 659, 784, 1046].forEach((f, i) => {
        this._tone('triangle', f, f, 0.2, 0.065, i * 0.06);
      });
    }

    playWarning() {
      this._tone('square', 440, 310, 0.14, 0.045);
      this._tone('square', 440, 310, 0.14, 0.045, 0.2);
    }

    playGameOver() {
      [392, 349, 311, 220].forEach((f, i) => {
        this._tone('sawtooth', f, f * 0.92, 0.28, 0.065, i * 0.11);
      });
    }
  }

  global.SoundEngine = SoundEngine;
})(window);
