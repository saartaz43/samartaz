import {
  CHASER_IMAGE_POOL,
  NON_FACE_PUZZLE_IMAGES,
  SPECIAL_MONSTER_COLLECTIBLES,
} from '../assets/GameAssets.ts';
import type {
  GridCoord,
  LevelId,
  LevelPuzzleData,
  PuzzleClueImage,
  PuzzleCluePlacement,
  PuzzleKind,
  PuzzleSymbolId,
  SpecialMonsterCollectible,
} from '../types.ts';
import { LEVEL_CONFIGS, TOTAL_LEVELS as CONFIG_TOTAL_LEVELS } from './LevelConfigs.ts';

export const COLLECTIBLES_PER_LEVEL = 20;
export const TOTAL_LEVELS = CONFIG_TOTAL_LEVELS;
export const TOTAL_COLLECTIBLES_ALL_LEVELS = COLLECTIBLES_PER_LEVEL * TOTAL_LEVELS;
export const REDBULLS_PER_LEVEL = 2;
export const BANDAGES_PER_LEVEL = 5;

export interface FurniturePlacement {
  type:
    | 'desk'
    | 'cabinet'
    | 'crates'
    | 'wetfloor'
    | 'pillar'
    | 'cooler'
    | 'puddle'
    | 'papers'
    | 'vent'
    | 'barrel'
    | 'generator'
    | 'officeChair'
    | 'valve'
    | 'computer'
    | 'locker'
    | 'rubble'
    | 'signpost'
    | 'buoy'
    | 'hospitalBed'
    | 'medCart'
    | 'monitorStand'
    | 'mineArch'
    | 'mineCart'
    | 'monolith'
    | 'voidCrystal';
  gx: number;
  gz: number;
  offsetX: number;
  offsetZ: number;
  rotationY: number;
  hasCollider: boolean;
  halfW: number;
  halfD: number;
}

export type PosterSizeTier = 'small' | 'medium' | 'large' | 'giant';
export type PosterCondition = 'clean' | 'aged' | 'torn' | 'stained' | 'wet' | 'dusty';

export interface WallPaintingPlacement {
  wx: number;
  wz: number;
  nx: number;
  nz: number;
  floorX: number;
  floorZ: number;
  imageUrl: string;
  variant: 'frame' | 'poster' | 'torn';
  sizeTier: PosterSizeTier;
  condition: PosterCondition;
  lateralOffset: number;
  tilt: number;
  heightOffset: number;
  isPillarMount?: boolean;
  pillarWorldX?: number;
  pillarWorldZ?: number;
}

export interface WallMarkingPlacement {
  wx: number;
  wz: number;
  nx: number;
  nz: number;
  kind: 'scratches' | 'eye' | 'arrows' | 'stain';
  heightOffset: number;
}

export interface WallSconcePlacement {
  wx: number;
  wz: number;
  nx: number;
  nz: number;
  floorX: number;
  floorZ: number;
}

export interface SpecialCollectiblePlacement {
  item: SpecialMonsterCollectible;
  gx: number;
  gz: number;
}

export interface MazeData {
  levelId: LevelId;
  seed: number;
  width: number;
  height: number;
  cellSize: number;
  wallHeight: number;
  /** 1 = solid wall, 0 = walkable floor */
  grid: number[][];
  /** Optional water depth per cell for Level 5: 0 = dry/ledge, 1 = shallow, 2 = deep */
  waterDepthGrid?: number[][];
  /** True for ruined indoor roofed cells in Level 6 Desert */
  roofedCells?: Set<string>;
  playerSpawn: GridCoord;
  exitDoor: GridCoord;
  puzzles: LevelPuzzleData[];
  collectibleCells: GridCoord[];
  specialCollectibles: SpecialCollectiblePlacement[];
  waterCupCells: GridCoord[];
  almondCupCells: GridCoord[];
  redBullCells: GridCoord[];
  bandageCells: GridCoord[];
  monsterSpawns: GridCoord[];
  lightCells: GridCoord[];
  deadLightCells: GridCoord[];
  wallSconces: WallSconcePlacement[];
  darkCells: Set<string>;
  pipeCells: GridCoord[];
  cableCells: GridCoord[];
  steamCells: GridCoord[];
  dripCells: GridCoord[];
  furniture: FurniturePlacement[];
  wallPaintings: WallPaintingPlacement[];
  wallMarkings: WallMarkingPlacement[];
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellToWorld(gx: number, gz: number, cellSize: number): { x: number; z: number } {
  return {
    x: (gx + 0.5) * cellSize,
    z: (gz + 0.5) * cellSize,
  };
}

export function worldToCell(
  x: number,
  z: number,
  cellSize: number,
  width?: number,
  height?: number
): GridCoord {
  let gx = Math.floor(x / cellSize);
  let gz = Math.floor(z / cellSize);
  if (typeof width === 'number') gx = Math.max(0, Math.min(width - 1, gx));
  if (typeof height === 'number') gz = Math.max(0, Math.min(height - 1, gz));
  return { gx, gz };
}

function carveRoom(
  grid: number[][],
  darkCells: Set<string>,
  x0: number,
  z0: number,
  w: number,
  h: number,
  dark: boolean
): void {
  const height = grid.length;
  const width = grid[0].length;
  for (let z = z0; z < z0 + h; z++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x > 0 && x < width - 1 && z > 0 && z < height - 1) {
        grid[z][x] = 0;
        if (dark) darkCells.add(`${x},${z}`);
      }
    }
  }
}

function carveLine(grid: number[][], x0: number, z0: number, x1: number, z1: number): void {
  const height = grid.length;
  const width = grid[0].length;
  const minX = Math.max(1, Math.min(x0, x1));
  const maxX = Math.min(width - 2, Math.max(x0, x1));
  const minZ = Math.max(1, Math.min(z0, z1));
  const maxZ = Math.min(height - 2, Math.max(z0, z1));
  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      grid[z][x] = 0;
    }
  }
}

function carveRecursiveMaze(grid: number[][], braidChance: number, rand: () => number): void {
  const height = grid.length;
  const width = grid[0].length;
  const visited = Array.from({ length: height }, () => Array(width).fill(false));
  const stack: GridCoord[] = [{ gx: 1, gz: 1 }];
  grid[1][1] = 0;
  visited[1][1] = true;

  const dirs = [
    { dx: 2, dz: 0 },
    { dx: -2, dz: 0 },
    { dx: 0, dz: 2 },
    { dx: 0, dz: -2 },
  ];

  const shuffleDirs = () => {
    const copy = [...dirs];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const shuffled = shuffleDirs();
    let carved = false;

    for (const d of shuffled) {
      const nx = cur.gx + d.dx;
      const nz = cur.gz + d.dz;
      if (nx > 0 && nx < width - 1 && nz > 0 && nz < height - 1 && !visited[nz][nx]) {
        grid[cur.gz + d.dz / 2][cur.gx + d.dx / 2] = 0;
        grid[nz][nx] = 0;
        visited[nz][nx] = true;
        stack.push({ gx: nx, gz: nz });
        carved = true;
        break;
      }
    }

    if (!carved) stack.pop();
  }

  for (let z = 1; z < height - 1; z += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      if (grid[z][x] !== 0) continue;
      const wallNeighbors: GridCoord[] = [];
      let openNeighbors = 0;
      const card = [
        { dx: 1, dz: 0 },
        { dx: -1, dz: 0 },
        { dx: 0, dz: 1 },
        { dx: 0, dz: -1 },
      ];
      for (const c of card) {
        const nx = x + c.dx;
        const nz = z + c.dz;
        if (nx > 0 && nx < width - 1 && nz > 0 && nz < height - 1) {
          if (grid[nz][nx] === 0) openNeighbors++;
          else wallNeighbors.push({ gx: nx, gz: nz });
        }
      }
      if (openNeighbors === 1 && wallNeighbors.length > 0 && rand() < braidChance) {
        const pick = wallNeighbors[Math.floor(rand() * wallNeighbors.length)];
        grid[pick.gz][pick.gx] = 0;
      }
    }
  }
}

const LEVEL_PUZZLE_COMBOS: Record<LevelId, [PuzzleKind, PuzzleKind, PuzzleKind]> = {
  0: ['sequence', 'match', 'tally'],
  1: ['match', 'cipher', 'sequence'],
  2: ['tally', 'oddOne', 'sequence'],
  3: ['cipher', 'match', 'tally'],
  4: ['oddOne', 'sequence', 'cipher'],
  5: ['match', 'tally', 'oddOne'],
  6: ['sequence', 'cipher', 'match'],
  7: ['oddOne', 'cipher', 'tally'],
  8: ['tally', 'sequence', 'oddOne'],
  9: ['cipher', 'oddOne', 'match'],
};

const CIPHER_CODES_BY_LEVEL: Record<LevelId, string[]> = {
  0: ['7', '3', '9', '4'],
  1: ['5', '8', '2', '6'],
  2: ['4', '9', '1', '7'],
  3: ['8', '2', '6', '3'],
  4: ['3', '7', '5', '9'],
  5: ['6', '1', '8', '2'],
  6: ['9', '4', '7', '5'],
  7: ['2', '6', '4', '8'],
  8: ['1', '9', '3', '7'],
  9: ['9', '6', '8', '1'],
};

/**
 * Generates genuinely distinct large level architectures across all 10 maps (Levels 0-9),
 * placing 20 reachable collectibles, 3 far-apart puzzles (30 total across 10 levels),
 * 5 Bandages, optional Special Monster Collectibles, Almond Cups, Red Bulls, and 5 monster spawns.
 * Accepts an optional deterministic seed so multiplayer rooms sync identical geometry cleanly.
 */
