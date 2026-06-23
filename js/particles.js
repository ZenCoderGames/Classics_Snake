import { GRID, POLISH } from './config.js';
import { boardToCanvas } from './grid.js';

function cellCenterPx(col, row) {
  const { x, y } = boardToCanvas(col, row);
  return {
    x: x + GRID.CELL_PX / 2,
    y: y + GRID.CELL_PX / 2,
  };
}

export function createParticleSystem() {
  return { particles: [] };
}

const REGULAR_FOOD_COLORS = ['#b13b3f', '#d85a5f', '#f08a8e'];
const SPECIAL_FOOD_COLORS = ['#7c8f24', '#a5b83a', '#d6df70'];
const FRAME_MS = 1000 / 60;

function spawnOutwardBurst(system, x, y, count, colors, speedMin, speedMax, sizeMin, sizeMax) {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    system.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: 280 + Math.random() * 180,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      fade: 'out',
      gravity: 0.04,
      drag: 0.98,
    });
  }
}

function spawnInwardBurst(system, x, y, count, colors, radiusMin, radiusMax, sizeMin, sizeMax) {
  const framesToCenter = Math.max(1, POLISH.SPAWN_PARTICLE_MS / FRAME_MS);

  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const radius = radiusMin + Math.random() * (radiusMax - radiusMin);
    const startX = x + Math.cos(angle) * radius;
    const startY = y + Math.sin(angle) * radius;

    system.particles.push({
      x: startX,
      y: startY,
      vx: (x - startX) / framesToCenter,
      vy: (y - startY) / framesToCenter,
      life: 0,
      maxLife: POLISH.SPAWN_PARTICLE_MS,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      fade: 'in',
      gravity: 0,
      drag: 1,
    });
  }
}

export function spawnSpawnParticles(system, col, row, isSpecial = false) {
  const { x, y } = cellCenterPx(col, row);
  const colors = isSpecial ? SPECIAL_FOOD_COLORS : REGULAR_FOOD_COLORS;
  spawnInwardBurst(
    system,
    x,
    y,
    POLISH.SPAWN_PARTICLE_COUNT,
    colors,
    GRID.CELL_PX * 0.35,
    GRID.CELL_PX * 0.8,
    1.5,
    3.2,
  );
}

export function spawnDeathParticles(system, col, row, isSpecial = false) {
  const { x, y } = cellCenterPx(col, row);
  const colors = isSpecial ? SPECIAL_FOOD_COLORS : REGULAR_FOOD_COLORS;
  spawnOutwardBurst(
    system,
    x,
    y,
    POLISH.EXPIRE_PARTICLE_COUNT,
    colors,
    0.45,
    1.6,
    1.5,
    3.5,
  );
}

export function spawnCollectParticles(system, col, row, isSpecial = false) {
  const { x, y } = cellCenterPx(col, row);
  const colors = isSpecial ? SPECIAL_FOOD_COLORS : REGULAR_FOOD_COLORS;

  spawnOutwardBurst(
    system,
    x,
    y,
    POLISH.COLLECT_PARTICLE_COUNT,
    colors,
    0.7,
    2,
    1.5,
    3.5,
  );
}

export function updateParticles(system, deltaMs) {
  system.particles = system.particles.filter((particle) => {
    particle.life += deltaMs;
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += particle.gravity ?? 0.04;
    particle.vx *= particle.drag ?? 0.98;
    particle.vy *= particle.drag ?? 0.98;
    return particle.life < particle.maxLife;
  });
}

export function drawParticles(ctx, system) {
  for (const particle of system.particles) {
    const progress = particle.life / particle.maxLife;
    const alpha = particle.fade === 'in' ? progress : 1 - progress;
    ctx.save();
    ctx.globalAlpha = alpha * 0.72;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
