import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { AABBCollider, GridCoord, MonsterConfig } from '../types';
import {
  cellToWorld,
  findNextGridStep,
  hasLineOfSight,
  MazeData,
  worldToCell,
} from '../world/MazeGenerator';
import {
  createPhotoAuraTexture,
  loadMonsterFaceTexture,
} from './FaceTextureFactory';

export type MonsterAIState = 'patrol' | 'chase' | 'search' | 'return';

export interface MonsterEntity {
  config: MonsterConfig;
  group: THREE.Group;
  billboardPivot: THREE.Group;
  photoMesh: THREE.Mesh;
  auraMesh: THREE.Mesh;
  auraLight: THREE.PointLight;
  previewImageUrl?: string;
  position: THREE.Vector3;
  velX: number;
  velZ: number;
  aiState: MonsterAIState;
  homeCell: GridCoord;
  exploreGoalCell: GridCoord;
  targetCell: GridCoord;
  lastKnownPlayerCell: GridCoord | null;
  repathTimer: number;
  searchTimer: number;
  ambushWaitTimer: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
  floatPhase: number;
  voiceCooldown: number;
}

export class MonsterManager {
  public readonly entities: MonsterEntity[] = [];
  private readonly root = new THREE.Group();
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly walkableCells: GridCoord[] = [];
  private maze: MazeData;
  private droughtTimer = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, maze: MazeData) {
    this.maze = maze;
    scene.add(this.root);

    for (let z = 1; z < maze.height - 1; z++) {
      for (let x = 1; x < maze.width - 1; x++) {
        if (maze.grid[z][x] === 0) {
          this.walkableCells.push({ gx: x, gz: z });
        }
      }
    }
  }

  public async spawnMonsters(configs: MonsterConfig[]): Promise<void> {
    this.clear();
    this.droughtTimer = 0;

    const enabled = configs.filter((c) => c.enabled);
    if (enabled.length === 0) return;

    const shadowGeo = this.track(new THREE.CircleGeometry(0.68, 20));
    const shadowMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );

    for (let i = 0; i < enabled.length; i++) {
      const cfg = enabled[i];
      const spawnCell =
        this.maze.monsterSpawns[i % this.maze.monsterSpawns.length] ?? { gx: 12, gz: 12 };
      const worldPos = cellToWorld(spawnCell.gx, spawnCell.gz, this.maze.cellSize);

      const photoEntity = await this.buildFloatingPhotoModel(cfg, shadowGeo, shadowMat);
      if (this.disposed) return;
      photoEntity.group.position.set(worldPos.x, 0, worldPos.z);
      this.root.add(photoEntity.group);

      const exploreGoal = this.pickExploreGoalCell(spawnCell, 7);
      const nextStep = findNextGridStep(
        this.maze.grid,
        this.maze.width,
        this.maze.height,
        spawnCell,
        exploreGoal
      );

      this.entities.push({
        config: cfg,
        ...photoEntity,
        position: new THREE.Vector3(worldPos.x, 0, worldPos.z),
        velX: 0,
        velZ: 0,
        aiState: 'patrol',
        homeCell: { ...spawnCell },
        exploreGoalCell: exploreGoal,
        targetCell: nextStep,
        lastKnownPlayerCell: null,
        repathTimer: 0.25,
        searchTimer: 0,
        ambushWaitTimer: 0,
        stuckTimer: 0,
        lastCheckX: worldPos.x,
        lastCheckZ: worldPos.z,
        floatPhase: i * 1.85,
        voiceCooldown: 1.5 + i * 1.4,
      });
    }
  }

  private async buildFloatingPhotoModel(
    cfg: MonsterConfig,
    shadowGeo: THREE.BufferGeometry,
    shadowMat: THREE.Material
  ) {
    const group = new THREE.Group();
    const scale = Math.max(0.7, Math.min(1.5, cfg.photoScale ?? 1.0));

    const loaded = await loadMonsterFaceTexture(
      cfg.faceImageUrl,
      cfg.faceStyle,
      cfg.accentColor
    );
    this.disposables.push(loaded.texture);

    const baseHeight = 1.5 * scale;
    const planeW = Math.min(2.1, baseHeight * loaded.aspect);
    const planeH = baseHeight;

    const billboardPivot = new THREE.Group();
    billboardPivot.position.set(0, 1.52, 0);
    group.add(billboardPivot);

    const auraTex = createPhotoAuraTexture(cfg.accentColor);
    this.disposables.push(auraTex);
    const auraMat = this.track(
      new THREE.MeshBasicMaterial({
        map: auraTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const auraMesh = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(planeW * 1.48, planeH * 1.48)),
      auraMat
    );
    auraMesh.position.z = -0.04;
    billboardPivot.add(auraMesh);

    const variantColorMap: Record<NonNullable<MonsterConfig['visualVariant']>, number> = {
      normal: 0xffffff,
      crimson: 0xffc8cf,
      toxic: 0xccffd6,
      void: 0xe3d1ff,
      frost: 0xc9f2ff,
      amber: 0xffe4b8,
    };
    const tintHex = variantColorMap[cfg.visualVariant ?? 'normal'] ?? 0xffffff;

    const photoMat = this.track(
      new THREE.MeshBasicMaterial({
        map: loaded.texture,
        color: tintHex,
        transparent: true,
        side: THREE.DoubleSide,
      })
    );
    const photoMesh = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(planeW, planeH)),
      photoMat
    );
    photoMesh.position.z = 0.02;
    billboardPivot.add(photoMesh);

    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    group.add(contactShadow);

    const auraLight = new THREE.PointLight(
      new THREE.Color(cfg.accentColor || '#f5e16b'),
      1.6,
      6.5,
      1.7
    );
    auraLight.position.set(0, 1.55, 0);
    group.add(auraLight);

    return {
      group,
      billboardPivot,
      photoMesh,
      auraMesh,
      auraLight,
      previewImageUrl: loaded.fallbackPreviewUrl || cfg.faceImageUrl,
    };
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerSprinting: boolean,
    audio: AudioEngine,
    onPlayerCaught: (monster: MonsterConfig, previewFaceUrl?: string) => void,
    colliders: AABBCollider[] = [],
    getGroundHeightAt?: (x: number, z: number) => number,
    playerFlashlightOn = true
  ): number {
    let nearestDist = Infinity;
    const playerCell = worldToCell(playerPos.x, playerPos.z, this.maze.cellSize);

    for (const m of this.entities) {
      const dx = playerPos.x - m.position.x;
      const dz = playerPos.z - m.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < nearestDist) nearestDist = dist;

      // Catch trigger
      if (dist <= m.config.catchRadius) {
        onPlayerCaught(m.config, m.previewImageUrl);
        return dist;
      }

      const behavior = m.config.aiBehavior;
      const lightMult = playerFlashlightOn ? (behavior === 'stalker' ? 1.14 : 1.04) : 0.86;
      const detectRange =
        m.config.detectionRadius * (playerSprinting ? 1.15 : 1.0) * lightMult;
      const canSee =
        dist <= detectRange &&
        hasLineOfSight(
          this.maze.grid,
          this.maze.width,
          this.maze.height,
          this.maze.cellSize,
          m.position.x,
          m.position.z,
          playerPos.x,
          playerPos.z
        );

      const hearDist = behavior === 'rusher' ? 10.6 : behavior === 'stalker' ? 8.8 : 7.4;
      const hearsPlayer =
        (playerSprinting && dist <= hearDist) ||
        (playerFlashlightOn && dist <= 3.0) ||
        dist <= 2.2;

      const myCell = worldToCell(m.position.x, m.position.z, this.maze.cellSize);

      // Independent 4-state AI: Patrol -> Chase -> Search -> Return
      if (canSee) {
        if (m.aiState !== 'chase') {
          m.aiState = 'chase';
          m.ambushWaitTimer = 0;
          m.voiceCooldown = Math.min(m.voiceCooldown, 0.2);
        }
        m.lastKnownPlayerCell = { ...playerCell };
        m.searchTimer = 6.5;
      } else if (m.aiState === 'chase') {
        if (dist > m.config.loseSightRadius || !canSee) {
          m.aiState = 'search';
          m.searchTimer = 6.5;
          m.repathTimer = 0;
        }
      } else if (hearsPlayer && m.aiState !== 'search') {
        m.aiState = 'search';
        m.lastKnownPlayerCell = { ...playerCell };
        m.searchTimer = 5.0;
        m.ambushWaitTimer = 0;
        m.repathTimer = 0;
      }

      m.repathTimer -= dt;

      if (m.aiState === 'chase') {
        if (m.repathTimer <= 0) {
          m.targetCell = findNextGridStep(
            this.maze.grid,
            this.maze.width,
            this.maze.height,
            myCell,
            playerCell
          );
          m.repathTimer = 0.24;
        }
      } else if (m.aiState === 'search') {
        m.searchTimer -= dt;
        if (
          m.lastKnownPlayerCell &&
          (myCell.gx !== m.lastKnownPlayerCell.gx || myCell.gz !== m.lastKnownPlayerCell.gz)
        ) {
          if (m.repathTimer <= 0) {
            m.targetCell = findNextGridStep(
              this.maze.grid,
              this.maze.width,
              this.maze.height,
              myCell,
              m.lastKnownPlayerCell
            );
            m.repathTimer = 0.35;
          }
        } else {
          m.lastKnownPlayerCell = null;
          if (myCell.gx === m.targetCell.gx && myCell.gz === m.targetCell.gz) {
            // Sweep nearby intersecting corridors when searching
            m.targetCell = this.pickRandomWalkableNeighbor(myCell);
          }
        }

        if (m.searchTimer <= 0) {
          m.aiState = 'return';
          m.lastKnownPlayerCell = null;
          m.exploreGoalCell = this.pickExploreGoalCell(myCell, 8);
          m.repathTimer = 0;
        }
      } else if (m.aiState === 'return') {
        const distHome = Math.abs(myCell.gx - m.homeCell.gx) + Math.abs(myCell.gz - m.homeCell.gz);
        if (distHome <= 1) {
          m.aiState = 'patrol';
          m.exploreGoalCell = this.pickExploreGoalCell(myCell, 7);
          m.targetCell = findNextGridStep(
            this.maze.grid,
            this.maze.width,
            this.maze.height,
            myCell,
            m.exploreGoalCell
          );
        } else if (m.repathTimer <= 0) {
          m.targetCell = findNextGridStep(
            this.maze.grid,
            this.maze.width,
            this.maze.height,
            myCell,
            m.homeCell
          );
          m.repathTimer = 0.45;
        }
      } else {
        // Smart Multi-Room Patrol along BFS corridor waypoints
        const atExploreGoal =
          myCell.gx === m.exploreGoalCell.gx && myCell.gz === m.exploreGoalCell.gz;
        const atTarget = myCell.gx === m.targetCell.gx && myCell.gz === m.targetCell.gz;

        if (m.ambushWaitTimer > 0) {
          m.ambushWaitTimer -= dt;
        } else if (atExploreGoal) {
          if (m.config.aiBehavior === 'ambusher') {
            m.ambushWaitTimer = 1.6 + Math.random() * 1.8;
          }
          m.exploreGoalCell = this.pickExploreGoalCell(myCell, 7);
          m.targetCell = findNextGridStep(
            this.maze.grid,
            this.maze.width,
            this.maze.height,
            myCell,
            m.exploreGoalCell
          );
          m.repathTimer = 0.35;
        } else if (atTarget || m.repathTimer <= 0) {
          m.targetCell = findNextGridStep(
            this.maze.grid,
            this.maze.width,
            this.maze.height,
            myCell,
            m.exploreGoalCell
          );
          if (m.targetCell.gx === myCell.gx && m.targetCell.gz === myCell.gz) {
            m.exploreGoalCell = this.pickExploreGoalCell(myCell, 5);
            m.targetCell = this.pickRandomWalkableNeighbor(myCell);
          }
          m.repathTimer = 0.45;
        }
      }

      // Compute smooth movement toward visible player or BFS step center
      let destX: number;
      let destZ: number;
      if (m.aiState === 'chase' && canSee) {
        destX = playerPos.x;
        destZ = playerPos.z;
      } else {
        const w = cellToWorld(m.targetCell.gx, m.targetCell.gz, this.maze.cellSize);
        destX = w.x;
        destZ = w.z;
      }

      const moveDx = destX - m.position.x;
      const moveDz = destZ - m.position.z;
      const moveDist = Math.hypot(moveDx, moveDz);

      let speed = m.config.patrolSpeed;
      if (m.aiState === 'chase') {
        speed = m.config.chaseSpeed;
        if (behavior === 'ambusher' && dist < 7.5) {
          speed *= 1.1;
        } else if (behavior === 'rusher') {
          speed *= 1.04;
        }
      } else if (m.aiState === 'search') {
        speed = m.config.patrolSpeed + (m.config.chaseSpeed - m.config.patrolSpeed) * 0.48;
        if (behavior === 'stalker') speed *= 1.08;
      } else if (m.aiState === 'return') {
        speed = m.config.patrolSpeed * 1.1;
      }
      if (m.aiState === 'patrol' && m.ambushWaitTimer > 0) {
        speed = 0;
      }

      const desiredVx = moveDist > 0.05 && speed > 0 ? (moveDx / moveDist) * speed : 0;
      const desiredVz = moveDist > 0.05 && speed > 0 ? (moveDz / moveDist) * speed : 0;

      const dampRate = behavior === 'rusher' && m.aiState === 'chase' ? 12.5 : 9.5;
      m.velX = THREE.MathUtils.damp(m.velX, desiredVx, dampRate, dt);
      m.velZ = THREE.MathUtils.damp(m.velZ, desiredVz, dampRate, dt);

      const isMoving = Math.hypot(m.velX, m.velZ) > 0.25;
      if (isMoving) {
        m.position.x += m.velX * dt;
        m.position.z += m.velZ * dt;
        this.resolveWallCollision(m.position, 0.42);
        if (colliders.length > 0) {
          this.resolvePropCollision(m.position, 0.42, colliders);
        }
      }

      // Anti-stuck watchdog: prevent monsters from ever getting wedged on corners or props
      if (speed > 0.2) {
        m.stuckTimer += dt;
        if (m.stuckTimer >= 0.75) {
          const movedDist = Math.hypot(m.position.x - m.lastCheckX, m.position.z - m.lastCheckZ);
          m.lastCheckX = m.position.x;
          m.lastCheckZ = m.position.z;
          m.stuckTimer = 0;
          if (movedDist < 0.18) {
            const center = cellToWorld(myCell.gx, myCell.gz, this.maze.cellSize);
            m.position.x = THREE.MathUtils.lerp(m.position.x, center.x, 0.45);
            m.position.z = THREE.MathUtils.lerp(m.position.z, center.z, 0.45);
            m.exploreGoalCell = this.pickExploreGoalCell(myCell, 6);
            m.targetCell = this.pickRandomWalkableNeighbor(myCell);
            m.repathTimer = 0;
          }
        }
      } else {
        m.stuckTimer = 0;
        m.lastCheckX = m.position.x;
        m.lastCheckZ = m.position.z;
      }

      const groundY = getGroundHeightAt ? getGroundHeightAt(m.position.x, m.position.z) : 0;
      const hoverY = 1.52 + Math.sin(elapsed * 2.4 + m.floatPhase) * 0.14;
      m.group.position.set(m.position.x, groundY, m.position.z);
      m.billboardPivot.position.y = hoverY;

      const faceYaw = Math.atan2(dx, dz);
      m.billboardPivot.rotation.set(
        0,
        faceYaw,
        Math.sin(elapsed * 1.6 + m.floatPhase) * (m.aiState === 'chase' ? 0.07 : 0.035)
      );

      m.auraLight.intensity = m.aiState === 'chase' ? 2.5 : m.aiState === 'search' ? 1.85 : 1.25;

      audio.updateMonsterSpatialAudio(
        m.config.id,
        m.position.x,
        groundY + hoverY,
        m.position.z,
        dist,
        isMoving,
        m.aiState === 'chase',
        behavior
      );

      if (dist < 17.5) {
        const [minInterval, maxInterval] = this.getClipIntervalForDistance(dist);
        if (m.voiceCooldown > maxInterval) {
          m.voiceCooldown = maxInterval * 0.65;
        }
        m.voiceCooldown -= dt;
        if (m.voiceCooldown <= 0) {
          audio
            .tryPlayMonsterVoiceClip(
              m.config.id,
              dist,
              m.config.faceStyle,
              m.config.audioUrl,
              m.config.pitchRate ?? 1.0
            )
            .then((played) => {
              if (played) {
                m.voiceCooldown = minInterval + Math.random() * (maxInterval - minInterval);
              } else {
                m.voiceCooldown = 0.65;
              }
            });
          m.voiceCooldown = 0.65;
        }
      }
    }

    // Fair encounter director when both monsters wander very far (> 24m)
    if (nearestDist > 24 && this.entities.length > 0) {
      this.droughtTimer += dt;
      if (this.droughtTimer >= 12) {
        this.droughtTimer = 0;
        const candidate = this.entities.find((e) => e.aiState === 'patrol');
        if (candidate) {
          const lureCell = this.findFairEncounterCell(playerCell, playerPos);
          if (lureCell) {
            candidate.targetCell = findNextGridStep(
              this.maze.grid,
              this.maze.width,
              this.maze.height,
              worldToCell(candidate.position.x, candidate.position.z, this.maze.cellSize),
              lureCell
            );
            candidate.aiState = 'search';
            candidate.lastKnownPlayerCell = lureCell;
            candidate.searchTimer = 8.0;
            candidate.ambushWaitTimer = 0;
          }
        }
      }
    } else {
      this.droughtTimer = 0;
    }

    return nearestDist;
  }

  /**
   * Synchronizes monster visuals and 3D spatial audio from server-authoritative snapshots in multiplayer.
   */
  public syncFromNetwork(
    snapshots: {
      id: string;
      x: number;
      z: number;
      aiState: MonsterAIState;
      isMoving: boolean;
    }[],
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    audio: AudioEngine,
    getGroundHeightAt?: (x: number, z: number) => number
  ): number {
    let nearestDist = Infinity;
    const byId = new Map(snapshots.map((s) => [s.id, s]));

    for (const m of this.entities) {
      const snap = byId.get(m.config.id);
      if (snap) {
        const lerpAlpha = Math.min(1, dt * 14);
        m.position.x = THREE.MathUtils.lerp(m.position.x, snap.x, lerpAlpha);
        m.position.z = THREE.MathUtils.lerp(m.position.z, snap.z, lerpAlpha);
        m.aiState = snap.aiState;
      }

      const dx = playerPos.x - m.position.x;
      const dz = playerPos.z - m.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < nearestDist) nearestDist = dist;

      const groundY = getGroundHeightAt ? getGroundHeightAt(m.position.x, m.position.z) : 0;
      const hoverY = 1.52 + Math.sin(elapsed * 2.4 + m.floatPhase) * 0.14;
      m.group.position.set(m.position.x, groundY, m.position.z);
      m.billboardPivot.position.y = hoverY;

      const faceYaw = Math.atan2(dx, dz);
      m.billboardPivot.rotation.set(
        0,
        faceYaw,
        Math.sin(elapsed * 1.6 + m.floatPhase) * (m.aiState === 'chase' ? 0.07 : 0.035)
      );
      m.auraLight.intensity = m.aiState === 'chase' ? 2.5 : m.aiState === 'search' ? 1.85 : 1.25;

      const moving = snap ? snap.isMoving : false;
      audio.updateMonsterSpatialAudio(
        m.config.id,
        m.position.x,
        groundY + hoverY,
        m.position.z,
        dist,
        moving,
        m.aiState === 'chase',
        m.config.aiBehavior
      );

      if (dist < 17.5) {
        const [minInterval, maxInterval] = this.getClipIntervalForDistance(dist);
        if (m.voiceCooldown > maxInterval) {
          m.voiceCooldown = maxInterval * 0.65;
        }
        m.voiceCooldown -= dt;
        if (m.voiceCooldown <= 0) {
          audio
            .tryPlayMonsterVoiceClip(
              m.config.id,
              dist,
              m.config.faceStyle,
              m.config.audioUrl,
              m.config.pitchRate ?? 1.0
            )
            .then((played) => {
              m.voiceCooldown = played
                ? minInterval + Math.random() * (maxInterval - minInterval)
                : 0.65;
            });
          m.voiceCooldown = 0.65;
        }
      }
    }

    return nearestDist;
  }

  /**
   * Moves the catching monster directly right in front of the player camera during jumpscare.
   */
  public bringMonsterInFrontOfCamera(
    monsterId: string,
    cameraPos: THREE.Vector3,
    cameraYaw: number,
    distMeters = 0.88
  ): THREE.Vector3 {
    const ent = this.entities.find((e) => e.config.id === monsterId);
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const targetX = cameraPos.x + fwdX * distMeters;
    const targetZ = cameraPos.z + fwdZ * distMeters;
    if (ent) {
      ent.position.set(targetX, 0, targetZ);
      ent.group.position.set(targetX, Math.max(0, cameraPos.y - 1.65), targetZ);
      ent.billboardPivot.position.y = 1.58;
      ent.billboardPivot.scale.setScalar(1.32);
      ent.auraLight.intensity = 4.2;
      ent.billboardPivot.lookAt(cameraPos.x, cameraPos.y, cameraPos.z);
    }
    return new THREE.Vector3(targetX, cameraPos.y - 0.05, targetZ);
  }

  private pickExploreGoalCell(from: GridCoord, minManhattan: number): GridCoord {
    if (this.walkableCells.length === 0) return from;
    for (let tries = 0; tries < 20; tries++) {
      const pick = this.walkableCells[Math.floor(Math.random() * this.walkableCells.length)];
      if (Math.abs(pick.gx - from.gx) + Math.abs(pick.gz - from.gz) >= minManhattan) {
        return { ...pick };
      }
    }
    return { ...this.walkableCells[Math.floor(Math.random() * this.walkableCells.length)] };
  }

  private getClipIntervalForDistance(dist: number): [number, number] {
    if (dist <= 3.5) return [0.9, 1.5];
    if (dist <= 8.0) return [1.8, 3.1];
    if (dist <= 13.0) return [3.5, 5.8];
    return [6.0, 9.5];
  }

  private findFairEncounterCell(playerCell: GridCoord, playerPos: THREE.Vector3): GridCoord | null {
    const cs = this.maze.cellSize;
    for (let tries = 0; tries < 24; tries++) {
      const gx = 1 + Math.floor(Math.random() * (this.maze.width - 2));
      const gz = 1 + Math.floor(Math.random() * (this.maze.height - 2));
      if (this.maze.grid[gz][gx] !== 0) continue;
      const manhattan = Math.abs(gx - playerCell.gx) + Math.abs(gz - playerCell.gz);
      if (manhattan < 4 || manhattan > 7) continue;
      const w = cellToWorld(gx, gz, cs);
      if (
        !hasLineOfSight(
          this.maze.grid,
          this.maze.width,
          this.maze.height,
          cs,
          w.x,
          w.z,
          playerPos.x,
          playerPos.z
        )
      ) {
        return { gx, gz };
      }
    }
    return null;
  }

  private resolveWallCollision(pos: THREE.Vector3, radius: number): void {
    const cs = this.maze.cellSize;
    const cx = Math.floor(pos.x / cs);
    const cz = Math.floor(pos.z / cs);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gx = cx + dx;
        const gz = cz + dz;
        if (
          gx < 0 ||
          gx >= this.maze.width ||
          gz < 0 ||
          gz >= this.maze.height ||
          this.maze.grid[gz][gx] === 1
        ) {
          const minX = gx * cs;
          const maxX = (gx + 1) * cs;
          const minZ = gz * cs;
          const maxZ = (gz + 1) * cs;
          const closestX = Math.max(minX, Math.min(pos.x, maxX));
          const closestZ = Math.max(minZ, Math.min(pos.z, maxZ));
          const vx = pos.x - closestX;
          const vz = pos.z - closestZ;
          const d2 = vx * vx + vz * vz;
          if (d2 < radius * radius && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const push = radius - d;
            pos.x += (vx / d) * push;
            pos.z += (vz / d) * push;
          }
        }
      }
    }
  }

  private resolvePropCollision(pos: THREE.Vector3, radius: number, colliders: AABBCollider[]): void {
    const cs = this.maze.cellSize;
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.maxX - box.minX >= cs - 0.1 && box.maxZ - box.minZ >= cs - 0.1) continue;
      if (
        pos.x + radius < box.minX ||
        pos.x - radius > box.maxX ||
        pos.z + radius < box.minZ ||
        pos.z - radius > box.maxZ
      ) {
        continue;
      }
      const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
      const vx = pos.x - closestX;
      const vz = pos.z - closestZ;
      const d2 = vx * vx + vz * vz;
      if (d2 < radius * radius && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = radius - d;
        pos.x += (vx / d) * push;
        pos.z += (vz / d) * push;
      }
    }
  }

  private pickRandomWalkableNeighbor(cell: GridCoord): GridCoord {
    const dirs = [
      { dx: 1, dz: 0 },
      { dx: -1, dz: 0 },
      { dx: 0, dz: 1 },
      { dx: 0, dz: -1 },
    ].sort(() => Math.random() - 0.5);

    for (const d of dirs) {
      const nx = cell.gx + d.dx;
      const nz = cell.gz + d.dz;
      if (
        nx >= 0 &&
        nx < this.maze.width &&
        nz >= 0 &&
        nz < this.maze.height &&
        this.maze.grid[nz][nx] === 0
      ) {
        return { gx: nx, gz: nz };
      }
    }
    return cell;
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  public clear(): void {
    for (const e of this.entities) {
      this.root.remove(e.group);
    }
    this.entities.length = 0;
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
  }

  public dispose(): void {
    this.disposed = true;
    this.clear();
  }
}
