import { CANVAS_HEIGHT, CANVAS_WIDTH, DEBUG, SNAKE } from './config.js';
import { loadAssets } from './assets.js';
import {
  isMusicEnabled,
  playFoodCollectSfx,
  playMusic,
  playSnakeMoveSfx,
  playSnakeDeathSfx,
  toggleMusic,
  unlockAudio,
} from './audio.js';
import { getTotalCells } from './grid.js';
import {
  checkFoodCollision,
  createFoodManager,
  resetFoodManager,
  scheduleFoodAfterEat,
  updateFood,
} from './food.js';
import { drawBoard } from './renderer.js';
import {
  createCollectionEffects,
  createDeathEffect,
  createEatPause,
  isDeathSequenceActive,
  startDeathEffect,
  triggerCollectionEffects,
  updateDeathEffect,
  updateCollectionEffects,
  isEatPaused,
  startEatPause,
  updateEatPause,
} from './effects.js';
import {
  createParticleSystem,
  spawnCollectParticles,
  updateParticles,
} from './particles.js';
import {
  checkSelfCollision,
  checkWallCollision,
  createSnake,
  growSnake,
  moveSnake,
  setDirection,
} from './snake.js';

const STATE = {
  MENU: 'menu',
  PLAYING: 'playing',
  DEAD: 'dead',
  VICTORY: 'victory',
};

const INPUT_DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const KEY_TO_INPUT = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
};

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
};

let lastInputDirection = 'none';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const lengthEl = document.getElementById('length');
const menuOverlay = document.getElementById('menu-overlay');
const defeatOverlay = document.getElementById('defeat-overlay');
const victoryOverlay = document.getElementById('victory-overlay');
const playBtn = document.getElementById('play-btn');
const defeatRestartBtn = document.getElementById('defeat-restart-btn');
const victoryRestartBtn = document.getElementById('victory-restart-btn');
const musicToggleBtn = document.getElementById('music-toggle');

let assets = null;
let gameState = STATE.MENU;
let snake = null;
let foodManager = null;
let particleSystem = null;
let eatPause = null;
let collectionEffects = null;
let deathEffect = null;
let score = 0;
let moveAccumulator = 0;
let lastTimestamp = 0;
let animationFrameId = null;

function setInput(name, down) {
  if (!(name in input)) return;
  input[name] = down;
  if (down) lastInputDirection = name;
}

function activeDirectionFromInput() {
  if (lastInputDirection !== 'none' && input[lastInputDirection]) {
    return lastInputDirection;
  }

  for (const dir of ['up', 'left', 'down', 'right']) {
    if (input[dir]) return dir;
  }

  return 'none';
}

function applyDirectionFromInput() {
  if (!snake) return;

  const name = activeDirectionFromInput();
  if (name === 'none') return;

  setDirection(snake, INPUT_DIRECTIONS[name]);
}

function applyHeldInput() {
  if (gameState !== STATE.PLAYING) return;
  if (isDeathSequenceActive(deathEffect)) return;
  applyDirectionFromInput();
}

function setOverlay(overlay) {
  menuOverlay.classList.toggle('hidden', overlay !== STATE.MENU);
  defeatOverlay.classList.toggle('hidden', overlay !== STATE.DEAD);
  victoryOverlay.classList.toggle('hidden', overlay !== STATE.VICTORY);
}

function updateScoreDisplay() {
  scoreEl.textContent = String(score);
}

function updateLengthDisplay() {
  if (!snake) return;
  lengthEl.textContent = String(snake.segments.length);
}

function resetGame(now) {
  snake = createSnake();
  foodManager = createFoodManager();
  resetFoodManager(foodManager, now);
  particleSystem = createParticleSystem();
  eatPause = createEatPause();
  collectionEffects = createCollectionEffects();
  deathEffect = createDeathEffect();
  score = 0;
  moveAccumulator = 0;
  updateScoreDisplay();
  updateLengthDisplay();
}

function startPlaying(now) {
  resetGame(now);
  gameState = STATE.PLAYING;
  setOverlay(null);
  playMusic();
}

function handleDefeat() {
  gameState = STATE.DEAD;
  setOverlay(STATE.DEAD);
}

function beginDeathSequence(now) {
  playSnakeDeathSfx();
  startDeathEffect(deathEffect, now, handleDefeat);
}

function handleVictory() {
  gameState = STATE.VICTORY;
  setOverlay(STATE.VICTORY);
}

function tickSnake(now) {
  const removedTail = moveSnake(snake);
  const head = snake.segments[0];
  const { ate, points, position, isSpecial } = checkFoodCollision(head, foodManager);

  if (ate) {
    growSnake(snake, removedTail);
    score += points;
    updateScoreDisplay();
    updateLengthDisplay();

    if (position) {
      spawnCollectParticles(particleSystem, position.x, position.y, isSpecial);
      playFoodCollectSfx(isSpecial);
      triggerCollectionEffects(
        collectionEffects,
        position.x,
        position.y,
        now,
        removedTail,
        isSpecial,
      );
    }

    scheduleFoodAfterEat(foodManager, snake, now, particleSystem);
    startEatPause(eatPause, now);
  }

  if (checkWallCollision(head)) {
    beginDeathSequence(now);
    return;
  }

  if (checkSelfCollision(snake)) {
    beginDeathSequence(now);
    return;
  }

  playSnakeMoveSfx();

  if (snake.segments.length >= getTotalCells()) {
    handleVictory();
  }
}

