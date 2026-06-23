import { AUDIO } from './config.js';

let audioContext = null;
let audioUnlocked = false;
let music = null;
let musicEnabled = true;

function getAudioContext() {
  if (!audioContext) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audioContext = new AudioContext();
  }

  return audioContext;
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume();
  }

  audioUnlocked = true;
}

function getMusicElement() {
  if (!music) {
    music = new Audio(AUDIO.MUSIC_PATH);
    music.loop = true;
    music.volume = AUDIO.MUSIC_VOLUME;
    music.preload = 'auto';
  }

  return music;
}

export function playMusic() {
  if (!audioUnlocked || !musicEnabled) return;

  const track = getMusicElement();
  track.volume = AUDIO.MUSIC_VOLUME;
  track.play().catch(() => {
    // Browsers may reject until a direct user gesture unlocks media playback.
  });
}

export function pauseMusic() {
  if (!music) return;
  music.pause();
}

export function toggleMusic() {
  musicEnabled = !musicEnabled;

  if (musicEnabled) {
    playMusic();
  } else {
    pauseMusic();
  }

  return musicEnabled;
}

export function isMusicEnabled() {
  return musicEnabled;
}

function canPlayAudio() {
  const ctx = getAudioContext();
  return audioUnlocked && ctx && ctx.state !== 'closed';
}

function playTone({
  frequency,
  endFrequency = frequency,
  duration = 0.12,
  type = 'sine',
  gain = 0.045,
  delay = 0,
}) {
  if (!canPlayAudio()) return;

  const ctx = getAudioContext();
  const start = ctx.currentTime + delay;
  const end = start + duration;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), end);

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

function playNoise({ duration = 0.16, gain = 0.035, delay = 0, highpass = 900 }) {
  if (!canPlayAudio()) return;

  const ctx = getAudioContext();
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < data.length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }

  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  source.buffer = buffer;
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(highpass, start);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  source.start(start);
}

export function playFoodSpawnSfx(isSpecial = false) {
  const base = isSpecial ? 740 : 520;
  playTone({
    frequency: base,
    endFrequency: base * 1.45,
    duration: 0.11,
    type: 'triangle',
    gain: 0.06,
  });
  playTone({
    frequency: base * 1.5,
    endFrequency: base * 1.9,
    duration: 0.08,
    type: 'sine',
    gain: 0.04,
    delay: 0.045,
  });
}

export function playSnakeMoveSfx() {
  playTone({
    frequency: 92,
    endFrequency: 72,
    duration: 0.045,
    type: 'triangle',
    gain: 0.018,
  });
}

export function playFoodTimeoutSfx(isSpecial = false) {
  const base = isSpecial ? 360 : 300;
  playTone({
    frequency: base,
    endFrequency: base * 0.45,
    duration: 0.18,
    type: 'sawtooth',
    gain: 0.028,
  });
  playNoise({ duration: 0.12, gain: 0.018, highpass: 1200 });
}

export function playFoodCollectSfx(isSpecial = false) {
  const base = isSpecial ? 660 : 480;
  playTone({
    frequency: base,
    endFrequency: base * 1.25,
    duration: 0.07,
    type: 'triangle',
    gain: 0.045,
  });
  playTone({
    frequency: base * 1.5,
    endFrequency: base * 1.8,
    duration: 0.09,
    type: 'sine',
    gain: 0.035,
    delay: 0.045,
  });
}

export function playSnakeDeathSfx() {
  playTone({
    frequency: 180,
    endFrequency: 62,
    duration: 0.42,
    type: 'sawtooth',
    gain: 0.05,
  });
  playNoise({ duration: 0.28, gain: 0.035, highpass: 450, delay: 0.03 });
}
