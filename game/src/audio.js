// audio.js — every sound synthesized with WebAudio: a puttering kart engine
// whose pitch follows your speed, drift squeal, chili whoosh, coconut bonk
// and a little gamelan-flavoured finish jingle. No audio files, no network.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.engineGain = null;
    this.squeal = null;
    this.squealGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch set per frame.
    this.engine = this.ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engine.frequency.value = 62;
    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 31;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(filter); sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engine.start(); sub.start();
    this.sub = sub;

    // Drift squeal: narrow band-passed noise.
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    this.squeal = this.ctx.createBufferSource();
    this.squeal.buffer = buffer; this.squeal.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 1150; band.Q.value = 7;
    this.squealGain = this.ctx.createGain();
    this.squealGain.gain.value = 0;
    this.squeal.connect(band); band.connect(this.squealGain);
    this.squealGain.connect(this.master);
    this.squeal.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  drive(speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const pitch = 58 + speedRatio * 168;
    this.engine.frequency.setTargetAtTime(pitch, t, 0.05);
    this.sub.frequency.setTargetAtTime(pitch / 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedRatio * 0.05 : 0, t, 0.09);
    this.squealGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, t, 0.05);
  }

  tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { gain = 0.14, freq = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  play(event) {
    if (!this.ctx || this.muted) return;
    const mine = event.who === 0 || event.who === undefined;
    switch (event.type) {
      case 'count': this.tone(event.n === 0 ? 880 : 440, 0.22, { type: 'square', gain: 0.12 }); break;
      case 'go': this.tone(1174, 0.45, { type: 'square', gain: 0.14 }); this.noise(0.4, { freq: 1600, gain: 0.06 }); break;
      case 'chili': if (mine) { this.noise(0.35, { freq: 2200, gain: 0.12 }); this.tone(660, 0.3, { slide: 660, type: 'triangle' }); } break;
      case 'pad': if (mine) this.noise(0.3, { freq: 1800, gain: 0.1 }); break;
      case 'driftboost': if (mine) { this.noise(0.4, { freq: 1400, gain: 0.13 }); this.tone(520, 0.35, { slide: 520, type: 'sawtooth', gain: 0.07 }); } break;
      case 'item': if (mine) { this.tone(784, 0.12, { type: 'triangle' }); this.tone(1046, 0.18, { type: 'triangle', delay: 0.09 }); } break;
      case 'shield': if (mine) this.tone(392, 0.4, { type: 'sine', slide: 392 }); break;
      case 'throw': if (mine) this.noise(0.22, { freq: 700, gain: 0.1 }); break;
      case 'spin': this.tone(300, 0.5, { type: 'square', gain: mine ? 0.13 : 0.06, slide: -210 }); this.noise(0.25, { freq: 500, gain: 0.1 }); break;
      case 'shieldblock': this.tone(1318, 0.25, { type: 'triangle', gain: 0.14 }); break;
      case 'bump': this.noise(0.16, { freq: 240, gain: 0.16 }); this.tone(90, 0.18, { gain: 0.16 }); break;
      case 'lap': if (mine) { this.tone(659, 0.14, { type: 'triangle' }); this.tone(988, 0.22, { type: 'triangle', delay: 0.11 }); } break;
      case 'finish': case 'podium': {
        // Slendro-ish pentatonic hop, struck like a small metallophone.
        [523, 587, 698, 784, 1046, 1174].forEach((f, i) => {
          this.tone(f, 0.55, { type: 'triangle', gain: 0.15, delay: i * 0.13 });
          this.tone(f * 2, 0.3, { type: 'sine', gain: 0.05, delay: i * 0.13 });
        });
        break;
      }
      default: break;
    }
  }
}
