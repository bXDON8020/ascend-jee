// SOPAN v12 Rich Harmonic Audio & Particle Engine — Filtered Layered Synthesis + 8 Sound Packs

let audioCtx = null;
let soundEnabled = true;
let activeSoundPack = 'Crystal Glass';

export function configureAudio({ enabled = true, pack = 'Crystal Glass' } = {}) {
  soundEnabled = enabled !== false;
  activeSoundPack = pack || 'Crystal Glass';
}

function getCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

const PACK_PROFILES = {
  'Crystal Glass':    { wave: 'sine',     harm: 'triangle', harmMix: 0.28, cutoff: 3400, detune: 0,    durScale: 1.05, vol: 0.075 },
  'Classic Chime':    { wave: 'sine',     harm: 'sine',     harmMix: 0.35, cutoff: 2800, detune: 0,    durScale: 1.10, vol: 0.072 },
  'Soft Marimba':     { wave: 'triangle', harm: 'sine',     harmMix: 0.42, cutoff: 2200, detune: -40,  durScale: 0.90, vol: 0.080 },
  'Tactical Click':   { wave: 'triangle', harm: 'square',   harmMix: 0.14, cutoff: 1900, detune: -110, durScale: 0.55, vol: 0.068 },
  'Chess Clock':      { wave: 'square',   harm: 'triangle', harmMix: 0.25, cutoff: 1500, detune: -260, durScale: 0.42, vol: 0.036 },
  'Synth Pulse':      { wave: 'sawtooth', harm: 'sine',     harmMix: 0.30, cutoff: 2100, detune: 35,   durScale: 0.85, vol: 0.044 },
  'Apex Chord':       { wave: 'triangle', harm: 'sine',     harmMix: 0.50, cutoff: 3600, detune: 120,  durScale: 1.30, vol: 0.072 },
  'Grandmaster Bell': { wave: 'sine',     harm: 'triangle', harmMix: 0.45, cutoff: 4200, detune: 220,  durScale: 1.50, vol: 0.078 }
};

function playLayeredNote(ctx, freq, startTime, dur, vol, prof, isError = false) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(isError ? 900 : prof.cutoff, startTime);
  filter.connect(ctx.destination);

  // Fundamental oscillator
  const osc1 = ctx.createOscillator();
  const g1 = ctx.createGain();
  osc1.type = isError ? 'triangle' : prof.wave;
  osc1.frequency.setValueAtTime(freq, startTime);
  if (!isError && prof.detune) osc1.detune.setValueAtTime(prof.detune, startTime);
  g1.gain.setValueAtTime(0.0008, startTime);
  g1.gain.linearRampToValueAtTime(vol, startTime + 0.012);
  g1.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);
  osc1.connect(g1);
  g1.connect(filter);
  osc1.start(startTime);
  osc1.stop(startTime + dur + 0.03);

  // Warm upper octave / fifth harmonic shimmer
  if (!isError) {
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = prof.harm;
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    g2.gain.setValueAtTime(0.0005, startTime);
    g2.gain.linearRampToValueAtTime(vol * prof.harmMix, startTime + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0005, startTime + dur * 0.72);
    osc2.connect(g2);
    g2.connect(filter);
    osc2.start(startTime);
    osc2.stop(startTime + dur + 0.02);
  }
}

export function playSound(type = 'click', comboStep = 0) {
  if (!soundEnabled) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const prof = PACK_PROFILES[activeSoundPack] || PACK_PROFILES['Crystal Glass'];
    const pitchBoost = comboStep > 0 ? Math.min(1.55, 1 + comboStep * 0.055) : 1;

    const patterns = {
      click:   { freqs: [520], dur: 0.055, gap: 0.03, volMult: 0.45 },
      tab:     { freqs: [440, 587.33], dur: 0.075, gap: 0.032, volMult: 0.42 },
      tick:    { freqs: [587.33 * pitchBoost, 880 * pitchBoost], dur: 0.16, gap: 0.048, volMult: 0.88 },
      coin:    { freqs: [987.77, 1318.51, 1567.98], dur: 0.18, gap: 0.045, volMult: 0.92 },
      daily:   { freqs: [523.25, 659.25, 783.99, 1046.5, 1318.5], dur: 0.24, gap: 0.055, volMult: 1.0 },
      error:   { freqs: [240, 185], dur: 0.16, gap: 0.075, volMult: 0.82, isError: true },
      streak:  { freqs: [523.25, 659.25, 783.99, 1046.5], dur: 0.22, gap: 0.055, volMult: 1.0 },
      triumph: { freqs: [523.25, 659.25, 783.99, 1046.5], dur: 0.28, gap: 0.058, volMult: 1.05 },
      levelup: { freqs: [440, 554.37, 659.25, 880, 1108.73, 1318.51], dur: 0.34, gap: 0.06, volMult: 1.15 }
    };

    const p = patterns[type] || patterns.click;
    const dur = p.dur * prof.durScale;
    const vol = Math.min(0.11, prof.vol * p.volMult);

    p.freqs.forEach((freq, i) => {
      playLayeredNote(ctx, freq, now + i * p.gap, dur, vol, prof, Boolean(p.isError));
    });

    // Subtle warm bass swell on promotions / level-ups / daily rewards
    if (type === 'levelup' || type === 'triumph' || type === 'daily') {
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(130.81, now);
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.06, now + 0.04);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      sub.connect(sg);
      sg.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.48);
    }
  } catch {}
}

export function celebrate(text = '', anchorEl = null, big = false, soundType = null, comboStep = 0) {
  playSound(soundType || (big ? 'triumph' : 'tick'), comboStep);
  let x = window.innerWidth / 2;
  let y = window.innerHeight * 0.32;
  if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  const palette = ['#0284c7', '#0ea5e9', '#38bdf8', '#ffffff'];
  const count = big ? 20 : 10;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'spark-dot';
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
    const dist = (big ? 62 : 36) + Math.random() * 24;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.background = palette[i % palette.length];
    dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 700);
  }
  if (text) {
    const floater = document.createElement('div');
    floater.className = 'float-xp';
    floater.textContent = text;
    floater.style.left = `${x}px`;
    floater.style.top = `${Math.max(44, y - 16)}px`;
    document.body.appendChild(floater);
    setTimeout(() => floater.remove(), 980);
  }
}
