export const GRID = {
  COLS: 15,
  ROWS: 15,
  CELL_PX: 32,
};

export const WALL_PX = GRID.CELL_PX;

export const CANVAS_WIDTH = GRID.COLS * GRID.CELL_PX + WALL_PX * 2;
export const CANVAS_HEIGHT = GRID.ROWS * GRID.CELL_PX + WALL_PX * 2;

export const SNAKE = {
  START_LENGTH: 3,
  MOVE_INTERVAL_MS: 300,
  INITIAL_DIRECTION: { x: 1, y: 0 },
  INPUT_QUEUE_SIZE: 2,
};

export const FOOD = {
  START_DELAY_MS: 2000,
  LIFETIME_MS: 8000,
  POINTS: 1,
};

export const SPECIAL_FOOD = {
  CADENCE_MS: 15000,
  LIFETIME_MS: 4000,
  POINTS: 5,
};

export const SNAKE_RENDER = {
  /** Fraction of cell width (cross-section, perpendicular to movement) the body fills (0–1). */
  CELL_FILL_PERCENT: 0.5,
  BODY_FILL: '#5b6ee1',
  BODY_OUTLINE: '#000000',
  END_INSET_RATIO: 0.2,
  OUTLINE_EXTRA: 2,
};

export const POLISH = {
  SPAWN_PARTICLE_MS: 280,
  SPAWN_PARTICLE_COUNT: 8,
  SPAWN_FLASH_MS: 200,
  SPAWN_FLASH_INTERVAL_MS: 50,
  EXPIRE_PARTICLE_MS: 320,
  EXPIRE_PARTICLE_COUNT: 10,
  EXPIRE_FLASH_MS: 220,
  EXPIRE_FLASH_INTERVAL_MS: 55,
  EAT_FREEZE_MS: 120,
  COLLECT_PARTICLE_COUNT: 10,
  COLLECT_FLASH_MS: 140,
  COLLECT_FLASH_INTERVAL_MS: 35,
  COLLECT_SHAKE_MS: 180,
  COLLECT_SHAKE_PX: 2.5,
  EXTEND_FLASH_MS: 180,
  EXTEND_FLASH_INTERVAL_MS: 45,
  DEATH_FREEZE_MS: 140,
  DEATH_FLASH_COUNT: 3,
  DEATH_FLASH_INTERVAL_MS: 110,
};

export const AUDIO = {
  MUSIC_PATH: 'audio/music.mp3',
  MUSIC_VOLUME: 0.15,
};

export const DEBUG = {
  showMobileControls: false,
};

export const ART_PATHS = {
  wall: 'art/Wall.png',
  emptyCell: 'art/EmptyCell.png',
  snakeHead: 'art/Snake_Head.png',
  snakeBody: 'art/Snake_Body.png',
  snakeTail: 'art/Snake_Tail.png',
  food: 'art/Food.png',
  specialFood: 'art/SpecialFood.png',
};
