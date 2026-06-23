import { FOOD, GRID, POLISH, SPECIAL_FOOD } from './config.js';
import { getFreeCells, pickRandomCell } from './grid.js';
import { getOccupiedSet } from './snake.js';
import { spawnDeathParticles, spawnSpawnParticles } from './particles.js';
import { getFoodFlashAlpha } from './effects.js';
import { playFoodSpawnSfx, playFoodTimeoutSfx } from './audio.js';

const WALL_SPAWN_MARGIN_CELLS = 1;

export const FOOD_PHASE = {
  IDLE: 'idle',
  PARTICLES: 'particles',
  FLASH: 'flash',
  READY: 'ready',
  EXPIRING: 'expiring',
};

function createFoodState() {
  return {
    position: null,
    phase: FOOD_PHASE.IDLE,
    phaseStart: 0,
    spawnAt: null,
    expiresAt: null,
    lifetimeMs: FOOD.LIFETIME_MS,
    points: FOOD.POINTS,
    isSpecial: false,
  };
}

export function createFoodManager() {
  return {
    food: createFoodState(),
    specialFood: createFoodState(),
    gameStartTime: 0,
  };
}

function buildOccupiedSet(snake, foodManager, excludeSpecial = false) {
  const occupied = getOccupiedSet(snake);

  if (isFoodVisible(foodManager.food)) {
    const { x, y } = foodManager.food.position;
    occupied.add(`${x},${y}`);
  }

  if (
    !excludeSpecial &&
    isFoodVisible(foodManager.specialFood)
  ) {
    const { x, y } = foodManager.specialFood.position;
    occupied.add(`${x},${y}`);
  }

  return occupied;
}

export function isFoodVisible(foodState) {
  return (
    foodState.position !== null &&
    (foodState.phase === FOOD_PHASE.FLASH ||
      foodState.phase === FOOD_PHASE.READY)
  );
}

export function isFoodCollectible(foodState) {
  return foodState.phase === FOOD_PHASE.READY && foodState.position !== null;
}

function pickFoodCell(foodState, snake, foodManager) {
  const occupied = buildOccupiedSet(snake, foodManager, foodState.isSpecial);
  const freeCells = getFreeCells(occupied).filter(({ x, y }) => (
    x >= WALL_SPAWN_MARGIN_CELLS &&
    x < GRID.COLS - WALL_SPAWN_MARGIN_CELLS &&
    y >= WALL_SPAWN_MARGIN_CELLS &&
    y < GRID.ROWS - WALL_SPAWN_MARGIN_CELLS
  ));
  return pickRandomCell(freeCells);
}

function beginSpawnSequence(foodState, snake, foodManager, now, particleSystem) {
  const cell = pickFoodCell(foodState, snake, foodManager);
  if (!cell) {
    foodState.phase = FOOD_PHASE.IDLE;
    if (foodState.isSpecial) {
      foodState.nextSpawnAt = now + SPECIAL_FOOD.CADENCE_MS;
    } else {
      foodState.spawnAt = now + 500;
    }
    return false;
  }

  foodState.position = cell;
  foodState.phase = FOOD_PHASE.PARTICLES;
  foodState.phaseStart = now;
  foodState.expiresAt = null;
  spawnSpawnParticles(particleSystem, cell.x, cell.y, foodState.isSpecial);
  playFoodSpawnSfx(foodState.isSpecial);
  return true;
}

function finishSpawnSequence(foodState, now) {
  foodState.phase = FOOD_PHASE.READY;
  foodState.phaseStart = now;
  foodState.expiresAt = now + foodState.lifetimeMs;
}

function beginExpireSequence(foodState, now, particleSystem) {
  foodState.phase = FOOD_PHASE.EXPIRING;
  foodState.phaseStart = now;
  spawnDeathParticles(
    particleSystem,
    foodState.position.x,
    foodState.position.y,
    foodState.isSpecial,
  );
  playFoodTimeoutSfx(foodState.isSpecial);
}

function clearFood(foodState) {
  foodState.position = null;
  foodState.phase = FOOD_PHASE.IDLE;
  foodState.phaseStart = 0;
  foodState.expiresAt = null;
}

function scheduleRegularRespawn(foodManager, now) {
  foodManager.food.spawnAt = now;
}

function scheduleSpecialRespawn(foodManager, now) {
  foodManager.specialFood.spawnAt = null;
  foodManager.specialFood.phase = FOOD_PHASE.IDLE;
  foodManager.specialFood.nextSpawnAt = now + SPECIAL_FOOD.CADENCE_MS;
}

