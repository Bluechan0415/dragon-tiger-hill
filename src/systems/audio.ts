/** Everything you hear, synthesised live with Tone.js: three original radio stations, engines, weather and the ding-ding. */
import * as Tone from 'tone';

import { clamp } from '../logic/math';

export const STATIONS = [
  { name: 'Harbour FM 88.1', zh: '海港電台 88.1', song: { name: 'Last Ferry West', zh: '西環尾班船' } },
  { name: 'Rain Check 97.4', zh: '避雨電台 97.4', song: { name: 'Milk Tea at 3 a.m.', zh: '凌晨三點嘅奶茶' } },
  { name: 'Dragon Boat Radio', zh: '龍舟電台', song: { name: 'Forty Paddles', zh: '四十枝槳' } },
  { name: 'Radio off', zh: '熄咗收音機', song: { name: '', zh: '' } },
] as const;

interface Track {
  bpm: number;
  swing: number;
  chords: string[][];
  bass: string[];
  lead: (string | null)[];
  kick: string;
  snare: string;
  hat: string;
  pad: number;
}
/** Original compositions, written as step patterns. */
const TRACKS: readonly Track[] = [
  {
    bpm: 104,
    swing: 0,
    chords: [
      ['F3', 'A3', 'C4', 'E4'],
      ['E3', 'G3', 'B3', 'D4'],
      ['A3', 'C4', 'E4', 'G4'],
      ['G3', 'B3', 'D4', 'A4'],
    ],
    bass: ['F1', 'E1', 'A1', 'G1'],
    lead: ['C5', null, 'E5', null, 'G5', 'E5', null, 'C5', null, 'D5', null, 'A4', null, 'C5', null, null],
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    pad: -21,
  },
  {
    bpm: 74,
    swing: 0.36,
    chords: [
      ['D3', 'F3', 'A3', 'C4', 'E4'],
      ['G3', 'B3', 'F4', 'A4'],
      ['C3', 'E3', 'G3', 'B3', 'D4'],
      ['A2', 'C#3', 'G3', 'B3'],
    ],
    bass: ['D2', 'G1', 'C2', 'A1'],
    lead: [null, null, 'A4', null, null, 'G4', 'E4', null, null, null, 'D4', 'E4', null, null, 'C4', null],
    kick: 'x......x..x.....',
    snare: '....x.......x..x',
    hat: 'x.x.x.x.x.x.x.xx',
    pad: -19,
  },
  {
    bpm: 168,
    swing: 0,
    chords: [
      ['A3', 'D4', 'E4'],
      ['G3', 'C4', 'D4'],
      ['F3', 'A3', 'C4'],
      ['G3', 'B3', 'D4'],
    ],
    bass: ['A1', 'G1', 'F1', 'G1'],
    lead: ['A4', null, 'C5', 'D5', null, 'E5', null, 'D5', 'C5', null, 'A4', null, 'G4', 'A4', null, null],
    kick: 'x.........x.....',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    pad: -23,
  },
];
const step = (p: string, i: number) => p[i % p.length] === 'x';

