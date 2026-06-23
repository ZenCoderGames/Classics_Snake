import { GRID, SNAKE_RENDER, WALL_PX } from './config.js';
import { boardToCanvas } from './grid.js';
import {
  getHeadFacingDirection,
  getTailFacingDirection,
} from './snake.js';
import {
  getFoodFlashOverlay,
  shouldDrawFoodSprite,
} from './food.js';
import {
  getBodyExtensionFlashes,
  getCollectionHitFlashes,
  getCollectionShakeOffset,
  getDeathSnakeFlashAlpha,
} from './effects.js';
import { drawParticles } from './particles.js';

function directionToAngle(direction) {
  if (direction.x === 1) return 0;
  if (direction.y === 1) return Math.PI / 2;
  if (direction.x === -1) return Math.PI;
  if (direction.y === -1) return -Math.PI / 2;
  return 0;
}

function cellCenter(col, row) {
  const { x, y } = boardToCanvas(col, row);
  const half = GRID.CELL_PX / 2;
  return { x: x + half, y: y + half };
}

function insetFromDirection(center, direction, distance) {
  return {
    x: center.x - direction.x * distance,
    y: center.y - direction.y * distance,
  };
}

function drawSprite(ctx, image, col, row, angle = 0) {
  const { x, y } = boardToCanvas(col, row);
  const size = GRID.CELL_PX;

  ctx.save();
  ctx.translate(x + GRID.CELL_PX / 2, y + GRID.CELL_PX / 2);
  ctx.rotate(angle);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawTintedSprite(ctx, image, col, row, color, alpha, angle = 0) {
  if (alpha <= 0) return;

  const { x, y } = boardToCanvas(col, row);
  const size = GRID.CELL_PX;

  ctx.save();
  ctx.translate(x + GRID.CELL_PX / 2, y + GRID.CELL_PX / 2);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = color;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.restore();
}

function cellEdgeToward(fromSegment, toSegment) {
  const from = cellCenter(fromSegment.x, fromSegment.y);
  const dirX = Math.sign(toSegment.x - fromSegment.x);
  const dirY = Math.sign(toSegment.y - fromSegment.y);
  const dist = GRID.CELL_PX / 2;

  return {
    x: from.x + dirX * dist,
    y: from.y + dirY * dist,
  };
}

function perpendicular(direction) {
  return { x: -direction.y, y: direction.x };
}

function getBodyStrokeSections(snake) {
  const { segments } = snake;
  const inset = GRID.CELL_PX * SNAKE_RENDER.END_INSET_RATIO;
  const headCenter = cellCenter(segments[0].x, segments[0].y);
  const headDirection = getHeadFacingDirection(snake);
  const headJoin = insetFromDirection(headCenter, headDirection, inset);

  const tail = segments[segments.length - 1];
  const segmentBeforeTail = segments[segments.length - 2];
  const bodyEnd = cellEdgeToward(segmentBeforeTail, tail);

  const points = [headJoin];
  const segmentIndices = [0];

  if (segments.length <= 2) {
    points.push(headCenter);
    segmentIndices.push(0);
  } else {
    for (let i = 1; i <= segments.length - 2; i += 1) {
      points.push(cellCenter(segments[i].x, segments[i].y));
      segmentIndices.push(i);
    }
  }

  points.push(bodyEnd);
  segmentIndices.push(Math.max(segments.length - 2, 0));

  return { points, segmentIndices };
}

function getTailGeometry(snake) {
  const { segments } = snake;
  const tail = segments[segments.length - 1];
  const segmentBeforeTail = segments[segments.length - 2];
  const tailDirection = getTailFacingDirection(snake);

  const sameCell =
    tail.x === segmentBeforeTail.x && tail.y === segmentBeforeTail.y;

  const tailCenter = cellCenter(tail.x, tail.y);
  const tailStart = sameCell
    ? {
        x: tailCenter.x - tailDirection.x * (GRID.CELL_PX / 2),
        y: tailCenter.y - tailDirection.y * (GRID.CELL_PX / 2),
      }
    : cellEdgeToward(segmentBeforeTail, tail);

  const tailTip = {
    x: tailCenter.x + tailDirection.x * (GRID.CELL_PX / 2),
    y: tailCenter.y + tailDirection.y * (GRID.CELL_PX / 2),
  };

  return { tailDirection, tailStart, tailTip };
}

function buildTailPath(tailStart, tailTip, tailDirection, halfWidth) {
  const perp = perpendicular(tailDirection);
  const axisLength = Math.hypot(
    tailTip.x - tailStart.x,
    tailTip.y - tailStart.y,
  );

  if (axisLength < 0.5 || halfWidth <= 0) {
    return null;
  }

  const capRadius = Math.min(halfWidth, axisLength * 0.48);
  const capCenter = {
    x: tailTip.x - tailDirection.x * capRadius,
    y: tailTip.y - tailDirection.y * capRadius,
  };

  const baseLeft = {
    x: tailStart.x + perp.x * halfWidth,
    y: tailStart.y + perp.y * halfWidth,
  };
  const baseRight = {
    x: tailStart.x - perp.x * halfWidth,
    y: tailStart.y - perp.y * halfWidth,
  };

  const tangentAngleA = Math.atan2(tailDirection.y, tailDirection.x) + Math.PI / 2;
  const tangentAngleB = Math.atan2(tailDirection.y, tailDirection.x) - Math.PI / 2;
  const tangentLeft = {
    x: capCenter.x + Math.cos(tangentAngleA) * capRadius,
    y: capCenter.y + Math.sin(tangentAngleA) * capRadius,
  };
  const tangentRight = {
    x: capCenter.x + Math.cos(tangentAngleB) * capRadius,
    y: capCenter.y + Math.sin(tangentAngleB) * capRadius,
  };

  return {
    baseLeft,
    baseRight,
    tangentLeft,
    tangentRight,
    tailTip,
  };
}

function drawProceduralBody(
  ctx,
  snake,
  fill = SNAKE_RENDER.BODY_FILL,
  outline = SNAKE_RENDER.BODY_OUTLINE,
) {
  const { segments } = snake;
  if (segments.length < 2) return;

  const baseBodyWidth = GRID.CELL_PX * SNAKE_RENDER.CELL_FILL_PERCENT;
  const outlineWidth = baseBodyWidth + SNAKE_RENDER.OUTLINE_EXTRA;
  const points = getBodyPathPoints(snake);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y);
  }

  ctx.strokeStyle = outline;
  ctx.lineWidth = outlineWidth;
  ctx.stroke();

  ctx.strokeStyle = fill;
  ctx.lineWidth = baseBodyWidth;
  ctx.stroke();

  ctx.restore();
}

