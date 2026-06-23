import { GRID, SNAKE } from './config.js';
import { inBounds } from './grid.js';

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  W: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  S: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  A: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
  D: { x: 1, y: 0 },
};

function isOpposite(a, b) {
  return a.x === -b.x && a.y === -b.y;
}

function createInitialSegments() {
  const centerX = Math.floor(GRID.COLS / 2);
  const centerY = Math.floor(GRID.ROWS / 2);
  const segments = [];

  for (let i = 0; i < SNAKE.START_LENGTH; i += 1) {
    segments.push({ x: centerX - i, y: centerY });
  }

  return segments;
}

export function createSnake() {
  return {
    segments: createInitialSegments(),
    direction: { ...SNAKE.INITIAL_DIRECTION },
    directionQueue: [],
  };
}

export function getDirectionFromKey(key) {
  return DIRECTIONS[key] ?? null;
}

function directionsEqual(a, b) {
  return a.x === b.x && a.y === b.y;
}

export function setDirection(snake, direction) {
  if (!direction) return;

  const reference = snake.directionQueue.length > 0
    ? snake.directionQueue[snake.directionQueue.length - 1]
    : snake.direction;

  if (isOpposite(direction, reference)) return;
  if (directionsEqual(direction, reference)) return;
  if (snake.directionQueue.length >= SNAKE.INPUT_QUEUE_SIZE) return;

  snake.directionQueue.push({ ...direction });
}

export function getOccupiedSet(snake) {
  return new Set(snake.segments.map(({ x, y }) => `${x},${y}`));
}

export function getNextHead(snake) {
  const head = snake.segments[0];
  return {
    x: head.x + snake.direction.x,
    y: head.y + snake.direction.y,
  };
}

export function checkWallCollision(head) {
  return !inBounds(head.x, head.y);
}

export function checkSelfCollision(snake) {
  const head = snake.segments[0];
  return snake.segments.slice(1).some(
    (segment) => segment.x === head.x && segment.y === head.y,
  );
}

export function moveSnake(snake) {
  if (snake.directionQueue.length > 0) {
    snake.direction = snake.directionQueue.shift();
  }

  const nextHead = getNextHead(snake);
  snake.segments.unshift(nextHead);
  const removedTail = snake.segments.pop();

  return removedTail;
}

export function growSnake(snake, removedTail) {
  snake.segments.push({ ...removedTail });
}

export function getSegmentDirection(from, to) {
  return {
    x: to.x - from.x,
    y: to.y - from.y,
  };
}

export function getHeadFacingDirection(snake) {
  return { ...snake.direction };
}

export function getTailFacingDirection(snake) {
  if (snake.segments.length < 2) {
    return { x: -snake.direction.x, y: -snake.direction.y };
  }

  const tail = snake.segments[snake.segments.length - 1];
  const beforeTail = snake.segments[snake.segments.length - 2];
  const dir = getSegmentDirection(beforeTail, tail);

  if (dir.x !== 0 || dir.y !== 0) {
    return { x: Math.sign(dir.x), y: Math.sign(dir.y) };
  }

  if (snake.segments.length >= 3) {
    const beforeBefore = snake.segments[snake.segments.length - 3];
    const fallback = getSegmentDirection(beforeBefore, beforeTail);
    if (fallback.x !== 0 || fallback.y !== 0) {
      return { x: Math.sign(fallback.x), y: Math.sign(fallback.y) };
    }
  }

  return { x: -snake.direction.x, y: -snake.direction.y };
}

export function getBodyDirection(snake, index) {
  const current = snake.segments[index];
  const next = snake.segments[index + 1];
  return getSegmentDirection(current, next);
}