function update(deltaMs, now) {
  if (gameState !== STATE.PLAYING) return;

  if (isDeathSequenceActive(deathEffect)) {
    updateDeathEffect(deathEffect, now);
    return;
  }

  updateParticles(particleSystem, deltaMs);
  updateFood(foodManager, snake, now, particleSystem);
  updateEatPause(eatPause, now);
  updateCollectionEffects(collectionEffects, now);

  applyHeldInput();

  if (isEatPaused(eatPause)) return;

  moveAccumulator += deltaMs;
  while (moveAccumulator >= SNAKE.MOVE_INTERVAL_MS) {
    moveAccumulator -= SNAKE.MOVE_INTERVAL_MS;
    tickSnake(now);
    if (gameState !== STATE.PLAYING || isDeathSequenceActive(deathEffect)) break;
  }
}

function render(now) {
  if (!assets) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (snake && foodManager) {
    drawBoard(ctx, assets, snake, foodManager, {
      particleSystem,
      collectionEffects,
      deathEffect,
      now,
    });
  } else {
    drawBoard(ctx, assets, createSnake(), createFoodManager(), { now });
  }
}

function gameLoop(timestamp) {
  const deltaMs = lastTimestamp === 0 ? 0 : timestamp - lastTimestamp;
  lastTimestamp = timestamp;

  update(deltaMs, timestamp);
  render(timestamp);

  animationFrameId = requestAnimationFrame(gameLoop);
}

function handleKeyDown(event) {
  unlockAudio();

  if (gameState !== STATE.PLAYING) return;
  if (isDeathSequenceActive(deathEffect)) return;

  const inputName = KEY_TO_INPUT[event.key];
  if (!inputName) return;

  event.preventDefault();
  setInput(inputName, true);
  applyDirectionFromInput();
}

function handleKeyUp(event) {
  const inputName = KEY_TO_INPUT[event.key];
  if (!inputName) return;

  event.preventDefault();
  setInput(inputName, false);
  applyDirectionFromInput();
}

function syncMobileControlsVisibility() {
  const forceShow = DEBUG.showMobileControls === true;
  const mobileViewport = window.matchMedia('(max-width: 720px)').matches;
  document.body.classList.toggle('show-mobile-controls', forceShow || mobileViewport);
}

function bindMobileControls() {
  const controls = document.getElementById('mobile-controls');
  if (!controls) return;

  const setPressed = (btn, pressed) => {
    btn.classList.toggle('is-pressed', pressed);
  };

  const onDown = (btn, inputName) => {
    unlockAudio();
    setInput(inputName, true);
    setPressed(btn, true);
    applyDirectionFromInput();
  };

  const onUp = (btn, inputName) => {
    setInput(inputName, false);
    setPressed(btn, false);
    applyDirectionFromInput();
  };

  for (const btn of controls.querySelectorAll('[data-input]')) {
    const inputName = btn.dataset.input;

    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      btn.setPointerCapture(event.pointerId);
      onDown(btn, inputName);
    });

    const release = () => onUp(btn, inputName);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', (event) => {
      if (!btn.hasPointerCapture(event.pointerId)) release();
    });
  }
}

function initUi() {
  function updateMusicToggleLabel() {
    musicToggleBtn.textContent = `Music: ${isMusicEnabled() ? 'On' : 'Off'}`;
  }

  playBtn.addEventListener('click', () => {
    unlockAudio();
    startPlaying(performance.now());
  });

  defeatRestartBtn.addEventListener('click', () => {
    unlockAudio();
    startPlaying(performance.now());
  });

  victoryRestartBtn.addEventListener('click', () => {
    unlockAudio();
    startPlaying(performance.now());
  });

  musicToggleBtn.addEventListener('click', () => {
    unlockAudio();
    toggleMusic();
    updateMusicToggleLabel();
  });

  window.addEventListener('pointerdown', unlockAudio, { once: true });

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  bindMobileControls();
  syncMobileControlsVisibility();
  window.matchMedia('(max-width: 720px)').addEventListener('change', syncMobileControlsVisibility);
  updateMusicToggleLabel();
}

async function init() {
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  assets = await loadAssets();
  snake = createSnake();
  foodManager = createFoodManager();
  particleSystem = createParticleSystem();
  eatPause = createEatPause();
  collectionEffects = createCollectionEffects();
  deathEffect = createDeathEffect();

  initUi();
  setOverlay(STATE.MENU);
  render(performance.now());
  animationFrameId = requestAnimationFrame(gameLoop);
}

init().catch((error) => {
  console.error(error);
});
