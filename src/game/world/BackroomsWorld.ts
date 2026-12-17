import * as THREE from 'three';
import { LEVEL_COLLECTIBLES, NEW_FEATURED_IMAGES } from '../assets/GameAssets';
import {
  createPhotoAuraTexture,
  loadMonsterFaceTexture,
  loadSharedPosterTexture,
} from '../monsters/FaceTextureFactory';
import { LevelTextureSet } from '../textures/proceduralTextures';
import {
  AABBCollider,
  ColorTokenId,
  LevelPuzzleData,
  PuzzleCluePlacement,
  PuzzleSymbolId,
  SpecialMonsterCollectible,
} from '../types';
import { LEVEL_CONFIGS, LevelConfig } from './LevelConfigs';
import {
  cellToWorld,
  FurniturePlacement,
  MazeData,
  PosterCondition,
  PosterSizeTier,
} from './MazeGenerator';

export interface CollectibleInstance {
  id: number;
  position: THREE.Vector3;
  group: THREE.Group;
  billboard: THREE.Group;
  collected: boolean;
  phaseOffset: number;
}

export interface SpecialCollectibleInstance {
  item: SpecialMonsterCollectible;
  position: THREE.Vector3;
  group: THREE.Group;
  billboard: THREE.Group;
  collected: boolean;
  phaseOffset: number;
}

export interface WaterCupInstance {
  id: number;
  position: THREE.Vector3;
  group: THREE.Group;
  cupPivot: THREE.Group;
  collected: boolean;
  phaseOffset: number;
}

export interface RedBullInstance {
  id: number;
  position: THREE.Vector3;
  group: THREE.Group;
  canPivot: THREE.Group;
  collected: boolean;
  phaseOffset: number;
}

export interface BandageInstance {
  id: number;
  position: THREE.Vector3;
  group: THREE.Group;
  rollPivot: THREE.Group;
  collected: boolean;
  phaseOffset: number;
}

export interface BatteryInstance {
  id: number;
  position: THREE.Vector3;
  group: THREE.Group;
  cellPivot: THREE.Group;
  collected: boolean;
  phaseOffset: number;
}

export interface AmmoInstance {
  id: number;
  position: THREE.Vector3;
  group: THREE.Group;
  cellPivot: THREE.Group;
  collected: boolean;
  phaseOffset: number;
}

export interface WallPaintingInstance {
  id: number;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  imageUrl: string;
  titleAr: string;
  discovered: boolean;
}

export interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface PulseTracer {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  geo: THREE.CylinderGeometry;
  life: number;
  maxLife: number;
}

interface SteamPuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
}

interface WaterDrip {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
}

export interface PuzzleTerminalInstance {
  puzzle: LevelPuzzleData;
  position: THREE.Vector3;
  group: THREE.Group;
  orbMesh: THREE.Mesh;
  screenMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
}

export interface PuzzleClueInstance {
  clue: PuzzleCluePlacement;
  position: THREE.Vector3;
  discovered: boolean;
}

export interface ExitDoorInstance {
  position: THREE.Vector3;
  group: THREE.Group;
  panelMat: THREE.MeshStandardMaterial;
  signMat: THREE.MeshBasicMaterial;
  lockedTex: THREE.CanvasTexture;
  unlockedTex: THREE.CanvasTexture;
  light: THREE.PointLight;
  unlocked: boolean;
}

export class BackroomsWorld {
  public readonly root = new THREE.Group();
  public readonly maze: MazeData;
  public readonly levelCfg: LevelConfig;
  public readonly colliders: AABBCollider[] = [];
  public readonly collectibles: CollectibleInstance[] = [];
  public readonly specialCollectibles: SpecialCollectibleInstance[] = [];
  public readonly waterCups: WaterCupInstance[] = [];
  public readonly redBulls: RedBullInstance[] = [];
  public readonly bandages: BandageInstance[] = [];
  public readonly batteries: BatteryInstance[] = [];
  public readonly ammos: AmmoInstance[] = [];
  public readonly wallPaintings: WallPaintingInstance[] = [];
  public readonly puzzleTerminals: PuzzleTerminalInstance[] = [];
  public readonly puzzleClues: PuzzleClueInstance[] = [];
  public exitDoorObj: ExitDoorInstance | null = null;

  private readonly disposables: { dispose: () => void }[] = [];
  private disposed = false;

  private readonly pooledLights: {
    light: THREE.PointLight;
    cone: THREE.Mesh;
    baseIntensity: number;
    flickerSeed: number;
    nextFlickerAt: number;
    flickerUntil: number;
  }[] = [];
  private readonly lightWorldPositions: THREE.Vector3[] = [];

  private readonly sconceWorldPositions: THREE.Vector3[] = [];
  private readonly pooledSconceLights: THREE.PointLight[] = [];

  private readonly sparks: SparkParticle[] = [];
  private readonly pulseTracers: PulseTracer[] = [];
  private readonly steamPuffs: SteamPuff[] = [];
  private readonly waterDrips: WaterDrip[] = [];
  private readonly buoyPivots: { group: THREE.Group; phase: number }[] = [];
  private readonly pooledCollectibleLights: THREE.PointLight[] = [];
  private specialLight: THREE.PointLight | null = null;
  private waterCupLight: THREE.PointLight | null = null;
  private redBullLight: THREE.PointLight | null = null;
  private bandageLight: THREE.PointLight | null = null;
  private batteryLight: THREE.PointLight | null = null;
  private ammoLight: THREE.PointLight | null = null;

  private sharedSparkGeo: THREE.OctahedronGeometry | null = null;
  private readonly sharedSparkMats = new Map<number, THREE.MeshBasicMaterial>();

  private dustPoints: THREE.Points | null = null;
  private dustPositions: Float32Array | null = null;

  private waterMesh: THREE.Mesh | null = null;
  private waterBaseY = 0.24;

  private sandPoints: THREE.Points | null = null;
  private sandPositions: Float32Array | null = null;

  private arcFlashLight: THREE.PointLight | null = null;
  private nextArcFlashAt = 4.0;
  private arcFlashUntil = 0;

  private textures: LevelTextureSet;

