export class AudioManager {
  constructor(settings = {}) {
    this.settings = { music: true, sfx: true, musicVolume: .2, sfxVolume: .6, ...settings };
    this.ctx = null;
    this.musicTimer = null;
    this.nextChord = 0;
    this.chordIndex = 0;
    this.chords = [[349.23, 440, 523.25, 587.33], [329.63, 392, 493.88, 587.33], [293.66, 349.23, 440, 523.25], [261.63, 329.63, 392, 493.88]];
    this.gesture = () => this.ensureContext();
    window.addEventListener('pointerdown', this.gesture, { once: true });
    window.addEventListener('keydown', this.gesture, { once: true });
  }

  async ensureContext() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.gain.value = .6;
      this.noiseBuffer = this.createNoiseBuffer();
      this.applySettings();
      this.startMusicScheduler();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return this.ctx;
  }

  createNoiseBuffer() {
    const size = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  applySettings() {
    if (!this.ctx) return;
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx ? this.settings.sfxVolume : 0, this.ctx.currentTime, .03);
    this.musicGain.gain.setTargetAtTime(this.settings.music ? this.settings.musicVolume : 0, this.ctx.currentTime, .03);
  }

  setSettings(settings) {
    Object.assign(this.settings, settings);
    this.applySettings();
  }

  startMusicScheduler() {
    this.nextChord = this.ctx.currentTime + .15;
    this.musicTimer = window.setInterval(() => {
      if (this.ctx && this.nextChord < this.ctx.currentTime + .2) {
        this.playChord(this.chords[this.chordIndex], this.nextChord);
        this.nextChord += 2.4;
        this.chordIndex = (this.chordIndex + 1) % this.chords.length;
      }
    }, 100);
  }

  playChord(frequencies, start) {
    if (!this.settings.music) return;
    frequencies.forEach((frequency, index) => {
      const oscillator = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const when = start + index * .04;
      oscillator.type = 'triangle'; oscillator.frequency.value = frequency;
      overtone.type = 'sine'; overtone.frequency.value = frequency * 2;
      filter.type = 'lowpass'; filter.frequency.value = 950;
      gain.gain.setValueAtTime(.0001, when);
      gain.gain.linearRampToValueAtTime(.12, when + .03);
      gain.gain.exponentialRampToValueAtTime(.0001, when + 1.8);
      const overtoneGain = this.ctx.createGain(); overtoneGain.gain.value = .2;
      oscillator.connect(filter); overtone.connect(overtoneGain); overtoneGain.connect(filter);
      filter.connect(gain); gain.connect(this.musicGain);
      oscillator.start(when); overtone.start(when); oscillator.stop(when + 1.85); overtone.stop(when + 1.85);
      oscillator.onended = () => { oscillator.disconnect(); overtone.disconnect(); filter.disconnect(); gain.disconnect(); overtoneGain.disconnect(); };
    });
  }

  noise(duration, filterType, frequency, q, gainAmount = .25, when = this.ctx.currentTime, destination = this.sfxGain) {
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = filterType; filter.frequency.value = frequency; filter.Q.value = q;
    gain.gain.setValueAtTime(gainAmount, when);
    gain.gain.exponentialRampToValueAtTime(.001, when + duration);
    source.connect(filter); filter.connect(gain); gain.connect(destination);
    source.start(when, Math.random() * .8, duration); source.stop(when + duration);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    return { source, filter, gain };
  }

  tone(type, from, to, duration, when = this.ctx.currentTime, destination = this.sfxGain, volume = .18) {
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, when);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + duration);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(.001, when + duration);
    oscillator.connect(gain); gain.connect(destination);
    oscillator.start(when); oscillator.stop(when + duration);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  play(name) {
    this.ensureContext().then(ctx => {
      if (!ctx || !this.settings.sfx) return;
      const now = ctx.currentTime;
      if (name === 'stepGrass') this.noise(.075, 'bandpass', 930 * (.88 + Math.random() * .24), 1.5, .15, now);
      if (name === 'stepWood') {
        this.noise(.08, 'bandpass', 390, 3, .2, now);
        this.tone('triangle', 110, 65, .12, now, this.sfxGain, .12);
      }
      if (name === 'hoe') {
        this.noise(.12, 'lowpass', 400, .8, .35, now);
        this.tone('sine', 130, 48, .16, now, this.sfxGain, .25);
      }
      if (name === 'water') {
        const { filter } = this.noise(.35, 'bandpass', 1400, 2, .23, now);
        const lfo = ctx.createOscillator(), depth = ctx.createGain();
        lfo.frequency.value = 12; depth.gain.value = 360; lfo.connect(depth); depth.connect(filter.frequency);
        lfo.start(now); lfo.stop(now + .35); lfo.onended = () => { lfo.disconnect(); depth.disconnect(); };
      }
      if (name === 'refill') {
        this.noise(.5, 'bandpass', 1100, 1.3, .2, now);
        [350, 450, 550].forEach((frequency, i) => this.tone('sine', frequency, frequency * 2, .18, now + i * .12, this.sfxGain, .1));
      }
      if (name === 'harvest' || name === 'coin' || name === 'plant') {
        [523.25, 659.25, 783.99].forEach((frequency, i) => this.tone('triangle', frequency, frequency * 1.03, .11, now + i * .08, this.sfxGain, .13));
      }
      if (name === 'heart' || name === 'celebrate') {
        [659.25, 783.99, 987.77, ...(name === 'celebrate' ? [1174.66, 1318.51] : [])]
          .forEach((frequency, i) => this.tone('sine', frequency, frequency * 1.03, .22, now + i * .09, this.sfxGain, .14));
      }
      if (name === 'jump') {
        this.tone('triangle', 240, 460, .16, now, this.sfxGain, .08);
        this.tone('sine', 480, 620, .12, now + .04, this.sfxGain, .045);
      }
      if (name === 'moo') this.moo(now);
      if (name === 'cluck') this.cluck(now);
    }).catch(error => console.warn('Audio playback could not start.', error));
  }

  moo(now) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.Q.value = 4.5;
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.linearRampToValueAtTime(540, now + .45);
    filter.frequency.linearRampToValueAtTime(310, now + 1.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(.001, now); gain.gain.linearRampToValueAtTime(.14, now + .12);
    gain.gain.exponentialRampToValueAtTime(.001, now + 1.1);
    filter.connect(gain); gain.connect(this.sfxGain);
    let remaining = 2;
    for (const frequency of [110, 112.5]) {
      const oscillator = this.ctx.createOscillator(); oscillator.type = 'sawtooth'; oscillator.frequency.value = frequency;
      oscillator.connect(filter); oscillator.start(now); oscillator.stop(now + 1.12);
      oscillator.onended = () => {
        oscillator.disconnect();
        remaining -= 1;
        if (!remaining) { filter.disconnect(); gain.disconnect(); }
      };
    }
  }

  cluck(now) {
    for (let burst = 0; burst < 3; burst++) {
      const start = now + burst * .09;
      const osc = this.ctx.createOscillator(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
      osc.type = burst % 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(320, start); osc.frequency.linearRampToValueAtTime(580, start + .03); osc.frequency.linearRampToValueAtTime(260, start + .07);
      filter.type = 'bandpass'; filter.frequency.value = 1100; filter.Q.value = 3;
      gain.gain.setValueAtTime(.12, start); gain.gain.exponentialRampToValueAtTime(.001, start + .07);
      osc.connect(filter); filter.connect(gain); gain.connect(this.sfxGain); osc.start(start); osc.stop(start + .08);
      osc.onended = () => { osc.disconnect(); filter.disconnect(); gain.disconnect(); };
    }
  }
}
