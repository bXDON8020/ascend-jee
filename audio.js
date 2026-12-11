// SOPAN Tactile Audio & Particle Psychology Engine (Zero external audio files needed)

let audioCtx = null;

function getCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function playSound(type = 'click', enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const patterns = {
      click:   { freqs: [520], dur: 0.06, vol: 0.035, wave: 'sine', gap: 0.04 },
      tab:     { freqs: [420, 560], dur: 0.08, vol: 0.03, wave: 'triangle', gap: 0.04 },
      tick:    { freqs: [587.33, 880], dur: 0.16, vol: 0.07, wave: 'sine', gap: 0.06 },
      coin:    { freqs: [987.77, 1318.5], dur: 0.18, vol: 0.07, wave: 'triangle', gap: 0.055 },
      streak:  { freqs: [523.25, 659.25, 783.99, 1046.5], dur: 0.22, vol: 0.08, wave: 'sine', gap: 0.06 },
      levelup: { freqs: [440, 554.37, 659.25, 880, 1108.73], dur: 0.28, vol: 0.09, wave: 'triangle', gap: 0.07 },
      triumph: { freqs: [523.25, 659.25, 783.99, 1046.5], dur: 0.25, vol: 0.09, wave: 'sine', gap: 0.065 },
      warn:    { freqs: [320, 260], dur: 0.16, vol: 0.06, wave: 'sawtooth', gap: 0.08 }
    };
    const p = patterns[type] || patterns.click;
    p.freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = p.wave;
      const t0 = now + i * p.gap;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(p.vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + p.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + p.dur + 0.02);
    });
  } catch {}
}

export function triggerCelebration(xpText = '', anchorEl = null, big = false, soundEnabled = true, soundType = null) {
  playSound(soundType || (big ? 'triumph' : 'tick'), soundEnabled);
  let x = window.innerWidth / 2;
  let y = window.innerHeight * 0.34;
  if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  const colors = ['#3dd598', '#5b9dff', '#ffc857', '#a78bfa', '#34d399'];
  const count = big ? 20 : 10;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'spark-dot';
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const dist = (big ? 64 : 36) + Math.random() * 28;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 720);
  }
  if (xpText) {
    const floater = document.createElement('div');
    floater.className = 'float-xp';
    floater.textContent = xpText;
    floater.style.left = `${x}px`;
    floater.style.top = `${Math.max(40, y - 14)}px`;
    document.body.appendChild(floater);
    setTimeout(() => floater.remove(), 980);
  }
}
