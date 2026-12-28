import { SkaterSnapshot } from '../core/types';

// Процедурный WebAudio синтезатор звуков скейтборда (AudBoard / AudioSurfaceMap)
export class SkateAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private rollGain: GainNode | null = null;
  private rollFilter: BiquadFilterNode | null = null;
  private grindGain: GainNode | null = null;
  private grindFilter: BiquadFilterNode | null = null;
  private tileAccum = 0;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initNoiseAndLoops();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private initNoiseAndLoops() {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;

    // Непрерывный шум уретановых колес по бетону
    const rollSrc = this.ctx.createBufferSource();
    rollSrc.buffer = buf;
    rollSrc.loop = true;

    this.rollFilter = this.ctx.createBiquadFilter();
    this.rollFilter.type = 'bandpass';
    this.rollFilter.frequency.value = 180;
    this.rollFilter.Q.value = 1.4;

    this.rollGain = this.ctx.createGain();
    this.rollGain.gain.value = 0;

    rollSrc.connect(this.rollFilter);
    this.rollFilter.connect(this.rollGain);
    this.rollGain.connect(this.ctx.destination);
    rollSrc.start();

    // Непрерывный скрежет металла подвесок/деки на грайнде
    const grindSrc = this.ctx.createBufferSource();
    grindSrc.buffer = buf;
    grindSrc.loop = true;

    this.grindFilter = this.ctx.createBiquadFilter();
    this.grindFilter.type = 'bandpass';
    this.grindFilter.frequency.value = 1850;
    this.grindFilter.Q.value = 4.2;

    this.grindGain = this.ctx.createGain();
    this.grindGain.gain.value = 0;

    grindSrc.connect(this.grindFilter);
    this.grindFilter.connect(this.grindGain);
    this.grindGain.connect(this.ctx.destination);
    grindSrc.start();
  }

  public playPop(isNollie = false) {
    this.unlock();
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Резкий деревянный щелчок тейлом/ноузом об бетон
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isNollie ? 1150 : 980, now);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.07);
  }

  public playCatch() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.06);
  }

  public playLand(intensity = 0.7) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.45, Math.max(0.12, intensity * 0.4));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.13);
  }

  public playPush() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 640;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.09);
  }

  public playBail() {
    this.playLand(1.0);
  }

  public update(snap: SkaterSnapshot, dt: number) {
    if (!this.ctx || !this.rollGain || !this.rollFilter || !this.grindGain || !this.grindFilter) return;
    const now = this.ctx.currentTime;

    if (snap.state === 'GRINDING') {
      this.rollGain.gain.setTargetAtTime(0, now, 0.03);
      const grindVol = Math.min(0.24, (snap.speed / 14) * 0.22);
      this.grindGain.gain.setTargetAtTime(grindVol, now, 0.03);
      this.grindFilter.frequency.setTargetAtTime(1500 + snap.speed * 75, now, 0.05);
      return;
    }

    this.grindGain.gain.setTargetAtTime(0, now, 0.03);

    if (snap.isGrounded && snap.speed > 0.4) {
      const speedNorm = Math.min(1, snap.speed / 17.0);
      const targetVol = snap.isPowersliding ? 0.26 : speedNorm * 0.14;
      const targetFreq = snap.isPowersliding ? 1100 : 160 + speedNorm * 260;
      this.rollGain.gain.setTargetAtTime(targetVol, now, 0.05);
      this.rollFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);

      // Характерный двойной стук колес о стыки бетонных плит каждые 3.0 м
      this.tileAccum += snap.speed * dt;
      if (this.tileAccum >= 3.0) {
        this.tileAccum %= 3.0;
        this.playTileClick(speedNorm);
      }
    } else {
      this.rollGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  private playTileClick(speedNorm: number) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    [0, 0.035].forEach((offset) => {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 780;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.05 + speedNorm * 0.07, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.025);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now + offset);
      src.stop(now + offset + 0.03);
    });
  }
}