function getBodyPathPoints(snake) {
  return getBodyStrokeSections(snake).points;
}

function drawProceduralTail(
  ctx,
  snake,
  fill = SNAKE_RENDER.BODY_FILL,
  outline = SNAKE_RENDER.BODY_OUTLINE,
) {
  const { segments } = snake;
  if (segments.length < 2) return;

  const bodyWidth = GRID.CELL_PX * SNAKE_RENDER.CELL_FILL_PERCENT;
  const outlineWidth = bodyWidth + SNAKE_RENDER.OUTLINE_EXTRA;
  const { tailDirection, tailStart, tailTip } = getTailGeometry(snake);

  function fillTail(width) {
    const half = width / 2;
    const path = buildTailPath(tailStart, tailTip, tailDirection, half);
    if (!path) return;

    const {
      baseLeft,
      baseRight,
      tangentLeft,
      tangentRight,
      tailTip: tip,
    } = path;

    ctx.beginPath();
    ctx.moveTo(baseLeft.x, baseLeft.y);
    ctx.lineTo(tangentLeft.x, tangentLeft.y);
    ctx.quadraticCurveTo(tip.x, tip.y, tangentRight.x, tangentRight.y);
    ctx.lineTo(baseRight.x, baseRight.y);
    ctx.closePath();
  }

  ctx.save();
  fillTail(outlineWidth);
  ctx.fillStyle = outline;
  ctx.fill();

  fillTail(bodyWidth);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawFoodFlash(ctx, image, col, row, alpha) {
  if (alpha <= 0) return;
  drawTintedSprite(ctx, image, col, row, '#ffffff', alpha);
}

function drawCollectionHitFlashes(ctx, assets, collectionEffects, now) {
  for (const flash of getCollectionHitFlashes(collectionEffects, now)) {
    const image = flash.isSpecial ? assets.specialFood : assets.food;
    drawFoodFlash(ctx, image, flash.col, flash.row, flash.alpha);
  }
}

function drawBodyExtensionFlashes(ctx, collectionEffects, now) {
  const radius = (GRID.CELL_PX * SNAKE_RENDER.CELL_FILL_PERCENT) / 2;

  for (const flash of getBodyExtensionFlashes(collectionEffects, now)) {
    const { x, y } = cellCenter(flash.col, flash.row);

    ctx.save();
    ctx.globalAlpha = flash.alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawForkedTongue(ctx, snake, now) {
  const head = snake.segments[0];
  const direction = getHeadFacingDirection(snake);
  const perp = perpendicular(direction);
  const center = cellCenter(head.x, head.y);
  const flick = (Math.sin(now * 0.008) + 1) / 2;
  const split = (Math.sin(now * 0.014 + 1.7) + 1) / 2;
  const baseDist = GRID.CELL_PX * 0.5;
  const tipDist = GRID.CELL_PX * (0.64 + flick * 0.12);
  const forkBack = GRID.CELL_PX * (0.13 + flick * 0.05);
  const forkSpread = GRID.CELL_PX * (0.08 + split * 0.04);
  const forkLean = GRID.CELL_PX * (split - 0.5) * 0.04;
  const base = {
    x: center.x + direction.x * baseDist,
    y: center.y + direction.y * baseDist,
  };
  const forkRoot = {
    x: center.x + direction.x * (tipDist - forkBack),
    y: center.y + direction.y * (tipDist - forkBack),
  };
  const leftTip = {
    x: center.x + direction.x * (tipDist + forkLean) + perp.x * forkSpread,
    y: center.y + direction.y * (tipDist + forkLean) + perp.y * forkSpread,
  };
  const rightTip = {
    x: center.x + direction.x * (tipDist - forkLean) - perp.x * forkSpread,
    y: center.y + direction.y * (tipDist - forkLean) - perp.y * forkSpread,
  };

  ctx.save();
  ctx.strokeStyle = '#e64a5f';
  ctx.lineWidth = 1.7 + flick * 0.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(forkRoot.x, forkRoot.y);
  ctx.lineTo(leftTip.x, leftTip.y);
  ctx.moveTo(forkRoot.x, forkRoot.y);
  ctx.lineTo(rightTip.x, rightTip.y);
  ctx.stroke();
  ctx.restore();
}

function drawSnakeDeathFlash(ctx, assets, snake, alpha) {
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  drawProceduralBody(ctx, snake, '#ff2f3f', '#7a0710');
  drawProceduralTail(ctx, snake, '#ff2f3f', '#7a0710');

  const head = snake.segments[0];
  const headDirection = getHeadFacingDirection(snake);
  drawTintedSprite(
    ctx,
    assets.snakeHead,
    head.x,
    head.y,
    '#ff2f3f',
    1,
    directionToAngle(headDirection),
  );

  ctx.restore();
}

export function drawBoard(ctx, assets, snake, foodManager, renderState = {}) {
  const {
    particleSystem = null,
    collectionEffects = null,
    deathEffect = null,
    now = 0,
  } = renderState;
  const shake = getCollectionShakeOffset(collectionEffects, now);

  ctx.save();
  ctx.translate(shake.x, shake.y);

  drawEmptyCells(ctx, assets.emptyCell);
  drawWalls(ctx, assets.wall);

  if (particleSystem) {
    drawParticles(ctx, particleSystem);
  }

  drawFoodItems(ctx, assets, foodManager, now);
  drawSnake(ctx, assets, snake, deathEffect, now);
  drawCollectionHitFlashes(ctx, assets, collectionEffects, now);
  drawBodyExtensionFlashes(ctx, collectionEffects, now);

  ctx.restore();
}

function drawEmptyCells(ctx, emptyCellSprite) {
  for (let row = 0; row < GRID.ROWS; row += 1) {
    for (let col = 0; col < GRID.COLS; col += 1) {
      const { x, y } = boardToCanvas(col, row);
      ctx.drawImage(emptyCellSprite, x, y, GRID.CELL_PX, GRID.CELL_PX);
    }
  }
}

function drawWalls(ctx, wallSprite) {
  const tile = GRID.CELL_PX;
  const left = 0;
  const top = 0;
  const right = WALL_PX + GRID.COLS * GRID.CELL_PX;
  const bottom = WALL_PX + GRID.ROWS * GRID.CELL_PX;
  const widthTiles = GRID.COLS + 2;
  const heightTiles = GRID.ROWS + 2;

  for (let col = 0; col < widthTiles; col += 1) {
    const x = left + col * tile;
    ctx.drawImage(wallSprite, x, top, tile, tile);
    ctx.drawImage(wallSprite, x, bottom, tile, tile);
  }

  for (let row = 0; row < heightTiles; row += 1) {
    const y = top + row * tile;
    ctx.drawImage(wallSprite, left, y, tile, tile);
    ctx.drawImage(wallSprite, right, y, tile, tile);
  }
}

function drawSingleFood(ctx, assets, foodState, image, now) {
  if (!foodState.position || !shouldDrawFoodSprite(foodState, now)) return;

  drawSprite(ctx, image, foodState.position.x, foodState.position.y);
  const flashAlpha = getFoodFlashOverlay(foodState, now);
  drawFoodFlash(ctx, image, foodState.position.x, foodState.position.y, flashAlpha);
}

function drawFoodItems(ctx, assets, foodManager, now) {
  drawSingleFood(ctx, assets, foodManager.food, assets.food, now);
  drawSingleFood(ctx, assets, foodManager.specialFood, assets.specialFood, now);
}

function drawSnake(ctx, assets, snake, deathEffect = null, now = 0) {
  const { segments } = snake;
  if (segments.length === 0) return;

  drawProceduralBody(ctx, snake);
  drawProceduralTail(ctx, snake);

  const headDirection = getHeadFacingDirection(snake);
  drawSprite(
    ctx,
    assets.snakeHead,
    segments[0].x,
    segments[0].y,
    directionToAngle(headDirection),
  );
  drawForkedTongue(ctx, snake, now);
  drawSnakeDeathFlash(ctx, assets, snake, getDeathSnakeFlashAlpha(deathEffect, now));
}
