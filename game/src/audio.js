// Tiny generated sound: no audio files, just oscillator notes for feedback.
let context = null;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type = 'sine', gainValue = 0.05) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const at = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(gainValue, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

export function playSfx(name) {
  if (name === 'scan') { tone(880, 0, 0.22); tone(1320, 0.09, 0.28); }
  if (name === 'dock') { tone(392, 0, 0.16, 'triangle'); tone(523, 0.1, 0.2, 'triangle'); }
  if (name === 'discover') {
    tone(523, 0, 0.18, 'triangle'); tone(659, 0.11, 0.18, 'triangle');
    tone(784, 0.22, 0.3, 'triangle');
  }
  if (name === 'alarm') tone(196, 0, 0.3, 'sawtooth', 0.035);
}
