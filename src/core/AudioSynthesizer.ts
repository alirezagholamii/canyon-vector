import type { Effect } from './GameEngine';

export class AudioSynthesizer {
  muted = false;
  private context?: AudioContext;
  private master?: GainNode;
  private engine?: OscillatorNode;
  private engineGain?: GainNode;
  private noise?: AudioBuffer;
  private engineLevel = -1;

  unlock() {
    if (!window.AudioContext) return;
    if (!this.context) {
      const context = new AudioContext();
      const master = context.createGain();
      master.gain.value = this.muted ? 0 : 0.24;
      master.connect(context.destination);

      const engine = context.createOscillator();
      const lowPass = context.createBiquadFilter();
      const engineGain = context.createGain();
      engine.type = 'sawtooth';
      engine.frequency.value = 45;
      lowPass.frequency.value = 125;
      engineGain.gain.value = 0;
      engine.connect(lowPass).connect(engineGain).connect(master);
      engine.start();

      this.noise = context.createBuffer(
        1,
        Math.round(context.sampleRate * 0.58),
        context.sampleRate,
      );
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
      this.context = context;
      this.master = master;
      this.engine = engine;
      this.engineGain = engineGain;
    }
    if (this.context.state === 'suspended')
      void this.context.resume().catch(() => {});
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(
        this.muted ? 0 : 0.24,
        this.context.currentTime,
        0.03,
      );
    }
  }

  drive(speed: number, playing: boolean) {
    if (!this.engine || !this.engineGain || !this.context) return;
    const level = playing ? Math.round(speed) : 0;
    if (level === this.engineLevel) return;
    this.engineLevel = level;
    this.engineGain.gain.setTargetAtTime(
      playing ? 0.07 : 0,
      this.context.currentTime,
      0.08,
    );
    this.engine.frequency.setTargetAtTime(
      29 + level * 0.78,
      this.context.currentTime,
      0.09,
    );
  }

  play(effect: Effect) {
    if (this.muted || this.context?.state !== 'running') return;
    switch (effect) {
      case 'shot':
        this.tone('square', 640, 210, 0.095, 0.11);
        break;
      case 'fuel':
        this.tone('sine', 490, 960, 0.18, 0.24);
        break;
      case 'warning':
        this.tone('triangle', 450, 280, 0.28, 0.25);
        break;
      case 'hit':
        this.tone('triangle', 160, 82, 0.12, 0.32);
        break;
      case 'blast':
        this.explosion(0.24, 0.38);
        break;
      case 'bridge':
        this.explosion(0.58, 0.68);
        break;
      case 'crash':
        this.explosion(0.48, 0.7);
        break;
    }
  }

  private tone(
    type: OscillatorType,
    from: number,
    to: number,
    duration: number,
    volume: number,
  ) {
    const context = this.context;
    if (!context || !this.master) return;
    const tone = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    tone.type = type;
    tone.frequency.setValueAtTime(from, now);
    tone.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    tone.connect(gain).connect(this.master);
    tone.start(now);
    tone.stop(now + duration);
  }

  private explosion(duration: number, volume: number) {
    const context = this.context;
    if (!context || !this.master || !this.noise) return;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const now = context.currentTime;
    source.buffer = this.noise;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
    source.stop(now + duration);
  }

  dispose() {
    this.engine?.stop();
    if (this.context && this.context.state !== 'closed')
      void this.context.close();
  }
}
