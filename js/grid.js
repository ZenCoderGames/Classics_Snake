import { GRID, WALL_PX } from './config.js';

export function inBounds(x, y) {
  return x >= 0 && x < GRID.COLS && y >= 0 && y < GRID.ROWS;
}

export function boardToCanvas(col, row) {
  return {
    x: WALL_PX + col * GRID.CELL_PX,
    y: WALL_PX + row * GRID.CELL_PX,
  };
}

export function getTotalCells() {
  return GRID.COLS * GRID.ROWS;
}

export function getFreeCells(occupiedSet) {
  const free = [];
  for (let y = 0; y < GRID.ROWS; y += 1) {
    for (let x = 0; x < GRID.COLS; x += 1) {
      const key = `${x},${y}`;
      if (!occupiedSet.has(key)) {
        free.push({ x, y });
      }
    }
  }
  return free;
}

export function pickRandomCell(cells) {
  if (cells.length === 0) return null;
  return cells[Math.floor(Math.random() * cells.length)];
}