export function generateLevelMaze(
  levelId: LevelId,
  collectedSpecialIds: string[] = [],
  seed?: number
): MazeData {
  const effectiveSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.floor(seed)
      : Math.floor(Math.random() * 0x7fffffff);
  const rand = mulberry32(effectiveSeed + levelId * 7919);

  const cfg = LEVEL_CONFIGS[levelId];
  const { width, height, cellSize, wallHeight } = cfg;

  const grid: number[][] = Array.from({ length: height }, () => Array(width).fill(1));
  const darkCells = new Set<string>();
  const roofedCells = new Set<string>();
  const furniture: FurniturePlacement[] = [];
  const roomCenters: GridCoord[] = [];
  let waterDepthGrid: number[][] | undefined;

  const mid = Math.floor(width / 2);

  if (levelId === 0) {
    // LEVEL 0: THE LOBBY (29x29) - Expansive interconnected yellow halls & dark alcoves
    carveRecursiveMaze(grid, 0.64, rand);
    carveLine(grid, 2, mid, width - 3, mid);
    carveLine(grid, mid, 2, mid, height - 3);
    carveLine(grid, 5, 5, width - 6, 5);
    carveLine(grid, 5, height - 6, width - 6, height - 6);
    const rooms = [
      { x0: 3, z0: 3, w: 4, h: 4, dark: false },
      { x0: width - 8, z0: 3, w: 4, h: 4, dark: true },
      { x0: mid - 2, z0: mid - 2, w: 5, h: 5, dark: false },
      { x0: 3, z0: height - 8, w: 4, h: 4, dark: true },
      { x0: width - 8, z0: height - 8, w: 4, h: 4, dark: false },
      { x0: mid - 2, z0: 3, w: 4, h: 3, dark: true },
      { x0: 3, z0: mid - 2, w: 3, h: 4, dark: true },
    ];
    for (const r of rooms) {
      carveRoom(grid, darkCells, r.x0, r.z0, r.w, r.h, r.dark);
      roomCenters.push({ gx: r.x0 + 1, gz: r.z0 + 1 });
    }
  } else if (levelId === 1) {
    // LEVEL 1: HABITABLE ZONE (31x31) - Large concrete warehouse bays & loading corridors
    carveRecursiveMaze(grid, 0.6, rand);
    carveLine(grid, 2, mid, width - 3, mid);
    carveLine(grid, mid, 2, mid, height - 3);
    const warehouseBays = [
      { x0: 3, z0: 3, w: 5, h: 5, dark: false },
      { x0: width - 9, z0: 3, w: 6, h: 5, dark: true },
      { x0: 3, z0: height - 9, w: 6, h: 5, dark: true },
      { x0: width - 9, z0: height - 9, w: 6, h: 6, dark: false },
      { x0: mid - 2, z0: mid - 2, w: 5, h: 5, dark: true },
    ];
    for (const b of warehouseBays) {
      carveRoom(grid, darkCells, b.x0, b.z0, b.w, b.h, b.dark);
      roomCenters.push({ gx: b.x0 + Math.floor(b.w / 2), gz: b.z0 + Math.floor(b.h / 2) });
      furniture.push(
        {
          type: 'pillar',
          gx: b.x0 + 1,
          gz: b.z0 + 1,
          offsetX: 0,
          offsetZ: 0,
          rotationY: 0,
          hasCollider: true,
          halfW: 0.46,
          halfD: 0.46,
        },
        {
          type: 'pillar',
          gx: b.x0 + b.w - 2,
          gz: b.z0 + b.h - 2,
          offsetX: 0,
          offsetZ: 0,
          rotationY: 0,
          hasCollider: true,
          halfW: 0.46,
          halfD: 0.46,
        }
      );
    }
  } else if (levelId === 2) {
    // LEVEL 2: PIPE DREAMS (29x29) - Dense maintenance tunnel network & valve chambers
    carveRecursiveMaze(grid, 0.58, rand);
    carveLine(grid, 2, 7, width - 3, 7);
    carveLine(grid, 7, 2, 7, height - 3);
    carveLine(grid, width - 8, 2, width - 8, height - 3);
    carveLine(grid, 2, height - 8, width - 3, height - 8);
    carveLine(grid, 2, mid, width - 3, mid);
    const valveChambers = [
      { x0: 5, z0: 5, w: 4, h: 4, dark: true },
      { x0: width - 9, z0: height - 9, w: 4, h: 4, dark: true },
      { x0: width - 9, z0: 5, w: 4, h: 4, dark: false },
      { x0: 5, z0: height - 9, w: 4, h: 4, dark: false },
      { x0: mid - 2, z0: mid - 2, w: 5, h: 5, dark: true },
    ];
    for (const vc of valveChambers) {
      carveRoom(grid, darkCells, vc.x0, vc.z0, vc.w, vc.h, vc.dark);
      roomCenters.push({ gx: vc.x0 + 1, gz: vc.z0 + 1 });
    }
  } else if (levelId === 3) {
    // LEVEL 3: ELECTRICAL STATION (31x31) - Turbine halls + perimeter loops + generator rooms
    carveRecursiveMaze(grid, 0.55, rand);
    carveLine(grid, 1, 1, width - 2, 1);
    carveLine(grid, 1, height - 2, width - 2, height - 2);
    carveLine(grid, 1, 1, 1, height - 2);
    carveLine(grid, width - 2, 1, width - 2, height - 2);
    carveLine(grid, 1, mid, width - 2, mid);
    carveLine(grid, mid, 1, mid, height - 2);

    const genRooms = [
      { x0: 4, z0: 4, w: 5, h: 5, dark: true },
      { x0: width - 9, z0: 4, w: 5, h: 5, dark: false },
      { x0: 4, z0: height - 9, w: 5, h: 5, dark: false },
      { x0: width - 9, z0: height - 9, w: 5, h: 5, dark: true },
      { x0: mid - 2, z0: mid - 2, w: 5, h: 5, dark: true },
    ];
    for (const gr of genRooms) {
      carveRoom(grid, darkCells, gr.x0, gr.z0, gr.w, gr.h, gr.dark);
      const cx = gr.x0 + 2;
      const cz = gr.z0 + 2;
      carveLine(grid, cx, gr.z0 - 1, cx, gr.z0 + gr.h);
      carveLine(grid, gr.x0 - 1, cz, gr.x0 + gr.w, cz);
      roomCenters.push({ gx: cx, gz: cz });
      furniture.push({
        type: 'generator',
        gx: cx,
        gz: cz,
        offsetX: 0,
        offsetZ: 0,
        rotationY: 0,
        hasCollider: true,
        halfW: 1.05,
        halfD: 0.72,
      });
    }
  } else if (levelId === 4) {
    // LEVEL 4: ABANDONED OFFICE (31x31) - Expansive cubicles, executive suites & conference ring
    carveRecursiveMaze(grid, 0.62, rand);
    carveLine(grid, 2, 2, width - 3, 2);
    carveLine(grid, 2, height - 3, width - 3, height - 3);
    carveLine(grid, 2, 2, 2, height - 3);
    carveLine(grid, width - 3, 2, width - 3, height - 3);
    carveLine(grid, 2, mid, width - 3, mid);
    carveLine(grid, mid, 2, mid, height - 3);
    carveLine(grid, 1, 1, 2, 2);
    grid[1][2] = 0;

    carveRoom(grid, darkCells, mid - 3, mid - 3, 7, 7, false);
    roomCenters.push({ gx: mid, gz: mid });

    const suites = [
      { x0: 4, z0: 4, w: 5, h: 5, dark: true },
      { x0: width - 9, z0: 4, w: 5, h: 5, dark: false },
      { x0: 4, z0: height - 9, w: 5, h: 5, dark: false },
      { x0: width - 9, z0: height - 9, w: 5, h: 5, dark: true },
      { x0: mid - 2, z0: 4, w: 5, h: 4, dark: true },
      { x0: mid - 2, z0: height - 8, w: 5, h: 4, dark: false },
    ];
    for (const s of suites) {
      carveRoom(grid, darkCells, s.x0, s.z0, s.w, s.h, s.dark);
      const cx = s.x0 + 2;
      const cz = s.z0 + 2;
      grid[s.z0 - 1][cx] = 0;
      grid[s.z0 + s.h][cx] = 0;
      grid[cz][s.x0 - 1] = 0;
      grid[cz][s.x0 + s.w] = 0;
      roomCenters.push({ gx: cx, gz: cz });
    }
  } else if (levelId === 5) {
    // LEVEL 5: WATER WORLD (31x31) - Large flooded chambers, piers & deep basins
    carveRecursiveMaze(grid, 0.62, rand);
    carveLine(grid, 1, mid, width - 2, mid);
    carveLine(grid, mid, 1, mid, height - 2);
    carveLine(grid, 3, 6, width - 4, 6);
    carveLine(grid, 3, height - 7, width - 4, height - 7);

    const basins = [
      { x0: 3, z0: 3, w: 6, h: 5, dark: false },
      { x0: width - 9, z0: 3, w: 6, h: 5, dark: true },
      { x0: 3, z0: height - 9, w: 6, h: 6, dark: true },
      { x0: width - 9, z0: height - 9, w: 6, h: 6, dark: false },
      { x0: mid - 3, z0: mid - 3, w: 7, h: 7, dark: false },
    ];
    for (const b of basins) {
      carveRoom(grid, darkCells, b.x0, b.z0, b.w, b.h, b.dark);
      roomCenters.push({
        gx: b.x0 + Math.floor(b.w / 2),
        gz: b.z0 + Math.floor(b.h / 2),
      });
      furniture.push({
        type: 'pillar',
        gx: b.x0 + 1,
        gz: b.z0 + 1,
        offsetX: 0,
        offsetZ: 0,
        rotationY: 0,
        hasCollider: true,
        halfW: 0.44,
        halfD: 0.44,
      });
    }

    waterDepthGrid = Array.from({ length: height }, () => Array(width).fill(1));
    for (let z = 0; z < height; z++) {
      for (let x = 0; x < width; x++) {
        if (grid[z][x] === 1) {
          waterDepthGrid[z][x] = 0;
          continue;
        }
        if (x <= 3 && z <= 3) {
          waterDepthGrid[z][x] = x === 1 && z === 1 ? 0 : 1;
          continue;
        }
        const inCentral = x >= mid - 3 && x <= mid + 3 && z >= mid - 3 && z <= mid + 3;
        const inBasin =
          (x >= 4 && x <= 7 && z >= 4 && z <= 6) ||
          (x >= width - 8 && x <= width - 5 && z >= 4 && z <= 6) ||
          (x >= 4 && x <= 7 && z >= height - 8 && z <= height - 4) ||
          (x >= width - 8 && x <= width - 5 && z >= height - 8 && z <= height - 4);
        if (inCentral || inBasin) {
          waterDepthGrid[z][x] = 2;
        } else if ((x + z) % 5 === 0) {
          waterDepthGrid[z][x] = 0;
        } else {
          waterDepthGrid[z][x] = 1;
        }
      }
    }
  } else if (levelId === 6) {
    // LEVEL 6: DESERT (33x33) - Expansive open dunes & 7 ruined outposts
    for (let z = 1; z < height - 1; z++) {
      for (let x = 1; x < width - 1; x++) {
        grid[z][x] = 0;
      }
    }

    const ruins = [
      { x0: 3, z0: 3, w: 6, h: 6, doorSide: 'south', dark: true },
      { x0: width - 9, z0: 3, w: 6, h: 6, doorSide: 'west', dark: false },
      { x0: mid - 4, z0: mid - 4, w: 9, h: 9, doorSide: 'all', dark: true },
      { x0: 3, z0: height - 9, w: 6, h: 6, doorSide: 'north', dark: false },
      { x0: width - 9, z0: height - 9, w: 6, h: 6, doorSide: 'west', dark: true },
      { x0: mid - 2, z0: 3, w: 5, h: 5, doorSide: 'south', dark: false },
      { x0: mid - 2, z0: height - 8, w: 5, h: 5, doorSide: 'north', dark: true },
    ];

    for (const r of ruins) {
      for (let x = r.x0; x < r.x0 + r.w; x++) {
        grid[r.z0][x] = 1;
        grid[r.z0 + r.h - 1][x] = 1;
      }
      for (let z = r.z0; z < r.z0 + r.h; z++) {
        grid[z][r.x0] = 1;
        grid[z][r.x0 + r.w - 1] = 1;
      }

      const midX = r.x0 + Math.floor(r.w / 2);
      const midZ = r.z0 + Math.floor(r.h / 2);
      grid[r.z0][midX] = 0;
      grid[r.z0 + r.h - 1][midX] = 0;
      grid[midZ][r.x0] = 0;
      grid[midZ][r.x0 + r.w - 1] = 0;
      if (r.doorSide === 'all') {
        grid[r.z0][midX - 1] = 0;
        grid[r.z0 + r.h - 1][midX + 1] = 0;
      }
      if (r.w >= 9) {
        grid[r.z0 + 2][r.x0 + 2] = 1;
        grid[r.z0 + 6][r.x0 + 6] = 1;
      }

      for (let z = r.z0 + 1; z < r.z0 + r.h - 1; z++) {
        for (let x = r.x0 + 1; x < r.x0 + r.w - 1; x++) {
          if (grid[z][x] === 0) {
            roofedCells.add(`${x},${z}`);
            if (r.dark) darkCells.add(`${x},${z}`);
          }
        }
      }
      roomCenters.push({ gx: midX, gz: midZ });
    }

    const ruinWalls = [
      [11, 5], [12, 11], [5, 16], [width - 6, 16],
      [16, 10], [16, height - 11], [9, height - 11], [23, 11],
    ];
    for (const [wx, wz] of ruinWalls) {
      if (wx > 1 && wx < width - 2 && wz > 1 && wz < height - 2) {
        grid[wz][wx] = 1;
      }
    }
  } else if (levelId === 7) {
    // LEVEL 7: THE HOSPITAL (31x31) - Clinical spine + 6 patient wards + central surgery bay
    carveRecursiveMaze(grid, 0.56, rand);
    carveLine(grid, 2, mid, width - 3, mid);
    carveLine(grid, mid, 2, mid, height - 3);
    carveLine(grid, 4, 2, 4, height - 3);
    carveLine(grid, width - 5, 2, width - 5, height - 3);

    const wards = [
      { x0: 6, z0: 3, w: 6, h: 5, dark: false },
      { x0: width - 12, z0: 3, w: 6, h: 5, dark: true },
      { x0: 6, z0: height - 8, w: 6, h: 5, dark: true },
      { x0: width - 12, z0: height - 8, w: 6, h: 5, dark: false },
      { x0: mid - 3, z0: mid - 3, w: 7, h: 7, dark: true },
      { x0: 6, z0: mid - 2, w: 4, h: 5, dark: false },
    ];
    for (const w of wards) {
      carveRoom(grid, darkCells, w.x0, w.z0, w.w, w.h, w.dark);
      const cx = w.x0 + Math.floor(w.w / 2);
      const cz = w.z0 + Math.floor(w.h / 2);
      roomCenters.push({ gx: cx, gz: cz });
      // Add hospital beds and surgical monitors inside ward rooms
      furniture.push({
        type: 'hospitalBed',
        gx: w.x0 + 1,
        gz: w.z0 + 1,
        offsetX: 0,
        offsetZ: 0,
        rotationY: 0,
        hasCollider: true,
        halfW: 0.85,
        halfD: 0.45,
      });
      if (w.w >= 6) {
        furniture.push({
          type: 'monitorStand',
          gx: w.x0 + w.w - 2,
          gz: w.z0 + 1,
          offsetX: 0,
          offsetZ: 0,
          rotationY: Math.PI / 2,
          hasCollider: true,
          halfW: 0.35,
          halfD: 0.35,
        });
      }
    }
  } else if (levelId === 8) {
    // LEVEL 8: THE UNDERGROUND (33x33) - Deep excavated caverns, haulage tunnels & timbered shafts
    carveRecursiveMaze(grid, 0.64, rand);
    carveLine(grid, 2, mid, width - 3, mid);
    carveLine(grid, mid, 2, mid, height - 3);
    carveLine(grid, 6, 6, width - 7, 6);
    carveLine(grid, 6, height - 7, width - 7, height - 7);

    const caverns = [
      { x0: 4, z0: 4, w: 6, h: 6, dark: true },
      { x0: width - 10, z0: 4, w: 6, h: 6, dark: true },
      { x0: 4, z0: height - 10, w: 6, h: 6, dark: true },
      { x0: width - 10, z0: height - 10, w: 6, h: 6, dark: false },
      { x0: mid - 4, z0: mid - 4, w: 9, h: 9, dark: true },
    ];
    for (const c of caverns) {
      carveRoom(grid, darkCells, c.x0, c.z0, c.w, c.h, c.dark);
      roomCenters.push({ gx: c.x0 + Math.floor(c.w / 2), gz: c.z0 + Math.floor(c.h / 2) });
    }
  } else {
    // LEVEL 9: THE FINAL ZONE (33x33) - Crimson obsidian ring, sanctum chambers & void galleries
    carveRecursiveMaze(grid, 0.66, rand);
    // Outer sanctum ring
    carveLine(grid, 3, 3, width - 4, 3);
    carveLine(grid, 3, height - 4, width - 4, height - 4);
    carveLine(grid, 3, 3, 3, height - 4);
    carveLine(grid, width - 4, 3, width - 4, height - 4);
    // Inner cross & sanctum
    carveLine(grid, 2, mid, width - 3, mid);
    carveLine(grid, mid, 2, mid, height - 3);

    const sanctums = [
      { x0: mid - 4, z0: mid - 4, w: 9, h: 9, dark: true },
      { x0: 5, z0: 5, w: 5, h: 5, dark: false },
      { x0: width - 10, z0: 5, w: 5, h: 5, dark: true },
      { x0: 5, z0: height - 10, w: 5, h: 5, dark: true },
      { x0: width - 10, z0: height - 10, w: 5, h: 5, dark: false },
    ];
    for (const s of sanctums) {
      carveRoom(grid, darkCells, s.x0, s.z0, s.w, s.h, s.dark);
      const cx = s.x0 + Math.floor(s.w / 2);
      const cz = s.z0 + Math.floor(s.h / 2);
      roomCenters.push({ gx: cx, gz: cz });
      furniture.push({
        type: 'monolith',
        gx: cx,
        gz: cz,
        offsetX: 0,
        offsetZ: 0,
        rotationY: 0,
        hasCollider: true,
        halfW: 0.45,
        halfD: 0.45,
      });
    }
  }

  const playerSpawn: GridCoord = { gx: 1, gz: 1 };
  grid[1][1] = 0;
  if (grid[1][2] === 1 && grid[2][1] === 1) {
    grid[1][2] = 0;
    grid[2][2] = 0;
  }

  const distMap = computeDistanceMap(grid, width, height, playerSpawn);
  const reachableCells: { gx: number; gz: number; dist: number }[] = [];
  for (let z = 1; z < height - 1; z++) {
    for (let x = 1; x < width - 1; x++) {
      if (grid[z][x] === 0 && distMap[z][x] >= 0) {
        reachableCells.push({ gx: x, gz: z, dist: distMap[z][x] });
      }
    }
  }

  const usedKey = new Set<string>([`${playerSpawn.gx},${playerSpawn.gz}`]);
  for (const f of furniture) {
    if (f.hasCollider) usedKey.add(`${f.gx},${f.gz}`);
  }

  const countOpenNeighbors = (gx: number, gz: number): number => {
    let open = 0;
    if (grid[gz]?.[gx + 1] === 0) open++;
    if (grid[gz]?.[gx - 1] === 0) open++;
    if (grid[gz + 1]?.[gx] === 0) open++;
    if (grid[gz - 1]?.[gx] === 0) open++;
    return open;
  };

  // Exit Door placement: distant reachable cell far from spawn
  const farCells = reachableCells
    .filter((c) => c.dist >= 10)
    .sort((a, b) => b.dist - a.dist);
  const exitCandidates = reachableCells
    .filter((c) => c.dist >= Math.floor(width * 0.6) && !usedKey.has(`${c.gx},${c.gz}`))
    .sort((a, b) => b.dist - a.dist);
  const exitPick = exitCandidates[0] ?? farCells[0] ?? reachableCells[reachableCells.length - 1];
  const exitDoor: GridCoord = { gx: exitPick.gx, gz: exitPick.gz };
  usedKey.add(`${exitDoor.gx},${exitDoor.gz}`);

  // 3 Puzzle Terminals per level placed in THREE DISTANT, WELL-SEPARATED SECTORS
  // Rotated sector anchors per levelId so puzzles never pile into one corner or sit behind exit
  const sectorTemplates: GridCoord[][] = [
    [
      { gx: Math.floor(width * 0.78), gz: Math.floor(height * 0.22) },
      { gx: Math.floor(width * 0.22), gz: Math.floor(height * 0.78) },
      { gx: Math.floor(width * 0.78), gz: Math.floor(height * 0.78) },
    ],
    [
      { gx: Math.floor(width * 0.5), gz: Math.floor(height * 0.22) },
      { gx: Math.floor(width * 0.2), gz: Math.floor(height * 0.74) },
      { gx: Math.floor(width * 0.8), gz: Math.floor(height * 0.7) },
    ],
    [
      { gx: Math.floor(width * 0.78), gz: Math.floor(height * 0.28) },
      { gx: Math.floor(width * 0.26), gz: Math.floor(height * 0.58) },
      { gx: Math.floor(width * 0.68), gz: Math.floor(height * 0.82) },
    ],
  ];
  const chosenSectorTemplate = sectorTemplates[levelId % sectorTemplates.length];
  const minPuzzleSeparation = Math.max(10, Math.floor(width * 0.4));

  const puzzleStations: GridCoord[] = [];
  const stationPool = reachableCells.filter(
    (c) =>
      c.dist >= 6 &&
      !usedKey.has(`${c.gx},${c.gz}`) &&
      Math.abs(c.gx - exitDoor.gx) + Math.abs(c.gz - exitDoor.gz) >= 6
  );

  for (const pt of chosenSectorTemplate) {
    let bestCell = stationPool[0] ?? { gx: 6, gz: 6, dist: 6 };
    let bestScore = Infinity;
    for (const c of stationPool) {
      if (usedKey.has(`${c.gx},${c.gz}`)) continue;
      if (
        puzzleStations.some(
          (ps) => Math.abs(ps.gx - c.gx) + Math.abs(ps.gz - c.gz) < minPuzzleSeparation
        )
      ) {
        continue;
      }
      const d = Math.hypot(c.gx - pt.gx, c.gz - pt.gz) + rand() * 1.8;
      if (d < bestScore) {
        bestScore = d;
        bestCell = c;
      }
    }
    // Relax slightly if a tight map geometry can't meet minPuzzleSeparation
    if (puzzleStations.some((ps) => ps.gx === bestCell.gx && ps.gz === bestCell.gz)) {
      for (const c of stationPool) {
        if (usedKey.has(`${c.gx},${c.gz}`)) continue;
        if (
          puzzleStations.some((ps) => Math.abs(ps.gx - c.gx) + Math.abs(ps.gz - c.gz) < 8)
        ) {
          continue;
        }
        bestCell = c;
        break;
      }
    }
    puzzleStations.push({ gx: bestCell.gx, gz: bestCell.gz });
    usedKey.add(`${bestCell.gx},${bestCell.gz}`);
  }

  // Place 20 regular red-headphone collectibles across corners, dark rooms, ruins & corridors
  const collectibleCells: GridCoord[] = [];
  const candidateCollectibles = reachableCells
    .filter((c) => c.dist >= 4 && !usedKey.has(`${c.gx},${c.gz}`))
    .map((c) => {
      const openN = countOpenNeighbors(c.gx, c.gz);
      const isCornerOrDeadEnd = openN <= 2 ? 5 : 0;
      const isDark = darkCells.has(`${c.gx},${c.gz}`) ? 4.5 : 0;
      const isRoofed = roofedCells.has(`${c.gx},${c.gz}`) ? 4.0 : 0;
      const isDeepWater = waterDepthGrid?.[c.gz]?.[c.gx] === 2 ? 3.5 : 0;
      const quadrant = (c.gx >= width / 2 ? 1 : 0) + (c.gz >= height / 2 ? 2 : 0);
      return {
        ...c,
        quadrant,
        score: c.dist * 0.4 + isCornerOrDeadEnd + isDark + isRoofed + isDeepWater + rand() * 10,
      };
    })
    .sort((a, b) => b.score - a.score);

  const quadrantCounts = [0, 0, 0, 0];
  for (const c of candidateCollectibles) {
    if (collectibleCells.length >= COLLECTIBLES_PER_LEVEL) break;
    if (quadrantCounts[c.quadrant] >= 5) continue;
    const tooClose = collectibleCells.some(
      (s) => Math.abs(s.gx - c.gx) + Math.abs(s.gz - c.gz) < 5
    );
    if (!tooClose) {
      collectibleCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
      quadrantCounts[c.quadrant]++;
    }
  }
  for (const c of candidateCollectibles) {
    if (collectibleCells.length >= COLLECTIBLES_PER_LEVEL) break;
    if (usedKey.has(`${c.gx},${c.gz}`)) continue;
    if (!collectibleCells.some((s) => Math.abs(s.gx - c.gx) + Math.abs(s.gz - c.gz) < 3)) {
      collectibleCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }
  for (const c of candidateCollectibles) {
    if (collectibleCells.length >= COLLECTIBLES_PER_LEVEL) break;
    if (!usedKey.has(`${c.gx},${c.gz}`)) {
      collectibleCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }

  // Place uncollected Special Monster Collectibles in distinct remote spots
  const collectedSet = new Set(collectedSpecialIds);
  const specialCollectibles: SpecialCollectiblePlacement[] = [];
  const matchingSpecials = SPECIAL_MONSTER_COLLECTIBLES.filter(
    (sp) => !collectedSet.has(sp.id) && sp.preferredLevels.includes(levelId)
  );
  if (levelId >= 7) {
    for (const sp of SPECIAL_MONSTER_COLLECTIBLES) {
      if (!collectedSet.has(sp.id) && !matchingSpecials.some((m) => m.id === sp.id)) {
        matchingSpecials.push(sp);
      }
    }
  }

  const specialCandidates = reachableCells
    .filter((c) => c.dist >= 8 && !usedKey.has(`${c.gx},${c.gz}`))
    .sort((a, b) => {
      const aScore =
        (darkCells.has(`${a.gx},${a.gz}`) ? 6 : 0) +
        (countOpenNeighbors(a.gx, a.gz) <= 2 ? 4 : 0) +
        rand() * 8;
      const bScore =
        (darkCells.has(`${b.gx},${b.gz}`) ? 6 : 0) +
        (countOpenNeighbors(b.gx, b.gz) <= 2 ? 4 : 0) +
        rand() * 8;
      return bScore - aScore;
    });

  for (const sp of matchingSpecials) {
    for (const c of specialCandidates) {
      if (usedKey.has(`${c.gx},${c.gz}`)) continue;
      if (
        specialCollectibles.some(
          (existing) => Math.abs(existing.gx - c.gx) + Math.abs(existing.gz - c.gz) < 10
        )
      ) {
        continue;
      }
      specialCollectibles.push({ item: sp, gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
      break;
    }
  }

  // 5 Monster spawns well separated from playerSpawn & each other
  const monsterPool = farCells.length >= 8 ? farCells : reachableCells.filter((c) => c.dist >= 6);
  const monsterSpawns: GridCoord[] = [];
  const monsterTargets = [
    { gx: width - 3, gz: 3 },
    { gx: 3, gz: height - 3 },
    { gx: width - 3, gz: height - 3 },
    { gx: mid, gz: Math.floor(height * 0.3) },
    { gx: Math.floor(width * 0.32), gz: mid },
  ];
  for (const target of monsterTargets) {
    let best = monsterPool[0] ?? { gx: width - 3, gz: height - 3, dist: 10 };
    let bestD = Infinity;
    for (const c of monsterPool) {
      if (monsterSpawns.some((m) => Math.abs(m.gx - c.gx) + Math.abs(m.gz - c.gz) < 6)) continue;
      const d = Math.hypot(c.gx - target.gx, c.gz - target.gz);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    monsterSpawns.push({ gx: best.gx, gz: best.gz });
  }

  // Extra dark dead-end pockets
  let extraDark = 0;
  for (const c of reachableCells) {
    if (extraDark >= 6) break;
    if (c.dist < 5 || darkCells.has(`${c.gx},${c.gz}`)) continue;
    if (countOpenNeighbors(c.gx, c.gz) === 1) {
      darkCells.add(`${c.gx},${c.gz}`);
      extraDark++;
    }
  }

  // Place 3 Almond Drink Cups (200% energy)
  const almondCupCells: GridCoord[] = [];
  const cupCandidates = reachableCells
    .filter((c) => c.dist >= 5 && !usedKey.has(`${c.gx},${c.gz}`))
    .sort(() => rand() - 0.5);
  for (const c of cupCandidates) {
    if (almondCupCells.length >= 3) break;
    if (!almondCupCells.some((w) => Math.abs(w.gx - c.gx) + Math.abs(w.gz - c.gz) < 8)) {
      almondCupCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }
  for (const c of cupCandidates) {
    if (almondCupCells.length >= 3) break;
    if (!usedKey.has(`${c.gx},${c.gz}`)) {
      almondCupCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }

  // Place 2 rare Red Bull cans (500% energy)
  const redBullCells: GridCoord[] = [];
  const redBullCandidates = reachableCells
    .filter((c) => c.dist >= 7 && !usedKey.has(`${c.gx},${c.gz}`))
    .sort((a, b) => b.dist * 0.35 + rand() * 14 - (a.dist * 0.35 + rand() * 14));
  for (const c of redBullCandidates) {
    if (redBullCells.length >= REDBULLS_PER_LEVEL) break;
    if (!redBullCells.some((rb) => Math.abs(rb.gx - c.gx) + Math.abs(rb.gz - c.gz) < 10)) {
      redBullCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }
  for (const c of redBullCandidates) {
    if (redBullCells.length >= REDBULLS_PER_LEVEL) break;
    if (!usedKey.has(`${c.gx},${c.gz}`)) {
      redBullCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }

  // Place 5 Bandages (ضمادة) per level for co-op revive & survival
  const bandageCells: GridCoord[] = [];
  const bandageCandidates = reachableCells
    .filter((c) => c.dist >= 4 && !usedKey.has(`${c.gx},${c.gz}`))
    .sort(() => rand() - 0.5);
  for (const c of bandageCandidates) {
    if (bandageCells.length >= BANDAGES_PER_LEVEL) break;
    if (!bandageCells.some((b) => Math.abs(b.gx - c.gx) + Math.abs(b.gz - c.gz) < 7)) {
      bandageCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }
  for (const c of bandageCandidates) {
    if (bandageCells.length >= BANDAGES_PER_LEVEL) break;
    if (!usedKey.has(`${c.gx},${c.gz}`)) {
      bandageCells.push({ gx: c.gx, gz: c.gz });
      usedKey.add(`${c.gx},${c.gz}`);
    }
  }

  // Ceiling light fixtures
  const lightCells: GridCoord[] = [];
  const deadLightCells: GridCoord[] = [];
  if (!cfg.isOutdoor) {
    for (let z = 1; z < height - 1; z++) {
      for (let x = 1; x < width - 1; x++) {
        if (
          grid[z][x] === 0 &&
          !darkCells.has(`${x},${z}`) &&
          (x + z) % 3 === 0 &&
          (x % 2 === 1 || z % 2 === 1)
        ) {
          if ((x * 7 + z * 13 + levelId * 5) % 5 === 0) {
            deadLightCells.push({ gx: x, gz: z });
          } else {
            lightCells.push({ gx: x, gz: z });
          }
        }
      }
    }
  } else {
    for (const key of roofedCells) {
      const [xs, zs] = key.split(',');
      const x = Number(xs);
      const z = Number(zs);
      if ((x + z) % 2 === 0 && !darkCells.has(key)) {
        lightCells.push({ gx: x, gz: z });
      }
    }
  }

  // Pipes, cables, steam vents, ceiling drips
  const pipeCells: GridCoord[] = [];
  const cableCells: GridCoord[] = [];
  const steamCells: GridCoord[] = [];
  const dripCells: GridCoord[] = [];

  for (const c of reachableCells) {
    if ((levelId === 2 || levelId === 5) && (c.gx + c.gz) % 2 === 0) {
      pipeCells.push({ gx: c.gx, gz: c.gz });
      if (levelId === 2 && rand() < 0.09 && steamCells.length < 22) {
        steamCells.push({ gx: c.gx, gz: c.gz });
      }
      if (levelId === 5 && rand() < 0.12 && dripCells.length < 24) {
        dripCells.push({ gx: c.gx, gz: c.gz });
      }
    } else if (levelId === 8 && (c.gx + c.gz) % 4 === 0 && rand() < 0.1 && steamCells.length < 18) {
      steamCells.push({ gx: c.gx, gz: c.gz });
    } else if (levelId === 3 && (c.gx === mid || c.gz === mid || (c.gx + c.gz) % 3 === 0)) {
      cableCells.push({ gx: c.gx, gz: c.gz });
    }
  }

  // Rich level-tailored props
  if (levelId === 0) {
    for (const rc of roomCenters) {
      if (!usedKey.has(`${rc.gx},${rc.gz}`)) {
        furniture.push({
          type: 'pillar',
          gx: rc.gx,
          gz: rc.gz,
          offsetX: 0,
          offsetZ: 0,
          rotationY: 0,
          hasCollider: true,
          halfW: 0.4,
          halfD: 0.4,
        });
      }
    }
  } else if (levelId === 8) {
    for (const c of reachableCells) {
      if ((c.gx === mid || c.gz === mid) && (c.gx + c.gz) % 4 === 0 && !usedKey.has(`${c.gx},${c.gz}`)) {
        furniture.push({
          type: 'mineArch',
          gx: c.gx,
          gz: c.gz,
          offsetX: 0,
          offsetZ: 0,
          rotationY: c.gx === mid ? 0 : Math.PI / 2,
          hasCollider: false,
          halfW: 0.4,
          halfD: 0.4,
        });
      }
    }
  }

  for (const c of reachableCells) {
    if (usedKey.has(`${c.gx},${c.gz}`) || c.dist <= 2) continue;

    const adjWalls: { dx: number; dz: number }[] = [];
    if (grid[c.gz][c.gx + 1] === 1) adjWalls.push({ dx: 1, dz: 0 });
    if (grid[c.gz][c.gx - 1] === 1) adjWalls.push({ dx: -1, dz: 0 });
    if (grid[c.gz + 1][c.gx] === 1) adjWalls.push({ dx: 0, dz: 1 });
    if (grid[c.gz - 1][c.gx] === 1) adjWalls.push({ dx: 0, dz: -1 });

    if (
      levelId === 4 &&
      c.gx >= mid - 3 &&
      c.gx <= mid + 3 &&
      c.gz >= mid - 3 &&
      c.gz <= mid + 3 &&
      c.gx % 2 === 0 &&
      c.gz % 2 === 0
    ) {
      furniture.push({
        type: rand() < 0.55 ? 'computer' : 'desk',
        gx: c.gx,
        gz: c.gz,
        offsetX: 0,
        offsetZ: 0,
        rotationY: (c.gx + c.gz) % 4 === 0 ? 0 : Math.PI,
        hasCollider: true,
        halfW: 0.65,
        halfD: 0.42,
      });
      furniture.push({
        type: 'officeChair',
        gx: c.gx,
        gz: c.gz,
        offsetX: 0,
        offsetZ: (c.gx + c.gz) % 4 === 0 ? 0.68 : -0.68,
        rotationY: (c.gx + c.gz) % 4 === 0 ? Math.PI : 0,
        hasCollider: false,
        halfW: 0.3,
        halfD: 0.3,
      });
      continue;
    }

    if (adjWalls.length >= 1 && rand() < (levelId === 6 ? 0.16 : 0.14)) {
      const w = adjWalls[0];
      const pushDist = cellSize * 0.28;
      let type: FurniturePlacement['type'] = 'crates';
      const r = rand();
      if (levelId === 0) {
        type = r < 0.28 ? 'wetfloor' : r < 0.58 ? 'desk' : r < 0.8 ? 'papers' : 'officeChair';
      } else if (levelId === 1) {
        type = r < 0.35 ? 'crates' : r < 0.65 ? 'barrel' : r < 0.85 ? 'locker' : 'puddle';
      } else if (levelId === 2) {
        type = r < 0.45 ? 'puddle' : r < 0.78 ? 'valve' : 'barrel';
      } else if (levelId === 3) {
        type = r < 0.4 ? 'cabinet' : r < 0.7 ? 'computer' : r < 0.88 ? 'locker' : 'barrel';
      } else if (levelId === 4) {
        type =
          r < 0.28
            ? 'computer'
            : r < 0.52
            ? 'cabinet'
            : r < 0.72
            ? 'locker'
            : r < 0.86
            ? 'cooler'
            : 'papers';
      } else if (levelId === 5) {
        type = r < 0.35 ? 'buoy' : r < 0.65 ? 'barrel' : r < 0.85 ? 'valve' : 'crates';
      } else if (levelId === 6) {
        type = r < 0.38 ? 'rubble' : r < 0.68 ? 'crates' : r < 0.88 ? 'barrel' : 'signpost';
      } else if (levelId === 7) {
        type = r < 0.38 ? 'medCart' : r < 0.66 ? 'monitorStand' : r < 0.86 ? 'locker' : 'wetfloor';
      } else if (levelId === 8) {
        type = r < 0.36 ? 'mineCart' : r < 0.68 ? 'rubble' : r < 0.88 ? 'crates' : 'barrel';
      } else {
        type = r < 0.48 ? 'voidCrystal' : r < 0.8 ? 'pillar' : 'rubble';
      }

      const noCollider =
        type === 'wetfloor' ||
        type === 'papers' ||
        type === 'puddle' ||
        type === 'valve' ||
        type === 'buoy';
      furniture.push({
        type,
        gx: c.gx,
        gz: c.gz,
        offsetX: type === 'papers' || type === 'puddle' ? 0 : w.dx * pushDist,
        offsetZ: type === 'papers' || type === 'puddle' ? 0 : w.dz * pushDist,
        rotationY: Math.atan2(-w.dx, -w.dz),
        hasCollider: !noCollider,
        halfW: type === 'rubble' ? 0.5 : 0.42,
        halfD: type === 'rubble' ? 0.5 : 0.42,
      });
    } else if (levelId === 6 && !roofedCells.has(`${c.gx},${c.gz}`) && rand() < 0.035) {
      furniture.push({
        type: rand() < 0.55 ? 'signpost' : 'rubble',
        gx: c.gx,
        gz: c.gz,
        offsetX: (rand() - 0.5) * 0.9,
        offsetZ: (rand() - 0.5) * 0.9,
        rotationY: rand() * Math.PI * 2,
        hasCollider: true,
        halfW: 0.36,
        halfD: 0.36,
      });
    } else if (levelId === 4 && rand() < 0.09) {
      furniture.push({
        type: 'papers',
        gx: c.gx,
        gz: c.gz,
        offsetX: (rand() - 0.5) * 0.8,
        offsetZ: (rand() - 0.5) * 0.8,
        rotationY: rand() * Math.PI,
        hasCollider: false,
        halfW: 0.3,
        halfD: 0.3,
      });
    }
  }

  // Wall faces for sconces, puzzles & posters
  const wallFaces: {
    wx: number;
    wz: number;
    nx: number;
    nz: number;
    floorX: number;
    floorZ: number;
    dist: number;
    isDark: boolean;
  }[] = [];
  const card = [
    { dx: 1, dz: 0 },
    { dx: -1, dz: 0 },
    { dx: 0, dz: 1 },
    { dx: 0, dz: -1 },
  ];
  for (const c of reachableCells) {
    if (c.dist < 2) continue;
    for (const d of card) {
      const wx = c.gx + d.dx;
      const wz = c.gz + d.dz;
      if (wx >= 0 && wx < width && wz >= 0 && wz < height && grid[wz][wx] === 1) {
        wallFaces.push({
          wx,
          wz,
          nx: -d.dx,
          nz: -d.dz,
          floorX: c.gx,
          floorZ: c.gz,
          dist: c.dist,
          isDark: darkCells.has(`${c.gx},${c.gz}`),
        });
      }
    }
  }

  // Corridor wall sconces
  const wallSconces: WallSconcePlacement[] = [];
  const sconceFaceKeys = new Set<string>();
  for (const face of wallFaces) {
    if (wallSconces.length >= 34) break;
    if ((face.wx * 3 + face.wz * 5) % 4 !== 0) continue;
    const key = `${face.wx},${face.wz},${face.nx},${face.nz}`;
    if (sconceFaceKeys.has(key)) continue;
    if (
      wallSconces.some(
        (ws) => Math.abs(ws.floorX - face.floorX) + Math.abs(ws.floorZ - face.floorZ) < 6
      )
    ) {
      continue;
    }
    sconceFaceKeys.add(key);
    wallSconces.push({
      wx: face.wx,
      wz: face.wz,
      nx: face.nx,
      nz: face.nz,
      floorX: face.floorX,
      floorZ: face.floorZ,
    });
  }

  const deskCells = new Set<string>();
  const generatorCells = new Set<string>();
  const pillarItems: FurniturePlacement[] = [];
  for (const f of furniture) {
    if (f.type === 'desk' || f.type === 'computer') deskCells.add(`${f.gx},${f.gz}`);
    if (f.type === 'generator') generatorCells.add(`${f.gx},${f.gz}`);
    if (f.type === 'pillar') pillarItems.push(f);
  }

  const pickConditionForLevel = (idx: number): PosterCondition => {
    if (levelId === 0 || levelId === 4) {
      return idx % 4 === 0 ? 'torn' : idx % 3 === 0 ? 'aged' : 'clean';
    }
    if (levelId === 2 || levelId === 5) {
      return idx % 3 === 0 ? 'wet' : idx % 2 === 0 ? 'torn' : 'stained';
    }
    if (levelId === 6 || levelId === 8) {
      return idx % 3 === 0 ? 'torn' : idx % 2 === 0 ? 'dusty' : 'aged';
    }
    return idx % 3 === 0 ? 'stained' : idx % 2 === 0 ? 'torn' : 'aged';
  };

  const pickVariantForLevel = (
    cond: PosterCondition,
    idx: number
  ): WallPaintingPlacement['variant'] => {
    if (cond === 'torn') return 'torn';
    if ((levelId === 4 || levelId === 7 || levelId === 9) && idx % 3 === 0) return 'frame';
    if (levelId === 0 && idx % 5 === 0) return 'frame';
    return idx % 3 === 0 ? 'torn' : 'poster';
  };

  const pickHeightForSize = (
    tier: PosterSizeTier,
    isRuinedWall: boolean,
    unusualChance: number
  ): number => {
    const safeCeil = isRuinedWall
      ? Math.min(wallHeight * 0.72, 2.55)
      : levelId === 2
      ? wallHeight - 0.5
      : wallHeight - 0.25;
    const minBottom = levelId === 5 ? 0.56 : 0.34;
    const estHalfH =
      tier === 'giant' ? 0.88 : tier === 'large' ? 0.62 : tier === 'medium' ? 0.41 : 0.24;

    const minC = minBottom + estHalfH;
    const maxC = Math.max(minC + 0.05, safeCeil - estHalfH - 0.08);
    if (rand() < unusualChance && maxC - minC > 0.25) {
      return rand() < 0.5 ? minC + rand() * 0.18 : maxC - rand() * 0.18;
    }
    return Math.min(maxC, Math.max(minC, 1.48 + (rand() - 0.5) * 0.32));
  };

  const sortedFaces = [...wallFaces]
    .filter((f) => {
      if (f.dist < 2) return false;
      const key = `${f.wx},${f.wz},${f.nx},${f.nz}`;
      return !sconceFaceKeys.has(key);
    })
    .sort((a, b) => {
      const aInRuin = roofedCells.has(`${a.floorX},${a.floorZ}`) ? 6 : 0;
      const bInRuin = roofedCells.has(`${b.floorX},${b.floorZ}`) ? 6 : 0;
      const aDesk = deskCells.has(`${a.floorX},${a.floorZ}`) ? 5 : 0;
      const bDesk = deskCells.has(`${b.floorX},${b.floorZ}`) ? 5 : 0;
      const aGen = generatorCells.has(`${a.floorX},${a.floorZ}`) ? 5 : 0;
      const bGen = generatorCells.has(`${b.floorX},${b.floorZ}`) ? 5 : 0;
      const aJunction = countOpenNeighbors(a.floorX, a.floorZ) >= 3 ? 2.5 : 0;
      const bJunction = countOpenNeighbors(b.floorX, b.floorZ) >= 3 ? 2.5 : 0;
      const sa = (a.isDark ? 2 : 0) + aInRuin + aDesk + aGen + aJunction + rand() * 6;
      const sb = (b.isDark ? 2 : 0) + bInRuin + bDesk + bGen + bJunction + rand() * 6;
      return sb - sa;
    });

  // Build 3 distinct spread-out image puzzles (30 total across 10 maps) using NON_FACE_PUZZLE_IMAGES
  const usedPosterFaceKeys = new Set<string>(sconceFaceKeys);
  const shuffleLocal = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const pickClueWallFace = (near: GridCoord): (typeof sortedFaces)[number] | null => {
    const ranked = [...sortedFaces]
      .filter((f) => {
        const key = `${f.wx},${f.wz},${f.nx},${f.nz}`;
        if (usedPosterFaceKeys.has(key)) return false;
        const isOuter =
          f.wx === 0 || f.wz === 0 || f.wx === width - 1 || f.wz === height - 1;
        if (levelId === 6 && !isOuter && (f.wx + f.wz) % 3 === 0) return false;
        return true;
      })
      .sort((a, b) => {
        const da = Math.abs(a.floorX - near.gx) + Math.abs(a.floorZ - near.gz);
        const db = Math.abs(b.floorX - near.gx) + Math.abs(b.floorZ - near.gz);
        const penA = da < 1 ? 8 : da > 8 ? da - 8 : 0;
        const penB = db < 1 ? 8 : db > 8 ? db - 8 : 0;
        return penA - penB || da - db;
      });
    const picked = ranked[0] ?? null;
    if (picked) {
      usedPosterFaceKeys.add(`${picked.wx},${picked.wz},${picked.nx},${picked.nz}`);
    }
    return picked;
  };

  const AR_NUMS = ['١', '٢', '٣', '٤'];
  const SYMBOL_DEFS: { id: PuzzleSymbolId; labelAr: string }[] = [
    { id: 'triangle', labelAr: 'مثلث' },
    { id: 'eye', labelAr: 'عين' },
    { id: 'crescent', labelAr: 'هلال' },
    { id: 'key', labelAr: 'مفتاح' },
  ];
  const PUZZLE_COLORS = ['#f59e0b', '#38bdf8', '#a855f7'];
  const combo = LEVEL_PUZZLE_COMBOS[levelId];

  const puzzles: LevelPuzzleData[] = combo.map((kind, pIdx) => {
    const station = puzzleStations[pIdx] ?? { gx: 6 + pIdx * 5, gz: 6 + pIdx * 5 };
    const sectorNum = AR_NUMS[pIdx];
    const accentColor = PUZZLE_COLORS[pIdx % PUZZLE_COLORS.length];

    if (kind === 'sequence') {
      const imgs = shuffleLocal(NON_FACE_PUZZLE_IMAGES);
      const chosen3 = imgs.slice(0, 3);
      const decoy = imgs[3] ?? imgs[0];
      const optionsImages: PuzzleClueImage[] = shuffleLocal([...chosen3, decoy]);
      const clues: PuzzleCluePlacement[] = chosen3.map((img, slot) => {
        const wf = pickClueWallFace(station);
        return {
          id: `lvl${levelId}_p${pIdx}_c${slot}`,
          puzzleIndex: pIdx,
          clueSlot: slot,
          titleAr: img.titleAr,
          imageUrl: img.imageUrl,
          badgeText: `الخطوة ${AR_NUMS[slot]}`,
          wx: wf ? wf.wx : station.gx,
          wz: wf ? wf.wz : station.gz,
          nx: wf ? wf.nx : 0,
          nz: wf ? wf.nz : 1,
          floorX: wf ? wf.floorX : station.gx,
          floorZ: wf ? wf.floorZ : station.gz,
          discovered: false,
        };
      });
      return {
        index: pIdx,
        kind: 'sequence',
        titleAr: `لغز ${sectorNum} — تسلسل المشاهد`,
        instructionAr:
          'ابحث عن اللوحات المرقّمة الثلاث على الجدران القريبة من هذه المحطة، ثم اختر الصور بنفس الترتيب (١ ثم ٢ ثم ٣).',
        hintAr: 'كل لوحة دليل قريبة تحمل رقم الخطوة أعلى الصورة.',
        gx: station.gx,
        gz: station.gz,
        accentColor,
        clues,
        optionsImages,
        correctSequenceUrls: chosen3.map((c) => c.imageUrl),
        matchTargets: [],
        tallyTargets: [],
        solved: false,
      };
    }

    if (kind === 'match') {
      const imgs = shuffleLocal(NON_FACE_PUZZLE_IMAGES).slice(0, 3);
      const syms = shuffleLocal(SYMBOL_DEFS).slice(0, 3);
      const clues: PuzzleCluePlacement[] = imgs.map((img, slot) => {
        const sym = syms[slot];
        const wf = pickClueWallFace(station);
        return {
          id: `lvl${levelId}_p${pIdx}_c${slot}`,
          puzzleIndex: pIdx,
          clueSlot: slot,
          titleAr: img.titleAr,
          imageUrl: img.imageUrl,
          symbolId: sym.id,
          badgeText: sym.labelAr,
          wx: wf ? wf.wx : station.gx,
          wz: wf ? wf.wz : station.gz,
          nx: wf ? wf.nx : 0,
          nz: wf ? wf.nz : 1,
          floorX: wf ? wf.floorX : station.gx,
          floorZ: wf ? wf.floorZ : station.gz,
          discovered: false,
        };
      });
      return {
        index: pIdx,
        kind: 'match',
        titleAr: `لغز ${sectorNum} — مطابقة الرموز`,
        instructionAr:
          'تفحّص لوحات الدليل الثلاث في هذا القسم لمعرفة الرمز المرتبط بكل صورة، ثم طابق كل صورة بالرمز الصحيح.',
        hintAr: 'الرموز المحتملة هي: مثلث، عين، هلال، مفتاح.',
        gx: station.gx,
        gz: station.gz,
        accentColor,
        clues,
        optionsImages: imgs,
        correctSequenceUrls: [],
        matchTargets: imgs.map((img, slot) => ({
          imageUrl: img.imageUrl,
          titleAr: img.titleAr,
          expectedSymbol: syms[slot].id,
        })),
        tallyTargets: [],
        solved: false,
      };
    }

    if (kind === 'tally') {
      const imgs = shuffleLocal(NON_FACE_PUZZLE_IMAGES).slice(0, 3);
      const counts = shuffleLocal([1, 2, 3, 4]).slice(0, 3);
      const clues: PuzzleCluePlacement[] = imgs.map((img, slot) => {
        const countValue = counts[slot];
        const wf = pickClueWallFace(station);
        return {
          id: `lvl${levelId}_p${pIdx}_c${slot}`,
          puzzleIndex: pIdx,
          clueSlot: slot,
          titleAr: img.titleAr,
          imageUrl: img.imageUrl,
          countValue,
          badgeText: `الإشارات: ${AR_NUMS[countValue - 1]}`,
          wx: wf ? wf.wx : station.gx,
          wz: wf ? wf.wz : station.gz,
          nx: wf ? wf.nx : 0,
          nz: wf ? wf.nz : 1,
          floorX: wf ? wf.floorX : station.gx,
          floorZ: wf ? wf.floorZ : station.gz,
          discovered: false,
        };
      });
      return {
        index: pIdx,
        kind: 'tally',
        titleAr: `لغز ${sectorNum} — عدّ الإشارات`,
        instructionAr:
          'احسب عدد النقاط الحمراء المضيئة الظاهرة في كل لوحة دليل قريبة، ثم اختر الرقم الصحيح لكل صورة.',
        hintAr: 'يتراوح عدد الإشارات بين ١ و ٤ في اللوحات الثلاث.',
        gx: station.gx,
        gz: station.gz,
        accentColor,
        clues,
        optionsImages: imgs,
        correctSequenceUrls: [],
        matchTargets: [],
        tallyTargets: imgs.map((img, slot) => ({
          imageUrl: img.imageUrl,
          titleAr: img.titleAr,
          expectedCount: counts[slot],
        })),
        solved: false,
      };
    }

    if (kind === 'cipher') {
      const imgs = shuffleLocal(NON_FACE_PUZZLE_IMAGES).slice(0, 3);
      const digitPool = shuffleLocal(CIPHER_CODES_BY_LEVEL[levelId]).slice(0, 3);
      const clues: PuzzleCluePlacement[] = imgs.map((img, slot) => {
        const codeDigit = digitPool[slot];
        const wf = pickClueWallFace(station);
        return {
          id: `lvl${levelId}_p${pIdx}_c${slot}`,
          puzzleIndex: pIdx,
          clueSlot: slot,
          titleAr: img.titleAr,
          imageUrl: img.imageUrl,
          cipherDigit: codeDigit,
          badgeText: `الخانة ${AR_NUMS[slot]}: ${codeDigit}`,
          wx: wf ? wf.wx : station.gx,
          wz: wf ? wf.wz : station.gz,
          nx: wf ? wf.nx : 0,
          nz: wf ? wf.nz : 1,
          floorX: wf ? wf.floorX : station.gx,
          floorZ: wf ? wf.floorZ : station.gz,
          discovered: false,
        };
      });
      return {
        index: pIdx,
        kind: 'cipher',
        titleAr: `لغز ${sectorNum} — فك الشيفرة الرقمية`,
        instructionAr:
          'اجمع الأرقام السرية المطبوعة على لوحات الدليل الثلاث في هذا الجناح وأدخل الرقم الصحيح لكل مشهد.',
        hintAr: 'كل لوحة تحمل رقم الخانة السرية بوضوح أسفل الصورة.',
        gx: station.gx,
        gz: station.gz,
        accentColor,
        clues,
        optionsImages: imgs,
        correctSequenceUrls: [],
        matchTargets: [],
        tallyTargets: [],
        cipherTargets: imgs.map((img, slot) => ({
          imageUrl: img.imageUrl,
          titleAr: img.titleAr,
          codeDigit: digitPool[slot],
        })),
        solved: false,
      };
    }

    // kind === 'oddOne': pick the anomalous clue image marked as tampered/corrupted
    const imgs = shuffleLocal(NON_FACE_PUZZLE_IMAGES).slice(0, 3);
    const anomalySlot = Math.floor(rand() * 3);
    const clues: PuzzleCluePlacement[] = imgs.map((img, slot) => {
      const isAnom = slot === anomalySlot;
      const wf = pickClueWallFace(station);
      return {
        id: `lvl${levelId}_p${pIdx}_c${slot}`,
        puzzleIndex: pIdx,
        clueSlot: slot,
        titleAr: img.titleAr,
        imageUrl: img.imageUrl,
        isAnomaly: isAnom,
        badgeText: isAnom ? 'شذوذ مكتشف!' : 'سجل سليم',
        wx: wf ? wf.wx : station.gx,
        wz: wf ? wf.wz : station.gz,
        nx: wf ? wf.nx : 0,
        nz: wf ? wf.nz : 1,
        floorX: wf ? wf.floorX : station.gx,
        floorZ: wf ? wf.floorZ : station.gz,
        discovered: false,
      };
    });
    return {
      index: pIdx,
      kind: 'oddOne',
      titleAr: `لغز ${sectorNum} — كشف الدليل المزيف`,
      instructionAr:
        'اثنتان من اللوحات القريبة سليمتان وواحدة فقط تحمل علامة الشذوذ. تفحّص الجدران ثم اختر اللوحة المشبوهة.',
      hintAr: 'ابحث عن اللوحة التي تحمل ختم (شذوذ مكتشف!) على الجدران المجاورة.',
      gx: station.gx,
      gz: station.gz,
      accentColor,
      clues,
      optionsImages: imgs,
      correctSequenceUrls: [],
      matchTargets: [],
      tallyTargets: [],
      oddOneTargets: imgs.map((img, slot) => ({
        imageUrl: img.imageUrl,
        titleAr: img.titleAr,
        isAnomaly: slot === anomalySlot,
        reasonAr: slot === anomalySlot ? 'شذوذ مكتشف!' : 'سجل سليم',
      })),
      solved: false,
    };
  });

  // Wall-mounted posters strictly use CHASER_IMAGE_POOL (balanced budget for smooth FPS on 29-33x33 maps)
  const posterPool = shuffleLocal(CHASER_IMAGE_POOL);
  const wallPaintings: WallPaintingPlacement[] = [];
  const sectorCounts = new Map<string, number>();

  const targetTotalPosters = levelId === 6 ? 34 : 46;
  const maxGiantAllowed = levelId === 6 ? 3 : 6;
  let giantCount = 0;

  const pickSizeTier = (allowGiant: boolean, idx: number): PosterSizeTier => {
    const r = ((idx * 37 + levelId * 13) % 100) / 100;
    if (allowGiant && giantCount < maxGiantAllowed && r > 0.84) {
      giantCount++;
      return 'giant';
    }
    if (r > 0.56) return 'large';
    if (r > 0.24) return 'medium';
    return 'small';
  };

  const sectors = new Map<string, typeof sortedFaces>();
  for (const face of sortedFaces) {
    const sx = Math.min(3, Math.floor((face.floorX / width) * 4));
    const sz = Math.min(3, Math.floor((face.floorZ / height) * 4));
    const sk = `${sx}_${sz}`;
    let arr = sectors.get(sk);
    if (!arr) {
      arr = [];
      sectors.set(sk, arr);
    }
    arr.push(face);
  }

  let imgIdx = 0;
  const addPosterOnFace = (
    face: (typeof sortedFaces)[number],
    tier: PosterSizeTier,
    lateralOffset: number,
    heightOverride?: number
  ) => {
    const cond = pickConditionForLevel(imgIdx);
    const isOuterWall =
      face.wx === 0 || face.wz === 0 || face.wx === width - 1 || face.wz === height - 1;
    const isRuinedShortWall = levelId === 6 && !isOuterWall && (face.wx + face.wz) % 3 === 0;
    const effectiveTier = isRuinedShortWall && tier === 'giant' ? 'large' : tier;
    const heightOffset =
      heightOverride ?? pickHeightForSize(effectiveTier, isRuinedShortWall, 0.28);

    wallPaintings.push({
      wx: face.wx,
      wz: face.wz,
      nx: face.nx,
      nz: face.nz,
      floorX: face.floorX,
      floorZ: face.floorZ,
      imageUrl: posterPool[(levelId * 3 + imgIdx) % posterPool.length],
      variant: pickVariantForLevel(cond, imgIdx),
      sizeTier: effectiveTier,
      condition: cond,
      lateralOffset,
      tilt: (rand() - 0.5) * (cond === 'torn' ? 0.24 : 0.14),
      heightOffset,
    });
    imgIdx++;
  };

  for (let round = 0; round < 2; round++) {
    for (const [sk, list] of sectors.entries()) {
      if (wallPaintings.length >= targetTotalPosters) break;
      for (const face of list) {
        const key = `${face.wx},${face.wz},${face.nx},${face.nz}`;
        if (usedPosterFaceKeys.has(key)) continue;
        if (
          wallPaintings.some(
            (wp) =>
              !wp.isPillarMount &&
              Math.abs(wp.floorX - face.floorX) + Math.abs(wp.floorZ - face.floorZ) < 2
          )
        ) {
          continue;
        }
        usedPosterFaceKeys.add(key);
        sectorCounts.set(sk, (sectorCounts.get(sk) ?? 0) + 1);
        const allowGiant = cellSize >= 3.6 && round === 1;
        const tier = pickSizeTier(allowGiant, imgIdx);
        const lat =
          tier === 'small' ? (rand() - 0.5) * (cellSize * 0.4) : (rand() - 0.5) * 0.45;
        addPosterOnFace(face, tier, lat);
        break;
      }
    }
  }

  let clustersCreated = 0;
  for (const face of sortedFaces) {
    if (clustersCreated >= 5 || wallPaintings.length >= targetTotalPosters - 2) break;
    const key = `${face.wx},${face.wz},${face.nx},${face.nz}`;
    if (usedPosterFaceKeys.has(key)) continue;
    const isOuterWall =
      face.wx === 0 || face.wz === 0 || face.wx === width - 1 || face.wz === height - 1;
    if (levelId === 6 && !isOuterWall && (face.wx + face.wz) % 3 === 0) continue;

    usedPosterFaceKeys.add(key);
    const clusterSize = clustersCreated % 2 === 0 ? 3 : 2;
    const spread = Math.min(0.98, cellSize * 0.28);
    if (clusterSize === 3) {
      addPosterOnFace(face, 'small', -spread, 0.98 + rand() * 0.18);
      addPosterOnFace(face, 'medium', 0, 1.72 + rand() * 0.18);
      addPosterOnFace(face, 'small', spread, 1.06 + rand() * 0.18);
    } else {
      addPosterOnFace(face, 'medium', -spread * 0.72, 1.55 + rand() * 0.18);
      addPosterOnFace(face, 'small', spread * 0.78, 1.02 + rand() * 0.2);
    }
    clustersCreated++;
  }

  for (const face of sortedFaces) {
    if (wallPaintings.length >= targetTotalPosters) break;
    const key = `${face.wx},${face.wz},${face.nx},${face.nz}`;
    if (usedPosterFaceKeys.has(key)) continue;
    if (
      wallPaintings.some(
        (wp) =>
          !wp.isPillarMount &&
          Math.abs(wp.floorX - face.floorX) + Math.abs(wp.floorZ - face.floorZ) < 2
      )
    ) {
      continue;
    }
    usedPosterFaceKeys.add(key);
    const tier = pickSizeTier(cellSize >= 3.6, imgIdx);
    const lat =
      tier === 'small' ? (rand() - 0.5) * (cellSize * 0.42) : (rand() - 0.5) * 0.35;
    addPosterOnFace(face, tier, lat);
  }

  if (levelId === 1 && pillarItems.length > 0) {
    const pillarDirs = [
      { nx: 0, nz: 1 },
      { nx: 1, nz: 0 },
      { nx: 0, nz: -1 },
      { nx: -1, nz: 0 },
    ];
    for (let i = 0; i < pillarItems.length; i++) {
      const p = pillarItems[i];
      const worldC = cellToWorld(p.gx, p.gz, cellSize);
      const dir = pillarDirs[i % pillarDirs.length];
      const cond = pickConditionForLevel(imgIdx);
      wallPaintings.push({
        wx: p.gx,
        wz: p.gz,
        nx: dir.nx,
        nz: dir.nz,
        floorX: p.gx,
        floorZ: p.gz,
        imageUrl: posterPool[(levelId * 3 + imgIdx) % posterPool.length],
        variant: pickVariantForLevel(cond, imgIdx),
        sizeTier: i % 2 === 0 ? 'medium' : 'small',
        condition: cond,
        lateralOffset: 0,
        tilt: (rand() - 0.5) * 0.16,
        heightOffset: 1.48 + (rand() - 0.5) * 0.35,
        isPillarMount: true,
        pillarWorldX: worldC.x + p.offsetX,
        pillarWorldZ: worldC.z + p.offsetZ,
      });
      imgIdx++;
    }
  }

  // Eerie scratches / eyes / arrows / stains on walls
  const wallMarkings: WallMarkingPlacement[] = [];
  const markingKinds: WallMarkingPlacement['kind'][] = ['scratches', 'eye', 'arrows', 'stain'];
  for (const face of sortedFaces) {
    if (wallMarkings.length >= 20) break;
    const key = `${face.wx},${face.wz},${face.nx},${face.nz}`;
    if (usedPosterFaceKeys.has(key)) continue;
    if (
      wallMarkings.some(
        (wm) => Math.abs(wm.wx - face.wx) + Math.abs(wm.wz - face.wz) < 4
      )
    ) {
      continue;
    }
    usedPosterFaceKeys.add(key);
    wallMarkings.push({
      wx: face.wx,
      wz: face.wz,
      nx: face.nx,
      nz: face.nz,
      kind: markingKinds[wallMarkings.length % markingKinds.length],
      heightOffset: 1.2 + rand() * 0.65,
    });
  }

  return {
    levelId,
    seed: effectiveSeed,
    width,
    height,
    cellSize,
    wallHeight,
    grid,
    waterDepthGrid,
    roofedCells,
    playerSpawn,
    exitDoor,
    puzzles,
    collectibleCells,
    specialCollectibles,
    waterCupCells: almondCupCells,
    almondCupCells,
    redBullCells,
    bandageCells,
    monsterSpawns,
    lightCells,
    deadLightCells,
    wallSconces,
    darkCells,
    pipeCells,
    cableCells,
    steamCells,
    dripCells,
    furniture,
    wallPaintings,
    wallMarkings,
  };
}

export function computeDistanceMap(
  grid: number[][],
  width: number,
  height: number,
  origin: GridCoord
): number[][] {
  const dist = Array.from({ length: height }, () => Array(width).fill(-1));
  const queue: GridCoord[] = [origin];
  dist[origin.gz][origin.gx] = 0;

  let head = 0;
  const card = [
    { dx: 1, dz: 0 },
    { dx: -1, dz: 0 },
    { dx: 0, dz: 1 },
    { dx: 0, dz: -1 },
  ];

  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist[cur.gz][cur.gx];
    for (const c of card) {
      const nx = cur.gx + c.dx;
      const nz = cur.gz + c.dz;
      if (nx >= 0 && nx < width && nz >= 0 && nz < height && grid[nz][nx] === 0 && dist[nz][nx] === -1) {
        dist[nz][nx] = d + 1;
        queue.push({ gx: nx, gz: nz });
      }
    }
  }
  return dist;
}

export function findGridPath(
  grid: number[][],
  width: number,
  height: number,
  from: GridCoord,
  to: GridCoord
): GridCoord[] {
  if (from.gx === to.gx && from.gz === to.gz) return [from];
  if (
    from.gx < 0 ||
    from.gx >= width ||
    from.gz < 0 ||
    from.gz >= height ||
    to.gx < 0 ||
    to.gx >= width ||
    to.gz < 0 ||
    to.gz >= height
  ) {
    return [];
  }

  const parentX = new Int16Array(width * height).fill(-1);
  const parentZ = new Int16Array(width * height).fill(-1);
  const visited = new Uint8Array(width * height);

  const qx: number[] = [from.gx];
  const qz: number[] = [from.gz];
  visited[from.gz * width + from.gx] = 1;

  let head = 0;
  let found = false;
  const card = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < qx.length) {
    const cx = qx[head];
    const cz = qz[head];
    head++;

    if (cx === to.gx && cz === to.gz) {
      found = true;
      break;
    }

    for (let i = 0; i < 4; i++) {
      const nx = cx + card[i][0];
      const nz = cz + card[i][1];
      if (nx < 0 || nx >= width || nz < 0 || nz >= height) continue;
      const idx = nz * width + nx;
      if (visited[idx] || grid[nz][nx] === 1) continue;
      visited[idx] = 1;
      parentX[idx] = cx;
      parentZ[idx] = cz;
      qx.push(nx);
      qz.push(nz);
    }
  }

  if (!found) return [];

  const rev: GridCoord[] = [];
  let curX = to.gx;
  let curZ = to.gz;
  while (true) {
    rev.push({ gx: curX, gz: curZ });
    if (curX === from.gx && curZ === from.gz) break;
    const idx = curZ * width + curX;
    const px = parentX[idx];
    const pz = parentZ[idx];
    if (px === -1) break;
    curX = px;
    curZ = pz;
  }
  rev.reverse();
  return rev;
}

export function findNextGridStep(
  grid: number[][],
  width: number,
  height: number,
  from: GridCoord,
  to: GridCoord
): GridCoord {
  const path = findGridPath(grid, width, height, from, to);
  if (path.length >= 2) return path[1];
  return from;
}

export function hasLineOfSight(
  grid: number[][],
  width: number,
  height: number,
  cellSize: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.01) return true;
  const steps = Math.ceil(dist / 0.45);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = x1 + dx * t;
    const sz = z1 + dz * t;
    const gx = Math.floor(sx / cellSize);
    const gz = Math.floor(sz / cellSize);
    if (gx < 0 || gx >= width || gz < 0 || gz >= height || grid[gz][gx] === 1) {
      return false;
    }
  }
  return true;
}