  constructor(maze: MazeData, textures: LevelTextureSet) {
    this.maze = maze;
    this.levelCfg = LEVEL_CONFIGS[maze.levelId];
    this.textures = textures;

    this.sharedSparkGeo = this.track(new THREE.OctahedronGeometry(0.055, 0));

    this.buildEnvironment();
    if (this.maze.levelId === 5) {
      this.buildWaterWorld();
    } else if (this.maze.levelId === 6) {
      this.buildDesertWorld();
    }
    this.buildLights();
    this.buildWallSconces();
    this.buildAtmosphericDust();
    this.buildLevelArchitecture();
    this.buildFurniture();
    this.buildWallPaintings();
    this.buildWallMarkings();
    this.buildCollectibles();
    this.buildSpecialCollectibles();
    this.buildWaterCups();
    this.buildRedBulls();
    this.buildBandages();
    this.buildBatteries();
    this.buildAmmos();
    this.buildPuzzleTerminals();
    this.buildPuzzleClueBoards();
    this.buildExitDoor();
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  /**
   * Returns water depth (0 = dry, 1 = shallow, 2 = deep) for Level 5 Water World.
   */
  public getWaterDepthAt(x: number, z: number): 0 | 1 | 2 {
    if (this.maze.levelId !== 5 || !this.maze.waterDepthGrid) return 0;
    const gx = Math.floor(x / this.maze.cellSize);
    const gz = Math.floor(z / this.maze.cellSize);
    const row = this.maze.waterDepthGrid[gz];
    if (!row) return 0;
    const val = row[gx] ?? 0;
    return val === 2 ? 2 : val === 1 ? 1 : 0;
  }

  /**
   * Returns subtle sand dune height for Level 6 Desert (0 indoors or in Levels 0-5).
   */
  public getGroundHeightAt(x: number, z: number): number {
    if (this.maze.levelId !== 6) return 0;
    const gx = Math.floor(x / this.maze.cellSize);
    const gz = Math.floor(z / this.maze.cellSize);
    if (this.maze.roofedCells?.has(`${gx},${gz}`)) return 0;
    if (
      gx < 0 ||
      gx >= this.maze.width ||
      gz < 0 ||
      gz >= this.maze.height ||
      this.maze.grid[gz]?.[gx] === 1
    ) {
      return 0;
    }
    // Gentle playable dune wave inside open desert
    const wave =
      Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.22 +
      Math.sin(x * 0.06 + z * 0.08) * 0.14;
    return Math.max(0, wave * 0.6 + 0.08);
  }

  /**
   * Returns dynamic fog density multiplier for Level 6 periodic sandstorm gusts.
   */
  public getFogDensityMultiplier(elapsed: number): number {
    if (this.maze.levelId !== 6) return 1.0;
    // Periodic eerie sandstorm swells every ~22 seconds
    const gust = Math.max(0, Math.sin(elapsed * 0.28) * 0.5 + Math.sin(elapsed * 0.71) * 0.5);
    return 1.0 + gust * 0.65;
  }

  private buildEnvironment(): void {
    const { width, height, cellSize, wallHeight, grid, roofedCells } = this.maze;
    const totalW = width * cellSize;
    const totalD = height * cellSize;

    const floorMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.textures.floor,
        roughness: this.maze.levelId === 2 || this.maze.levelId === 5 ? 0.35 : 0.92,
        metalness: this.maze.levelId === 2 || this.maze.levelId === 5 ? 0.2 : 0.04,
      })
    );

    if (this.maze.levelId === 6) {
      // Subdivided floor for subtle playable sand dune displacement in Level 6 Desert
      const segs = 72;
      const floorGeo = this.track(new THREE.PlaneGeometry(totalW, totalD, segs, segs));
      floorGeo.rotateX(-Math.PI / 2);
      const posAttr = floorGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i) + totalW / 2;
        const vz = posAttr.getZ(i) + totalD / 2;
        posAttr.setY(i, this.getGroundHeightAt(vx, vz));
      }
      floorGeo.computeVertexNormals();
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.set(totalW / 2, 0, totalD / 2);
      floor.receiveShadow = true;
      this.root.add(floor);
    } else {
      const floorGeo = this.track(new THREE.PlaneGeometry(totalW, totalD));
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(totalW / 2, 0, totalD / 2);
      floor.receiveShadow = true;
      this.root.add(floor);
    }

    const ceilMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.textures.ceiling,
        roughness: 0.92,
        metalness: 0.08,
      })
    );

    if (this.levelCfg.isOutdoor) {
      // In Level 6 Desert, only ruined bunker interiors have concrete ceilings; sky remains open
      if (roofedCells && roofedCells.size > 0) {
        const roofGeo = this.track(new THREE.BoxGeometry(cellSize, 0.24, cellSize));
        const roofInst = new THREE.InstancedMesh(roofGeo, ceilMat, roofedCells.size);
        const dummy = new THREE.Object3D();
        let rIdx = 0;
        for (const key of roofedCells) {
          const [xs, zs] = key.split(',');
          const pos = cellToWorld(Number(xs), Number(zs), cellSize);
          dummy.position.set(pos.x, wallHeight + 0.1, pos.z);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          roofInst.setMatrixAt(rIdx++, dummy.matrix);
        }
        roofInst.instanceMatrix.needsUpdate = true;
        roofInst.computeBoundingSphere();
        this.root.add(roofInst);
      }
    } else {
      const ceilGeo = this.track(new THREE.PlaneGeometry(totalW, totalD));
      const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(totalW / 2, wallHeight, totalD / 2);
      this.root.add(ceiling);
    }

    // Count solid wall cells
    let wallCount = 0;
    for (let z = 0; z < height; z++) {
      for (let x = 0; x < width; x++) {
        if (grid[z][x] === 1) wallCount++;
      }
    }

    const wallGeo = this.track(new THREE.BoxGeometry(cellSize, wallHeight, cellSize));
    const wallMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.textures.wall,
        roughness: this.maze.levelId === 3 ? 0.52 : 0.89,
        metalness: this.maze.levelId === 3 ? 0.42 : 0.04,
      })
    );
    const wallInstanced = new THREE.InstancedMesh(wallGeo, wallMat, wallCount);
    wallInstanced.castShadow = true;
    wallInstanced.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let idx = 0;

    for (let z = 0; z < height; z++) {
      for (let x = 0; x < width; x++) {
        if (grid[z][x] === 1) {
          const pos = cellToWorld(x, z, cellSize);
          // Slight height variation for ruined interior desert walls
          const isOuterBorder = x === 0 || z === 0 || x === width - 1 || z === height - 1;
          const hScale =
            this.maze.levelId === 6 && !isOuterBorder && (x + z) % 3 === 0 ? 0.72 : 1.0;
          dummy.position.set(pos.x, (wallHeight * hScale) / 2, pos.z);
          dummy.scale.set(1, hScale, 1);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          wallInstanced.setMatrixAt(idx++, dummy.matrix);

          this.colliders.push({
            minX: x * cellSize,
            maxX: (x + 1) * cellSize,
            minZ: z * cellSize,
            maxZ: (z + 1) * cellSize,
          });
        }
      }
    }

    wallInstanced.instanceMatrix.needsUpdate = true;
    wallInstanced.computeBoundingSphere();
    this.root.add(wallInstanced);
  }

  /**
   * Level 5: Water World — continuous rippling translucent water sheet, dry stone ledges, and dripping ceiling droplets.
   */
  private buildWaterWorld(): void {
    const { width, height, cellSize, wallHeight, waterDepthGrid, dripCells } = this.maze;
    const totalW = width * cellSize;
    const totalD = height * cellSize;

    // Animated water surface plane
    const waterCanvas = document.createElement('canvas');
    waterCanvas.width = 256;
    waterCanvas.height = 256;
    const wCtx = waterCanvas.getContext('2d')!;
    wCtx.fillStyle = '#0e3c54';
    wCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 65; i++) {
      wCtx.strokeStyle =
        i % 2 === 0 ? 'rgba(130, 215, 248, 0.2)' : 'rgba(14, 48, 72, 0.35)';
      wCtx.lineWidth = 2;
      wCtx.beginPath();
      wCtx.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 24, 0, Math.PI * 2);
      wCtx.stroke();
    }
    const waterTex = this.track(new THREE.CanvasTexture(waterCanvas));
    waterTex.colorSpace = THREE.SRGBColorSpace;
    waterTex.wrapS = THREE.RepeatWrapping;
    waterTex.wrapT = THREE.RepeatWrapping;
    waterTex.repeat.set(width * 0.8, height * 0.8);

    const waterMat = this.track(
      new THREE.MeshStandardMaterial({
        map: waterTex,
        color: 0x2b8ec2,
        roughness: 0.12,
        metalness: 0.55,
        transparent: true,
        opacity: 0.66,
      })
    );
    const waterGeo = this.track(new THREE.PlaneGeometry(totalW, totalD, 32, 32));
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(totalW / 2, this.waterBaseY, totalD / 2);
    this.root.add(this.waterMesh);

    // Raised dry stone stepping platforms (waterDepth === 0 walkable cells) & deep darker basin overlay
    if (waterDepthGrid) {
      const dryCells: { gx: number; gz: number }[] = [];
      const deepCells: { gx: number; gz: number }[] = [];
      for (let z = 1; z < height - 1; z++) {
        for (let x = 1; x < width - 1; x++) {
          if (this.maze.grid[z][x] !== 0) continue;
          if (waterDepthGrid[z][x] === 0) dryCells.push({ gx: x, gz: z });
          else if (waterDepthGrid[z][x] === 2) deepCells.push({ gx: x, gz: z });
        }
      }

      if (dryCells.length > 0) {
        const ledgeGeo = this.track(new THREE.BoxGeometry(cellSize * 0.9, 0.3, cellSize * 0.9));
        const ledgeMat = this.track(
          new THREE.MeshStandardMaterial({ map: this.textures.pillar, roughness: 0.88 })
        );
        const ledgeInst = new THREE.InstancedMesh(ledgeGeo, ledgeMat, dryCells.length);
        const dummy = new THREE.Object3D();
        dryCells.forEach((c, i) => {
          const p = cellToWorld(c.gx, c.gz, cellSize);
          dummy.position.set(p.x, 0.15, p.z);
          dummy.updateMatrix();
          ledgeInst.setMatrixAt(i, dummy.matrix);
        });
        ledgeInst.instanceMatrix.needsUpdate = true;
        ledgeInst.computeBoundingSphere();
        this.root.add(ledgeInst);
      }

      if (deepCells.length > 0) {
        const deepGeo = this.track(new THREE.PlaneGeometry(cellSize, cellSize));
        const deepMat = this.track(
          new THREE.MeshBasicMaterial({
            color: 0x051824,
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
          })
        );
        const deepInst = new THREE.InstancedMesh(deepGeo, deepMat, deepCells.length);
        const dummy = new THREE.Object3D();
        deepCells.forEach((c, i) => {
          const p = cellToWorld(c.gx, c.gz, cellSize);
          dummy.position.set(p.x, this.waterBaseY + 0.04, p.z);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.updateMatrix();
          deepInst.setMatrixAt(i, dummy.matrix);
        });
        deepInst.instanceMatrix.needsUpdate = true;
        deepInst.computeBoundingSphere();
        this.root.add(deepInst);
      }
    }

    // Ceiling water drips falling into flooded floor
    if (dripCells.length > 0) {
      const dropGeo = this.track(new THREE.SphereGeometry(0.035, 6, 6));
      const dropMat = this.track(
        new THREE.MeshBasicMaterial({ color: 0x9be2ff, transparent: true, opacity: 0.72 })
      );
      dripCells.forEach((cell, i) => {
        const pos = cellToWorld(cell.gx, cell.gz, cellSize);
        const mesh = new THREE.Mesh(dropGeo, dropMat);
        const origin = new THREE.Vector3(
          pos.x + (Math.random() - 0.5) * 1.4,
          wallHeight - 0.35,
          pos.z + (Math.random() - 0.5) * 1.4
        );
        mesh.position.copy(origin);
        this.root.add(mesh);
        this.waterDrips.push({
          mesh,
          origin,
          phase: i * 0.45,
          speed: 1.5 + (i % 3) * 0.4,
        });
      });
    }
  }

  /**
   * Level 6: Desert — towering perimeter dunes outside bounds, distant desert silhouettes, & drifting sandstorm particles.
   */
  private buildDesertWorld(): void {
    const { width, height, cellSize } = this.maze;
    const totalW = width * cellSize;
    const totalD = height * cellSize;

    // Towering outer sand dunes surrounding the desert perimeter so horizon feels vast and eerie
    const duneMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.textures.floor,
        color: 0x8f663b,
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    const duneGeo = this.track(new THREE.ConeGeometry(14, 7.5, 8));
    const duneOffsets = [
      [-10, -8], [totalW * 0.5, -14], [totalW + 10, -8],
      [totalW + 14, totalD * 0.5], [totalW + 10, totalD + 10],
      [totalW * 0.5, totalD + 14], [-10, totalD + 10], [-14, totalD * 0.5],
    ];
    duneOffsets.forEach(([dx, dz], i) => {
      const dune = new THREE.Mesh(duneGeo, duneMat);
      dune.position.set(dx, 2.2, dz);
      dune.scale.set(1.3 + (i % 3) * 0.35, 0.8 + (i % 2) * 0.4, 1.25);
      dune.rotation.y = i * 0.7;
      this.root.add(dune);
    });

    // Distant eerie dark desert monoliths / silhouettes visible faintly through dusk fog
    const monoGeo = this.track(new THREE.BoxGeometry(1.1, 4.8, 0.55));
    const monoMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.95 })
    );
    [
      [totalW * 0.25, -9],
      [totalW + 8, totalD * 0.35],
      [totalW * 0.7, totalD + 9],
      [-8, totalD * 0.72],
    ].forEach(([mx, mz], i) => {
      const m = new THREE.Mesh(monoGeo, monoMat);
      m.position.set(mx, 2.2, mz);
      m.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      this.root.add(m);
    });

    // Blowing sand particles around the player
    const count = 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = 0.2 + Math.random() * 3.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = this.track(
      new THREE.PointsMaterial({
        color: 0xd9a86c,
        size: 0.095,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    this.sandPositions = positions;
    this.sandPoints = new THREE.Points(geo, mat);
    this.sandPoints.frustumCulled = false;
    this.root.add(this.sandPoints);
  }

  private buildLights(): void {
    const { lightCells, deadLightCells, cellSize, wallHeight } = this.maze;

    const frameGeo = this.track(new THREE.BoxGeometry(1.3, 0.07, 0.4));
    const tubeGeo = this.track(new THREE.BoxGeometry(1.18, 0.04, 0.28));
    const frameMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x353734, roughness: 0.55, metalness: 0.5 })
    );

    if (deadLightCells.length > 0) {
      const deadTubeMat = this.track(
        new THREE.MeshStandardMaterial({ color: 0x1e201f, roughness: 0.7, metalness: 0.1 })
      );
      const deadFrames = new THREE.InstancedMesh(frameGeo, frameMat, deadLightCells.length);
      const deadTubes = new THREE.InstancedMesh(tubeGeo, deadTubeMat, deadLightCells.length);
      const dummy = new THREE.Object3D();
      deadLightCells.forEach((cell, i) => {
        const pos = cellToWorld(cell.gx, cell.gz, cellSize);
        dummy.position.set(pos.x, wallHeight - 0.035, pos.z);
        dummy.rotation.set(0, 0, i % 3 === 0 ? 0.04 : 0);
        dummy.updateMatrix();
        deadFrames.setMatrixAt(i, dummy.matrix);

        dummy.position.set(pos.x, wallHeight - 0.065, pos.z);
        dummy.updateMatrix();
        deadTubes.setMatrixAt(i, dummy.matrix);
      });
      deadFrames.instanceMatrix.needsUpdate = true;
      deadTubes.instanceMatrix.needsUpdate = true;
      deadFrames.computeBoundingSphere();
      deadTubes.computeBoundingSphere();
      this.root.add(deadFrames, deadTubes);
    }

    if (lightCells.length === 0) return;

    const tubeMat = this.track(
      new THREE.MeshStandardMaterial({
        color: this.levelCfg.fixtureColor,
        emissive: this.levelCfg.fixtureColor,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      })
    );

    const frames = new THREE.InstancedMesh(frameGeo, frameMat, lightCells.length);
    const tubes = new THREE.InstancedMesh(tubeGeo, tubeMat, lightCells.length);

    const dummy = new THREE.Object3D();
    lightCells.forEach((cell, i) => {
      const pos = cellToWorld(cell.gx, cell.gz, cellSize);
      this.lightWorldPositions.push(new THREE.Vector3(pos.x, wallHeight - 0.18, pos.z));

      dummy.position.set(pos.x, wallHeight - 0.035, pos.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      frames.setMatrixAt(i, dummy.matrix);

      dummy.position.set(pos.x, wallHeight - 0.065, pos.z);
      dummy.updateMatrix();
      tubes.setMatrixAt(i, dummy.matrix);
    });

    frames.instanceMatrix.needsUpdate = true;
    tubes.instanceMatrix.needsUpdate = true;
    frames.computeBoundingSphere();
    tubes.computeBoundingSphere();
    this.root.add(frames, tubes);

    const coneGeo = this.track(new THREE.ConeGeometry(2.0, wallHeight * 0.88, 12, 1, true));
    const coneMat = this.track(
      new THREE.MeshBasicMaterial({
        color: this.levelCfg.lightColor,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    // 7 pooled ceiling PointLights so corridors remain dark & creepy yet playable without flashlights
    for (let i = 0; i < 7; i++) {
      const light = new THREE.PointLight(
        this.levelCfg.lightColor,
        this.levelCfg.lightIntensity,
        this.levelCfg.lightRange,
        1.75
      );
      light.castShadow = false;
      this.root.add(light);

      const cone = new THREE.Mesh(coneGeo, coneMat);
      this.root.add(cone);

      this.pooledLights.push({
        light,
        cone,
        baseIntensity: this.levelCfg.lightIntensity * (0.76 + (i % 3) * 0.16),
        flickerSeed: i * 19.7,
        nextFlickerAt: 0.8 + Math.random() * 4.0,
        flickerUntil: 0,
      });
    }

    if (this.levelCfg.hasElectricalFlashes) {
      this.arcFlashLight = new THREE.PointLight(0x8fd4ff, 0, 18, 1.5);
      this.root.add(this.arcFlashLight);
    }
  }

  /**
   * Adds subtle weak wall sconces along darker corridors & desert ruins as natural environmental illumination.
   */
  private buildWallSconces(): void {
    const { wallSconces, cellSize, wallHeight } = this.maze;
    if (wallSconces.length === 0) return;

    const housingGeo = this.track(new THREE.BoxGeometry(0.18, 0.34, 0.08));
    const bulbGeo = this.track(new THREE.BoxGeometry(0.11, 0.22, 0.04));
    const housingMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x262624, roughness: 0.6, metalness: 0.5 })
    );
    const bulbMat = this.track(
      new THREE.MeshStandardMaterial({
        color: this.levelCfg.fixtureColor,
        emissive: this.levelCfg.fixtureColor,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );

    const housings = new THREE.InstancedMesh(housingGeo, housingMat, wallSconces.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, wallSconces.length);
    const dummy = new THREE.Object3D();
    const y = Math.min(wallHeight - 0.65, 2.25);

    wallSconces.forEach((ws, i) => {
      const wc = cellToWorld(ws.wx, ws.wz, cellSize);
      const sx = wc.x + ws.nx * (cellSize * 0.5 + 0.04);
      const sz = wc.z + ws.nz * (cellSize * 0.5 + 0.04);
      const rotY = Math.atan2(ws.nx, ws.nz);

      this.sconceWorldPositions.push(
        new THREE.Vector3(sx + ws.nx * 0.32, y, sz + ws.nz * 0.32)
      );

      dummy.position.set(sx, y, sz);
      dummy.rotation.set(0, rotY, 0);
      dummy.updateMatrix();
      housings.setMatrixAt(i, dummy.matrix);

      dummy.position.set(sx + ws.nx * 0.04, y, sz + ws.nz * 0.04);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    });

    housings.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    housings.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    this.root.add(housings, bulbs);

    // 4 weak pooled corridor wall lights
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(
        this.levelCfg.lightColor,
        this.levelCfg.lightIntensity * 0.45,
        10.5,
        1.8
      );
      this.root.add(pl);
      this.pooledSconceLights.push(pl);
    }
  }

  private buildAtmosphericDust(): void {
    const count = 150;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = 0.25 + Math.random() * Math.max(2.1, this.maze.wallHeight - 0.4);
      positions[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(235, 228, 200, 0.75)');
    grad.addColorStop(1, 'rgba(235, 228, 200, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);

    const tex = this.track(new THREE.CanvasTexture(canvas));
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = this.track(
      new THREE.PointsMaterial({
        size: 0.12,
        map: tex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );

    this.dustPositions = positions;
    this.dustPoints = new THREE.Points(geo, mat);
    this.dustPoints.frustumCulled = false;
    this.root.add(this.dustPoints);
  }

  private buildLevelArchitecture(): void {
    const { pipeCells, cableCells, steamCells, cellSize, wallHeight } = this.maze;

    if (pipeCells.length > 0) {
      const pipeMat = this.track(
        new THREE.MeshStandardMaterial({
          map: this.textures.pipe,
          roughness: 0.45,
          metalness: 0.65,
        })
      );
      const pipeGeo = this.track(new THREE.CylinderGeometry(0.14, 0.14, cellSize, 10));
      const collarGeo = this.track(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10));

      const pipeMesh = new THREE.InstancedMesh(pipeGeo, pipeMat, pipeCells.length * 2);
      const collarMesh = new THREE.InstancedMesh(collarGeo, pipeMat, pipeCells.length * 2);
      const dummy = new THREE.Object3D();

      let pIdx = 0;
      pipeCells.forEach((cell) => {
        const pos = cellToWorld(cell.gx, cell.gz, cellSize);
        for (let side = -1; side <= 1; side += 2) {
          dummy.position.set(pos.x + side * (cellSize * 0.34), wallHeight - 0.28, pos.z);
          dummy.rotation.set(Math.PI / 2, 0, 0);
          dummy.updateMatrix();
          pipeMesh.setMatrixAt(pIdx, dummy.matrix);

          dummy.position.set(pos.x + side * (cellSize * 0.34), wallHeight - 0.28, pos.z + 0.4);
          dummy.updateMatrix();
          collarMesh.setMatrixAt(pIdx, dummy.matrix);
          pIdx++;
        }
      });

      pipeMesh.instanceMatrix.needsUpdate = true;
      collarMesh.instanceMatrix.needsUpdate = true;
      pipeMesh.computeBoundingSphere();
      collarMesh.computeBoundingSphere();
      this.root.add(pipeMesh, collarMesh);
    }

    if (steamCells.length > 0 && this.levelCfg.hasSteam) {
      const steamGeo = this.track(new THREE.SphereGeometry(0.26, 8, 8));
      const steamMat = this.track(
        new THREE.MeshBasicMaterial({
          color: 0xcfdad6,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        })
      );
      steamCells.forEach((cell, i) => {
        const pos = cellToWorld(cell.gx, cell.gz, cellSize);
        for (let k = 0; k < 2; k++) {
          const puff = new THREE.Mesh(steamGeo, steamMat);
          const origin = new THREE.Vector3(pos.x + (k === 0 ? -0.8 : 0.8), 1.4, pos.z);
          puff.position.copy(origin);
          this.root.add(puff);
          this.steamPuffs.push({
            mesh: puff,
            origin,
            phase: i * 0.7 + k * 0.5,
            speed: 0.65 + (k % 2) * 0.25,
          });
        }
      });
    }

    if (cableCells.length > 0) {
      const cableMat = this.track(
        new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.65, metalness: 0.3 })
      );
      const cableGeo = this.track(new THREE.CylinderGeometry(0.055, 0.055, cellSize, 8));
      const cableMesh = new THREE.InstancedMesh(cableGeo, cableMat, cableCells.length * 2);
      const dummy = new THREE.Object3D();
      let cIdx = 0;

      cableCells.forEach((cell) => {
        const pos = cellToWorld(cell.gx, cell.gz, cellSize);
        for (let s = 0; s < 2; s++) {
          dummy.position.set(pos.x + (s === 0 ? -0.55 : 0.55), wallHeight - 0.34 - s * 0.08, pos.z);
          dummy.rotation.set(Math.PI / 2, 0, s === 0 ? 0.08 : -0.08);
          dummy.updateMatrix();
          cableMesh.setMatrixAt(cIdx++, dummy.matrix);
        }
      });
      cableMesh.instanceMatrix.needsUpdate = true;
      cableMesh.computeBoundingSphere();
      this.root.add(cableMesh);
    }
  }

  private buildFurniture(): void {
    const { furniture, cellSize, wallHeight } = this.maze;

    const woodMat = this.track(
      new THREE.MeshStandardMaterial({ map: this.textures.wood, roughness: 0.78, metalness: 0.06 })
    );
    const metalMat = this.track(
      new THREE.MeshStandardMaterial({ map: this.textures.metal, roughness: 0.42, metalness: 0.62 })
    );
    const pillarMat = this.track(
      new THREE.MeshStandardMaterial({ map: this.textures.pillar, roughness: 0.85, metalness: 0.04 })
    );
    const crateMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x8f7343, roughness: 0.9, metalness: 0.02 })
    );
    const barrelMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x3b4d5c, roughness: 0.45, metalness: 0.55 })
    );
    const copperMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x9e5c32, roughness: 0.35, metalness: 0.78 })
    );
    const screenMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x16221c,
        emissive: 0x143322,
        emissiveIntensity: 0.48,
        roughness: 0.25,
      })
    );
    const brokenScreenMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x101315,
        emissive: 0x0a1c24,
        emissiveIntensity: 0.22,
        roughness: 0.18,
      })
    );
    const cautionMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xd9ad22, roughness: 0.5, metalness: 0.08 })
    );
    const orangeMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xd96226, roughness: 0.45, metalness: 0.15 })
    );

    const legGeo = this.track(new THREE.BoxGeometry(0.08, 0.72, 0.08));
    const topGeo = this.track(new THREE.BoxGeometry(1.36, 0.08, 0.78));
    const monCaseGeo = this.track(new THREE.BoxGeometry(0.42, 0.34, 0.32));
    const monScreenGeo = this.track(new THREE.PlaneGeometry(0.34, 0.24));
    const towerGeo = this.track(new THREE.BoxGeometry(0.22, 0.44, 0.42));
    const cabBodyGeo = this.track(new THREE.BoxGeometry(0.62, 1.35, 0.65));
    const cabDrawerGeo = this.track(new THREE.BoxGeometry(0.54, 0.34, 0.04));
    const crateGeoA = this.track(new THREE.BoxGeometry(0.78, 0.68, 0.78));
    const crateGeoB = this.track(new THREE.BoxGeometry(0.58, 0.52, 0.58));
    const barrelGeo = this.track(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12));
    const pillarColGeo = this.track(new THREE.BoxGeometry(0.84, wallHeight, 0.84));
    const pillarBaseGeo = this.track(new THREE.BoxGeometry(0.98, 0.2, 0.98));
    const signBoardGeo = this.track(new THREE.BoxGeometry(0.36, 0.62, 0.04));

    const placeProp = (item: FurniturePlacement) => {
      const center = cellToWorld(item.gx, item.gz, cellSize);
      const wx = center.x + item.offsetX;
      const wz = center.z + item.offsetZ;
      const baseGroundY =
        this.maze.levelId === 5 && item.type !== 'buoy'
          ? 0
          : this.getGroundHeightAt(wx, wz);

      const group = new THREE.Group();
      group.position.set(wx, baseGroundY, wz);
      group.rotation.y = item.rotationY;

      if (item.type === 'pillar') {
        const col = new THREE.Mesh(pillarColGeo, pillarMat);
        col.position.y = wallHeight / 2;
        col.castShadow = true;
        col.receiveShadow = true;
        const base = new THREE.Mesh(pillarBaseGeo, metalMat);
        base.position.y = 0.1;
        const cap = new THREE.Mesh(pillarBaseGeo, metalMat);
        cap.position.y = wallHeight - 0.1;
        group.add(col, base, cap);
      } else if (item.type === 'generator') {
        const plinth = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(2.0, 0.18, 1.3)),
          metalMat
        );
        plinth.position.y = 0.09;
        const body = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(1.75, 1.45, 1.05)),
          metalMat
        );
        body.position.y = 0.9;
        body.castShadow = true;
        const coil = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.42, 0.42, 1.35, 12)),
          copperMat
        );
        coil.rotation.z = Math.PI / 2;
        coil.position.set(0, 1.78, 0);
        const beacon = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.18, 0.18, 0.18)),
          this.track(
            new THREE.MeshStandardMaterial({
              color: 0xffaa22,
              emissive: 0xff7700,
              emissiveIntensity: 1.4,
            })
          )
        );
        beacon.position.set(0.72, 1.72, 0.36);
        group.add(plinth, body, coil, beacon);
      } else if (item.type === 'officeChair') {
        const stem = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.05, 0.24, 0.42, 8)),
          metalMat
        );
        stem.position.y = 0.21;
        const seat = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.46, 0.07, 0.46)),
          this.track(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 }))
        );
        seat.position.y = 0.45;
        const back = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.44, 0.48, 0.07)),
          this.track(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 }))
        );
        back.position.set(0, 0.7, -0.2);
        // Slightly crooked abandoned tilt
        group.rotation.z = (Math.random() - 0.5) * 0.12;
        group.add(stem, seat, back);
      } else if (item.type === 'desk' || item.type === 'computer') {
        const top = new THREE.Mesh(topGeo, woodMat);
        top.position.y = 0.74;
        top.castShadow = true;
        group.add(top);

        for (const [lx, lz] of [
          [-0.6, -0.32],
          [0.6, -0.32],
          [-0.6, 0.32],
          [0.6, 0.32],
        ]) {
          const leg = new THREE.Mesh(legGeo, metalMat);
          leg.position.set(lx, 0.36, lz);
          group.add(leg);
        }
        const mon = new THREE.Mesh(monCaseGeo, metalMat);
        mon.position.set(0.12, 0.95, -0.08);
        mon.rotation.y = item.type === 'computer' ? -0.18 : 0.05;
        const scr = new THREE.Mesh(
          monScreenGeo,
          item.type === 'computer' ? screenMat : brokenScreenMat
        );
        scr.position.set(0.12, 0.96, 0.085);
        scr.rotation.y = mon.rotation.y;
        group.add(mon, scr);

        if (item.type === 'computer') {
          const tower = new THREE.Mesh(towerGeo, metalMat);
          tower.position.set(-0.42, 0.99, -0.05);
          const kb = new THREE.Mesh(
            this.track(new THREE.BoxGeometry(0.44, 0.03, 0.16)),
            metalMat
          );
          kb.position.set(0.08, 0.79, 0.22);
          kb.rotation.y = 0.12;
          group.add(tower, kb);
        }
      } else if (item.type === 'locker') {
        const lockerBody = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.68, 1.85, 0.52)),
          metalMat
        );
        lockerBody.position.y = 0.925;
        const door = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.62, 1.76, 0.04)),
          barrelMat
        );
        door.position.set(0.12, 0.925, 0.28);
        door.rotation.y = 0.28; // Slightly ajar ominous locker door
        group.add(lockerBody, door);
      } else if (item.type === 'cabinet') {
        const body = new THREE.Mesh(cabBodyGeo, metalMat);
        body.position.y = 0.675;
        body.castShadow = true;
        group.add(body);
        for (let d = 0; d < 3; d++) {
          const drw = new THREE.Mesh(cabDrawerGeo, metalMat);
          drw.position.set(0, 0.28 + d * 0.41, 0.325 + (d === 1 ? 0.12 : 0));
          group.add(drw);
        }
      } else if (item.type === 'crates') {
        const c1 = new THREE.Mesh(crateGeoA, crateMat);
        c1.position.y = 0.34;
        c1.castShadow = true;
        const c2 = new THREE.Mesh(crateGeoB, crateMat);
        c2.position.set(0.06, 0.94, -0.04);
        c2.rotation.y = 0.32;
        group.add(c1, c2);
      } else if (item.type === 'barrel') {
        const b1 = new THREE.Mesh(barrelGeo, barrelMat);
        b1.position.y = 0.46;
        b1.castShadow = true;
        group.add(b1);
      } else if (item.type === 'rubble') {
        for (let k = 0; k < 3; k++) {
          const stone = new THREE.Mesh(
            this.track(new THREE.DodecahedronGeometry(0.28 - k * 0.05, 0)),
            pillarMat
          );
          stone.position.set((k - 1) * 0.26, 0.16, (k % 2 === 0 ? 1 : -1) * 0.14);
          stone.rotation.set(k * 0.6, k * 1.1, 0.3);
          group.add(stone);
        }
      } else if (item.type === 'signpost') {
        const post = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.045, 0.055, 1.55, 6)),
          woodMat
        );
        post.position.y = 0.76;
        post.rotation.z = 0.08;
        const plank = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.68, 0.2, 0.04)),
          cautionMat
        );
        plank.position.set(0.06, 1.32, 0);
        plank.rotation.z = -0.14;
        group.add(post, plank);
      } else if (item.type === 'buoy') {
        const base = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 10)),
          orangeMat
        );
        base.position.y = this.waterBaseY + 0.04;
        const cone = new THREE.Mesh(
          this.track(new THREE.ConeGeometry(0.14, 0.45, 8)),
          cautionMat
        );
        cone.position.y = this.waterBaseY + 0.36;
        group.add(base, cone);
        this.buoyPivots.push({ group, phase: wx * 0.3 + wz * 0.4 });
      } else if (item.type === 'valve') {
        const wheel = new THREE.Mesh(
          this.track(new THREE.TorusGeometry(0.22, 0.035, 8, 16)),
          this.track(new THREE.MeshStandardMaterial({ color: 0xa33226, roughness: 0.45 }))
        );
        wheel.position.y = 1.25;
        const pipePost = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 8)),
          metalMat
        );
        pipePost.position.y = 0.65;
        group.add(pipePost, wheel);
      } else if (item.type === 'wetfloor') {
        const b1 = new THREE.Mesh(signBoardGeo, cautionMat);
        b1.position.set(0, 0.29, 0.11);
        b1.rotation.x = -0.32;
        const b2 = new THREE.Mesh(signBoardGeo, cautionMat);
        b2.position.set(0, 0.29, -0.11);
        b2.rotation.x = 0.32;
        group.add(b1, b2);
      } else if (item.type === 'cooler') {
        const base = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.42, 0.95, 0.42)),
          this.track(new THREE.MeshStandardMaterial({ color: 0xb8b8ad, roughness: 0.55 }))
        );
        base.position.y = 0.475;
        const jug = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.16, 0.16, 0.46, 10)),
          this.track(new THREE.MeshStandardMaterial({ color: 0x5288a3, roughness: 0.2 }))
        );
        jug.position.y = 1.18;
        group.add(base, jug);
      } else if (item.type === 'puddle') {
        const puddle = new THREE.Mesh(
          this.track(new THREE.CircleGeometry(0.68, 14)),
          this.track(
            new THREE.MeshStandardMaterial({
              color: 0x1e2624,
              roughness: 0.08,
              metalness: 0.55,
              transparent: true,
              opacity: 0.72,
              depthWrite: false,
            })
          )
        );
        puddle.rotation.x = -Math.PI / 2;
        puddle.position.y = 0.015;
        group.add(puddle);
      } else if (item.type === 'papers') {
        const sheetGeo = this.track(new THREE.PlaneGeometry(0.24, 0.32));
        const sheetMat = this.track(
          new THREE.MeshStandardMaterial({ color: 0xd0cac0, roughness: 0.9, side: THREE.DoubleSide })
        );
        for (let p = 0; p < 4; p++) {
          const sheet = new THREE.Mesh(sheetGeo, sheetMat);
          sheet.rotation.x = -Math.PI / 2;
          sheet.rotation.z = p * 0.9 + 0.3;
          sheet.position.set((p - 1.5) * 0.18, 0.014 + p * 0.002, ((p % 2) - 0.5) * 0.22);
          group.add(sheet);
        }
      } else if (item.type === 'vent') {
        const vent = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.76, 0.05, 0.76)),
          metalMat
        );
        vent.position.y = wallHeight - 0.03;
        group.add(vent);
      } else if (item.type === 'hospitalBed') {
        const bedMat = this.track(
          new THREE.MeshStandardMaterial({ color: 0xcfd6d2, roughness: 0.85, metalness: 0.06 })
        );
        const frame = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(1.9, 0.14, 0.94)),
          metalMat
        );
        frame.position.y = 0.42;
        const mattress = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(1.82, 0.16, 0.88)),
          bedMat
        );
        mattress.position.y = 0.56;
        const pillow = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.32, 0.1, 0.62)),
          bedMat
        );
        pillow.position.set(-0.68, 0.67, 0);
        const headBoard = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.08, 0.85, 0.94)),
          metalMat
        );
        headBoard.position.set(-0.92, 0.54, 0);
        group.add(frame, mattress, pillow, headBoard);
        for (const [lx, lz] of [
          [-0.86, -0.4],
          [0.86, -0.4],
          [-0.86, 0.4],
          [0.86, 0.4],
        ]) {
          const l = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.06, 0.4, 0.06)), metalMat);
          l.position.set(lx, 0.2, lz);
          group.add(l);
        }
      } else if (item.type === 'medCart') {
        const cartMat = this.track(
          new THREE.MeshStandardMaterial({ color: 0xb8c7c4, roughness: 0.5, metalness: 0.45 })
        );
        const body = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.84, 0.92, 0.54)),
          cartMat
        );
        body.position.y = 0.54;
        const bottle = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 8)),
          this.track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2 }))
        );
        bottle.position.set(-0.22, 1.1, 0.08);
        const cross = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.18, 0.06, 0.02)),
          this.track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }))
        );
        cross.position.set(0, 0.72, 0.28);
        group.add(body, bottle, cross);
      } else if (item.type === 'monitorStand') {
        const pole = new THREE.Mesh(
          this.track(new THREE.CylinderGeometry(0.04, 0.24, 1.25, 8)),
          metalMat
        );
        pole.position.y = 0.625;
        const box = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.42, 0.34, 0.24)),
          metalMat
        );
        box.position.y = 1.38;
        const ekgMat = this.track(
          new THREE.MeshStandardMaterial({
            color: 0x051a14,
            emissive: 0x10b981,
            emissiveIntensity: 0.7,
            roughness: 0.2,
          })
        );
        const scr = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.34, 0.24)), ekgMat);
        scr.position.set(0, 1.38, 0.125);
        group.add(pole, box, scr);
      } else if (item.type === 'mineArch') {
        const timberMat = this.track(
          new THREE.MeshStandardMaterial({ color: 0x423020, roughness: 0.92 })
        );
        const postL = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.24, wallHeight - 0.15, 0.24)),
          timberMat
        );
        postL.position.set(-cellSize * 0.42, (wallHeight - 0.15) * 0.5, 0);
        const postR = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.24, wallHeight - 0.15, 0.24)),
          timberMat
        );
        postR.position.set(cellSize * 0.42, (wallHeight - 0.15) * 0.5, 0);
        const beam = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(cellSize * 0.94, 0.28, 0.28)),
          timberMat
        );
        beam.position.set(0, wallHeight - 0.24, 0);
        group.add(postL, postR, beam);
      } else if (item.type === 'mineCart') {
        const tub = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(1.12, 0.64, 0.76)),
          metalMat
        );
        tub.position.y = 0.52;
        const wheelGeo = this.track(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10));
        for (const [wxOff, wzOff] of [
          [-0.38, -0.34],
          [0.38, -0.34],
          [-0.38, 0.34],
          [0.38, 0.34],
        ]) {
          const wh = new THREE.Mesh(wheelGeo, barrelMat);
          wh.rotation.x = Math.PI / 2;
          wh.position.set(wxOff, 0.14, wzOff);
          group.add(wh);
        }
        group.add(tub);
      } else if (item.type === 'monolith') {
        const monoMat = this.track(
          new THREE.MeshStandardMaterial({
            color: 0x0e0a16,
            emissive: 0x3b0764,
            emissiveIntensity: 0.45,
            roughness: 0.24,
            metalness: 0.65,
          })
        );
        const slab = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.86, wallHeight * 0.9, 0.42)),
          monoMat
        );
        slab.position.y = wallHeight * 0.45;
        group.add(slab);
      } else if (item.type === 'voidCrystal') {
        const crysMat = this.track(
          new THREE.MeshStandardMaterial({
            color: 0xd946ef,
            emissive: 0x9333ea,
            emissiveIntensity: 0.85,
            roughness: 0.18,
            metalness: 0.4,
          })
        );
        const mainC = new THREE.Mesh(
          this.track(new THREE.OctahedronGeometry(0.38, 0)),
          crysMat
        );
        mainC.scale.set(0.7, 1.8, 0.7);
        mainC.position.y = 0.72;
        const subC = new THREE.Mesh(
          this.track(new THREE.OctahedronGeometry(0.24, 0)),
          crysMat
        );
        subC.scale.set(0.65, 1.4, 0.65);
        subC.position.set(0.22, 0.45, 0.12);
        subC.rotation.z = -0.38;
        group.add(mainC, subC);
      }

      this.root.add(group);

      if (item.hasCollider) {
        const cos = Math.abs(Math.cos(item.rotationY));
        const sin = Math.abs(Math.sin(item.rotationY));
        const rx = item.halfW * cos + item.halfD * sin;
        const rz = item.halfW * sin + item.halfD * cos;
        this.colliders.push({
          minX: wx - rx,
          maxX: wx + rx,
          minZ: wz - rz,
          maxZ: wz + rz,
        });
      }
    };

    furniture.forEach(placeProp);
  }

  private buildWallPaintings(): void {
    const { wallPaintings, cellSize, wallHeight, width, height, levelId } = this.maze;
    if (wallPaintings.length === 0) return;

    const frameMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x261d14, roughness: 0.82, metalness: 0.12 })
    );
    const backingMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xb8af96, roughness: 0.95 })
    );
    const tornPaperMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xa39778, roughness: 0.96 })
    );
    const tapeMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xd4c38e, roughness: 0.78 })
    );
    const tapeGeo = this.track(new THREE.BoxGeometry(0.16, 0.04, 0.012));

    // Shared subtle wall drop shadow texture
    const shCanvas = document.createElement('canvas');
    shCanvas.width = 128;
    shCanvas.height = 128;
    const shCtx = shCanvas.getContext('2d')!;
    const shGrad = shCtx.createRadialGradient(64, 64, 24, 64, 64, 64);
    shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    shGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.34)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    shCtx.fillStyle = shGrad;
    shCtx.fillRect(0, 0, 128, 128);
    const shTex = this.track(new THREE.CanvasTexture(shCanvas));
    const shadowMat = this.track(
      new THREE.MeshBasicMaterial({
        map: shTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );

    // Shared weathering overlay materials (dirt/stain, water-damaged, desert-dusty, torn edges)
    const buildWeatherMat = (kind: 'grime' | 'wet' | 'dust' | 'tornEdge') => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, 128, 128);

      // Keep center light so the monster's face remains clear & unsettling
      const edgeGrad = ctx.createRadialGradient(64, 64, 26, 64, 64, 82);
      if (kind === 'wet') {
        edgeGrad.addColorStop(0, 'rgba(14, 34, 46, 0.03)');
        edgeGrad.addColorStop(1, 'rgba(8, 22, 32, 0.58)');
      } else if (kind === 'dust') {
        edgeGrad.addColorStop(0, 'rgba(176, 138, 92, 0.06)');
        edgeGrad.addColorStop(1, 'rgba(155, 118, 74, 0.52)');
      } else {
        edgeGrad.addColorStop(0, 'rgba(32, 24, 15, 0.04)');
        edgeGrad.addColorStop(1, 'rgba(24, 18, 10, 0.56)');
      }
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(0, 0, 128, 128);

      // Subtle random grime/drip/crease specks near perimeter
      for (let i = 0; i < 18; i++) {
        const px = i % 2 === 0 ? Math.random() * 34 : 94 + Math.random() * 34;
        const py = Math.random() * 128;
        ctx.fillStyle =
          kind === 'wet'
            ? 'rgba(10, 26, 36, 0.35)'
            : kind === 'dust'
            ? 'rgba(182, 146, 98, 0.32)'
            : 'rgba(26, 18, 10, 0.34)';
        ctx.beginPath();
        ctx.arc(px, py, 3 + Math.random() * 7, 0, Math.PI * 2);
        ctx.fill();
      }

      if (kind === 'tornEdge') {
        ctx.fillStyle = 'rgba(22, 18, 12, 0.72)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(30, 0);
        ctx.lineTo(0, 26);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(128, 128);
        ctx.lineTo(96, 128);
        ctx.lineTo(128, 94);
        ctx.closePath();
        ctx.fill();
      }

      const tex = this.track(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      return this.track(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
    };

    const weatherMats = {
      grime: buildWeatherMat('grime'),
      wet: buildWeatherMat('wet'),
      dust: buildWeatherMat('dust'),
      tornEdge: buildWeatherMat('tornEdge'),
    };

    const conditionTint: Record<PosterCondition, number> = {
      clean: 0xeee8d8,
      aged: 0xd9cca2,
      torn: 0xd1c5a3,
      stained: 0xbcae8a,
      wet: 0xa2bfd1,
      dusty: 0xcab28e,
    };

    // Material cache keyed by `${imageUrl}|${condition}` to avoid duplicate GPU materials
    const artMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const tierBaseH: Record<PosterSizeTier, number> = {
      small: 0.44,
      medium: 0.82,
      large: 1.28,
      giant: 1.88,
    };

    wallPaintings.forEach((wp, index) => {
      let baseX: number;
      let baseZ: number;
      if (wp.isPillarMount && wp.pillarWorldX !== undefined && wp.pillarWorldZ !== undefined) {
        // Concrete pillars are 0.84m wide -> face at 0.42 + 0.018
        baseX = wp.pillarWorldX + wp.nx * 0.438;
        baseZ = wp.pillarWorldZ + wp.nz * 0.438;
      } else {
        const wallCenter = cellToWorld(wp.wx, wp.wz, cellSize);
        baseX = wallCenter.x + wp.nx * (cellSize * 0.5 + 0.022);
        baseZ = wallCenter.z + wp.nz * (cellSize * 0.5 + 0.022);
      }

      // Wall tangent vector (local +X when rotated by atan2(nx, nz))
      const tx = wp.nz;
      const tz = -wp.nx;

      const group = new THREE.Group();
      group.position.set(baseX, wp.heightOffset, baseZ);
      group.rotation.y = Math.atan2(wp.nx, wp.nz);
      group.rotation.z = wp.tilt;
      this.root.add(group);

      const featuredEntry = NEW_FEATURED_IMAGES.find((f) => f.imageUrl === wp.imageUrl);
      const discoveryEntry: WallPaintingInstance = {
        id: index,
        position: new THREE.Vector3(baseX, wp.heightOffset, baseZ),
        normal: new THREE.Vector3(wp.nx, 0, wp.nz),
        imageUrl: wp.imageUrl,
        titleAr: featuredEntry?.titleAr ?? 'صورة جدارية',
        discovered: false,
      };
      this.wallPaintings.push(discoveryEntry);

      loadSharedPosterTexture(wp.imageUrl).then((loaded) => {
        if (this.disposed) return;

        const matKey = `${wp.imageUrl}|${wp.condition}`;
        let artMat = artMatCache.get(matKey);
        if (!artMat) {
          artMat = this.track(
            new THREE.MeshStandardMaterial({
              map: loaded.texture,
              color: conditionTint[wp.condition],
              roughness: wp.condition === 'wet' ? 0.24 : 0.74,
              metalness: wp.condition === 'wet' ? 0.16 : 0.04,
            })
          );
          artMatCache.set(matKey, artMat);
        }

        const isOuterWall =
          wp.wx === 0 || wp.wz === 0 || wp.wx === width - 1 || wp.wz === height - 1;
        const isRuinedShortWall =
          levelId === 6 && !isOuterWall && (wp.wx + wp.wz) % 3 === 0;

        // Preserve original aspect ratio strictly; scale down proportionally if constrained
        let h = tierBaseH[wp.sizeTier] * (0.94 + (index % 5) * 0.03);
        let w = h * loaded.aspect;
        const maxW = wp.isPillarMount ? 0.72 : cellSize * 0.84;
        const maxH = wp.isPillarMount
          ? 1.15
          : isRuinedShortWall
          ? wallHeight * 0.72 - 0.35
          : wallHeight - (levelId === 2 ? 0.65 : 0.42);
        if (w > maxW) {
          const s = maxW / w;
          w = maxW;
          h *= s;
        }
        if (h > maxH) {
          const s = maxH / h;
          h = maxH;
          w *= s;
        }

        // Clamp lateral & vertical offsets so poster never overhangs edges, water, floor, or ceiling
        const maxLat = wp.isPillarMount ? 0 : Math.max(0, cellSize * 0.46 - w * 0.5);
        const clampedLat = Math.max(-maxLat, Math.min(maxLat, wp.lateralOffset));
        const safeTop = isRuinedShortWall
          ? wallHeight * 0.72 - 0.14
          : levelId === 2
          ? wallHeight - 0.48
          : wallHeight - 0.16;
        const minBottom = levelId === 5 ? 0.5 : 0.24;
        const clampedY = Math.max(
          minBottom + h * 0.5,
          Math.min(safeTop - h * 0.5, wp.heightOffset)
        );

        const finalX = baseX + tx * clampedLat;
        const finalZ = baseZ + tz * clampedLat;
        group.position.set(finalX, clampedY, finalZ);
        discoveryEntry.position.copy(group.position);

        // Contact drop shadow on wall
        const shadowPlane = new THREE.Mesh(
          this.track(new THREE.PlaneGeometry(w + 0.14, h + 0.14)),
          shadowMat
        );
        shadowPlane.position.z = -0.011;
        group.add(shadowPlane);

        if (wp.variant === 'frame') {
          const border = Math.max(0.06, Math.min(0.12, h * 0.09));
          const back = new THREE.Mesh(
            this.track(new THREE.BoxGeometry(w + border, h + border, 0.024)),
            frameMat
          );
          back.position.z = -0.004;
          group.add(back);
        } else {
          const paperPad = Math.max(0.035, Math.min(0.09, h * 0.07));
          const paper = new THREE.Mesh(
            this.track(new THREE.BoxGeometry(w + paperPad, h + paperPad, 0.006)),
            wp.variant === 'torn' ? tornPaperMat : backingMat
          );
          paper.position.z = -0.003;
          group.add(paper);

          const tapeScale = Math.max(0.65, Math.min(1.25, w * 0.9));
          const t1 = new THREE.Mesh(tapeGeo, tapeMat);
          t1.scale.x = tapeScale;
          t1.position.set(-w * 0.36, h * 0.5 + 0.012, 0.009);
          t1.rotation.z = 0.24;
          group.add(t1);

          // Damaged/torn posters sometimes hang from a single corner tape strip
          if (wp.variant !== 'torn' || index % 2 === 0) {
            const t2 = new THREE.Mesh(tapeGeo, tapeMat);
            t2.scale.x = tapeScale;
            t2.position.set(w * 0.36, h * 0.5 + 0.012, 0.009);
            t2.rotation.z = -0.22;
            group.add(t2);
          }
        }

        const photo = new THREE.Mesh(this.track(new THREE.PlaneGeometry(w, h)), artMat);
        photo.position.z = 0.01;
        group.add(photo);

        if (wp.condition !== 'clean') {
          const overlayMat =
            wp.condition === 'wet'
              ? weatherMats.wet
              : wp.condition === 'dusty'
              ? weatherMats.dust
              : wp.condition === 'torn'
              ? weatherMats.tornEdge
              : weatherMats.grime;
          const overlay = new THREE.Mesh(this.track(new THREE.PlaneGeometry(w, h)), overlayMat);
          overlay.position.z = 0.014;
          group.add(overlay);
        }
      });
    });
  }

  private buildWallMarkings(): void {
    const { wallMarkings, cellSize } = this.maze;
    if (wallMarkings.length === 0) return;

    const kinds: ('scratches' | 'eye' | 'arrows' | 'stain')[] = [
      'scratches',
      'eye',
      'arrows',
      'stain',
    ];
    const matMap = new Map<string, THREE.MeshStandardMaterial>();

    for (const kind of kinds) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, 256, 256);

      if (kind === 'scratches') {
        ctx.strokeStyle = 'rgba(28, 22, 16, 0.78)';
        ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          ctx.lineWidth = 4 + (i % 2) * 3;
          ctx.beginPath();
          ctx.moveTo(46 + i * 32, 32 + (i % 3) * 14);
          ctx.lineTo(68 + i * 30, 215 - (i % 2) * 20);
          ctx.stroke();
        }
      } else if (kind === 'eye') {
        ctx.strokeStyle = 'rgba(22, 18, 16, 0.85)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(28, 128);
        ctx.quadraticCurveTo(128, 48, 228, 128);
        ctx.quadraticCurveTo(128, 208, 28, 128);
        ctx.stroke();
        ctx.fillStyle = 'rgba(120, 24, 20, 0.78)';
        ctx.beginPath();
        ctx.arc(128, 128, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(10, 8, 8, 0.9)';
        ctx.beginPath();
        ctx.arc(128, 128, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'arrows') {
        ctx.strokeStyle = 'rgba(32, 26, 20, 0.75)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(40, 128);
        ctx.lineTo(204, 128);
        ctx.lineTo(154, 82);
        ctx.moveTo(204, 128);
        ctx.lineTo(154, 174);
        ctx.stroke();
      } else {
        const grad = ctx.createRadialGradient(128, 112, 10, 128, 128, 105);
        grad.addColorStop(0, 'rgba(32, 20, 14, 0.68)');
        grad.addColorStop(1, 'rgba(32, 20, 14, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);
      }

      const tex = this.track(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      matMap.set(
        kind,
        this.track(
          new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            roughness: 0.95,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        )
      );
    }

    const geo = this.track(new THREE.PlaneGeometry(0.95, 0.95));
    wallMarkings.forEach((wm) => {
      const wallCenter = cellToWorld(wm.wx, wm.wz, cellSize);
      const mesh = new THREE.Mesh(geo, matMap.get(wm.kind)!);
      mesh.position.set(
        wallCenter.x + wm.nx * (cellSize * 0.5 + 0.015),
        wm.heightOffset,
        wallCenter.z + wm.nz * (cellSize * 0.5 + 0.015)
      );
      mesh.rotation.y = Math.atan2(wm.nx, wm.nz);
      this.root.add(mesh);
    });
  }

  private buildCollectibles(): void {
    const levelCol = LEVEL_COLLECTIBLES[this.maze.levelId];
    const accentHex = new THREE.Color(levelCol.accentColor).getHex();
    const auraTex = this.track(createPhotoAuraTexture(levelCol.accentColor));
    const auraMat = this.track(
      new THREE.MeshBasicMaterial({
        map: auraTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const ringGeo = this.track(new THREE.RingGeometry(0.34, 0.45, 24));
    const ringMat = this.track(
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const spriteMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        side: THREE.DoubleSide,
      })
    );

    loadMonsterFaceTexture(levelCol.imageUrl, 'custom', levelCol.accentColor).then((loaded) => {
      if (this.disposed) {
        loaded.texture.dispose();
        return;
      }
      this.disposables.push(loaded.texture);
      spriteMat.map = loaded.texture;
      spriteMat.needsUpdate = true;

      const h = 0.88;
      const w = Math.min(1.1, h * loaded.aspect);
      const planeGeo = this.track(new THREE.PlaneGeometry(w, h));
      const auraGeo = this.track(new THREE.PlaneGeometry(w * 1.55, h * 1.55));
      for (const c of this.collectibles) {
        const mesh = c.billboard.children.find((ch) => ch.name === 'collectibleSprite') as
          | THREE.Mesh
          | undefined;
        const aura = c.billboard.children.find((ch) => ch.name === 'collectibleAura') as
          | THREE.Mesh
          | undefined;
        if (mesh) mesh.geometry = planeGeo;
        if (aura) aura.geometry = auraGeo;
      }
    });

    const defaultPlane = this.track(new THREE.PlaneGeometry(0.74, 0.88));
    const defaultAura = this.track(new THREE.PlaneGeometry(1.15, 1.35));

    this.maze.collectibleCells.forEach((cell, index) => {
      const pos = cellToWorld(cell.gx, cell.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const billboard = new THREE.Group();
      billboard.position.set(0, 1.15, 0);

      const auraMesh = new THREE.Mesh(defaultAura, auraMat);
      auraMesh.name = 'collectibleAura';
      auraMesh.position.z = -0.02;

      const spriteMesh = new THREE.Mesh(defaultPlane, spriteMat);
      spriteMesh.name = 'collectibleSprite';
      spriteMesh.position.z = 0.02;

      billboard.add(auraMesh, spriteMesh);

      const floorRing = new THREE.Mesh(ringGeo, ringMat);
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

      group.add(billboard, floorRing);
      this.root.add(group);

      this.collectibles.push({
        id: index,
        position: new THREE.Vector3(pos.x, gy + 1.15, pos.z),
        group,
        billboard,
        collected: false,
        phaseOffset: index * 0.9,
      });
    });

    const lightHex = new THREE.Color(LEVEL_COLLECTIBLES[this.maze.levelId].accentColor).getHex();
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(lightHex, 0, 6.2, 1.7);
      this.root.add(pl);
      this.pooledCollectibleLights.push(pl);
    }
  }

  /**
   * Builds the uncollected Special Monster Book collectibles (3 exclusive photos across the game).
   * Visually distinct golden-violet relic aura & frame so players never confuse them with the 20 items.
   */
  private buildSpecialCollectibles(): void {
    const placements = this.maze.specialCollectibles;
    if (placements.length === 0) return;

    const auraTex = this.track(createPhotoAuraTexture('#c084fc'));
    const auraMat = this.track(
      new THREE.MeshBasicMaterial({
        map: auraTex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const ringGeo = this.track(new THREE.RingGeometry(0.42, 0.56, 26));
    const ringMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const frameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf4c842,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.5,
        roughness: 0.3,
        metalness: 0.75,
      })
    );

    placements.forEach((sp, index) => {
      const pos = cellToWorld(sp.gx, sp.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const billboard = new THREE.Group();
      billboard.position.set(0, 1.25, 0);

      const spriteMat = this.track(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          side: THREE.DoubleSide,
        })
      );

      const auraMesh = new THREE.Mesh(this.track(new THREE.PlaneGeometry(1.35, 1.5)), auraMat);
      auraMesh.name = 'specialAura';
      auraMesh.position.z = -0.03;

      const backFrame = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.88, 0.98, 0.04)),
        frameMat
      );
      backFrame.name = 'specialFrame';
      backFrame.position.z = -0.005;

      const spriteMesh = new THREE.Mesh(
        this.track(new THREE.PlaneGeometry(0.76, 0.86)),
        spriteMat
      );
      spriteMesh.name = 'specialSprite';
      spriteMesh.position.z = 0.024;

      billboard.add(auraMesh, backFrame, spriteMesh);

      const floorRing = new THREE.Mesh(ringGeo, ringMat);
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.05 : 0.035;

      group.add(billboard, floorRing);
      this.root.add(group);

      this.specialCollectibles.push({
        item: sp.item,
        position: new THREE.Vector3(pos.x, gy + 1.25, pos.z),
        group,
        billboard,
        collected: false,
        phaseOffset: index * 1.3 + 0.4,
      });

      loadMonsterFaceTexture(sp.item.imageUrl, 'custom', '#c084fc').then((loaded) => {
        if (this.disposed) {
          loaded.texture.dispose();
          return;
        }
        this.disposables.push(loaded.texture);
        spriteMat.map = loaded.texture;
        spriteMat.needsUpdate = true;

        const h = 0.86;
        const w = Math.min(1.06, h * loaded.aspect);
        spriteMesh.geometry = this.track(new THREE.PlaneGeometry(w, h));
        backFrame.geometry = this.track(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.04));
        auraMesh.geometry = this.track(new THREE.PlaneGeometry(w * 1.65, h * 1.65));
      });
    });

    this.specialLight = new THREE.PointLight(0xc084fc, 0, 7.2, 1.6);
    this.root.add(this.specialLight);
  }

  private buildWaterCups(): void {
    // Almond Drink Cup (كأس اللوز) - 200% energy item with creamy ivory almond-milk styling
    const outerGlassGeo = this.track(new THREE.CylinderGeometry(0.17, 0.12, 0.36, 14, 1, true));
    const baseDiscGeo = this.track(new THREE.CircleGeometry(0.12, 14));
    const almondFillGeo = this.track(new THREE.CylinderGeometry(0.148, 0.108, 0.25, 14));
    const rimGeo = this.track(new THREE.TorusGeometry(0.17, 0.017, 8, 18));
    const haloGeo = this.track(new THREE.RingGeometry(0.28, 0.38, 20));

    const glassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xfff8eb,
        transparent: true,
        opacity: 0.56,
        roughness: 0.15,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    );
    const almondMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf4e3c1,
        emissive: 0xd49b4b,
        emissiveIntensity: 0.65,
        roughness: 0.22,
        metalness: 0.05,
        transparent: true,
        opacity: 0.94,
      })
    );
    const rimMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xfde6ba,
        emissive: 0xe2a856,
        emissiveIntensity: 0.4,
        roughness: 0.25,
      })
    );
    const haloMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xf3c677,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const cupCells = this.maze.almondCupCells ?? this.maze.waterCupCells;
    cupCells.forEach((cell, index) => {
      const pos = cellToWorld(cell.gx, cell.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const cupPivot = new THREE.Group();
      cupPivot.position.set(0, 0.96, 0);

      const outerCup = new THREE.Mesh(outerGlassGeo, glassMat);
      const bottomCap = new THREE.Mesh(baseDiscGeo, glassMat);
      bottomCap.rotation.x = Math.PI / 2;
      bottomCap.position.y = -0.18;

      const almondCore = new THREE.Mesh(almondFillGeo, almondMat);
      almondCore.position.y = -0.04;

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.18;

      cupPivot.add(outerCup, bottomCap, almondCore, rim);

      const floorHalo = new THREE.Mesh(haloGeo, haloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

      group.add(cupPivot, floorHalo);
      this.root.add(group);

      this.waterCups.push({
        id: index,
        position: new THREE.Vector3(pos.x, gy + 0.96, pos.z),
        group,
        cupPivot,
        collected: false,
        phaseOffset: index * 1.45,
      });
    });

    this.waterCupLight = new THREE.PointLight(0xf3c677, 0, 6.2, 1.7);
    this.root.add(this.waterCupLight);
  }

  private buildRedBulls(): void {
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 256;
    const ctx = labelCanvas.getContext('2d')!;

    ctx.fillStyle = '#0d3b99';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(128, 0, 128, 128);
    ctx.fillRect(0, 128, 128, 128);

    const sheen = ctx.createLinearGradient(0, 0, 256, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(128, 128, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 114, 256, 28);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(92, 118, 28, 18);
    ctx.fillRect(136, 118, 28, 18);

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 18);

    const labelTex = this.track(new THREE.CanvasTexture(labelCanvas));
    labelTex.colorSpace = THREE.SRGBColorSpace;

    const bodyGeo = this.track(new THREE.CylinderGeometry(0.115, 0.115, 0.36, 14));
    const neckGeo = this.track(new THREE.CylinderGeometry(0.095, 0.115, 0.05, 14));
    const lidGeo = this.track(new THREE.CylinderGeometry(0.098, 0.098, 0.02, 14));
    const tabGeo = this.track(new THREE.BoxGeometry(0.055, 0.012, 0.032));
    const haloGeo = this.track(new THREE.RingGeometry(0.28, 0.4, 22));

    const bodyMat = this.track(
      new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.28,
        metalness: 0.65,
        emissive: 0x0a255e,
        emissiveIntensity: 0.35,
      })
    );
    const metalSilverMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.22,
        metalness: 0.85,
      })
    );
    const redTabMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xb91c1c,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.6,
      })
    );
    const haloMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    this.maze.redBullCells.forEach((cell, index) => {
      const pos = cellToWorld(cell.gx, cell.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const canPivot = new THREE.Group();
      canPivot.position.set(0, 1.0, 0);
      canPivot.rotation.z = 0.14;

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const neck = new THREE.Mesh(neckGeo, metalSilverMat);
      neck.position.y = 0.205;
      const lid = new THREE.Mesh(lidGeo, metalSilverMat);
      lid.position.y = 0.235;
      const tab = new THREE.Mesh(tabGeo, redTabMat);
      tab.position.set(0.018, 0.25, 0);

      canPivot.add(body, neck, lid, tab);

      const floorHalo = new THREE.Mesh(haloGeo, haloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

      group.add(canPivot, floorHalo);
      this.root.add(group);

      this.redBulls.push({
        id: index,
        position: new THREE.Vector3(pos.x, gy + 1.0, pos.z),
        group,
        canPivot,
        collected: false,
        phaseOffset: index * 1.7,
      });
    });

    this.redBullLight = new THREE.PointLight(0x3b82f6, 0, 6.8, 1.65);
    this.root.add(this.redBullLight);
  }

  private buildBandages(): void {
    const bandageCells = this.maze.bandageCells ?? [];
    if (bandageCells.length === 0) return;

    const rollGeo = this.track(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 14));
    const tailGeo = this.track(new THREE.BoxGeometry(0.18, 0.025, 0.22));
    const crossHGeo = this.track(new THREE.BoxGeometry(0.12, 0.036, 0.025));
    const crossVGeo = this.track(new THREE.BoxGeometry(0.036, 0.12, 0.025));
    const haloGeo = this.track(new THREE.RingGeometry(0.26, 0.36, 20));

    const clothMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf4f4f5,
        emissive: 0x3f3f46,
        emissiveIntensity: 0.3,
        roughness: 0.75,
        metalness: 0.05,
      })
    );
    const crossMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.6,
        roughness: 0.35,
      })
    );
    const haloMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    bandageCells.forEach((cell, index) => {
      const pos = cellToWorld(cell.gx, cell.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const rollPivot = new THREE.Group();
      rollPivot.position.set(0, 0.94, 0);
      rollPivot.rotation.z = 0.22;

      const roll = new THREE.Mesh(rollGeo, clothMat);
      const tail = new THREE.Mesh(tailGeo, clothMat);
      tail.position.set(0.14, -0.04, 0);
      tail.rotation.z = -0.35;

      const cH = new THREE.Mesh(crossHGeo, crossMat);
      cH.position.set(0, 0, 0.148);
      const cV = new THREE.Mesh(crossVGeo, crossMat);
      cV.position.set(0, 0, 0.148);

      rollPivot.add(roll, tail, cH, cV);

      const floorHalo = new THREE.Mesh(haloGeo, haloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

      group.add(rollPivot, floorHalo);
      this.root.add(group);

      this.bandages.push({
        id: index,
        position: new THREE.Vector3(pos.x, gy + 0.94, pos.z),
        group,
        rollPivot,
        collected: false,
        phaseOffset: index * 1.25,
      });
    });

    this.bandageLight = new THREE.PointLight(0xf87171, 0, 5.8, 1.7);
    this.root.add(this.bandageLight);
  }

  private buildBatteries(): void {
    const batteryCells = this.maze.batteryCells ?? [];
    if (batteryCells.length === 0) return;

    const bodyGeo = this.track(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 14));
    const capGeo = this.track(new THREE.CylinderGeometry(0.112, 0.112, 0.06, 14));
    const nubGeo = this.track(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10));
    const haloGeo = this.track(new THREE.RingGeometry(0.24, 0.34, 20));

    const bodyMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x052e16,
        emissive: 0x16a34a,
        emissiveIntensity: 0.5,
        roughness: 0.35,
        metalness: 0.45,
      })
    );
    const copperMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.85,
      })
    );
    const haloMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    batteryCells.forEach((cell, index) => {
      const pos = cellToWorld(cell.gx, cell.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const cellPivot = new THREE.Group();
      cellPivot.position.set(0, 0.96, 0);
      cellPivot.rotation.z = 0.2;

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const topCap = new THREE.Mesh(capGeo, copperMat);
      topCap.position.y = 0.17;
      const nub = new THREE.Mesh(nubGeo, copperMat);
      nub.position.y = 0.22;
      cellPivot.add(body, topCap, nub);

      const floorHalo = new THREE.Mesh(haloGeo, haloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

      group.add(cellPivot, floorHalo);
      this.root.add(group);

      this.batteries.push({
        id: index,
        position: new THREE.Vector3(pos.x, gy + 0.96, pos.z),
        group,
        cellPivot,
        collected: false,
        phaseOffset: index * 1.1,
      });
    });

    this.batteryLight = new THREE.PointLight(0x4ade80, 0, 5.8, 1.7);
    this.root.add(this.batteryLight);
  }

  private buildAmmos(): void {
    const ammoCells = this.maze.ammoCells ?? [];
    if (ammoCells.length === 0) return;

    const coreGeo = this.track(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 12));
    const frameGeo = this.track(new THREE.BoxGeometry(0.24, 0.28, 0.14));
    const haloGeo = this.track(new THREE.RingGeometry(0.26, 0.36, 20));

    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
    const frameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.4,
        metalness: 0.78,
      })
    );
    const haloMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    ammoCells.forEach((cell, index) => {
      const pos = cellToWorld(cell.gx, cell.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const cellPivot = new THREE.Group();
      cellPivot.position.set(0, 1.02, 0);
      cellPivot.rotation.z = -0.18;

      const core = new THREE.Mesh(coreGeo, coreMat);
      const frame = new THREE.Mesh(frameGeo, frameMat);
      cellPivot.add(frame, core);

      const floorHalo = new THREE.Mesh(haloGeo, haloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

      group.add(cellPivot, floorHalo);
      this.root.add(group);

      this.ammos.push({
        id: index,
        position: new THREE.Vector3(pos.x, gy + 1.02, pos.z),
        group,
        cellPivot,
        collected: false,
        phaseOffset: index * 1.4,
      });
    });

    this.ammoLight = new THREE.PointLight(0x22d3ee, 0, 6.2, 1.7);
    this.root.add(this.ammoLight);
  }

  public setCollectibleCollected(idx: number, collected: boolean): void {
    const item = this.collectibles[idx];
    if (!item) return;
    item.collected = collected;
    item.group.visible = !collected;
  }

  public setSpecialCollected(specialId: string, collected: boolean): void {
    const sc = this.specialCollectibles.find((s) => s.item.id === specialId);
    if (!sc) return;
    sc.collected = collected;
    sc.group.visible = !collected;
  }

  public setWaterCupCollected(idx: number, collected: boolean): void {
    const wc = this.waterCups[idx];
    if (!wc) return;
    wc.collected = collected;
    wc.group.visible = !collected;
  }

  public setRedBullCollected(idx: number, collected: boolean): void {
    const rb = this.redBulls[idx];
    if (!rb) return;
    rb.collected = collected;
    rb.group.visible = !collected;
  }

  public setBandageCollected(idx: number, collected: boolean): void {
    const bd = this.bandages[idx];
    if (!bd) return;
    bd.collected = collected;
    bd.group.visible = !collected;
  }

  public setBatteryCollected(idx: number, collected: boolean): void {
    const bat = this.batteries[idx];
    if (!bat) return;
    bat.collected = collected;
    bat.group.visible = !collected;
  }

  public setAmmoCollected(idx: number, collected: boolean): void {
    const ammo = this.ammos[idx];
    if (!ammo) return;
    ammo.collected = collected;
    ammo.group.visible = !collected;
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: number, count: number, maxLife: number): void {
    if (!this.sharedSparkGeo) return;
    let mat = this.sharedSparkMats.get(colorHex);
    if (!mat) {
      mat = this.track(new THREE.MeshBasicMaterial({ color: colorHex }));
      this.sharedSparkMats.set(colorHex, mat);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sharedSparkGeo, mat);
      m.position.copy(pos);
      const angle = (i / count) * Math.PI * 2;
      const speed = 1.6 + Math.random() * 2.4;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        1.2 + Math.random() * 2.3,
        Math.sin(angle) * speed
      );
      this.root.add(m);
      this.sparks.push({ mesh: m, vel, life: maxLife, maxLife });
    }
  }

  public spawnCollectBurst(pos: THREE.Vector3): void {
    const hex = new THREE.Color(LEVEL_COLLECTIBLES[this.maze.levelId].accentColor).getHex();
    this.spawnBurst(pos, hex, 12, 0.55);
  }

  public spawnSpecialBurst(pos: THREE.Vector3): void {
    this.spawnBurst(pos, 0xc084fc, 14, 0.65);
    this.spawnBurst(pos, 0xf4c842, 8, 0.55);
  }

  public spawnWaterCupBurst(pos: THREE.Vector3): void {
    this.spawnBurst(pos, 0xf3c677, 14, 0.6);
  }

  public spawnAlmondCupBurst(pos: THREE.Vector3): void {
    this.spawnBurst(pos, 0xf3c677, 14, 0.6);
    this.spawnBurst(pos, 0xfff3d1, 6, 0.45);
  }

  public spawnRedBullBurst(pos: THREE.Vector3): void {
    this.spawnBurst(pos, 0x2563eb, 10, 0.65);
    this.spawnBurst(pos, 0xef4444, 8, 0.6);
  }

  public spawnBandageBurst(pos: THREE.Vector3): void {
    this.spawnBurst(pos, 0xf4f4f5, 8, 0.55);
    this.spawnBurst(pos, 0xef4444, 8, 0.55);
  }

  public spawnBatteryBurst(pos: THREE.Vector3): void {
    this.spawnBurst(pos, 0x22c55e, 10, 0.55);
    this.spawnBurst(pos, 0xf59e0b, 6, 0.48);
  }

  public spawnAmmoBurst(pos: THREE.Vector3): void {
    this.spawnBurst(pos, 0x22d3ee, 12, 0.6);
    this.spawnBurst(pos, 0xffffff, 5, 0.45);
  }

  public spawnPulseTracer(start: THREE.Vector3, end: THREE.Vector3, hitMonster: boolean): void {
    const delta = new THREE.Vector3().subVectors(end, start);
    const len = delta.length();
    if (len < 0.05) return;

    const geo = new THREE.CylinderGeometry(hitMonster ? 0.036 : 0.022, hitMonster ? 0.044 : 0.028, len, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: hitMonster ? 0x67e8f9 : 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).addScaledVector(delta, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    this.root.add(mesh);
    this.pulseTracers.push({ mesh, mat, geo, life: 0.14, maxLife: 0.14 });
    if (hitMonster) {
      this.spawnBurst(end, 0x38bdf8, 8, 0.38);
    }
  }

  public spawnMonsterDissolveBurst(pos: THREE.Vector3, colorHex = '#38bdf8'): void {
    const hex = new THREE.Color(colorHex).getHex();
    this.spawnBurst(pos, hex, 16, 0.72);
    this.spawnBurst(pos, 0xe0f2fe, 8, 0.58);
  }

  private createArabicSignTexture(
    title: string,
    sub: string,
    bgHex: string,
    borderHex: string,
    textHex: string
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 176);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textHex;
    ctx.font = 'bold 42px Cairo, Tajawal, sans-serif';
    ctx.fillText(title, 256, 72);
    ctx.fillStyle = '#e5dec8';
    ctx.font = '600 28px Cairo, Tajawal, sans-serif';
    ctx.fillText(sub, 256, 134);

    const tex = this.track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createClueBadgeTexture(clue: PuzzleCluePlacement): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 144;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#12100a';
    ctx.fillRect(0, 0, 384, 144);
    ctx.strokeStyle =
      clue.puzzleIndex === 0 ? '#f59e0b' : clue.puzzleIndex === 1 ? '#38bdf8' : '#a855f7';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 374, 134);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d6c89e';
    ctx.font = 'bold 24px Cairo, Tajawal, sans-serif';
    const puzzleLabel =
      clue.puzzleIndex === 0 ? 'دليل اللغز ١' : clue.puzzleIndex === 1 ? 'دليل اللغز ٢' : 'دليل اللغز ٣';
    ctx.fillText(puzzleLabel, 192, 34);

    const COLOR_HEX: Record<ColorTokenId, string> = {
      red: '#ef4444',
      cyan: '#22d3ee',
      gold: '#f59e0b',
      emerald: '#10b981',
      violet: '#a855f7',
    };

    if (clue.symbolId) {
      this.drawSymbolOnCanvas(ctx, clue.symbolId, 114, 92, 22, '#38bdf8');
      ctx.fillStyle = '#fff5d6';
      ctx.font = 'bold 34px Cairo, Tajawal, sans-serif';
      ctx.fillText(clue.badgeText, 232, 94);
    } else if (clue.colorId) {
      const hex = COLOR_HEX[clue.colorId] ?? '#f59e0b';
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(82, 92, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fff5d6';
      ctx.font = 'bold 30px Cairo, Tajawal, sans-serif';
      ctx.fillText(clue.badgeText, 230, 94);
    } else if (clue.clockTime) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 34px Cairo, Tajawal, sans-serif';
      ctx.fillText(clue.badgeText, 192, 94);
    } else if (clue.patternToken) {
      ctx.fillStyle = '#c084fc';
      ctx.font = 'bold 36px Cairo, Tajawal, sans-serif';
      ctx.fillText(clue.badgeText, 192, 94);
    } else if (clue.logicStatementAr) {
      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 17px Cairo, Tajawal, sans-serif';
      const words = clue.logicStatementAr.split(' ');
      const midPt = Math.ceil(words.length / 2);
      ctx.fillText(words.slice(0, midPt).join(' '), 192, 78);
      ctx.fillText(words.slice(midPt).join(' '), 192, 108);
    } else if (typeof clue.countValue === 'number') {
      const count = clue.countValue;
      const startX = 192 - ((count - 1) * 34) / 2;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(startX + i * 34, 96, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (typeof clue.cipherDigit === 'string') {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 36px Cairo, Tajawal, sans-serif';
      ctx.fillText(clue.badgeText, 192, 94);
    } else {
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 30px Cairo, Tajawal, sans-serif';
      ctx.fillText(clue.badgeText, 192, 94);
    }

    const tex = this.track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private drawSymbolOnCanvas(
    ctx: CanvasRenderingContext2D,
    sym: PuzzleSymbolId,
    cx: number,
    cy: number,
    r: number,
    color: string
  ): void {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3.5;
    if (sym === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.8);
      ctx.lineTo(cx - r * 0.9, cy + r * 0.8);
      ctx.closePath();
      ctx.stroke();
    } else if (sym === 'eye') {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (sym === 'crescent') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, 0.35, Math.PI * 2 - 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + r * 0.3, cy, r * 0.65, 0.6, Math.PI * 2 - 0.6);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx - r * 0.35, cy, r * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.04, cy);
      ctx.lineTo(cx + r * 0.85, cy);
      ctx.lineTo(cx + r * 0.85, cy + r * 0.36);
      ctx.moveTo(cx + r * 0.55, cy);
      ctx.lineTo(cx + r * 0.55, cy + r * 0.28);
      ctx.stroke();
    }
    ctx.restore();
  }

  private buildPuzzleTerminals(): void {
    const baseGeo = this.track(new THREE.BoxGeometry(0.76, 1.08, 0.62));
    const headGeo = this.track(new THREE.BoxGeometry(0.68, 0.44, 0.14));
    const screenGeo = this.track(new THREE.PlaneGeometry(0.56, 0.34));
    const orbGeo = this.track(new THREE.OctahedronGeometry(0.18, 0));
    const ringGeo = this.track(new THREE.RingGeometry(0.54, 0.68, 24));

    const bodyMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1b1a16,
        roughness: 0.6,
        metalness: 0.45,
      })
    );

    this.maze.puzzles.forEach((p) => {
      const pos = cellToWorld(p.gx, p.gz, this.maze.cellSize);
      const gy = this.getGroundHeightAt(pos.x, pos.z);
      const group = new THREE.Group();
      group.position.set(pos.x, gy, pos.z);

      const accentHex = new THREE.Color(p.accentColor).getHex();
      const screenMat = this.track(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.85,
          roughness: 0.25,
        })
      );
      const ringMat = this.track(
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );

      const pedestal = new THREE.Mesh(baseGeo, bodyMat);
      pedestal.position.y = 0.54;
      const head = new THREE.Mesh(headGeo, bodyMat);
      head.position.set(0, 1.26, 0);
      const screenF = new THREE.Mesh(screenGeo, screenMat);
      screenF.position.set(0, 1.26, 0.08);
      const screenB = new THREE.Mesh(screenGeo, screenMat);
      screenB.position.set(0, 1.26, -0.08);
      screenB.rotation.y = Math.PI;

      const orbMesh = new THREE.Mesh(orbGeo, screenMat);
      orbMesh.position.set(0, 1.72, 0);

      const floorRing = new THREE.Mesh(ringGeo, ringMat);
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

      const light = new THREE.PointLight(accentHex, 1.85, 7.2, 1.6);
      light.position.set(0, 1.75, 0);

      group.add(pedestal, head, screenF, screenB, orbMesh, floorRing, light);
      this.root.add(group);

      this.puzzleTerminals.push({
        puzzle: p,
        position: new THREE.Vector3(pos.x, gy + 1.25, pos.z),
        group,
        orbMesh,
        screenMat,
        ringMat,
        light,
      });
    });
  }

  public markPuzzleSolved(puzzleIndex: number): void {
    const term = this.puzzleTerminals.find((t) => t.puzzle.index === puzzleIndex);
    if (!term) return;
    term.puzzle.solved = true;
    term.screenMat.color.setHex(0x22c55e);
    term.screenMat.emissive.setHex(0x16a34a);
    term.ringMat.color.setHex(0x22c55e);
    term.light.color.setHex(0x22c55e);
    term.light.intensity = 2.4;
  }

  private buildPuzzleClueBoards(): void {
    const { cellSize } = this.maze;
    const frameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x262116,
        roughness: 0.72,
        metalness: 0.25,
      })
    );
    const backingGeo = this.track(new THREE.BoxGeometry(1.06, 1.22, 0.04));
    const plaqueGeo = this.track(new THREE.PlaneGeometry(0.96, 0.34));

    for (const puzzle of this.maze.puzzles) {
      for (const clue of puzzle.clues) {
        const wallCenter = cellToWorld(clue.wx, clue.wz, cellSize);
        const isWallFace = clue.nx !== 0 || clue.nz !== 0;
        const posX = isWallFace
          ? wallCenter.x + clue.nx * (cellSize * 0.5 + 0.032)
          : wallCenter.x;
        const posZ = isWallFace
          ? wallCenter.z + clue.nz * (cellSize * 0.5 + 0.032)
          : wallCenter.z;
        const gy = this.getGroundHeightAt(posX, posZ);

        const group = new THREE.Group();
        group.position.set(posX, gy + 1.56, posZ);
        group.rotation.y = Math.atan2(clue.nx, clue.nz);

        const backing = new THREE.Mesh(backingGeo, frameMat);
        group.add(backing);

        const badgeTex = this.createClueBadgeTexture(clue);
        const badgeMat = this.track(
          new THREE.MeshBasicMaterial({ map: badgeTex })
        );
        const badgeMesh = new THREE.Mesh(plaqueGeo, badgeMat);
        badgeMesh.position.set(0, -0.38, 0.026);
        group.add(badgeMesh);

        const imgMat = this.track(
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        const imgMesh = new THREE.Mesh(
          this.track(new THREE.PlaneGeometry(0.92, 0.66)),
          imgMat
        );
        imgMesh.position.set(0, 0.16, 0.026);
        group.add(imgMesh);

        this.root.add(group);

        this.puzzleClues.push({
          clue,
          position: new THREE.Vector3(posX, gy + 1.56, posZ),
          discovered: false,
        });

        loadSharedPosterTexture(clue.imageUrl).then((loaded) => {
          if (this.disposed) return;
          imgMat.map = loaded.texture;
          imgMat.needsUpdate = true;
          const maxH = 0.66;
          const maxW = 0.92;
          let w = maxH * loaded.aspect;
          let h = maxH;
          if (w > maxW) {
            w = maxW;
            h = maxW / loaded.aspect;
          }
          imgMesh.geometry = this.track(new THREE.PlaneGeometry(w, h));
        });
      }
    }
  }

  private buildExitDoor(): void {
    const pos = cellToWorld(this.maze.exitDoor.gx, this.maze.exitDoor.gz, this.maze.cellSize);
    const gy = this.getGroundHeightAt(pos.x, pos.z);
    const group = new THREE.Group();
    group.position.set(pos.x, gy, pos.z);

    // Orient door frame cleanly against an adjacent solid wall if present
    const { grid } = this.maze;
    const { gx, gz } = this.maze.exitDoor;
    let rotY = 0;
    if (grid[gz]?.[gx - 1] === 1) rotY = Math.PI / 2;
    else if (grid[gz]?.[gx + 1] === 1) rotY = -Math.PI / 2;
    else if (grid[gz + 1]?.[gx] === 1) rotY = Math.PI;
    group.rotation.y = rotY;

    const frameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x26292e,
        roughness: 0.45,
        metalness: 0.72,
      })
    );
    const panelMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x3b1816,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.45,
        roughness: 0.4,
        metalness: 0.55,
      })
    );

    const postGeo = this.track(new THREE.BoxGeometry(0.18, 2.5, 0.22));
    const lintelGeo = this.track(new THREE.BoxGeometry(1.76, 0.22, 0.24));
    const doorGeo = this.track(new THREE.BoxGeometry(1.38, 2.28, 0.1));

    const leftPost = new THREE.Mesh(postGeo, frameMat);
    leftPost.position.set(-0.78, 1.25, 0);
    const rightPost = new THREE.Mesh(postGeo, frameMat);
    rightPost.position.set(0.78, 1.25, 0);
    const lintel = new THREE.Mesh(lintelGeo, frameMat);
    lintel.position.set(0, 2.45, 0);
    const panel = new THREE.Mesh(doorGeo, panelMat);
    panel.position.set(0, 1.16, 0);

    const lockedTex = this.createArabicSignTexture(
      'مخرج النجاة — مغلق',
      'حل الألغاز الثلاثة للفتح',
      '#1e0b0a',
      '#ef4444',
      '#fca5a5'
    );
    const unlockedTex = this.createArabicSignTexture(
      'مخرج النجاة — مفتوح!',
      'اضغط [E] للمغادرة',
      '#082213',
      '#22c55e',
      '#86efac'
    );

    const signMat = this.track(new THREE.MeshBasicMaterial({ map: lockedTex, side: THREE.DoubleSide }));
    const signGeo = this.track(new THREE.PlaneGeometry(1.56, 0.56));
    const signF = new THREE.Mesh(signGeo, signMat);
    signF.position.set(0, 2.86, 0.13);
    const signB = new THREE.Mesh(signGeo, signMat);
    signB.position.set(0, 2.86, -0.13);
    signB.rotation.y = Math.PI;

    const haloGeo = this.track(new THREE.RingGeometry(0.8, 0.98, 24));
    const haloMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.name = 'exitFloorHalo';
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = this.maze.levelId === 5 ? this.waterBaseY + 0.04 : 0.03;

    const light = new THREE.PointLight(0xef4444, 2.2, 9.0, 1.5);
    light.position.set(0, 2.2, 0);

    group.add(leftPost, rightPost, lintel, panel, signF, signB, halo, light);
    this.root.add(group);

    this.exitDoorObj = {
      position: new THREE.Vector3(pos.x, gy + 1.4, pos.z),
      group,
      panelMat,
      signMat,
      lockedTex,
      unlockedTex,
      light,
      unlocked: false,
    };
  }

  public setExitUnlocked(unlocked: boolean): void {
    if (!this.exitDoorObj) return;
    this.exitDoorObj.unlocked = unlocked;
    const halo = this.exitDoorObj.group.getObjectByName('exitFloorHalo') as THREE.Mesh | undefined;
    if (unlocked) {
      this.exitDoorObj.panelMat.color.setHex(0x14532d);
      this.exitDoorObj.panelMat.emissive.setHex(0x22c55e);
      this.exitDoorObj.panelMat.emissiveIntensity = 0.72;
      this.exitDoorObj.signMat.map = this.exitDoorObj.unlockedTex;
      this.exitDoorObj.signMat.needsUpdate = true;
      this.exitDoorObj.light.color.setHex(0x22c55e);
      this.exitDoorObj.light.intensity = 3.1;
      if (halo) (halo.material as THREE.MeshBasicMaterial).color.setHex(0x22c55e);
    } else {
      this.exitDoorObj.panelMat.color.setHex(0x3b1816);
      this.exitDoorObj.panelMat.emissive.setHex(0x7f1d1d);
      this.exitDoorObj.panelMat.emissiveIntensity = 0.45;
      this.exitDoorObj.signMat.map = this.exitDoorObj.lockedTex;
      this.exitDoorObj.signMat.needsUpdate = true;
      this.exitDoorObj.light.color.setHex(0xef4444);
      this.exitDoorObj.light.intensity = 2.2;
      if (halo) (halo.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    onElectricalFlash?: () => void
  ): void {
    // Billboard floating regular collectibles
    const activeCollectibles: { c: CollectibleInstance; d2: number }[] = [];
    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.billboard.position.y = 1.18 + Math.sin(elapsed * 2.3 + c.phaseOffset) * 0.12;
      c.billboard.lookAt(playerPos.x, c.group.position.y + c.billboard.position.y, playerPos.z);
      const dx = c.position.x - playerPos.x;
      const dz = c.position.z - playerPos.z;
      activeCollectibles.push({ c, d2: dx * dx + dz * dz });
    }
    activeCollectibles.sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < this.pooledCollectibleLights.length; i++) {
      const pl = this.pooledCollectibleLights[i];
      const target = activeCollectibles[i];
      if (target) {
        pl.position.set(
          target.c.position.x,
          target.c.group.position.y + target.c.billboard.position.y,
          target.c.position.z
        );
        pl.intensity = 1.35;
      } else {
        pl.intensity = 0;
      }
    }

    // Billboard uncollected Special Monster Collectibles
    let nearestSpecial: SpecialCollectibleInstance | null = null;
    let nearestSpecD2 = Infinity;
    for (const sc of this.specialCollectibles) {
      if (sc.collected) continue;
      sc.billboard.position.y = 1.25 + Math.sin(elapsed * 2.0 + sc.phaseOffset) * 0.12;
      sc.billboard.lookAt(
        playerPos.x,
        sc.group.position.y + sc.billboard.position.y,
        playerPos.z
      );
      const dx = sc.position.x - playerPos.x;
      const dz = sc.position.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestSpecD2) {
        nearestSpecD2 = d2;
        nearestSpecial = sc;
      }
    }
    if (this.specialLight) {
      if (nearestSpecial) {
        this.specialLight.position.set(
          nearestSpecial.position.x,
          nearestSpecial.group.position.y + nearestSpecial.billboard.position.y,
          nearestSpecial.position.z
        );
        this.specialLight.intensity = 1.85 + Math.sin(elapsed * 3.8) * 0.35;
      } else {
        this.specialLight.intensity = 0;
      }
    }

    // Animate uncollected 3D Water Cups
    let nearestCup: WaterCupInstance | null = null;
    let nearestCupD2 = Infinity;
    for (const wc of this.waterCups) {
      if (wc.collected) continue;
      wc.cupPivot.rotation.y = elapsed * 1.65 + wc.phaseOffset;
      wc.cupPivot.position.y = 0.96 + Math.sin(elapsed * 2.5 + wc.phaseOffset) * 0.1;
      const dx = wc.position.x - playerPos.x;
      const dz = wc.position.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestCupD2) {
        nearestCupD2 = d2;
        nearestCup = wc;
      }
    }
    if (this.waterCupLight) {
      if (nearestCup) {
        this.waterCupLight.position.set(
          nearestCup.position.x,
          nearestCup.group.position.y + nearestCup.cupPivot.position.y,
          nearestCup.position.z
        );
        this.waterCupLight.intensity = 1.65;
      } else {
        this.waterCupLight.intensity = 0;
      }
    }

    // Animate uncollected 3D Red Bull cans
    let nearestRB: RedBullInstance | null = null;
    let nearestRBD2 = Infinity;
    for (const rb of this.redBulls) {
      if (rb.collected) continue;
      rb.canPivot.rotation.y = elapsed * 1.9 + rb.phaseOffset;
      rb.canPivot.position.y = 1.0 + Math.sin(elapsed * 2.7 + rb.phaseOffset) * 0.11;
      const dx = rb.position.x - playerPos.x;
      const dz = rb.position.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestRBD2) {
        nearestRBD2 = d2;
        nearestRB = rb;
      }
    }
    if (this.redBullLight) {
      if (nearestRB) {
        this.redBullLight.position.set(
          nearestRB.position.x,
          nearestRB.group.position.y + nearestRB.canPivot.position.y,
          nearestRB.position.z
        );
        this.redBullLight.intensity = 2.0 + Math.sin(elapsed * 4.5) * 0.35;
      } else {
        this.redBullLight.intensity = 0;
      }
    }

    // Animate uncollected 3D Bandages
    let nearestBandage: BandageInstance | null = null;
    let nearestBandageD2 = Infinity;
    for (const bd of this.bandages) {
      if (bd.collected) continue;
      bd.rollPivot.rotation.y = elapsed * 1.55 + bd.phaseOffset;
      bd.rollPivot.position.y = 0.94 + Math.sin(elapsed * 2.4 + bd.phaseOffset) * 0.09;
      const dx = bd.position.x - playerPos.x;
      const dz = bd.position.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestBandageD2) {
        nearestBandageD2 = d2;
        nearestBandage = bd;
      }
    }
    if (this.bandageLight) {
      if (nearestBandage) {
        this.bandageLight.position.set(
          nearestBandage.position.x,
          nearestBandage.group.position.y + nearestBandage.rollPivot.position.y,
          nearestBandage.position.z
        );
        this.bandageLight.intensity = 1.5 + Math.sin(elapsed * 3.5) * 0.25;
      } else {
        this.bandageLight.intensity = 0;
      }
    }

    // Animate uncollected 3D Batteries
    let nearestBat: BatteryInstance | null = null;
    let nearestBatD2 = Infinity;
    for (const bat of this.batteries) {
      if (bat.collected) continue;
      bat.cellPivot.rotation.y = elapsed * 1.7 + bat.phaseOffset;
      bat.cellPivot.position.y = 0.96 + Math.sin(elapsed * 2.5 + bat.phaseOffset) * 0.1;
      const dx = bat.position.x - playerPos.x;
      const dz = bat.position.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestBatD2) {
        nearestBatD2 = d2;
        nearestBat = bat;
      }
    }
    if (this.batteryLight) {
      if (nearestBat) {
        this.batteryLight.position.set(
          nearestBat.position.x,
          nearestBat.group.position.y + nearestBat.cellPivot.position.y,
          nearestBat.position.z
        );
        this.batteryLight.intensity = 1.6 + Math.sin(elapsed * 3.8) * 0.3;
      } else {
        this.batteryLight.intensity = 0;
      }
    }

    // Animate uncollected 3D Pulse Emitter Ammo Cells
    let nearestAmmo: AmmoInstance | null = null;
    let nearestAmmoD2 = Infinity;
    for (const am of this.ammos) {
      if (am.collected) continue;
      am.cellPivot.rotation.y = elapsed * 2.0 + am.phaseOffset;
      am.cellPivot.position.y = 1.02 + Math.sin(elapsed * 2.8 + am.phaseOffset) * 0.1;
      const dx = am.position.x - playerPos.x;
      const dz = am.position.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestAmmoD2) {
        nearestAmmoD2 = d2;
        nearestAmmo = am;
      }
    }
    if (this.ammoLight) {
      if (nearestAmmo) {
        this.ammoLight.position.set(
          nearestAmmo.position.x,
          nearestAmmo.group.position.y + nearestAmmo.cellPivot.position.y,
          nearestAmmo.position.z
        );
        this.ammoLight.intensity = 1.85 + Math.sin(elapsed * 4.2) * 0.35;
      } else {
        this.ammoLight.intensity = 0;
      }
    }

    // Animate Puzzle Terminals
    for (const term of this.puzzleTerminals) {
      term.orbMesh.rotation.y = elapsed * (term.puzzle.solved ? 1.2 : 2.2);
      term.orbMesh.position.y = 1.72 + Math.sin(elapsed * 2.8 + term.puzzle.index) * 0.08;
    }

    // Level 5 Water World gentle surface ripple, buoy bob, and dripping water droplets
    if (this.waterMesh) {
      this.waterMesh.position.y = this.waterBaseY + Math.sin(elapsed * 1.9) * 0.024;
      const mat = this.waterMesh.material as THREE.MeshStandardMaterial;
      if (mat.map) {
        mat.map.offset.x = (elapsed * 0.025) % 1;
        mat.map.offset.y = (elapsed * 0.018) % 1;
      }
    }
    for (const b of this.buoyPivots) {
      b.group.rotation.z = Math.sin(elapsed * 2.1 + b.phase) * 0.09;
      b.group.position.y = Math.sin(elapsed * 1.9 + b.phase) * 0.025;
    }
    for (const d of this.waterDrips) {
      const cycle = (elapsed * d.speed + d.phase) % 1.0;
      d.mesh.position.y = d.origin.y - cycle * (d.origin.y - this.waterBaseY);
    }

    // Level 6 Desert blowing sandstorm drift
    if (this.sandPoints && this.sandPositions) {
      this.sandPoints.position.set(playerPos.x, 0, playerPos.z);
      const count = this.sandPositions.length / 3;
      const windSpeed = 3.2 + Math.max(0, Math.sin(elapsed * 0.28)) * 4.5;
      for (let i = 0; i < count; i++) {
        let sx = this.sandPositions[i * 3] + dt * windSpeed;
        let sz = this.sandPositions[i * 3 + 2] + dt * 1.1;
        if (sx > 12) sx = -12;
        if (sz > 12) sz = -12;
        this.sandPositions[i * 3] = sx;
        this.sandPositions[i * 3 + 2] = sz;
      }
      (this.sandPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Subtle floating volumetric dust particles centered near player
    if (this.dustPoints && this.dustPositions) {
      this.dustPoints.position.set(playerPos.x, 0, playerPos.z);
      const count = this.dustPositions.length / 3;
      for (let i = 0; i < count; i++) {
        let y = this.dustPositions[i * 3 + 1] + dt * (0.04 + (i % 5) * 0.015);
        if (y > this.maze.wallHeight - 0.2) y = 0.25;
        this.dustPositions[i * 3 + 1] = y;
      }
      (this.dustPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Animate steam puffs in Level 2
    for (const s of this.steamPuffs) {
      const cycle = ((elapsed * s.speed + s.phase) % 2.2) / 2.2;
      s.mesh.position.set(
        s.origin.x + Math.sin(elapsed * 2 + s.phase) * 0.08,
        s.origin.y + cycle * 1.35,
        s.origin.z + Math.cos(elapsed * 2 + s.phase) * 0.08
      );
      s.mesh.scale.setScalar(0.45 + cycle * 1.1);
    }

    // Update burst sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.root.remove(p.mesh);
        this.sparks.splice(i, 1);
      } else {
        p.vel.y -= 6.5 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      }
    }

    // Update Pulse Emitter beam tracers
    for (let i = this.pulseTracers.length - 1; i >= 0; i--) {
      const tr = this.pulseTracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.root.remove(tr.mesh);
        tr.geo.dispose();
        tr.mat.dispose();
        this.pulseTracers.splice(i, 1);
      } else {
        tr.mat.opacity = 0.92 * (tr.life / tr.maxLife);
      }
    }

    // Pooled ceiling lights with erratic flicker & volumetric cone sync
    if (this.lightWorldPositions.length > 0) {
      const ranked = this.lightWorldPositions
        .map((pos, i) => ({
          i,
          pos,
          d2:
            (pos.x - playerPos.x) * (pos.x - playerPos.x) +
            (pos.z - playerPos.z) * (pos.z - playerPos.z),
        }))
        .sort((a, b) => a.d2 - b.d2);

      for (let k = 0; k < this.pooledLights.length; k++) {
        const entry = this.pooledLights[k];
        const target = ranked[k];
        if (!target) {
          entry.light.intensity = 0;
          entry.cone.visible = false;
          continue;
        }
        entry.light.position.copy(target.pos);
        entry.cone.position.set(
          target.pos.x,
          this.maze.wallHeight * 0.44,
          target.pos.z
        );

        if (elapsed >= entry.nextFlickerAt) {
          entry.flickerUntil = elapsed + 0.18 + Math.random() * 0.55;
          entry.nextFlickerAt =
            elapsed + (1.6 + Math.random() * 5.8) * (1.2 - this.levelCfg.flickerChance * 0.55);
        }

        let flicker = 1.0;
        if (elapsed < entry.flickerUntil) {
          const pulse = Math.sin(elapsed * 68 + entry.flickerSeed);
          flicker = pulse > 0.1 ? 0.82 : 0.08;
        }
        entry.light.intensity = entry.baseIntensity * flicker;
        entry.cone.visible = flicker > 0.2;
      }
    }

    // Pooled weak wall sconces
    if (this.sconceWorldPositions.length > 0 && this.pooledSconceLights.length > 0) {
      const rankedSconces = this.sconceWorldPositions
        .map((pos) => ({
          pos,
          d2:
            (pos.x - playerPos.x) * (pos.x - playerPos.x) +
            (pos.z - playerPos.z) * (pos.z - playerPos.z),
        }))
        .sort((a, b) => a.d2 - b.d2);

      for (let k = 0; k < this.pooledSconceLights.length; k++) {
        const sl = this.pooledSconceLights[k];
        const target = rankedSconces[k];
        if (target) {
          sl.position.copy(target.pos);
          sl.intensity = this.levelCfg.lightIntensity * 0.45;
        } else {
          sl.intensity = 0;
        }
      }
    }

    // Level 3 random electrical arc flashes
    if (this.arcFlashLight) {
      if (elapsed >= this.nextArcFlashAt) {
        this.arcFlashUntil = elapsed + 0.18 + Math.random() * 0.24;
        this.nextArcFlashAt = elapsed + 5.0 + Math.random() * 8.0;
        this.arcFlashLight.position.set(
          playerPos.x + (Math.random() - 0.5) * 14,
          this.maze.wallHeight - 0.6,
          playerPos.z + (Math.random() - 0.5) * 14
        );
        onElectricalFlash?.();
      }
      if (elapsed < this.arcFlashUntil) {
        this.arcFlashLight.intensity = Math.sin(elapsed * 95) > 0 ? 7.5 : 0.5;
      } else {
        this.arcFlashLight.intensity = 0;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const tr of this.pulseTracers) {
      this.root.remove(tr.mesh);
      tr.geo.dispose();
      tr.mat.dispose();
    }
    this.pulseTracers.length = 0;
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
  }
}
