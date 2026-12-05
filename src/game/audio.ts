/**
 * Famicom (2A03-inspired) WebAudio Chiptune & SFX Synthesizer.
 * Pulse 1, Pulse 2, Triangle bass, and Noise percussion channels.
 */

type TrackName = 'none' | 'title' | 'board' | 'darkBoard' | 'battle' | 'boss' | 'ending';

interface NoteStep {
  /** MIDI note number, or 0 for rest */
  n: number;
  /** duration in 16th-note steps */
  d: number;
}

const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Helper to parse compact tracker notation like "C5:2 E5:2 G5:4 _:2"
const NOTE_MAP: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

function parseSeq(s: string): NoteStep[] {
  const out: NoteStep[] = [];
  for (const tok of s.trim().split(/\s+/)) {
    if (!tok) continue;
    const [pitch, durStr] = tok.split(':');
    const d = Math.max(1, parseInt(durStr || '2', 10));
    if (pitch === '_' || pitch === 'R') {
      out.push({ n: 0, d });
    } else {
      const m = /^([A-G][#b]?)(-?\d)$/.exec(pitch);
      if (m) {
        const semi = NOTE_MAP[m[1]] ?? 0;
        const oct = parseInt(m[2], 10);
        out.push({ n: (oct + 1) * 12 + semi, d });
      }
    }
  }
  return out;
}

interface SongDef {
  bpm: number;
  lead: NoteStep[];
  harm: NoteStep[];
  bass: NoteStep[];
  drum?: string; // 16th-step pattern: 'k' kick, 's' snare, 'h' hat, '.' rest
}

const SONGS: Record<Exclude<TrackName, 'none'>, SongDef> = {
  title: {
    bpm: 132,
    lead: parseSeq(
      'G4:2 C5:2 E5:4 G5:4 E5:2 C5:2 D5:4 F5:4 D5:2 B4:2 G4:4 ' +
      'C5:2 E5:2 G5:4 A5:4 G5:2 F5:2 E5:4 D5:4 C5:6 _:2 ' +
      'A4:2 C5:2 F5:4 E5:2 D5:2 C5:4 B4:2 D5:2 G5:4 F5:2 E5:2 D5:4 ' +
      'E5:2 G5:2 C6:4 B5:2 A5:2 G5:4 F5:2 E5:2 D5:4 C5:6 _:2'
    ),
    harm: parseSeq(
      'E4:4 G4:4 C5:4 G4:4 F4:4 A4:4 G4:4 D4:4 ' +
      'E4:4 C5:4 C5:4 A4:4 G4:4 F4:4 E4:6 _:2 ' +
      'F4:4 A4:4 G4:4 E4:4 D4:4 B4:4A4:4 B4:4 '.replace('4A4', '4 A4') +
      'C5:4 E5:4 D5:4 B4:4 A4:4 G4:4 E4:6 _:2'
    ),
    bass: parseSeq(
      'C3:4 G2:4 C3:4 E3:4 F3:4 D3:4 G3:4 B2:4 ' +
      'C3:4 E3:4 F3:4 F#3:4 G3:4 G2:4 C3:6 _:2 ' +
      'F3:4 C3:4 C3:4 G2:4 G3:4 D3:4 G3:4 B2:4 ' +
      'C3:4 G3:4 E3:4 G3:4 F3:4 G3:4 C3:6 _:2'
    ),
    drum: 'k.h.s.h.k.k.s.h.',
  },
  board: {
    bpm: 144,
    lead: parseSeq(
      'C5:2 _:1 G4:1 E5:2 _:1 C5:1 G5:3 E5:1 D5:2 C5:2 ' +
      'D5:2 E5:2 F5:2 D5:2 E5:4 G4:4 ' +
      'A4:2 B4:2 C5:2 D5:2 E5:3 C5:1 A4:2 F5:2 ' +
      'E5:2 D5:2 C5:2 B4:2 C5:6 _:2 ' +
      'G5:2 E5:2 C5:2 G4:2 A4:2 C5:2 F5:4 ' +
      'F5:2 D5:2 B4:2 G4:2 G4:2 B4:2 E5:4 ' +
      'A4:2 C5:2 D5:2 F5:2 E5:2 G5:2 C6:3 A5:1 ' +
      'G5:2 E5:2 D5:2 B4:2 C5:6 _:2'
    ),
    harm: parseSeq(
      'E4:4 G4:4 C5:4 G4:4 B4:4 A4:4 G4:4 E4:4 ' +
      'F4:4 A4:4 G4:4 A4:4 G4:4 F4:4 E4:6 _:2 ' +
      'C5:4 E4:4 F4:4 A4:4 B4:4 D4:4 E4:4 G4:4 ' +
      'F4:4 A4:4 G4:4 E5:4 D5:4 G4:4 E4:6 _:2'
    ),
    bass: parseSeq(
      'C3:2 G3:2 C3:2 G3:2 C3:2 G3:2 E3:2 G3:2 ' +
      'G2:2 D3:2 G2:2 D3:2 C3:2 G3:2 C3:2 E3:2 ' +
      'F2:2 C3:2 F2:2 C3:2 C3:2 G3:2 F2:2 C3:2 ' +
      'G2:2 D3:2 G2:2 B2:2 C3:2 G2:2 C3:4 ' +
      'C3:2 G3:2 E3:2 C3:2 F2:2 C3:2 A2:2 F2:2 ' +
      'G2:2 D3:2 B2:2 G2:2 C3:2 G3:2 E3:2 C3:2 ' +
      'F2:2 C3:2 D3:2 A2:2 C3:2 E3:2 A2:2 C3:2 ' +
      'G2:2 C3:2 G2:2 G2:2 C3:4 G2:2 _:2'
    ),
    drum: 'k.h.s.h.k.h.s.hh',
  },
  darkBoard: {
    bpm: 126,
    lead: parseSeq(
      'A4:3 C5:1 E5:4 D#5:2 E5:2 F5:4 E5:2 C5:2 B4:2 A4:2 G#4:6 _:2 ' +
      'A4:3 C5:1 E5:4 F5:2 G5:2 Ab5:4 G5:2 F5:2 E5:2 D#5:2 E5:6 _:2 ' +
      'C5:2 D5:2 E5:4 F5:2 E5:2 D5:4 B4:2 C5:2 D5:4 E5:2 D5:2 C5:4 ' +
      'A4:2 B4:2 C5:2 D#5:2 E5:4 B4:4 C5:2 B4:2 A4:4 A4:6 _:2'
    ),
    harm: parseSeq(
      'E4:4 A4:4 A4:4 Ab4:4 A4:4 E4:4 E4:6 _:2 ' +
      'E4:4 A4:4 C5:4 B4:4 Bb4:4 A4:4 G#4:6 _:2 ' +
      'A4:4 G4:4 F4:4 A4:4 G#4:4 B4:4 A4:4 E4:4 ' +
      'F4:4 A4:4 G#4:4 E4:4 E4:4 D#4:4 C4:6 _:2'
    ),
    bass: parseSeq(
      'A2:2 E3:2 A2:2 E3:2 F2:2 C3:2 D2:2 A2:2 A2:2 E3:2 C3:2 A2:2 E2:2 B2:2 E2:4 ' +
      'A2:2 E3:2 A2:2 E3:2 D3:2 A2:2 F2:2 C3:2 Bb2:2 F3:2 B2:2 F#3:2 E2:2 B2:2 E2:4 ' +
      'A2:4 G2:4 F2:4 D2:4 E2:4 G#2:4 A2:4 G2:4 ' +
      'F2:4 D#2:4 E2:4 E2:4 A2:2 E2:2 A2:4 A1:6 _:2'
    ),
    drum: 'k..hk.s.k..hk.ss',
  },
  battle: {
    bpm: 168,
    lead: parseSeq(
      'E5:1 E5:1 _:1 E5:1 G5:2 E5:2 A5:2 G5:2 F#5:2 D5:2 ' +
      'E5:2 B4:2 C5:2 D5:2 E5:4 _:2 B4:2 ' +
      'C5:2 D5:2 E5:2 G5:2 A5:3 G5:1 F#5:2 E5:2 ' +
      'D5:2 E5:2 F#5:2 G5:2 B5:4 _:4 ' +
      'G5:2 F#5:2 E5:2 D5:2 C5:2 B4:2 A4:2 G4:2 ' +
      'A4:2 B4:2 C5:2 E5:2 D5:4 B4:4 ' +
      'C5:2 E5:2 G5:2 B5:2 A5:2 G5:2 F#5:2 D5:2 ' +
      'E5:6 _:2 E5:2 D5:2 B4:2 D5:2'
    ),
    harm: parseSeq(
      'B4:2 B4:2 B4:4 C5:4 A4:4 G4:4 A4:4 B4:6 _:2 ' +
      'A4:4 C5:4 C5:4 D5:4 B4:4 D5:4 F#5:4 _:4 ' +
      'E5:4 B4:4 G4:4 E4:4 F#4:4 A4:4 B4:4 F#4:4 ' +
      'G4:4 B4:4 C5:4 A4:4 B4:6 _:2 B4:4 F#4:4'
    ),
    bass: parseSeq(
      'E2:2 B2:2 E2:2 B2:2 C3:2 G2:2 D3:2 A2:2 ' +
      'E2:2 B2:2 A2:2 B2:2 E2:2 B2:2 E2:2 G2:2 ' +
      'A2:2 E3:2 C3:2 G2:2 D3:2 A2:2 D3:2 A2:2 ' +
      'G2:2 D3:2 A2:2 D3:2 B2:2 F#2:2 B2:4 ' +
      'C3:2 G2:2 B2:2 G2:2 A2:2 E2:2 G2:2 E2:2 ' +
      'F#2:2 C#3:2 A2:2 E3:2 B2:2 F#2:2 B2:2 A2:2 ' +
      'A2:2 E3:2 B2:2 F#3:2 C3:2 G3:2 D3:2 A2:2 ' +
      'E2:2 B2:2 E3:2 B2:2 E2:2 D2:2 B1:2 D2:2'
    ),
    drum: 'khshkhshkhs.khss',
  },
  boss: {
    bpm: 178,
    lead: parseSeq(
      'D5:1 _:1 D5:1 F5:1 A5:2 G#5:2 G5:2 F5:2 E5:2 F5:2 ' +
      'D5:2 A4:2 Bb4:2 A4:2 G#4:4 A4:4 ' +
      'D5:1 _:1 D5:1 F5:1 Bb5:2 A5:2 G#5:2 A5:2 C6:2 Bb5:2 ' +
      'A5:6 _:2 G5:2 F5:2 E5:2 C#5:2 ' +
      'D5:2 F5:2 A5:2 D6:2 C#6:2 A5:2 G5:2 E5:2 ' +
      'F5:2 A5:2 C6:2 F6:2 E6:4 C6:4 ' +
      'Bb5:2 A5:2 G5:2 F5:2 E5:2 F5:2 G5:2 Bb5:2 ' +
      'A5:4 C#5:4 D5:6 _:2'
    ),
    harm: parseSeq(
      'A4:4 D5:4 C#5:4 C5:4 A4:4 F4:4 E4:4 E4:4 ' +
      'A4:4 F5:4 E5:4 F5:4 E5:6 _:2 C#5:4 A4:4 ' +
      'A4:4 D5:4 E5:4 C#5:4 C5:4 F5:4 G5:4 E5:4 ' +
      'F5:4 D5:4 Bb4:4 D5:4 C#5:4 A4:4 A4:6 _:2'
    ),
    bass: parseSeq(
      'D2:1 D2:1 A2:2 D2:2 A2:2 Bb1:2 F2:2 C2:2 G2:2 ' +
      'D2:2 A2:2 G2:2 F2:2 E2:2 B2:2 A1:2 E2:2 ' +
      'D2:1 D2:1 A2:2 Gm:2 '.replace('Gm:2 ', 'G2:2 ') + 'F2:2 E2:2 B2:2 F2:2 C3:2 ' +
      'A1:2 E2:2 A2:2 E2:2 A1:2 B1:2 C#2:2 A1:2 ' +
      'D2:2 A2:2 F2:2 D2:2 A1:2 E2:2 C#2:2 A1:2 ' +
      'F2:2 C3:2 A2:2 F2:2 C2:2 G2:2 E2:2 C2:2 ' +
      'G2:2 D3:2 Bb2:2 G2:2 Gm:2 '.replace('Gm:2 ', 'G2:2 ') + 'D2:2 E2:2 G2:2 ' +
      'A1:2 E2:2 A2:2 A1:2 D2:4 D2:2 _:2'
    ),
    drum: 'kkshkkshkkshksss',
  },
  ending: {
    bpm: 120,
    lead: parseSeq(
      'C5:4 E5:2 G5:2 C6:6 B5:2 A5:4 F5:2 A5:2 G5:6 E5:2 ' +
      'F5:4 E5:2 D5:2 E5:4 C5:4 D5:4 E5:2 F#5:2 G5:6 _:2 ' +
      'A5:4 G5:2 F5:2 E5:4 G5:4 F5:4 E5:2 D5:2 C5:4 E5:4 ' +
      'D5:2 E5:2 F5:2 A5:2 G5:4 B4:4 C5:8 _:4'
    ),
    harm: parseSeq(
      'G4:4 C5:4 E5:8 C5:4 C5:4 C5:8 ' +
      'A4:4 B4:4 C5:4 G4:4 A4:4 C5:4 B4:6 _:2 ' +
      'C5:4 B4:4 C5:4 Bb4:4 A4:4 Ab4:4 G4:4 A4:4 ' +
      'A4:4 C5:4 B4:4 F4:4 E4:8 _:4'
    ),
    bass: parseSeq(
      'C3:4 G3:4 A2:4 E3:4 F2:4 C3:4 C3:4 G2:4 ' +
      'D3:4 G2:4 C3:4 E3:4 D3:4 A2:4 G2:4 G2:4 ' +
      'F2:4 G2:4 C3:4 C3:4 F2:4 Fm:4 '.replace('Fm:4 ', 'F2:4 ') + 'E2:4 A2:4 ' +
      'D2:4 F2:4 G2:4 G2:4 C3:8 _:4'
    ),
    drum: 'k...s...k.k.s...',
  },
};

class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private _muted = false;
  private current: TrackName = 'none';
  private timer: number | null = null;
  private stepIdx = 0;
  private leadState = { idx: 0, rem: 0 };
  private harmState = { idx: 0, rem: 0 };
  private bassState = { idx: 0, rem: 0 };
  private pausedUntil = 0;

  get muted() { return this._muted; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this._muted ? 0 : 0.25;
      this.master.connect(this.ctx.destination);

      // Build 1s LFSR-like noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, sr, sr);
      const d = this.noiseBuf.getChannelData(0);
      let lfsr = 0x7fff;
      for (let i = 0; i < sr; i++) {
        if (i % 6 === 0) {
          const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
          lfsr = (lfsr >> 1) | (bit << 14);
        }
        d[i] = (lfsr & 1) ? 0.8 : -0.8;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this._muted ? 0 : 0.25, this.ctx.currentTime);
    }
    return this._muted;
  }

  playBGM(track: TrackName) {
    if (this.current === track) return;
    this.current = track;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (track === 'none') return;
    const song = SONGS[track];
    this.stepIdx = 0;
    this.leadState = { idx: 0, rem: 0 };
    this.harmState = { idx: 0, rem: 0 };
    this.bassState = { idx: 0, rem: 0 };
    const stepMs = (60 / song.bpm / 4) * 1000;
    this.timer = window.setInterval(() => this.tickSong(song, stepMs / 1000), stepMs);
  }

  private tickSong(song: SongDef, stepSec: number) {
    if (!this.ctx || !this.master || this._muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now < this.pausedUntil) return;

    this.advanceVoice(song.lead, this.leadState, stepSec, 'square', 0.16, now);
    this.advanceVoice(song.harm, this.harmState, stepSec, 'square', 0.085, now);
    this.advanceVoice(song.bass, this.bassState, stepSec, 'triangle', 0.22, now);

    if (song.drum) {
      const ch = song.drum[this.stepIdx % song.drum.length];
      if (ch === 'k') this.drumKick(now);
      else if (ch === 's') this.drumSnare(now);
      else if (ch === 'h') this.drumHat(now);
    }
    this.stepIdx++;
  }

  private advanceVoice(seq: NoteStep[], st: { idx: number; rem: number }, stepSec: number, type: OscillatorType, vol: number, now: number) {
    if (!seq.length) return;
    if (st.rem <= 0) {
      const item = seq[st.idx % seq.length];
      st.idx = (st.idx + 1) % seq.length;
      st.rem = item.d;
      if (item.n > 0) {
        this.tone(midiFreq(item.n), item.d * stepSec * 0.88, type, vol, now);
      }
    }
    st.rem--;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, startTime?: number, endFreq?: number) {
    if (!this.ctx || !this.master || this._muted) return;
    const t0 = startTime ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  private noise(dur: number, vol: number, filterFreq = 2500, startTime?: number) {
    if (!this.ctx || !this.master || !this.noiseBuf || this._muted) return;
    const t0 = startTime ?? this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(filterFreq, t0);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.01);
  }

  private drumKick(t: number) { this.tone(130, 0.09, 'triangle', 0.25, t, 38); }
  private drumSnare(t: number) { this.noise(0.09, 0.14, 1800, t); this.tone(190, 0.05, 'triangle', 0.12, t, 90); }
  private drumHat(t: number) { this.noise(0.035, 0.06, 6500, t); }

  // ========================================================== Sound Effects

  sfxClick() { this.unlock(); this.tone(880, 0.045, 'square', 0.18); }
  sfxConfirm() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(660, 0.055, 'square', 0.2, t);
    this.tone(990, 0.09, 'square', 0.2, t + 0.055);
  }
  sfxCancel() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(440, 0.06, 'square', 0.18, t);
    this.tone(310, 0.09, 'square', 0.18, t + 0.06);
  }
  sfxStep() {
    this.unlock();
    this.tone(320 + Math.random() * 70, 0.06, 'triangle', 0.22, undefined, 180);
  }
  sfxDiceRoll() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const bounces = [0, 0.09, 0.19, 0.31, 0.46, 0.64, 0.85, 1.04];
    bounces.forEach((off, i) => {
      this.noise(0.04, 0.2 * (1 - i * 0.08), 3200 - i * 180, t + off);
      this.tone(520 + (i % 3) * 140, 0.045, 'square', 0.15 * (1 - i * 0.08), t + off);
    });
  }
  sfxSlash() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(0.14, 0.28, 2200, t);
    this.tone(640, 0.13, 'sawtooth', 0.22, t, 140);
  }
  sfxCrit() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(0.22, 0.35, 1600, t);
    this.tone(880, 0.08, 'square', 0.3, t, 440);
    this.tone(1180, 0.18, 'square', 0.3, t + 0.07, 220);
  }
  sfxHurt() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(0.16, 0.3, 900, t);
    this.tone(240, 0.18, 'sawtooth', 0.26, t, 75);
  }
  sfxMagic() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      this.tone(f, 0.09, 'square', 0.18, t + i * 0.05);
    });
  }
  sfxHeal() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      this.tone(f, 0.14, 'triangle', 0.26, t + i * 0.07);
      this.tone(f * 2, 0.12, 'square', 0.1, t + i * 0.07);
    });
  }
  sfxCoin() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(988, 0.07, 'square', 0.22, t);
    this.tone(1319, 0.22, 'square', 0.22, t + 0.07);
  }
  sfxChest() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.12, 'square', 0.22, t + i * 0.08));
  }
  sfxWarp() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 8; i++) {
      this.tone(300 + i * 110, 0.06, 'square', 0.18, t + i * 0.045);
    }
  }
  sfxEncounter() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pausedUntil = t + 0.55;
    for (let i = 0; i < 6; i++) {
      this.tone(i % 2 === 0 ? 880 : 622, 0.07, 'square', 0.26, t + i * 0.07);
    }
  }
  jingleVictory() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pausedUntil = t + 2.0;
    const notes: [number, number, number][] = [
      [523, 0, 0.13], [523, 0.14, 0.13], [523, 0.28, 0.13], [523, 0.42, 0.35],
      [415, 0.78, 0.32], [466, 1.12, 0.32], [523, 1.46, 0.2], [466, 1.68, 0.14], [523, 1.84, 0.55],
    ];
    for (const [f, off, d] of notes) {
      this.tone(f, d, 'square', 0.24, t + off);
      this.tone(f * 0.5, d, 'triangle', 0.22, t + off);
    }
  }
  jingleLevelUp() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pausedUntil = t + 1.3;
    [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => {
      this.tone(f, i === 6 ? 0.45 : 0.11, 'square', 0.24, t + i * 0.11);
    });
  }
  jingleInn() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pausedUntil = t + 1.8;
    [659, 587, 523, 494, 440, 392, 523].forEach((f, i) => {
      this.tone(f, i === 6 ? 0.55 : 0.18, 'triangle', 0.28, t + i * 0.18);
      this.tone(f * 1.5, i === 6 ? 0.55 : 0.18, 'square', 0.1, t + i * 0.18);
    });
  }
}

export const audio = new ChiptuneAudio();
