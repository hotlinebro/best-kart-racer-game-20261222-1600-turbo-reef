// Turbo Reef Grand Prix — synthesized WebAudio: engine hum that tracks speed,
// countdown beeps, item jingles, boost whoosh, spin thud, finish fanfare and a
// light marimba-ish race loop. No audio files, everything is oscillators.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.note = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 520;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }

  engine(speedRatio, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 62 + Math.abs(speedRatio) * 168;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.494, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(420 + Math.abs(speedRatio) * 1500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + Math.abs(speedRatio) * 0.05 : 0, t, 0.09);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.14, from = 400, to = 2400) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  countdown(final) {
    this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12);
  }

  pickup() {
    this.tone(660, 0.09, 'triangle', 0.14);
    this.tone(880, 0.09, 'triangle', 0.14, null, 0.07);
    this.tone(1320, 0.14, 'triangle', 0.14, null, 0.14);
  }

  boost() {
    this.noise(0.55, 0.16, 500, 3200);
    this.tone(220, 0.5, 'sawtooth', 0.05, 660);
  }

  shield() {
    this.tone(520, 0.3, 'sine', 0.13, 1040);
  }

  shell() {
    this.noise(0.3, 0.1, 1800, 700);
  }

  spin() {
    this.tone(700, 0.45, 'square', 0.1, 140);
    this.noise(0.25, 0.12, 900, 200);
  }

  shieldBlock() {
    this.tone(1180, 0.16, 'triangle', 0.15, 1560);
  }

  lap(finalLap) {
    this.tone(784, 0.14, 'triangle', 0.15);
    this.tone(finalLap ? 1175 : 988, 0.22, 'triangle', 0.15, null, 0.12);
  }

  finish(won) {
    const notes = won ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587, 784];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, null, i * 0.16));
  }

  // A breezy pentatonic loop under the race, one note per eighth at 132bpm.
  music(dt, racing) {
    if (!this.ctx || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 60 / 132 / 2;
    const scale = [262, 294, 330, 392, 440, 523, 587, 659];
    const melody = [4, -1, 5, 4, 2, -1, 4, -1, 5, -1, 7, 5, 4, 2, 1, -1,
                    4, -1, 5, 4, 2, -1, 1, 2, 0, -1, 2, -1, 4, -1, -1, -1];
    const step = melody[this.note % melody.length];
    if (step >= 0) this.tone(scale[step], 0.19, 'triangle', 0.045);
    if (this.note % 8 === 0) this.tone(131, 0.4, 'sine', 0.07);
    if (this.note % 8 === 4) this.tone(98, 0.4, 'sine', 0.07);
    this.note++;
  }
}
