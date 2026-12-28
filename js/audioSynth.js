/**
 * AETHER // Procedural Spatial Web Audio Sci-Fi Synth
 * Zero external audio files required — generates lush cosmic pads, morph chimes,
 * implosion sub-bass rumbles, and supernova plasma bursts in real time.
 */

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneFilter = null;
    this.droneGain = null;
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Warm ethereal sci-fi harmonic drone modulated by hand energy
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 240;
    this.droneFilter.Q.value = 3.2;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.09;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 65.41; // C2

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 98.0; // G2 fifth

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    this.droneOsc1.start();
    this.droneOsc2.start();
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  setEnabled(on) {
    this.enabled = on;
    if (on) {
      this._ensureContext();
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.12);
      }
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
    }
    return this.enabled;
  }

  updateFromState(handState, compression) {
    if (!this.enabled || !this.ctx || !this.droneFilter) return;

    const now = this.ctx.currentTime;
    const hands = handState?.hands || [];
    const activeEnergy = hands.length > 0 ? 1 : 0;
    const handY = hands.length > 0 ? 1 - hands[0].palmY : 0.3;
    const fusion = handState?.fusionCharge || 0;

    // Filter opens brighter as hand rises or energy intensifies
    const targetFreq = 180 + activeEnergy * (220 + handY * 680) + fusion * 1200 + compression * 420;
    this.droneFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);

    // Slight detune tension when compressing into a fist or charging fusion
    const baseFreq = 65.41 * (1 + fusion * 0.25 - compression * 0.14);
    this.droneOsc1.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.droneOsc2.frequency.setTargetAtTime(baseFreq * 1.498, now, 0.08);
  }

  playMorphChime() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Ethereal pentatonic upward arpeggio
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.055 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.055 + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.7);
    });
  }

  playSupernova(isFusion = false) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Sub-bass impact drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isFusion ? 170 : 130, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.85);
    subGain.gain.setValueAtTime(0.45, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.0);

    // Filtered cosmic noise whoosh
    const bufferSize = this.ctx.sampleRate * 0.9;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.38));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isFusion ? 1800 : 1200, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.85);
    filter.Q.value = 1.6;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }
}