export class Sound {
  station = 0;
  private readonly music = new Tone.Volume(-60).toDestination();
  private readonly effects = new Tone.Volume(-6).toDestination();
  private readonly muffle = new Tone.Filter(18_000, 'lowpass').connect(this.music);
  private readonly pad = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 3, spread: 22 },
    envelope: { attack: 0.5, decay: 0.4, sustain: 0.6, release: 1.4 },
    volume: -21,
  });
  private readonly bass = new Tone.MonoSynth({
    oscillator: { type: 'square' },
    filter: { Q: 2, type: 'lowpass' },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.1 },
    filterEnvelope: { attack: 0.01, decay: 0.18, sustain: 0.2, release: 0.2, baseFrequency: 90, octaves: 2.6 },
    volume: -15,
  });
  private readonly lead = new Tone.FMSynth({
    harmonicity: 3.01,
    modulationIndex: 7,
    envelope: { attack: 0.002, decay: 0.42, sustain: 0.02, release: 0.5 },
    modulationEnvelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.2 },
    volume: -17,
  });
  private readonly kick = new Tone.MembraneSynth({
    pitchDecay: 0.03,
    octaves: 6,
    envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.1 },
    volume: -9,
  });
  private readonly snare = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.15, sustain: 0 },
    volume: -19,
  });
  private readonly hat = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.035, sustain: 0 },
    volume: -27,
  });
  private readonly engine = new Tone.FatOscillator(55, 'sawtooth', 18);
  private readonly engineLow = new Tone.Oscillator(28, 'square');
  private readonly engineTone = new Tone.Filter(420, 'lowpass');
  private readonly engineGain = new Tone.Gain(0).connect(this.effects);
  private readonly rain = new Tone.Noise('pink');
  private readonly rainGain = new Tone.Gain(0).connect(this.effects);
  private readonly wind = new Tone.Noise('brown');
  private readonly windTone = new Tone.Filter(300, 'bandpass', -12);
  private readonly windGain = new Tone.Gain(0).connect(this.effects);
  private readonly tyres = new Tone.Noise('white');
  private readonly tyreGain = new Tone.Gain(0).connect(this.effects);
  private readonly siren = new Tone.Oscillator(700, 'triangle');
  private readonly sirenGain = new Tone.Gain(0).connect(this.effects);
  private readonly bell = new Tone.MetalSynth({
    envelope: { attack: 0.001, decay: 1.1, release: 0.4 },
    harmonicity: 5.1,
    modulationIndex: 12,
    resonance: 3200,
    octaves: 0.6,
    volume: -20,
  }).connect(this.effects);
  private readonly boom = new Tone.NoiseSynth({
    noise: { type: 'brown' },
    envelope: { attack: 0.02, decay: 2.6, sustain: 0 },
    volume: 2,
  }).connect(this.effects);
  private readonly thud = new Tone.MembraneSynth({
    octaves: 3,
    pitchDecay: 0.05,
    envelope: { attack: 0.001, decay: 0.2, sustain: 0 },
    volume: -8,
  }).connect(this.effects);
  private readonly crunch = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.15, sustain: 0 },
    volume: -19,
  }).connect(this.effects);
  private readonly horn = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'sawtooth' },
    envelope: { attack: 0.02, decay: 0.05, sustain: 0.8, release: 0.08 },
    volume: -20,
  }).connect(this.effects);
  private readonly tick = new Tone.MembraneSynth({
    octaves: 1,
    pitchDecay: 0.008,
    envelope: { attack: 0.001, decay: 0.03, sustain: 0 },
    volume: -22,
  }).connect(this.effects);
  private readonly due = new Map<string, number>();
  private beat = 0;
  private ready = false;
  private driving = false;

  /** Must be called from a user gesture. */
  async start() {
    if (this.ready) return;
    await Tone.start();
    this.ready = true;
    const room = new Tone.Reverb({ decay: 2.4, wet: 0.24 }).connect(this.muffle);
    const wide = new Tone.Chorus(0.6, 3, 0.5).connect(room).start();
    this.pad.connect(wide);
    this.lead.connect(new Tone.FeedbackDelay('8n.', 0.34).connect(room));
    for (const s of [this.bass, this.kick, this.snare, this.hat]) s.connect(this.muffle);
    this.engine.connect(this.engineTone);
    this.engineLow.connect(this.engineTone);
    this.engineTone.connect(this.engineGain);
    this.rain.connect(new Tone.Filter(2400, 'highpass').connect(this.rainGain));
    this.wind.connect(this.windTone);
    this.windTone.connect(this.windGain);
    this.tyres.connect(new Tone.Filter(1500, 'bandpass').connect(this.tyreGain));
    this.siren.connect(this.sirenGain);
    for (const s of [this.engine, this.engineLow, this.rain, this.wind, this.tyres, this.siren]) s.start();
    let i = 0;
    Tone.getTransport().scheduleRepeat((time) => {
      this.play(i, time);
      i += 1;
    }, '16n');
    this.tune(this.station);
    Tone.getTransport().start();
  }

  private play(i: number, time: number) {
    // After a stall the clock delivers its backlog at once, and every late note would land on the same instant.
    if (time <= this.beat || time < Tone.immediate()) return;
    this.beat = time;
    const t = TRACKS.at(this.station);
    if (!t || this.station >= TRACKS.length) return;
    const bar = Math.floor(i / 16);
    const s = i % 16;
    const chord = t.chords[bar % t.chords.length];
    if (s === 0) this.pad.triggerAttackRelease(chord, '1m', time, 0.5);
    const root = t.bass[bar % t.bass.length];
    if (s % 4 === 0 || (s % 4 === 2 && bar % 2))
      this.bass.triggerAttackRelease(
        s % 8 === 6 ? Tone.Frequency(root).transpose(12).toNote() : root,
        '16n',
        time,
        0.8,
      );
    const note = t.lead[(s + (bar % 4 === 3 ? 4 : 0)) % 16];
    if (note && bar % 8 > 1) this.lead.triggerAttackRelease(note, '8n', time);
    if (step(t.kick, s)) this.kick.triggerAttackRelease('C1', '8n', time);
    if (step(t.snare, s)) this.snare.triggerAttackRelease('16n', time);
    if (step(t.hat, s)) this.hat.triggerAttackRelease('32n', time, s % 4 ? 0.5 : 0.9);
  }

  tune(n: number) {
    this.station = ((n % STATIONS.length) + STATIONS.length) % STATIONS.length;
    const t = TRACKS.at(this.station);
    if (!t || this.station >= TRACKS.length) return;
    const clock = Tone.getTransport();
    clock.bpm.value = t.bpm;
    clock.swing = t.swing;
    this.pad.volume.value = t.pad;
  }
  levels(music: number, effects: number) {
    if (!this.ready) return;
    this.music.volume.rampTo(music > 0.01 ? Tone.gainToDb(music) - 7 : -80, 0.2);
    this.effects.volume.rampTo(effects > 0.01 ? Tone.gainToDb(effects) - 2 : -80, 0.2);
  }

  update(s: {
    rpm: number;
    load: number;
    riding: boolean;
    slip: number;
    storm: number;
    gust: number;
    siren: number;
    t: number;
    paused: boolean;
  }) {
    if (!this.ready) return;
    const f = 42 + s.rpm * 132;
    this.engine.frequency.rampTo(f, 0.06);
    this.engineLow.frequency.rampTo(f / 2, 0.06);
    this.engineTone.frequency.rampTo(260 + s.rpm * 900 + s.load * 700, 0.08);
    this.engineGain.gain.rampTo(s.riding && !s.paused ? 0.05 + s.load * 0.06 + s.rpm * 0.03 : 0, 0.1);
    this.rainGain.gain.rampTo(clamp(s.storm * 1.1) * 0.34, 0.4);
    this.windGain.gain.rampTo(s.gust * 0.8, 0.3);
    this.windTone.frequency.rampTo(220 + s.gust * 420, 0.5);
    this.tyreGain.gain.rampTo(clamp((s.slip - 3.2) / 9) * 0.16, 0.05);
    this.siren.frequency.rampTo(720 + Math.sin(s.t * 3.4) * 260, 0.05);
    this.sirenGain.gain.rampTo(s.paused ? 0 : s.siren * 0.07, 0.2);
    if (s.riding !== this.driving) {
      this.driving = s.riding;
      this.muffle.frequency.rampTo(s.riding ? 18_000 : 1400, 0.5); // on foot the city's radios leak through the walls
      this.muffle.gain.value = 0;
    }
  }
  /**
   * A one-voice synth rejects a note that starts no later than its last one. This returns a safe start time, or null
   * when the voice struck so recently that another note would not be heard.
   */
  private slot(voice: string, gap: number, delay = 0): number | null {
    if (!this.ready) return null;
    const at = Tone.now() + delay;
    if (at < (this.due.get(voice) ?? 0)) return null;
    this.due.set(voice, at + gap);
    return at;
  }
  thunder(power: number) {
    const at = this.slot('boom', 0.6, 0.4 + Math.random() * 1.6);
    if (at !== null) this.boom.triggerAttackRelease(1.6, at, clamp(power));
  }
  crash(power: number) {
    const at = this.slot('crash', 0.09);
    if (at === null) return;
    this.thud.triggerAttackRelease('G1', '8n', at, clamp(power));
    this.crunch.triggerAttackRelease('8n', at, clamp(power));
  }
  dingDing(near: number) {
    const at = this.slot('bell', 0.6);
    if (at === null) return;
    for (const d of [0, 0.22]) this.bell.triggerAttackRelease('C5', '16n', at + d, clamp(near));
  }
  honk(big: boolean) {
    if (this.ready) this.horn.triggerAttackRelease(big ? ['D3', 'F#3', 'A3'] : ['A4', 'C#5'], 0.28);
  }
  /** The tok-tok-tok of a Hong Kong pedestrian crossing. */
  crossing() {
    const at = this.slot('tick', 0.1);
    if (at !== null) this.tick.triggerAttackRelease('G5', '64n', at, 0.6);
  }
}
