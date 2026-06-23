import { POLISH } from './config.js';

export function createEatPause() {
  return {
    active: false,
    endTime: 0,
  };
}

export function createDeathEffect() {
  return {
    active: false,
    completed: false,
    startTime: 0,
    onComplete: null,
  };
}

export function startEatPause(pause, now) {
  pause.active = true;
  pause.endTime = now + POLISH.EAT_FREEZE_MS;
}

export function updateEatPause(pause, now) {
  if (!pause.active) return;
  if (now >= pause.endTime) {
    pause.active = false;
  }
}

export function isEatPaused(pause) {
  return pause.active;
}

export function startDeathEffect(effect, now, onComplete) {
  if (effect.active) return;
  effect.active = true;
  effect.completed = false;
  effect.startTime = now;
  effect.onComplete = onComplete;
}

export function updateDeathEffect(effect, now) {
  if (!effect.active) return;

  const elapsed = now - effect.startTime;
  const totalFlashMs =
    POLISH.DEATH_FLASH_COUNT * POLISH.DEATH_FLASH_INTERVAL_MS * 2;
  const totalMs = POLISH.DEATH_FREEZE_MS + totalFlashMs;

  if (elapsed < totalMs) return;

  effect.active = false;
  effect.completed = true;
  if (effect.onComplete) {
    effect.onComplete();
    effect.onComplete = null;
  }
}

export function isDeathSequenceActive(effect) {
  return effect?.active ?? false;
}

export function getDeathSnakeFlashAlpha(effect, now) {
  if (effect?.completed) return 1;
  if (!effect?.active) return 0;

  const elapsed = now - effect.startTime - POLISH.DEATH_FREEZE_MS;
  if (elapsed < 0) return 0;

  const totalFlashMs =
    POLISH.DEATH_FLASH_COUNT * POLISH.DEATH_FLASH_INTERVAL_MS * 2;
  if (elapsed >= totalFlashMs) return 0;

  const on =
    Math.floor(elapsed / POLISH.DEATH_FLASH_INTERVAL_MS) % 2 === 0;
  return on ? 0.78 : 0;
}

export function createCollectionEffects() {
  return {
    hits: [],
    bodyExtensions: [],
    shakeStart: 0,
  };
}

export function triggerCollectionEffects(
  effects,
  col,
  row,
  now,
  extendedSegment = null,
  isSpecial = false,
) {
  effects.hits.push({ col, row, isSpecial, startTime: now });
  if (extendedSegment) {
    effects.bodyExtensions.push({
      col: extendedSegment.x,
      row: extendedSegment.y,
      startTime: now,
    });
  }
  effects.shakeStart = now;
}

export function updateCollectionEffects(effects, now) {
  effects.hits = effects.hits.filter(
    (hit) => now - hit.startTime < POLISH.COLLECT_FLASH_MS,
  );
  effects.bodyExtensions = effects.bodyExtensions.filter(
    (extension) => now - extension.startTime < POLISH.EXTEND_FLASH_MS,
  );

  if (now - effects.shakeStart >= POLISH.COLLECT_SHAKE_MS) {
    effects.shakeStart = 0;
  }
}

export function getCollectionShakeOffset(effects, now) {
  if (!effects || effects.shakeStart === 0) {
    return { x: 0, y: 0 };
  }

  const elapsed = now - effects.shakeStart;
  if (elapsed >= POLISH.COLLECT_SHAKE_MS) {
    return { x: 0, y: 0 };
  }

  const progress = elapsed / POLISH.COLLECT_SHAKE_MS;
  const amplitude = POLISH.COLLECT_SHAKE_PX * (1 - progress);
  return {
    x: Math.sin(elapsed * 0.11) * amplitude,
    y: Math.cos(elapsed * 0.15) * amplitude * 0.65,
  };
}

export function getCollectionHitFlashes(effects, now) {
  if (!effects) return [];

  return effects.hits
    .map((hit) => {
      const elapsed = now - hit.startTime;
      const on = Math.floor(elapsed / POLISH.COLLECT_FLASH_INTERVAL_MS) % 2 === 0;
      return {
        col: hit.col,
        row: hit.row,
        isSpecial: hit.isSpecial,
        alpha: on ? 0.72 * (1 - elapsed / POLISH.COLLECT_FLASH_MS) : 0,
      };
    })
    .filter((flash) => flash.alpha > 0);
}

export function getBodyExtensionFlashes(effects, now) {
  if (!effects) return [];

  return effects.bodyExtensions
    .map((extension) => {
      const elapsed = now - extension.startTime;
      const on = Math.floor(elapsed / POLISH.EXTEND_FLASH_INTERVAL_MS) % 2 === 0;
      return {
        col: extension.col,
        row: extension.row,
        alpha: on ? 0.58 * (1 - elapsed / POLISH.EXTEND_FLASH_MS) : 0,
      };
    })
    .filter((flash) => flash.alpha > 0);
}

export function getFoodFlashAlpha(phaseStart, now, flashMs, intervalMs) {
  const elapsed = now - phaseStart;
  if (elapsed >= flashMs) return 0;
  const on = Math.floor(elapsed / intervalMs) % 2 === 0;
  return on ? 0.65 : 0;
}
