/**
 * Synthesized Web Audio feedback engine + sweet female congratulatory voice
 * for tactile puzzle interactions and level completions.
 * Zero external asset dependencies; auto-resumes on first user gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private speechTimer: number | null = null;
  public enabled = true;
  public voiceEnabled = true;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        try {
          const list = window.speechSynthesis.getVoices();
          if (list.length > 0) {
            this.cachedVoices = list;
          }
        } catch {
          // Ignore browser restrictions
        }
      };
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private pickSweetFemaleVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    const voices =
      this.cachedVoices.length > 0
        ? this.cachedVoices
        : window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const preferredNames = [
      'google uk english female',
      'microsoft aria',
      'microsoft jenny',
      'microsoft neerja',
      'samantha',
      'victoria',
      'karen',
      'tessa',
      'moira',
      'veena',
      'heera',
      'microsoft zira',
      'google us english',
      'siri',
    ];
    const maleHints = [
      'male',
      'david',
      'mark',
      'daniel',
      'alex',
      'rishi',
      'prabhat',
      'george',
      'james',
      'guy',
      'andrew',
      'brian',
      'fred',
      'ralph',
      'thomas',
    ];
    const femaleHints = [
      'female',
      'woman',
      'girl',
      'aria',
      'jenny',
      'samantha',
      'neerja',
      'heera',
      'zira',
      'victoria',
      'karen',
      'tessa',
      'veena',
      'moira',
      'allison',
      'ava',
      'emma',
      'sonia',
      'libby',
      'natasha',
      'clara',
    ];

    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -1000;

    for (const v of voices) {
      const name = v.name.toLowerCase();
      const lang = (v.lang || '').toLowerCase();
      let score = 0;

      if (lang.startsWith('en-in') || lang.startsWith('en-gb') || lang.startsWith('en-us')) {
        score += 30;
      } else if (lang.startsWith('en')) {
        score += 20;
      } else {
        score -= 40;
      }

      const prefIdx = preferredNames.findIndex((p) => name.includes(p));
      if (prefIdx !== -1) {
        score += 100 - prefIdx * 3;
      }
      if (femaleHints.some((h) => name.includes(h))) {
        score += 45;
      }
      if (maleHints.some((h) => name.includes(h)) && !name.includes('female')) {
        score -= 80;
      }
      if (name.includes('natural') || name.includes('online') || name.includes('neural')) {
        score += 20;
      }

      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }

    return best;
  }

  /** Cancel any queued or speaking congratulatory voice cleanly */
  stopSpeech(): void {
    if (this.speechTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser errors
      }
    }
  }

  /**
   * Warm, cheerful female voice congratulating the player on completing a level.
   * Respects both global soundEnabled and voiceEnabled toggles.
   */
  speakVictoryCongrats(
    levelNumber: number,
    isCustom = false,
    shapeLabel = ''
  ): void {
    if (!this.enabled || !this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    this.stopSpeech();

    const campaignLines = [
      `Congratulations! Amazing job clearing Level ${levelNumber}!`,
      `Yay! Well done! You solved Level ${levelNumber} so smoothly!`,
      `Awesome work! Level ${levelNumber} is complete! You are brilliant!`,
      `Woohoo! Fantastic job! Every single arrow escaped!`,
      `Congratulations! That was such a smart solve on Level ${levelNumber}!`,
    ];

    const text = isCustom
      ? `Congratulations! Amazing job clearing the ${shapeLabel || 'custom'} puzzle!`
      : campaignLines[Math.abs(levelNumber) % campaignLines.length];

    // Delay briefly (~340ms) so the celebratory victory chime shines first
    this.speechTimer = window.setTimeout(() => {
      this.speechTimer = null;
      if (!this.enabled || !this.voiceEnabled) return;
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        const voice = this.pickSweetFemaleVoice();
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang || 'en-US';
        } else {
          utterance.lang = 'en-US';
        }
        // Sweet, gentle, upbeat feminine tone
        utterance.pitch = 1.18;
        utterance.rate = 0.98;
        utterance.volume = 0.95;

        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      } catch {
        // Never disrupt gameplay if speech synthesis is blocked
      }
    }, 340);
  }

  /** Crisp ascending pop + airy glide when an arrow escapes */
  playEscape(combo = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Pentatonic pitch climb for rapid chain taps
    const semitones = [0, 2, 4, 7, 9, 12, 14, 16];
    const step = semitones[Math.min(combo, semitones.length - 1)];
    const baseFreq = 440 * Math.pow(2, step / 12);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Soft muted thud when tapping a blocked arrow */
  playBlocked(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Bright two-note chime when illuminating a hint */
  playHint(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [659.25, 987.77].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.075;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /** Subtle mechanical click for UI toggles */
  playToggle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Celebratory ascending major-9th arpeggio on level clear */
  playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.075;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** Gentle descending triad on running out of hearts */
  playGameOver(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [329.63, 277.18, 220.0];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.12;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}

export const soundEngine = new SoundEngine();