export function resetFoodManager(foodManager, now) {
  foodManager.food = createFoodState();
  foodManager.specialFood = {
    ...createFoodState(),
    lifetimeMs: SPECIAL_FOOD.LIFETIME_MS,
    points: SPECIAL_FOOD.POINTS,
    isSpecial: true,
    nextSpawnAt: now + SPECIAL_FOOD.CADENCE_MS,
  };
  foodManager.gameStartTime = now;
  foodManager.food.spawnAt = now + FOOD.START_DELAY_MS;
}

function updateFoodPhase(foodState, foodManager, snake, now, particleSystem, onExpireComplete) {
  if (foodState.phase === FOOD_PHASE.IDLE) {
    if (foodState.spawnAt !== null && now >= foodState.spawnAt) {
      beginSpawnSequence(foodState, snake, foodManager, now, particleSystem);
    }
    return;
  }

  if (foodState.phase === FOOD_PHASE.PARTICLES) {
    if (now - foodState.phaseStart >= POLISH.SPAWN_PARTICLE_MS) {
      foodState.phase = FOOD_PHASE.FLASH;
      foodState.phaseStart = now;
    }
    return;
  }

  if (foodState.phase === FOOD_PHASE.FLASH) {
    if (now - foodState.phaseStart >= POLISH.SPAWN_FLASH_MS) {
      finishSpawnSequence(foodState, now);
    }
    return;
  }

  if (foodState.phase === FOOD_PHASE.READY) {
    if (foodState.expiresAt !== null && now >= foodState.expiresAt) {
      beginExpireSequence(foodState, now, particleSystem);
    }
    return;
  }

  if (foodState.phase === FOOD_PHASE.EXPIRING) {
    const elapsed = now - foodState.phaseStart;
    if (elapsed >= POLISH.EXPIRE_PARTICLE_MS) {
      const wasSpecial = foodState.isSpecial;
      clearFood(foodState);
      onExpireComplete(wasSpecial, now);
    }
  }
}

export function updateFood(foodManager, snake, now, particleSystem) {
  updateFoodPhase(
    foodManager.food,
    foodManager,
    snake,
    now,
    particleSystem,
    (wasSpecial, expireNow) => {
      if (!wasSpecial) {
        scheduleRegularRespawn(foodManager, expireNow);
      }
    },
  );

  const { specialFood } = foodManager;
  if (
    specialFood.phase === FOOD_PHASE.IDLE &&
    specialFood.nextSpawnAt !== null &&
    now >= specialFood.nextSpawnAt
  ) {
    specialFood.spawnAt = now;
    specialFood.nextSpawnAt = null;
  }

  updateFoodPhase(
    specialFood,
    foodManager,
    snake,
    now,
    particleSystem,
    (wasSpecial, expireNow) => {
      if (wasSpecial) {
        scheduleSpecialRespawn(foodManager, expireNow);
      }
    },
  );
}

export function checkFoodCollision(head, foodManager) {
  let points = 0;
  let ate = false;
  let foodKey = null;
  let position = null;
  let isSpecial = false;

  if (
    isFoodCollectible(foodManager.food) &&
    foodManager.food.position.x === head.x &&
    foodManager.food.position.y === head.y
  ) {
    points += foodManager.food.points;
    ate = true;
    foodKey = 'food';
    position = { ...foodManager.food.position };
    foodManager.food.phase = FOOD_PHASE.IDLE;
    foodManager.food.position = null;
    foodManager.food.expiresAt = null;
  }

  if (
    isFoodCollectible(foodManager.specialFood) &&
    foodManager.specialFood.position.x === head.x &&
    foodManager.specialFood.position.y === head.y
  ) {
    points += foodManager.specialFood.points;
    ate = true;
    foodKey = 'specialFood';
    position = { ...foodManager.specialFood.position };
    isSpecial = true;
    foodManager.specialFood.phase = FOOD_PHASE.IDLE;
    foodManager.specialFood.position = null;
    foodManager.specialFood.expiresAt = null;
    foodManager.specialFood.nextSpawnAt = performance.now() + SPECIAL_FOOD.CADENCE_MS;
  }

  return { ate, points, foodKey, position, isSpecial };
}

export function scheduleFoodAfterEat(foodManager, snake, now, particleSystem) {
  if (foodManager.food.phase === FOOD_PHASE.IDLE) {
    foodManager.food.spawnAt = now;
    beginSpawnSequence(foodManager.food, snake, foodManager, now, particleSystem);
  }
}

export function getFoodFlashOverlay(foodState, now) {
  if (foodState.phase === FOOD_PHASE.FLASH) {
    return getFoodFlashAlpha(
      foodState.phaseStart,
      now,
      POLISH.SPAWN_FLASH_MS,
      POLISH.SPAWN_FLASH_INTERVAL_MS,
    );
  }

  return 0;
}

export function shouldDrawFoodSprite(foodState, now) {
  if (foodState.phase === FOOD_PHASE.FLASH ||
      foodState.phase === FOOD_PHASE.READY) {
    return true;
  }
  return false;
}
