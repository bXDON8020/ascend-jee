// SOPAN v10 Tactile Audio & Particle Engine — 6 Real Sound Packs + Combo Pitch Scaling

let audioCtx = null;
let soundEnabled = true;
let activeSoundPack = 'Classic Chime';

export function configureAudio({ enabled = true, pack = 'Classic Chime' } = {}) {
  soundEnabled = enabled !== false;
  activeSoundPack = pack || 'Classic Chime';
}

function getCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

const PACK_PROFILES = {
  'Classic Chime':    { wave: 'sine',     detune: 0,    durScale: 1.0,  vol: 0.065 },
  'Tactical Click':   { wave: 'triangle', detune: -120, durScale: 0.65, vol: 0.070 },
  'Chess Clock':      { wave: 'square',   detune: -300, durScale: 0.45, vol: 0.035 },
  'Synth Pulse':      { wave: 'sawtooth', detune: 50,   durScale: 0.85, vol: 0.042 },
  'Apex Chord':       { wave: 'triangle', detune: 180,  durScale: 1.25, vol: 0.065 },
  'Grandmaster Bell': { wave: 'sine',     detune: 320,  durScale: 1.45, vol: 0.075 }
};

export function playSound(type = 'click', comboStep = 0) {
  if (!soundEnabled) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const prof = PACK_PROFILES[activeSoundPack] || PACK_PROFILES['Classic Chime'];
    const pitchBoost = comboStep > 0 ? Math.min(1.6, 1 + comboStep * 0.06) : 1;

    const patterns = {
      click:   { freqs: [480], dur: 0.05, gap: 0.03, volMult: 0.55 },
      tab:     { freqs: [420, 560], dur: 0.07, gap: 0.035, volMult: 0.5 },
      tick:    { freqs: [587.33 * pitchBoost, 880 * pitchBoost], dur: 0.14, gap: 0.05, volMult: 0.95 },
      coin:    { freqs: [987.77, 1318.5], dur: 0.16, gap: 0.05, volMult: 1.0 },
      error:   { freqs: [220, 165], dur: 0.14, gap: 0.065, volMult: 0.85, forceWave: 'sawtooth' },
      streak:  { freqs: [523.25, 659.25, 783.99, 1046.5], dur: 0.2, gap: 0.055, volMult: 1.05 },
      triumph: { freqs: [523.25, 659.25, 783.99, 1046.5], dur: 0.24, gap: 0.06, volMult: 1.1 },
      levelup: { freqs: [440, 554.37, 659.25, 880, 1108.73, 1318.5], dur: 0.28, gap: 0.065, volMult: 1.2 }
    };

    const p = patterns[type] || patterns.click;
    const wave = p.forceWave || prof.wave;
    const dur = p.dur * prof.durScale;
    const vol = Math.min(0.11, prof.vol * p.volMult);

    p.freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.detune.setValueAtTime(p.forceWave ? 0 : prof.detune, now + i * p.gap);
      const t0 = now + i * p.gap;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.025);
    });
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
  const count = big ? 18 : 9;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'spark-dot';
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
    const dist = (big ? 58 : 34) + Math.random() * 22;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.background = i % 3 === 0 ? '#ffffff' : '#22c55e';
    dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 680);
  }
  if (text) {
    const floater = document.createElement('div');
    floater.className = 'float-xp';
    floater.textContent = text;
    floater.style.left = `${x}px`;
    floater.style.top = `${Math.max(44, y - 16)}px`;
    document.body.appendChild(floater);
    setTimeout(() => floater.remove(), 950);
  }
}
