import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  assignMonstersAcrossLevels,
  BEHIND_WALL_AUDIO_URL,
  createLevelEnemyConfigs,
  CustomAudioUrls,
  DEFAULT_COLLECT_AUDIO_URL,
  ENEMY_AUDIO_POOL,
  LEVEL_COLLECTIBLES,
  MONSTER_ABILITY_AUDIO_URL,
  OFFICIAL_SOUNDTRACK_URL,
  SPECIAL_MONSTER_COLLECTIBLES,
} from './assets/GameAssets';
import { AudioEngine } from './audio/AudioEngine';
import { MonsterManager } from './monsters/MonsterManager';
import type { MultiplayerClient } from './net/MultiplayerClient';
import {
  type LevelStartPayload,
  type NetworkMonsterSnapshot,
  type NetworkPlayerTransform,
  type PuzzleSubmitAnswer,
  REVIVE_RANGE_METERS,
  type WorldEventPayload,
  type WorldSnapshot,
} from './net/protocol';
import { PlayerController } from './player/PlayerController';
import { RemotePlayerManager } from './player/RemotePlayerManager';
import {
  clearSavedProgress,
  loadMonsterAlbum,
  markSpecialMonsterCollected,
  saveBestTimeIfFaster,
  saveProgress,
} from './settings';
import { createLevelTextures, LevelTextureSet } from './textures/proceduralTextures';
import {
  GamePhase,
  GameSettings,
  HudState,
  LevelId,
  LevelPuzzleData,
  MinimapMarkerPlayer,
  MinimapSnapshot,
  MonsterConfig,
  PlayerStatus,
  RunSummary,
  SavedProgress,
} from './types';
import { BackroomsWorld } from './world/BackroomsWorld';
import { LEVEL_CONFIGS, TOTAL_LEVELS } from './world/LevelConfigs';
import {
  cellToWorld,
  COLLECTIBLES_PER_LEVEL,
  findGridPath,
  generateLevelMaze,
  worldToCell,
} from './world/MazeGenerator';

const _camFwd = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const ITEMS_PER_LEVEL = COLLECTIBLES_PER_LEVEL;
const INTERACT_RADIUS = 3.0;

export interface EngineCallbacks {
  onPhaseChange: (phase: GamePhase) => void;
  onHudUpdate: (hud: HudState) => void;
  onGameOver: (summary: RunSummary) => void;
  onVictory: (summary: RunSummary) => void;
  onContextLost: (lost: boolean) => void;
  onProgressUpdated?: () => void;
  onOpenMonsterBook?: () => void;
  onAlbumUpdated?: (ids: string[]) => void;
  onOpenPuzzle?: (puzzle: LevelPuzzleData) => void;
  onPuzzleUpdated?: (puzzles: LevelPuzzleData[]) => void;
}

export class BackroomsEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  public readonly audio = new AudioEngine();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private dirKeyLight!: THREE.DirectionalLight;
  private textures: LevelTextureSet | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private fog!: THREE.FogExp2;

  private world: BackroomsWorld | null = null;
  private player: PlayerController | null = null;
  private monsters: MonsterManager | null = null;
  private remotePlayers: RemotePlayerManager | null = null;

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private phase: GamePhase = 'menu';
  private settings: GameSettings;
  private customAudio: CustomAudioUrls = {};
  private levelEnemyAssignments: Record<LevelId, string[]> =
    assignMonstersAcrossLevels();
  private collectedSpecialIds: string[] = loadMonsterAlbum();

  private currentLevel: LevelId = 0;
  private itemsCollected = 0;
  private totalItems = ITEMS_PER_LEVEL;
  private puzzlesSolved = 0;
  private totalPuzzles = 3;
  private exitUnlocked = false;
  private totalCollectedAllLevels = 0;
  private bandages = 0;
  private monstersDefeated = 0;
  private elapsedSeconds = 0;
  private lastCollectedAt = 0;
  private inWaterDepth: 0 | 1 | 2 = 0;
  private nearbyCollectible = false;
  private nearbySpecialCollectible = false;
  private nearbyAlmondCup = false;
  private nearbyRedBull = false;
  private nearbyBandage = false;
  private nearbyBattery = false;
  private nearbyAmmo = false;
  private nearbyPosterTitle: string | null = null;
  private nearbyPuzzleIndex: number | null = null;
  private nearbyClueTitle: string | null = null;
  private nearbyExitDoor = false;
  private nearbyDownedPlayerId: string | null = null;
  private nearbyDownedPlayerName: string | null = null;
  private reviveProgress = 0;
  private playerStatus: PlayerStatus = 'alive';
  private downedSecondsLeft = 0;
  private downedTeammatesCount = 0;
  private aliveTeammatesCount = 0;

  private isMultiplayer = false;
  private coopClient: MultiplayerClient | null = null;
  private coopRoomCode: string | undefined = undefined;
  private latestPlayers: NetworkPlayerTransform[] = [];
  private latestMonsters: NetworkMonsterSnapshot[] = [];
  private netSendTimer = 0;
  private activeReviveHoldTargetId: string | null = null;
  private coopJumpscareTimer = 0;
  private coopJumpscareImageUrl: string | undefined = undefined;
  private coopJumpscareMonsterName: string | undefined = undefined;

  private exploredSet = new Set<number>();
  private lastExploredCellKey = '';

  private promptMessage: string | null = null;
  private promptTimer = 0;
  private pointerLocked = false;
  private pointerLockFallback = false;
  private hudThrottle = 0;
  private nearestMonsterDist = Infinity;
  private glitchIntensity = 0;
  private nextAmbientGlitchAt = 12;
  private nextBehindWallAt = 14;

  private transitionTimer = 0;
  private transitionNextLevel: LevelId | null = null;

  private pendingGameOver: {
    caughtBy: MonsterConfig;
    previewFaceUrl?: string;
    timer: number;
    targetPos: THREE.Vector3;
  } | null = null;

  private readonly onResizeBound: () => void;
  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;
  private readonly onPointerLockErrorBound: () => void;
  private readonly onUserAudioGestureBound: () => void;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialCustomAudio: CustomAudioUrls,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.customAudio = { ...initialCustomAudio };
    this.callbacks = callbacks;
    this.audio.setMasterVolume(this.settings.masterVolume);
    this.audio.setMusicVolume(this.settings.musicVolume);

    this.onResizeBound = () => this.handleResize();
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.onContextRestoredBound = () => {
      this.callbacks.onContextLost(false);
    };
    this.onPointerLockErrorBound = () => {
      this.pointerLockFallback = true;
      this.emitHud();
    };
    this.onUserAudioGestureBound = () => {
      if (!this.disposed) {
        this.audio.handleUserGesture();
      }
    };

    document.addEventListener('pointerlockerror', this.onPointerLockErrorBound);
    window.addEventListener('pointerdown', this.onUserAudioGestureBound, { passive: true });
    window.addEventListener('keydown', this.onUserAudioGestureBound, { passive: true });
    window.addEventListener('touchstart', this.onUserAudioGestureBound, { passive: true });

    this.initRendererAndScene();
    void this.loadLevel(0, { spawnMonsters: false, resetElapsed: true });
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'performance',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.applyQualityToRenderer();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.scene = new THREE.Scene();
    const cfg0 = LEVEL_CONFIGS[0];
    this.scene.background = new THREE.Color(cfg0.fogColor);
    this.fog = new THREE.FogExp2(cfg0.fogColor, cfg0.fogDensity);
    this.scene.fog = this.fog;

    // Subtle atmospheric environment reflection tuned for flashlight-free horror visibility
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(
      cfg0.hemiSkyColor,
      cfg0.hemiGroundColor,
      cfg0.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.dirKeyLight = new THREE.DirectionalLight(cfg0.lightColor, cfg0.dirIntensity);
    this.dirKeyLight.position.set(12, 24, 10);
    this.scene.add(this.dirKeyLight);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.1, 95);
    this.scene.add(this.camera);

    window.addEventListener('resize', this.onResizeBound);
  }

  private applyQualityToRenderer(): void {
    if (!this.renderer) return;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (this.settings.graphicsQuality === 'performance') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (this.settings.graphicsQuality === 'balanced') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }

  private async loadLevel(
    levelId: LevelId,
    options: {
      spawnMonsters: boolean;
      preservedCount?: number;
      solvedPuzzleIndices?: number[];
      resetElapsed?: boolean;
      preserveEnergy?: boolean;
      levelSeed?: number;
      externalCollectedSpecialIds?: string[];
    }
  ): Promise<void> {
    if (this.monsters) {
      this.monsters.dispose();
      this.monsters = null;
    }
    if (this.world) {
      this.scene.remove(this.world.root);
      this.world.dispose();
      this.world = null;
    }
    if (this.textures) {
      this.textures.dispose();
      this.textures = null;
    }

    this.currentLevel = levelId;
    this.collectedSpecialIds = options.externalCollectedSpecialIds
      ? [...options.externalCollectedSpecialIds]
      : loadMonsterAlbum();
    const cfg = LEVEL_CONFIGS[levelId];

    // Apply level lighting & atmospheric fog
    this.scene.background = new THREE.Color(cfg.fogColor);
    this.fog.color.setHex(cfg.fogColor);
    this.fog.density = cfg.fogDensity;
    this.hemiLight.color.setHex(cfg.hemiSkyColor);
    this.hemiLight.groundColor.setHex(cfg.hemiGroundColor);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.dirKeyLight.color.setHex(cfg.lightColor);
    this.dirKeyLight.intensity = cfg.dirIntensity;

    this.audio.setAmbientMode(cfg.ambientMode);

    const assignedIds = this.levelEnemyAssignments[levelId] ?? [];
    const enemyConfigs = createLevelEnemyConfigs(
      levelId,
      assignedIds,
      this.customAudio.enemyAudioUrl
    );
    const activeChaserUrls = new Set(
      enemyConfigs.map((c) => c.faceImageUrl).filter((u): u is string => Boolean(u))
    );

    const maze = generateLevelMaze(
      levelId,
      this.collectedSpecialIds,
      options.levelSeed,
      activeChaserUrls
    );
    this.exploredSet.clear();
    this.lastExploredCellKey = '';
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createLevelTextures(levelId, maze.width, maze.height, Math.min(8, maxAniso));
    this.world = new BackroomsWorld(maze, this.textures);
    this.scene.add(this.world.root);

    // Pre-mark collectibles if resuming a saved run mid-level
    const preserved = Math.max(
      0,
      Math.min(this.world.collectibles.length - 1, options.preservedCount ?? 0)
    );
    for (let i = 0; i < preserved; i++) {
      this.world.collectibles[i].collected = true;
      this.world.collectibles[i].group.visible = false;
    }

    if (options.solvedPuzzleIndices?.length) {
      for (const idx of options.solvedPuzzleIndices) {
        if (idx >= 0 && idx < this.world.maze.puzzles.length) {
          this.world.markPuzzleSolved(idx);
        }
      }
    }
    this.syncPuzzleExitState();

    const spawnWorld = cellToWorld(maze.playerSpawn.gx, maze.playerSpawn.gz, maze.cellSize);
    const groundY = this.world.getGroundHeightAt(spawnWorld.x, spawnWorld.z);
    const spawnVec = new THREE.Vector3(spawnWorld.x, groundY + 1.65, spawnWorld.z);

    let initialYaw = 0;
    if (maze.grid[maze.playerSpawn.gz][maze.playerSpawn.gx + 1] === 0) {
      initialYaw = -Math.PI / 2;
    } else if (maze.grid[maze.playerSpawn.gz + 1]?.[maze.playerSpawn.gx] === 0) {
      initialYaw = Math.PI;
    }

    if (!this.player) {
      this.player = new PlayerController(this.camera, spawnVec, this.settings, {
        onInteractRequested: () => this.tryInteractCollectible(),
        onPauseRequested: () => {
          if (this.phase === 'playing' && !this.pendingGameOver) {
            this.pauseGame();
          }
        },
        onToggleBookRequested: () => {
          if (this.phase === 'playing' && !this.pendingGameOver) {
            this.pauseGame();
            this.callbacks.onOpenMonsterBook?.();
          }
        },
        onToggleFlashlightRequested: (on) => {
          this.audio.playFlashlightToggle(on);
          this.emitHud(this.nearestMonsterDist);
        },
        onShootRequested: () => this.tryFireWeapon(),
        onReloadStart: () => {
          this.audio.playPulseReload();
          this.emitHud(this.nearestMonsterDist);
        },
        onFlashlightEmpty: () => {
          this.audio.playPulseEmpty();
          this.showTemporaryPrompt('نفدت بطارية الكشاف! ابحث عن بطارية خضراء لإعادة الشحن', 3.0);
          this.emitHud(this.nearestMonsterDist);
        },
        onPointerLockChanged: (locked) => {
          this.pointerLocked = locked;
          this.emitHud(this.nearestMonsterDist);
          if (!locked && this.phase === 'playing' && !this.pendingGameOver) {
            this.pauseGame();
          }
        },
        getSettings: () => this.settings,
        isPlaying: () => this.phase === 'playing',
      });
    } else {
      this.player.reset(spawnVec, initialYaw, Boolean(options.preserveEnergy));
    }
    this.player.yaw = initialYaw;

    this.monsters = new MonsterManager(this.scene, maze);
    if (options.spawnMonsters) {
      await this.monsters.spawnMonsters(enemyConfigs);
    }

    this.itemsCollected = preserved;
    this.totalItems = this.world.collectibles.length;
    if (options.resetElapsed) {
      this.elapsedSeconds = 0;
      this.totalCollectedAllLevels = 0;
      this.monstersDefeated = 0;
    }
    this.lastCollectedAt = 0;
    this.inWaterDepth = this.world.getWaterDepthAt(spawnWorld.x, spawnWorld.z);
    this.nearbyCollectible = false;
    this.nearbySpecialCollectible = false;
    this.nearbyAlmondCup = false;
    this.nearbyRedBull = false;
    this.nearbyBandage = false;
    this.nearbyBattery = false;
    this.nearbyAmmo = false;
    this.nearbyPosterTitle = null;
    this.nearbyPuzzleIndex = null;
    this.nearbyClueTitle = null;
    this.nearbyExitDoor = false;
    this.nearbyDownedPlayerId = null;
    this.nearbyDownedPlayerName = null;
    this.reviveProgress = 0;
    this.activeReviveHoldTargetId = null;
    this.promptMessage = null;
    this.promptTimer = 0;
    this.nearestMonsterDist = Infinity;
    this.glitchIntensity = 0;
    this.nextAmbientGlitchAt = 10 + Math.random() * 10;
    this.nextBehindWallAt = 12 + Math.random() * 10;
    this.pendingGameOver = null;
    this.updateExploration(spawnWorld.x, spawnWorld.z);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private preloadBuiltInAudio(): void {
    void this.audio.preloadCustomAudio(this.customAudio.collectAudioUrl || DEFAULT_COLLECT_AUDIO_URL);
    void this.audio.preloadCustomAudio(BEHIND_WALL_AUDIO_URL);
    void this.audio.preloadCustomAudio(MONSTER_ABILITY_AUDIO_URL);
    if (this.customAudio.enemyAudioUrl) {
      void this.audio.preloadCustomAudio(this.customAudio.enemyAudioUrl);
    } else {
      for (const url of ENEMY_AUDIO_POOL) {
        void this.audio.preloadCustomAudio(url);
      }
    }
  }

  public setMenuMusicEnabled(active: boolean): void {
    if (active) {
      this.audio.startMenuMusic();
    } else {
      this.audio.stopMenuMusic();
    }
  }

  public setMenuMusicMuted(muted: boolean): void {
    this.audio.setMenuMusicMuted(muted);
  }

  public isMenuMusicMuted(): boolean {
    return this.audio.isMenuMusicMuted();
  }

  public nextMenuMusicTrack(): number {
    return this.audio.nextMenuMusicTrack();
  }

  public getMenuMusicTrackIndex(): number {
    return this.audio.getMenuMusicTrackIndex();
  }

  public refreshMonsterAlbum(): void {
    this.collectedSpecialIds = loadMonsterAlbum();
    if (this.world) {
      const set = new Set(this.collectedSpecialIds);
      for (const sc of this.world.specialCollectibles) {
        if (set.has(sc.item.id)) {
          sc.collected = true;
          sc.group.visible = false;
        }
      }
    }
    this.emitHud(this.nearestMonsterDist);
  }

  public async startNewGame(): Promise<void> {
    this.isMultiplayer = false;
    this.coopClient = null;
    this.coopRoomCode = undefined;
    this.latestPlayers = [];
    this.latestMonsters = [];
    this.remotePlayers?.clear();
    this.playerStatus = 'alive';
    this.downedSecondsLeft = 0;
    this.bandages = 0;
    this.monstersDefeated = 0;
    this.pendingGameOver = null;
    this.transitionNextLevel = null;
    this.transitionTimer = 0;

    clearSavedProgress();
    this.levelEnemyAssignments = assignMonstersAcrossLevels();
    this.totalCollectedAllLevels = 0;
    this.elapsedSeconds = 0;

    this.audio.unlock();
    this.audio.stopMenuMusic();
    this.preloadBuiltInAudio();
    this.audio.startAmbientBuzz();
    this.audio.startSoundtrack(OFFICIAL_SOUNDTRACK_URL);
    this.audio.setSoundtrackDuck(false);
    this.audio.stopAllMonsterLoops();

    await this.loadLevel(0, { spawnMonsters: true, preservedCount: 0, resetElapsed: true });
    this.player?.setFlashlight(true);
    this.audio.setAmbientActive(true);
    this.setPhase('playing');
    this.persistProgress();

    const cfg = LEVEL_CONFIGS[0];
    this.showTemporaryPrompt(
      `${cfg.titleAr} — حل الألغاز الثلاثة (3/3) لفتح مخرج النجاة وخريطة الهروب`,
      4.5
    );
    this.requestPointerLock();
    this.emitHud();
  }

  public async continueGame(saved: SavedProgress): Promise<void> {
    this.isMultiplayer = false;
    this.coopClient = null;
    this.coopRoomCode = undefined;
    this.latestPlayers = [];
    this.latestMonsters = [];
    this.remotePlayers?.clear();
    this.playerStatus = 'alive';
    this.downedSecondsLeft = 0;
    this.bandages = saved.bandages ?? 0;
    this.monstersDefeated = 0;
    this.pendingGameOver = null;
    this.transitionNextLevel = null;
    this.transitionTimer = 0;

    this.levelEnemyAssignments = saved.levelEnemyAssignments;
    this.totalCollectedAllLevels = saved.totalCollectedAllLevels;
    this.elapsedSeconds = saved.elapsedSeconds;

    this.audio.unlock();
    this.audio.stopMenuMusic();
    this.preloadBuiltInAudio();
    this.audio.startAmbientBuzz();
    this.audio.startSoundtrack(OFFICIAL_SOUNDTRACK_URL);
    this.audio.setSoundtrackDuck(false);
    this.audio.stopAllMonsterLoops();

    await this.loadLevel(saved.currentLevel, {
      spawnMonsters: true,
      preservedCount: saved.collectedCount,
      solvedPuzzleIndices: saved.solvedPuzzleIndices,
      resetElapsed: false,
      preserveEnergy: false,
    });
    if (typeof saved.energy === 'number') {
      this.player?.setEnergy(saved.energy);
    }
    if (typeof saved.battery === 'number') {
      this.player?.setBattery(saved.battery);
    }
    if (typeof saved.ammoInMag === 'number' && typeof saved.ammoReserve === 'number') {
      this.player?.setAmmoState(saved.ammoInMag, saved.ammoReserve);
    }
    if (typeof saved.flashlightOn === 'boolean') {
      this.player?.setFlashlight(saved.flashlightOn);
    }
    this.audio.setAmbientActive(true);
    this.setPhase('playing');

    const cfg = LEVEL_CONFIGS[saved.currentLevel];
    this.showTemporaryPrompt(`${cfg.titleAr} — متابعة الاستكشاف`, 3.5);
    this.requestPointerLock();
    this.emitHud();
  }

  public async startMultiplayerSession(
    client: MultiplayerClient,
    payload: LevelStartPayload
  ): Promise<void> {
    this.isMultiplayer = true;
    this.coopClient = client;
    this.coopRoomCode = payload.roomId;
    this.latestPlayers = [];
    this.latestMonsters = [];
    this.monstersDefeated = 0;
    this.pendingGameOver = null;
    this.transitionNextLevel = null;
    this.transitionTimer = 0;
    this.coopJumpscareTimer = 0;
    this.coopJumpscareImageUrl = undefined;
    this.coopJumpscareMonsterName = undefined;

    if (!this.remotePlayers) {
      this.remotePlayers = new RemotePlayerManager(this.scene);
    }
    this.remotePlayers.clear();

    client.patchHandlers({
      onLevelAdvance: (nextPayload) => {
        void this.applyCoopLevelPayload(nextPayload, true);
      },
      onWorldSnapshot: (snapshot) => this.handleWorldSnapshot(snapshot),
      onWorldEvent: (event) => this.handleWorldEvent(event),
      onGameOver: (summary) => {
        this.coopJumpscareTimer = 0;
        this.audio.setAmbientActive(false);
        this.audio.setSoundtrackDuck(true);
        this.audio.stopAllMonsterLoops();
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        this.setPhase('gameover');
        this.callbacks.onGameOver(summary);
      },
      onVictory: (summary) => {
        this.coopJumpscareTimer = 0;
        this.audio.setAmbientActive(false);
        this.audio.setSoundtrackDuck(true);
        this.audio.stopAllMonsterLoops();
        this.audio.playVictory();
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        this.setPhase('victory');
        this.callbacks.onVictory(summary);
      },
    });

    this.audio.unlock();
    this.audio.stopMenuMusic();
    this.preloadBuiltInAudio();
    this.audio.startAmbientBuzz();
    this.audio.startSoundtrack(OFFICIAL_SOUNDTRACK_URL);
    this.audio.setSoundtrackDuck(false);
    this.audio.stopAllMonsterLoops();

    await this.applyCoopLevelPayload(payload, false);
  }

  private async applyCoopLevelPayload(
    payload: LevelStartPayload,
    preserveEnergy: boolean
  ): Promise<void> {
    this.levelEnemyAssignments = payload.levelEnemyAssignments;
    this.elapsedSeconds = payload.elapsedSeconds;
    this.totalCollectedAllLevels = payload.totalCollectedAllLevels;
    const localId = this.coopClient?.playerId ?? '';
    this.bandages = payload.bandagesByPlayer[localId] ?? 0;
    const me = payload.players.find((p) => p.id === localId);
    this.playerStatus = me?.status ?? 'alive';
    this.downedSecondsLeft = me?.downedSecondsLeft ?? 0;
    this.latestMonsters = [];
    this.latestPlayers = [];
    this.remotePlayers?.clear();

    await this.loadLevel(payload.levelId, {
      spawnMonsters: true,
      preservedCount: 0,
      solvedPuzzleIndices: [],
      resetElapsed: false,
      preserveEnergy,
      levelSeed: payload.levelSeed,
      externalCollectedSpecialIds: payload.collectedSpecialIds,
    });

    // Offset initial spawn subtly per squad index so teammates don't overlap identically
    if (this.world && this.player) {
      const idx = Math.max(0, payload.players.findIndex((p) => p.id === localId));
      const angle = (idx * Math.PI * 2) / Math.max(1, payload.players.length);
      const radius = payload.players.length > 1 ? 0.55 : 0;
      const base = cellToWorld(
        this.world.maze.playerSpawn.gx,
        this.world.maze.playerSpawn.gz,
        this.world.maze.cellSize
      );
      this.player.position.x = base.x + Math.cos(angle) * radius;
      this.player.position.z = base.z + Math.sin(angle) * radius;
      this.player.downedMode = this.playerStatus !== 'alive';
    }

    this.audio.setAmbientActive(true);
    this.setPhase('playing');
    const cfg = LEVEL_CONFIGS[payload.levelId];
    this.showTemporaryPrompt(
      `${cfg.titleAr} — اللعب الجماعي (${payload.players.length} لاعبين)`,
      4.2
    );
    this.requestPointerLock();
    this.emitHud();
  }

  private handleWorldSnapshot(snapshot: WorldSnapshot): void {
    if (!this.isMultiplayer || !this.world || snapshot.levelId !== this.currentLevel) return;

    this.elapsedSeconds = snapshot.elapsedSeconds;
    this.itemsCollected = snapshot.itemsCollected;
    this.totalItems = snapshot.totalItems;
    this.monstersDefeated = snapshot.monstersDefeated;
    this.latestPlayers = snapshot.players;
    this.latestMonsters = snapshot.monsters;

    // Sync world items/collectibles
    const itemSet = new Set(snapshot.collectedItems);
    for (let i = 0; i < this.world.collectibles.length; i++) {
      const shouldBeCollected = itemSet.has(i);
      if (this.world.collectibles[i].collected !== shouldBeCollected) {
        this.world.setCollectibleCollected(i, shouldBeCollected);
      }
    }
    const cupSet = new Set(snapshot.collectedCups);
    for (let i = 0; i < this.world.waterCups.length; i++) {
      const col = cupSet.has(i);
      if (this.world.waterCups[i].collected !== col) {
        this.world.setWaterCupCollected(i, col);
      }
    }
    const rbSet = new Set(snapshot.collectedRedBulls);
    for (let i = 0; i < this.world.redBulls.length; i++) {
      const col = rbSet.has(i);
      if (this.world.redBulls[i].collected !== col) {
        this.world.setRedBullCollected(i, col);
      }
    }
    const bdSet = new Set(snapshot.collectedBandages);
    for (let i = 0; i < this.world.bandages.length; i++) {
      const col = bdSet.has(i);
      if (this.world.bandages[i].collected !== col) {
        this.world.setBandageCollected(i, col);
      }
    }
    const batSet = new Set(snapshot.collectedBatteries);
    for (let i = 0; i < this.world.batteries.length; i++) {
      const col = batSet.has(i);
      if (this.world.batteries[i].collected !== col) {
        this.world.setBatteryCollected(i, col);
      }
    }
    const ammoSet = new Set(snapshot.collectedAmmos);
    for (let i = 0; i < this.world.ammos.length; i++) {
      const col = ammoSet.has(i);
      if (this.world.ammos[i].collected !== col) {
        this.world.setAmmoCollected(i, col);
      }
    }
    for (const spId of snapshot.collectedSpecials) {
      this.world.setSpecialCollected(spId, true);
    }

    // Sync solved puzzles & exit lock
    let puzzleChanged = false;
    for (const idx of snapshot.solvedPuzzleIndices) {
      const p = this.world.maze.puzzles.find((pz) => pz.index === idx);
      if (p && !p.solved) {
        this.world.markPuzzleSolved(idx);
        puzzleChanged = true;
      }
    }
    this.syncPuzzleExitState();
    this.exitUnlocked = snapshot.exitUnlocked;
    this.world.setExitUnlocked(snapshot.exitUnlocked);
    if (puzzleChanged) {
      this.callbacks.onPuzzleUpdated?.(
        this.world.maze.puzzles.map((p) => ({ ...p, clues: p.clues.map((c) => ({ ...c })) }))
      );
    }

    // Sync local player status, bandages, revive progress, freeze state, and squad stats
    const localId = this.coopClient?.playerId ?? null;
    let downedCount = 0;
    let aliveCount = 0;
    for (const p of snapshot.players) {
      if (p.id === localId) {
        this.playerStatus = p.status;
        this.downedSecondsLeft = p.downedSecondsLeft;
        this.bandages = p.bandages;
        this.reviveProgress = p.reviveProgress;
        if (this.player) {
          this.player.downedMode = p.status !== 'alive';
          if (p.frozenSecondsLeft > 0.08 && this.player.getFrozenSecondsLeft() < p.frozenSecondsLeft - 0.15) {
            this.player.applyFreeze(p.frozenSecondsLeft);
          }
        }
      } else {
        if (p.status === 'downed') downedCount++;
        if (p.status === 'alive') aliveCount++;
      }
    }
    this.downedTeammatesCount = downedCount;
    this.aliveTeammatesCount = aliveCount;

    this.remotePlayers?.syncPlayers(snapshot.players, localId, (x, z) =>
      this.world ? this.world.getGroundHeightAt(x, z) : 0
    );
  }

  private handleWorldEvent(ev: WorldEventPayload): void {
    if (!this.world) return;
    const localId = this.coopClient?.playerId ?? null;
    const isMe = ev.actorId === localId;

    if (ev.kind === 'pickup_item' && typeof ev.index === 'number') {
      const item = this.world.collectibles[ev.index];
      if (item && !item.collected) {
        this.world.setCollectibleCollected(ev.index, true);
        this.world.spawnCollectBurst(item.position);
      }
      if (isMe) {
        this.lastCollectedAt = Date.now();
        this.audio.playLevelCollectiblePickup(
          this.currentLevel,
          this.customAudio.collectAudioUrl
        );
      }
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 2.5);
    } else if (ev.kind === 'pickup_cup' && typeof ev.index === 'number') {
      const wc = this.world.waterCups[ev.index];
      if (wc && !wc.collected) {
        this.world.setWaterCupCollected(ev.index, true);
        this.world.spawnAlmondCupBurst(wc.position);
      }
      if (isMe) {
        this.player?.restoreMaxWaterEnergy();
        this.audio.playAlmondCupCollect();
        this.showTemporaryPrompt('تم شرب كأس اللوز! استرجعت الطاقة إلى 200%', 2.8);
      }
    } else if (ev.kind === 'pickup_redbull' && typeof ev.index === 'number') {
      const rb = this.world.redBulls[ev.index];
      if (rb && !rb.collected) {
        this.world.setRedBullCollected(ev.index, true);
        this.world.spawnRedBullBurst(rb.position);
      }
      if (isMe) {
        this.player?.restoreRedBullEnergy();
        this.audio.playRedBullCollect();
        this.showTemporaryPrompt('حصلت على ريد بول! الطاقة أصبحت 500%', 3.2);
      }
    } else if (ev.kind === 'pickup_bandage' && typeof ev.index === 'number') {
      const bd = this.world.bandages[ev.index];
      if (bd && !bd.collected) {
        this.world.setBandageCollected(ev.index, true);
        this.world.spawnBandageBurst(bd.position);
      }
      if (isMe) {
        this.audio.playBandagePickup();
        this.showTemporaryPrompt('حصلت على ضمادة إسعاف لإنقاذ أصدقائك', 3.0);
      }
    } else if (ev.kind === 'pickup_battery' && typeof ev.index === 'number') {
      const bat = this.world.batteries[ev.index];
      if (bat && !bat.collected) {
        this.world.setBatteryCollected(ev.index, true);
        this.world.spawnBatteryBurst(bat.position);
      }
      if (isMe) {
        this.player?.addBattery(48);
        this.audio.playBatteryPickup();
        this.showTemporaryPrompt(
          `تم شحن بطارية الكشاف (${Math.round(this.player?.battery ?? 100)}%)`,
          2.6
        );
      }
    } else if (ev.kind === 'pickup_ammo' && typeof ev.index === 'number') {
      const am = this.world.ammos[ev.index];
      if (am && !am.collected) {
        this.world.setAmmoCollected(ev.index, true);
        this.world.spawnAmmoBurst(am.position);
      }
      if (isMe) {
        this.player?.addAmmoCells(6);
        this.audio.playAmmoPickup();
        this.showTemporaryPrompt('حصلت على خلايا نبض إضافية (+6)', 2.6);
      }
    } else if (ev.kind === 'pickup_special' && ev.specialId) {
      const sc = this.world.specialCollectibles.find((s) => s.item.id === ev.specialId);
      if (sc && !sc.collected) {
        this.world.setSpecialCollected(ev.specialId, true);
        this.world.spawnSpecialBurst(sc.position);
      }
      const updatedAlbum = markSpecialMonsterCollected(ev.specialId);
      this.collectedSpecialIds = updatedAlbum;
      this.callbacks.onAlbumUpdated?.(updatedAlbum);
      if (isMe) {
        this.audio.playSpecialMonsterCollect(
          this.customAudio.collectAudioUrl || DEFAULT_COLLECT_AUDIO_URL
        );
      }
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 3.6);
    } else if (ev.kind === 'puzzle_solved' && typeof ev.index === 'number') {
      this.world.markPuzzleSolved(ev.index);
      this.syncPuzzleExitState();
      this.audio.playPuzzleSolved();
      this.callbacks.onPuzzleUpdated?.(
        this.world.maze.puzzles.map((p) => ({ ...p, clues: p.clues.map((c) => ({ ...c })) }))
      );
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 3.2);
    } else if (ev.kind === 'puzzle_failed') {
      this.audio.playPuzzleError();
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 2.4);
    } else if (ev.kind === 'exit_unlocked') {
      this.exitUnlocked = true;
      this.world.setExitUnlocked(true);
      this.audio.playExitUnlocked();
      this.showTemporaryPrompt(
        ev.messageAr || 'تم حل جميع الألغاز! مخرج النجاة والخريطة مفتوحان الآن',
        4.6
      );
    } else if (ev.kind === 'exit_locked') {
      this.audio.playLockedDoorRattle();
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 3.2);
    } else if (ev.kind === 'player_downed') {
      if (ev.targetId === localId) {
        this.playerStatus = 'downed';
        if (this.player) this.player.downedMode = true;
        this.coopJumpscareTimer = 0.85;
        this.coopJumpscareImageUrl = ev.monsterFaceUrl;
        this.coopJumpscareMonsterName = ev.monsterName;
        this.triggerGlitch(1.0);
        this.audio.playCinematicJumpscare(ev.monsterAudioUrl);
      } else {
        this.audio.playDownedAlert();
        if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 4.0);
      }
    } else if (ev.kind === 'player_revived') {
      this.audio.playReviveComplete();
      if (ev.targetId === localId && this.player) {
        this.playerStatus = 'alive';
        this.player.downedMode = false;
      }
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 3.5);
    } else if (ev.kind === 'player_eliminated') {
      this.audio.playDownedAlert();
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 3.5);
    } else if (ev.kind === 'player_frozen') {
      if (ev.targetId === localId) {
        this.player?.applyFreeze(3.0);
        this.audio.playFreezeSting();
        this.triggerGlitch(0.55);
      }
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 3.0);
    } else if (ev.kind === 'monster_hit') {
      const defeated = Boolean(ev.messageAr);
      if (isMe || (typeof ev.x === 'number' && typeof ev.z === 'number' && this.player && Math.hypot(ev.x - this.player.position.x, ev.z - this.player.position.z) <= 14)) {
        this.audio.playMonsterHit(defeated);
      }
      if (defeated && typeof ev.x === 'number' && typeof ev.z === 'number') {
        const ent = this.monsters?.entities.find((m) => m.config.id === ev.monsterId);
        this.world.spawnMonsterDissolveBurst(
          new THREE.Vector3(ev.x, ev.y ?? 1.5, ev.z),
          ent?.config.accentColor
        );
      }
      if (ev.messageAr) this.showTemporaryPrompt(ev.messageAr, 2.8);
    } else if (ev.kind === 'monster_vanished') {
      if (typeof ev.x === 'number' && typeof ev.z === 'number') {
        const ent = this.monsters?.entities.find((m) => m.config.id === ev.monsterId);
        this.world.spawnMonsterDissolveBurst(
          new THREE.Vector3(ev.x, ev.y ?? 1.4, ev.z),
          ent?.config.accentColor
        );
        if (this.player) {
          const d = Math.hypot(ev.x - this.player.position.x, ev.z - this.player.position.z);
          if (d <= 14) {
            this.audio.playVanishAbilitySfx(d);
          }
        }
      }
    } else if (ev.kind === 'monster_respawned') {
      if (typeof ev.x === 'number' && typeof ev.z === 'number') {
        const ent = this.monsters?.entities.find((m) => m.config.id === ev.monsterId);
        this.world.spawnMonsterDissolveBurst(
          new THREE.Vector3(ev.x, ev.y ?? 1.4, ev.z),
          ent?.config.accentColor
        );
      }
    }
    this.emitHud(this.nearestMonsterDist);
  }

  public async restartCurrentLevel(): Promise<void> {
    if (this.isMultiplayer) return;
    this.pendingGameOver = null;
    this.transitionNextLevel = null;
    this.transitionTimer = 0;

    this.totalCollectedAllLevels = this.currentLevel * ITEMS_PER_LEVEL;

    this.audio.unlock();
    this.audio.stopMenuMusic();
    this.preloadBuiltInAudio();
    this.audio.startAmbientBuzz();
    this.audio.startSoundtrack(OFFICIAL_SOUNDTRACK_URL);
    this.audio.setSoundtrackDuck(false);
    this.audio.stopAllMonsterLoops();

    await this.loadLevel(this.currentLevel, {
      spawnMonsters: true,
      preservedCount: 0,
      solvedPuzzleIndices: [],
      resetElapsed: false,
      preserveEnergy: false,
    });
    this.player?.setFlashlight(true);
    this.audio.setAmbientActive(true);
    this.setPhase('playing');
    this.persistProgress();

    const cfg = LEVEL_CONFIGS[this.currentLevel];
    this.showTemporaryPrompt(`${cfg.titleAr}`, 3.5);
    this.requestPointerLock();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.audio.setAmbientActive(true);
    this.audio.setSoundtrackDuck(false);
    this.setPhase('playing');
    this.requestPointerLock();
    this.emitHud(this.nearestMonsterDist);
  }

  public pauseGame(): void {
    if (this.phase !== 'playing' || this.pendingGameOver) return;
    if (!this.isMultiplayer) {
      this.persistProgress();
      this.audio.setAmbientActive(false);
      this.audio.stopAllMonsterLoops();
    }
    this.setPhase('paused');
    this.audio.setSoundtrackDuck(true);
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud(this.nearestMonsterDist);
  }

  public exitGame(): void {
    this.isMultiplayer = false;
    this.coopClient = null;
    this.remotePlayers?.clear();
    this.pendingGameOver = null;
    this.transitionNextLevel = null;
    this.audio.setAmbientActive(false);
    this.audio.setSoundtrackPlaying(false);
    this.audio.stopAllMonsterLoops();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.setPhase('exited');
  }

  public async returnToMenu(): Promise<void> {
    this.isMultiplayer = false;
    this.coopClient = null;
    this.coopRoomCode = undefined;
    this.latestPlayers = [];
    this.latestMonsters = [];
    this.remotePlayers?.clear();
    this.pendingGameOver = null;
    this.transitionNextLevel = null;
    this.setPhase('menu');
    this.audio.setAmbientActive(false);
    this.audio.setSoundtrackPlaying(false);
    this.audio.stopAllMonsterLoops();
    this.audio.startMenuMusic();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    await this.loadLevel(0, { spawnMonsters: false, preservedCount: 0, resetElapsed: false });
  }

  public requestPointerLock(): void {
    if (this.disposed || this.phase !== 'playing') return;
    const el = this.renderer?.domElement;
    if (!el || !el.isConnected || el.ownerDocument !== document) return;
    if (document.visibilityState !== 'visible' || document.pointerLockElement === el) return;
    try {
      const maybePromise = el.requestPointerLock?.() as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          this.pointerLockFallback = true;
          this.emitHud(this.nearestMonsterDist);
        });
      }
    } catch {
      this.pointerLockFallback = true;
      this.emitHud(this.nearestMonsterDist);
    }
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setMasterVolume(this.settings.masterVolume);
    this.audio.setMusicVolume(this.settings.musicVolume);
    this.player?.applySettings(this.settings);
    this.applyQualityToRenderer();
    this.handleResize();
  }

  public setCustomAudio(urls: CustomAudioUrls): void {
    this.customAudio = { ...urls };
    if (this.monsters) {
      const safeOverride = urls.enemyAudioUrl || undefined;
      this.monsters.entities.forEach((ent, idx) => {
        ent.config.audioUrl =
          safeOverride ||
          ENEMY_AUDIO_POOL[(this.currentLevel * 4 + idx) % ENEMY_AUDIO_POOL.length];
      });
    }
  }

  private getSolvedPuzzleIndices(): number[] {
    if (!this.world) return [];
    return this.world.maze.puzzles.filter((p) => p.solved).map((p) => p.index);
  }

  private syncPuzzleExitState(): void {
    if (!this.world) {
      this.puzzlesSolved = 0;
      this.totalPuzzles = 3;
      this.exitUnlocked = false;
      return;
    }
    const puzzles = this.world.maze.puzzles;
    this.totalPuzzles = puzzles.length || 3;
    this.puzzlesSolved = puzzles.filter((p) => p.solved).length;
    this.exitUnlocked = this.puzzlesSolved >= this.totalPuzzles;
    this.world.setExitUnlocked(this.exitUnlocked);
  }

  private persistProgress(): void {
    if (this.isMultiplayer) return;
    const ammo = this.player?.getAmmoState();
    saveProgress({
      currentLevel: this.currentLevel,
      collectedCount: this.itemsCollected,
      totalCollectedAllLevels: this.totalCollectedAllLevels,
      solvedPuzzleIndices: this.getSolvedPuzzleIndices(),
      bandages: this.bandages,
      battery: Math.round(this.player ? this.player.battery : 100),
      ammoInMag: ammo ? ammo.inMag : 6,
      ammoReserve: ammo ? ammo.reserve : 6,
      elapsedSeconds: this.elapsedSeconds,
      energy: Math.round(this.player ? this.player.stamina : 100),
      flashlightOn: this.player ? this.player.flashlightOn : true,
      levelEnemyAssignments: this.levelEnemyAssignments,
      savedAt: Date.now(),
    });
    this.callbacks.onProgressUpdated?.();
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.callbacks.onPhaseChange(phase);
  }

  private showTemporaryPrompt(msg: string, duration = 3.0): void {
    this.promptMessage = msg;
    this.promptTimer = duration;
    this.emitHud(this.nearestMonsterDist);
  }

  private triggerGlitch(amount: number): void {
    this.glitchIntensity = Math.min(1, Math.max(this.glitchIntensity, amount));
  }

  private collectAlmondCup(cupIndex: number): void {
    if (!this.world || !this.player || this.playerStatus !== 'alive') return;
    const cup = this.world.waterCups[cupIndex];
    if (!cup || cup.collected) return;

    if (this.isMultiplayer) {
      this.coopClient?.sendPickup('cup', { index: cupIndex });
      return;
    }

    const prevStamina = this.player.stamina;
    cup.collected = true;
    cup.group.visible = false;
    this.player.restoreMaxWaterEnergy();
    this.world.spawnAlmondCupBurst(cup.position);
    this.audio.playAlmondCupCollect();
    this.nearbyAlmondCup = false;
    this.persistProgress();
    this.showTemporaryPrompt(
      prevStamina > 200
        ? `تم شرب كأس اللوز (الطاقة الحالية ${Math.round(this.player.stamina)}%)`
        : 'تم شرب كأس اللوز! استرجعت الطاقة إلى 200%',
      2.8
    );
    this.emitHud(this.nearestMonsterDist);
  }

  private tryFireWeapon(): void {
    if (
      this.phase !== 'playing' ||
      this.pendingGameOver ||
      this.playerStatus !== 'alive' ||
      !this.world ||
      !this.player ||
      !this.monsters
    ) {
      return;
    }

    const shot = this.player.tryConsumePulseShot();
    if (shot.empty) {
      this.audio.playPulseEmpty();
      this.showTemporaryPrompt('نفدت خلايا النبض! ابحث عن خلية طاقة زرقاء أو أعد التلقيم [R]', 2.6);
      this.emitHud(this.nearestMonsterDist);
      return;
    }
    if (!shot.fired) {
      this.emitHud(this.nearestMonsterDist);
      return;
    }

    this.audio.playPulseShot();

    if (this.isMultiplayer) {
      const localEnd = shot.origin.clone().addScaledVector(shot.dir, 20);
      this.world.spawnPulseTracer(shot.muzzle, localEnd, false);
      this.coopClient?.sendShoot(
        { x: shot.origin.x, y: shot.origin.y, z: shot.origin.z },
        { x: shot.dir.x, y: shot.dir.y, z: shot.dir.z }
      );
      this.emitHud(this.nearestMonsterDist);
      return;
    }

    const res = this.monsters.tryShootMonsters(shot.origin, shot.dir, 28, (x, z) =>
      this.world?.getGroundHeightAt(x, z) ?? 0
    );
    this.world.spawnPulseTracer(shot.muzzle, res.hitPos, res.hit);
    if (res.hit) {
      this.audio.playMonsterHit(res.defeated);
    }
    if (res.defeated) {
      this.monstersDefeated += 1;
      this.world.spawnMonsterDissolveBurst(res.hitPos, res.monster?.config.accentColor);
      this.showTemporaryPrompt(
        `تم إبعاد ${res.monster?.config.name ?? 'المطارد'} مؤقتاً (١٦ ثانية)`,
        2.6
      );
    }
    this.persistProgress();
    this.emitHud(this.nearestMonsterDist);
  }

  private collectRedBull(rbIndex: number): void {
    if (!this.world || !this.player || this.playerStatus !== 'alive') return;
    const rb = this.world.redBulls[rbIndex];
    if (!rb || rb.collected) return;

    if (this.isMultiplayer) {
      this.coopClient?.sendPickup('redbull', { index: rbIndex });
      return;
    }

    rb.collected = true;
    rb.group.visible = false;
    this.player.restoreRedBullEnergy();
    this.world.spawnRedBullBurst(rb.position);
    this.audio.playRedBullCollect();
    this.nearbyRedBull = false;
    this.persistProgress();
    this.showTemporaryPrompt('حصلت على ريد بول! الطاقة أصبحت 500%', 3.4);
    this.emitHud(this.nearestMonsterDist);
  }

  private collectBandage(bdIndex: number): void {
    if (!this.world || !this.player || this.playerStatus !== 'alive') return;
    const bd = this.world.bandages[bdIndex];
    if (!bd || bd.collected) return;

    if (this.isMultiplayer) {
      this.coopClient?.sendPickup('bandage', { index: bdIndex });
      return;
    }

    bd.collected = true;
    bd.group.visible = false;
    this.bandages += 1;
    this.world.spawnBandageBurst(bd.position);
    this.audio.playBandagePickup();
    this.nearbyBandage = false;
    this.persistProgress();
    this.showTemporaryPrompt(`حصلت على ضمادة إسعاف (${this.bandages})`, 2.8);
    this.emitHud(this.nearestMonsterDist);
  }

  private collectBattery(batIndex: number): void {
    if (!this.world || !this.player || this.playerStatus !== 'alive') return;
    const bat = this.world.batteries[batIndex];
    if (!bat || bat.collected) return;

    if (this.isMultiplayer) {
      this.coopClient?.sendPickup('battery', { index: batIndex });
      return;
    }

    this.world.setBatteryCollected(batIndex, true);
    this.player.addBattery(48);
    this.world.spawnBatteryBurst(bat.position);
    this.audio.playBatteryPickup();
    this.nearbyBattery = false;
    this.persistProgress();
    this.showTemporaryPrompt(`تم شحن بطارية الكشاف (${Math.round(this.player.battery)}%)`, 2.6);
    this.emitHud(this.nearestMonsterDist);
  }

  private collectAmmo(ammoIndex: number): void {
    if (!this.world || !this.player || this.playerStatus !== 'alive') return;
    const am = this.world.ammos[ammoIndex];
    if (!am || am.collected) return;

    if (this.isMultiplayer) {
      this.coopClient?.sendPickup('ammo', { index: ammoIndex });
      return;
    }

    this.world.setAmmoCollected(ammoIndex, true);
    this.player.addAmmoCells(6);
    this.world.spawnAmmoBurst(am.position);
    this.audio.playAmmoPickup();
    this.nearbyAmmo = false;
    this.persistProgress();
    this.showTemporaryPrompt('حصلت على خلايا نبض إضافية (+6)', 2.6);
    this.emitHud(this.nearestMonsterDist);
  }

  private collectSpecialCollectible(specIndex: number): void {
    if (!this.world || !this.player || this.playerStatus !== 'alive') return;
    const sc = this.world.specialCollectibles[specIndex];
    if (!sc || sc.collected) return;

    if (this.isMultiplayer) {
      this.coopClient?.sendPickup('special', { specialId: sc.item.id });
      return;
    }

    sc.collected = true;
    sc.group.visible = false;

    const updatedAlbum = markSpecialMonsterCollected(sc.item.id);
    this.collectedSpecialIds = updatedAlbum;
    this.callbacks.onAlbumUpdated?.(updatedAlbum);

    this.world.spawnSpecialBurst(sc.position);
    this.audio.playSpecialMonsterCollect(
      this.customAudio.collectAudioUrl || DEFAULT_COLLECT_AUDIO_URL
    );
    this.nearbySpecialCollectible = false;

    const total = SPECIAL_MONSTER_COLLECTIBLES.length;
    if (updatedAlbum.length >= total) {
      this.showTemporaryPrompt('لقد جمعت جميع صور الوحوش!', 4.0);
    } else {
      this.showTemporaryPrompt(
        `تمت إضافة صورة إلى كتاب الوحوش (${updatedAlbum.length} / ${total})`,
        3.6
      );
    }
    this.emitHud(this.nearestMonsterDist);
  }

  private tryInteractCollectible(): void {
    if (
      this.phase !== 'playing' ||
      this.pendingGameOver ||
      this.playerStatus !== 'alive' ||
      !this.world ||
      !this.player
    ) {
      return;
    }

    let closestItemIdx = -1;
    let closestItemD2 = INTERACT_RADIUS * INTERACT_RADIUS;

    for (let i = 0; i < this.world.collectibles.length; i++) {
      const c = this.world.collectibles[i];
      if (c.collected) continue;
      const dx = this.player.position.x - c.position.x;
      const dz = this.player.position.z - c.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestItemD2) {
        closestItemD2 = d2;
        closestItemIdx = i;
      }
    }

    let closestSpecIdx = -1;
    let closestSpecD2 = INTERACT_RADIUS * INTERACT_RADIUS;

    for (let i = 0; i < this.world.specialCollectibles.length; i++) {
      const sc = this.world.specialCollectibles[i];
      if (sc.collected) continue;
      const dx = this.player.position.x - sc.position.x;
      const dz = this.player.position.z - sc.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestSpecD2) {
        closestSpecD2 = d2;
        closestSpecIdx = i;
      }
    }

    let closestCupIdx = -1;
    let closestCupD2 = INTERACT_RADIUS * INTERACT_RADIUS;

    for (let i = 0; i < this.world.waterCups.length; i++) {
      const wc = this.world.waterCups[i];
      if (wc.collected) continue;
      const dx = this.player.position.x - wc.position.x;
      const dz = this.player.position.z - wc.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestCupD2) {
        closestCupD2 = d2;
        closestCupIdx = i;
      }
    }

    let closestRbIdx = -1;
    let closestRbD2 = INTERACT_RADIUS * INTERACT_RADIUS;

    for (let i = 0; i < this.world.redBulls.length; i++) {
      const rb = this.world.redBulls[i];
      if (rb.collected) continue;
      const dx = this.player.position.x - rb.position.x;
      const dz = this.player.position.z - rb.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestRbD2) {
        closestRbD2 = d2;
        closestRbIdx = i;
      }
    }

    let closestBdIdx = -1;
    let closestBdD2 = INTERACT_RADIUS * INTERACT_RADIUS;
    for (let i = 0; i < this.world.bandages.length; i++) {
      const bd = this.world.bandages[i];
      if (bd.collected) continue;
      const dx = this.player.position.x - bd.position.x;
      const dz = this.player.position.z - bd.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestBdD2) {
        closestBdD2 = d2;
        closestBdIdx = i;
      }
    }

    let closestBatIdx = -1;
    let closestBatD2 = INTERACT_RADIUS * INTERACT_RADIUS;
    for (let i = 0; i < this.world.batteries.length; i++) {
      const bat = this.world.batteries[i];
      if (bat.collected) continue;
      const dx = this.player.position.x - bat.position.x;
      const dz = this.player.position.z - bat.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestBatD2) {
        closestBatD2 = d2;
        closestBatIdx = i;
      }
    }

    let closestAmmoIdx = -1;
    let closestAmmoD2 = INTERACT_RADIUS * INTERACT_RADIUS;
    for (let i = 0; i < this.world.ammos.length; i++) {
      const am = this.world.ammos[i];
      if (am.collected) continue;
      const dx = this.player.position.x - am.position.x;
      const dz = this.player.position.z - am.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestAmmoD2) {
        closestAmmoD2 = d2;
        closestAmmoIdx = i;
      }
    }

    let closestPosterIdx = -1;
    let closestPosterD2 = 2.7 * 2.7;
    for (let i = 0; i < this.world.wallPaintings.length; i++) {
      const wp = this.world.wallPaintings[i];
      const dx = this.player.position.x - wp.position.x;
      const dz = this.player.position.z - wp.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestPosterD2) {
        closestPosterD2 = d2;
        closestPosterIdx = i;
      }
    }

    let closestPuzzleIdx = -1;
    let closestPuzzleD2 = 2.9 * 2.9;
    for (let i = 0; i < this.world.puzzleTerminals.length; i++) {
      const pt = this.world.puzzleTerminals[i];
      const dx = this.player.position.x - pt.position.x;
      const dz = this.player.position.z - pt.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= closestPuzzleD2) {
        closestPuzzleD2 = d2;
        closestPuzzleIdx = pt.puzzle.index;
      }
    }

    let exitDoorD2 = Infinity;
    if (this.world.exitDoorObj) {
      const dx = this.player.position.x - this.world.exitDoorObj.position.x;
      const dz = this.player.position.z - this.world.exitDoorObj.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= 3.2 * 3.2) {
        exitDoorD2 = d2;
      }
    }

    // Determine closest interactive object cleanly
    const candidates: {
      kind:
        | 'item'
        | 'special'
        | 'cup'
        | 'redbull'
        | 'bandage'
        | 'battery'
        | 'ammo'
        | 'poster'
        | 'puzzle'
        | 'exit';
      idx: number;
      d2: number;
    }[] = [];
    if (closestItemIdx !== -1) candidates.push({ kind: 'item', idx: closestItemIdx, d2: closestItemD2 });
    if (closestSpecIdx !== -1) candidates.push({ kind: 'special', idx: closestSpecIdx, d2: closestSpecD2 });
    if (closestCupIdx !== -1) candidates.push({ kind: 'cup', idx: closestCupIdx, d2: closestCupD2 });
    if (closestRbIdx !== -1) candidates.push({ kind: 'redbull', idx: closestRbIdx, d2: closestRbD2 });
    if (closestBdIdx !== -1) candidates.push({ kind: 'bandage', idx: closestBdIdx, d2: closestBdD2 });
    if (closestBatIdx !== -1) candidates.push({ kind: 'battery', idx: closestBatIdx, d2: closestBatD2 });
    if (closestAmmoIdx !== -1) candidates.push({ kind: 'ammo', idx: closestAmmoIdx, d2: closestAmmoD2 });
    if (closestPosterIdx !== -1) candidates.push({ kind: 'poster', idx: closestPosterIdx, d2: closestPosterD2 });
    if (closestPuzzleIdx !== -1) candidates.push({ kind: 'puzzle', idx: closestPuzzleIdx, d2: closestPuzzleD2 });
    if (exitDoorD2 < Infinity) candidates.push({ kind: 'exit', idx: 0, d2: exitDoorD2 });

    if (candidates.length === 0) return;
    candidates.sort((a, b) => a.d2 - b.d2);
    const chosen = candidates[0];

    if (chosen.kind === 'special') {
      this.collectSpecialCollectible(chosen.idx);
      return;
    }
    if (chosen.kind === 'redbull') {
      this.collectRedBull(chosen.idx);
      return;
    }
    if (chosen.kind === 'cup') {
      this.collectAlmondCup(chosen.idx);
      return;
    }
    if (chosen.kind === 'bandage') {
      this.collectBandage(chosen.idx);
      return;
    }
    if (chosen.kind === 'battery') {
      this.collectBattery(chosen.idx);
      return;
    }
    if (chosen.kind === 'ammo') {
      this.collectAmmo(chosen.idx);
      return;
    }
    if (chosen.kind === 'poster') {
      const wp = this.world.wallPaintings[chosen.idx];
      if (wp) {
        wp.discovered = true;
        this.audio.playFeaturedImageSound(wp.imageUrl);
        this.showTemporaryPrompt(`معاينة أرشيف: ${wp.titleAr}`, 2.6);
      }
      return;
    }
    if (chosen.kind === 'puzzle') {
      this.openPuzzleModal(chosen.idx);
      return;
    }
    if (chosen.kind === 'exit') {
      if (this.isMultiplayer) {
        this.coopClient?.sendExitAttempt();
        return;
      }
      if (this.exitUnlocked) {
        this.handleLevelCompleted();
      } else {
        this.audio.playLockedDoorRattle();
        this.showTemporaryPrompt(
          `مخرج النجاة مقفل! حل الألغاز الثلاثة أولاً (${this.puzzlesSolved} / ${this.totalPuzzles})`,
          3.4
        );
      }
      return;
    }

    if (this.isMultiplayer) {
      this.coopClient?.sendPickup('item', { index: chosen.idx });
      return;
    }

    const item = this.world.collectibles[chosen.idx];
    item.collected = true;
    item.group.visible = false;
    this.world.spawnCollectBurst(item.position);
    this.audio.playLevelCollectiblePickup(
      this.currentLevel,
      this.customAudio.collectAudioUrl
    );

    this.itemsCollected++;
    this.totalCollectedAllLevels++;
    this.lastCollectedAt = Date.now();
    this.nearbyCollectible = false;

    if (this.itemsCollected >= this.totalItems) {
      if (this.exitUnlocked) {
        this.showTemporaryPrompt(
          'اكتملت العناصر والألغاز! اتجه إلى مخرج النجاة الأخضر للمغادرة',
          4.2
        );
      } else {
        this.showTemporaryPrompt(
          `جمعت كل العناصر (${this.totalItems})! حل الألغاز الثلاثة لفتح مخرج النجاة`,
          4.2
        );
      }
    }
    this.persistProgress();
    this.emitHud(this.nearestMonsterDist);
  }

  public openPuzzleModal(puzzleIndex: number): void {
    if (
      this.phase !== 'playing' ||
      this.pendingGameOver ||
      this.playerStatus !== 'alive' ||
      !this.world
    ) {
      return;
    }
    const puzzle = this.world.maze.puzzles.find((p) => p.index === puzzleIndex);
    if (!puzzle) return;

    if (!this.isMultiplayer) {
      this.persistProgress();
      this.audio.setAmbientActive(false);
      this.audio.stopAllMonsterLoops();
    }
    this.setPhase('puzzle');
    this.audio.playPuzzleOpen();
    this.audio.setSoundtrackDuck(true);
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.callbacks.onOpenPuzzle?.({ ...puzzle, clues: puzzle.clues.map((c) => ({ ...c })) });
    this.emitHud(this.nearestMonsterDist);
  }

  public closePuzzleModal(): void {
    if (this.phase !== 'puzzle') return;
    this.audio.unlock();
    this.audio.setAmbientActive(true);
    this.audio.setSoundtrackDuck(false);
    this.setPhase('playing');
    this.requestPointerLock();
    this.emitHud(this.nearestMonsterDist);
  }

  public submitPuzzleAnswer(puzzleIndex: number, answer: PuzzleSubmitAnswer): boolean {
    if (!this.world) return false;
    const puzzle = this.world.maze.puzzles.find((p) => p.index === puzzleIndex);
    if (!puzzle) return false;

    let isCorrect = false;
    if (puzzle.kind === 'sequence') {
      const seq = answer.sequence ?? [];
      isCorrect =
        seq.length === puzzle.correctSequenceUrls.length &&
        puzzle.correctSequenceUrls.every((url, i) => seq[i] === url);
    } else if (puzzle.kind === 'clock') {
      isCorrect = Boolean(
        puzzle.clockTargets && answer.clockAnswer === puzzle.clockTargets.correctAnswer
      );
    } else if (puzzle.kind === 'number_sequence') {
      isCorrect = Boolean(
        puzzle.numberSeqTargets && answer.numberAnswer === puzzle.numberSeqTargets.correctAnswer
      );
    } else if (puzzle.kind === 'match') {
      const matches = answer.matches ?? {};
      isCorrect =
        puzzle.matchTargets.length > 0 &&
        puzzle.matchTargets.every((t) => matches[t.imageUrl] === t.expectedSymbol);
    } else if (puzzle.kind === 'memory') {
      const seq = answer.sequence ?? [];
      isCorrect = Boolean(
        puzzle.memoryTargets &&
          seq.length === puzzle.memoryTargets.sequenceUrls.length &&
          puzzle.memoryTargets.sequenceUrls.every((u, i) => seq[i] === u)
      );
    } else if (puzzle.kind === 'color_sequence') {
      const cols = answer.colorSequence ?? [];
      isCorrect = Boolean(
        puzzle.colorSeqTargets &&
          cols.length === puzzle.colorSeqTargets.correctColors.length &&
          puzzle.colorSeqTargets.correctColors.every((c, i) => cols[i] === c)
      );
    } else if (puzzle.kind === 'pattern') {
      isCorrect = Boolean(
        puzzle.patternTargets && answer.patternAnswer === puzzle.patternTargets.correctAnswer
      );
    } else if (puzzle.kind === 'logic') {
      isCorrect = Boolean(
        puzzle.logicTargets && answer.logicOptionId === puzzle.logicTargets.correctOptionId
      );
    } else if (puzzle.kind === 'object_arrangement') {
      const order = answer.objectOrder ?? [];
      isCorrect = Boolean(
        puzzle.objectArrTargets &&
          order.length === puzzle.objectArrTargets.correctOrderIds.length &&
          puzzle.objectArrTargets.correctOrderIds.every((id, i) => order[i] === id)
      );
    } else if (puzzle.kind === 'cipher') {
      const cipher = answer.cipher ?? {};
      const targets = puzzle.cipherTargets ?? [];
      isCorrect = targets.length > 0 && targets.every((t) => cipher[t.imageUrl] === t.codeDigit);
    }

    if (this.isMultiplayer) {
      this.coopClient?.sendPuzzleSubmit(puzzleIndex, answer);
      if (!isCorrect) {
        this.audio.playPuzzleError();
        return false;
      }
      puzzle.solved = true;
      this.world.markPuzzleSolved(puzzleIndex);
      this.syncPuzzleExitState();
      this.audio.playPuzzleSolved();
      this.callbacks.onPuzzleUpdated?.(
        this.world.maze.puzzles.map((p) => ({ ...p, clues: p.clues.map((c) => ({ ...c })) }))
      );
      this.emitHud(this.nearestMonsterDist);
      return true;
    }

    if (!isCorrect) {
      this.audio.playPuzzleError();
      return false;
    }

    puzzle.solved = true;
    this.world.markPuzzleSolved(puzzleIndex);
    this.syncPuzzleExitState();
    this.audio.playPuzzleSolved();

    if (this.exitUnlocked) {
      this.audio.playExitUnlocked();
      this.showTemporaryPrompt('تم حل الألغاز الثلاثة! مخرج النجاة والخريطة مفتوحان الآن', 4.5);
    } else {
      this.showTemporaryPrompt(
        `تم حل اللغز بنجاح (${this.puzzlesSolved} / ${this.totalPuzzles})`,
        3.2
      );
    }

    this.persistProgress();
    this.callbacks.onPuzzleUpdated?.(
      this.world.maze.puzzles.map((p) => ({ ...p, clues: p.clues.map((c) => ({ ...c })) }))
    );
    this.emitHud(this.nearestMonsterDist);
    return true;
  }

  private handleLevelCompleted(): void {
    this.audio.stopAllMonsterLoops();
    this.audio.playExitUnlocked();
    this.showTemporaryPrompt('تم فتح المخرج! جارٍ الانتقال...', 2.2);
    this.emitHud(this.nearestMonsterDist);

    if (this.currentLevel < TOTAL_LEVELS - 1) {
      this.transitionNextLevel = (this.currentLevel + 1) as LevelId;
      this.transitionTimer = 2.0;
      this.setPhase('transition');
    } else {
      this.handleVictory();
    }
  }

  private handleResize(): void {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.elapsedTime;

      this.stepSimulation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stepSimulation(dt: number, elapsed: number): void {
    if (!this.world || !this.player) return;

    if (this.phase === 'menu' || this.phase === 'exited') {
      const spawn = cellToWorld(
        this.world.maze.playerSpawn.gx,
        this.world.maze.playerSpawn.gz,
        this.world.maze.cellSize
      );
      const gy = this.world.getGroundHeightAt(spawn.x, spawn.z);
      this.camera.position.set(
        spawn.x + Math.sin(elapsed * 0.25) * 0.45,
        gy + 1.68 + Math.sin(elapsed * 0.6) * 0.04,
        spawn.z + Math.cos(elapsed * 0.25) * 0.45
      );
      this.camera.rotation.set(
        Math.sin(elapsed * 0.3) * 0.04,
        this.player.yaw + Math.sin(elapsed * 0.18) * 0.42,
        0,
        'YXZ'
      );
      this.world.update(dt, elapsed, this.camera.position);
      return;
    }

    if (this.phase === 'transition') {
      this.transitionTimer -= dt;
      this.world.update(dt, elapsed, this.player.position);
      if (this.transitionTimer <= 0 && this.transitionNextLevel !== null) {
        const nextLevel = this.transitionNextLevel;
        this.transitionNextLevel = null;
        void this.advanceToNextLevel(nextLevel);
      }
      return;
    }

    if (this.pendingGameOver && this.phase === 'playing') {
      this.pendingGameOver.timer -= dt;
      const targetPos = this.monsters
        ? this.monsters.bringMonsterInFrontOfCamera(
            this.pendingGameOver.caughtBy.id,
            this.camera.position,
            this.player.yaw,
            0.85
          )
        : this.pendingGameOver.targetPos;
      this.pendingGameOver.targetPos.copy(targetPos);

      this.player.applyJumpscareCamera(targetPos, dt, elapsed, 0.095);
      this.world.update(dt, elapsed, this.player.position);

      if (this.pendingGameOver.timer <= 0) {
        const { caughtBy, previewFaceUrl } = this.pendingGameOver;
        this.pendingGameOver = null;
        this.finalizeGameOver(caughtBy, previewFaceUrl);
      }
      return;
    }

    const isActiveCoopOverlay =
      this.isMultiplayer && (this.phase === 'paused' || this.phase === 'puzzle');

    if (this.phase !== 'playing' && !isActiveCoopOverlay) {
      return;
    }

    if (this.coopJumpscareTimer > 0) {
      this.coopJumpscareTimer = Math.max(0, this.coopJumpscareTimer - dt);
    }

    if (!this.isMultiplayer) {
      this.elapsedSeconds += dt;
    }
    if (this.promptTimer > 0) {
      this.promptTimer -= dt;
      if (this.promptTimer <= 0) {
        this.promptMessage = null;
      }
    }

    // Dynamic sandstorm fog surges in Desert (Level 6)
    this.fog.density =
      LEVEL_CONFIGS[this.currentLevel].fogDensity * this.world.getFogDensityMultiplier(elapsed);

    // Decay glitch effect smoothly + add occasional tension spikes
    this.glitchIntensity = Math.max(0, this.glitchIntensity - dt * 1.45);
    if (this.elapsedSeconds >= this.nextAmbientGlitchAt) {
      this.nextAmbientGlitchAt = this.elapsedSeconds + 13 + Math.random() * 14;
      this.triggerGlitch(0.26 + Math.random() * 0.24);
    }
    const proximityGlitch =
      this.nearestMonsterDist < 8 ? Math.max(0, (1 - this.nearestMonsterDist / 8) * 0.48) : 0;
    const effectiveGlitch = Math.min(1, Math.max(this.glitchIntensity, proximityGlitch));

    // 1. Update player movement, terrain height, water slowdown & proximity camera FX
    const waterDepth = this.world.getWaterDepthAt(this.player.position.x, this.player.position.z);
    this.inWaterDepth = waterDepth;
    const groundY = this.world.getGroundHeightAt(this.player.position.x, this.player.position.z);

    if (this.phase === 'playing') {
      this.player.movementLocked = false;
      this.player.downedMode = this.playerStatus !== 'alive';
      this.player.update(
        dt,
        this.world.colliders,
        this.nearestMonsterDist,
        elapsed,
        effectiveGlitch,
        waterDepth,
        groundY
      );
      if (this.player.isMoving) {
        this.audio.playFootstep(this.player.isSprinting, waterDepth);
      }
      this.updateExploration(this.player.position.x, this.player.position.z);
    } else {
      this.player.isMoving = false;
      this.player.isSprinting = false;
    }

    if (this.isMultiplayer) {
      this.remotePlayers?.update(dt, elapsed);
      this.netSendTimer += dt;
      if (this.netSendTimer >= 0.05) {
        this.netSendTimer = 0;
        this.coopClient?.sendPlayerState({
          x: this.player.position.x,
          y: this.player.position.y,
          z: this.player.position.z,
          yaw: this.player.yaw,
          flashlightOn: this.player.flashlightOn,
          isMoving: this.player.isMoving,
          isSprinting: this.player.isSprinting,
        });
      }
    }

    this.audio.maybePlayAmbientEvent(elapsed, LEVEL_CONFIGS[this.currentLevel].ambientMode);

    // Sync 3D positional AudioListener to camera
    this.camera.getWorldDirection(_camFwd);
    _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.audio.updateListener(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      _camFwd.x,
      _camFwd.y,
      _camFwd.z,
      _camUp.x,
      _camUp.y,
      _camUp.z
    );

    // 2. Update world lights, water/sand, volumetric dust, tracers, steam & electrical flashes
    this.world.update(dt, elapsed, this.player.position, () => {
      this.audio.playElectricalSpark();
      this.triggerGlitch(0.45);
    });

    // 2b. Wall poster proximity & unexpected behind-wall sounds (old look-at-wall sound removed)
    let posterTitle: string | null = null;
    let bestPosterD2 = 2.7 * 2.7;
    for (const wp of this.world.wallPaintings) {
      const dx = wp.position.x - this.player.position.x;
      const dz = wp.position.z - this.player.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= bestPosterD2) {
        bestPosterD2 = d2;
        posterTitle = wp.titleAr;
      }
    }
    this.nearbyPosterTitle = posterTitle;

    if (this.elapsedSeconds >= this.nextBehindWallAt) {
      this.nextBehindWallAt = this.elapsedSeconds + 18 + Math.random() * 14;
      if (this.nearestMonsterDist > 12) {
        const cs = this.world.maze.cellSize;
        const px = Math.floor(this.player.position.x / cs);
        const pz = Math.floor(this.player.position.z / cs);
        const offsets = [
          [2, 0],
          [-2, 0],
          [0, 2],
          [0, -2],
        ];
        const pick = offsets[Math.floor(Math.random() * offsets.length)];
        const wallPos = cellToWorld(px + pick[0], pz + pick[1], cs);
        void this.audio.playBehindWallSound(BEHIND_WALL_AUDIO_URL, {
          x: wallPos.x,
          y: 1.5,
          z: wallPos.z,
        });
        this.triggerGlitch(0.22);
      }
    }

    // 3. Check proximity to uncollected items, Special Monster Book discoveries, Water Cups, Red Bull, Bandages, Batteries & Ammo
    let isNearItem = false;
    for (const c of this.world.collectibles) {
      if (c.collected) continue;
      const dx = this.player.position.x - c.position.x;
      const dz = this.player.position.z - c.position.z;
      if (dx * dx + dz * dz <= INTERACT_RADIUS * INTERACT_RADIUS) {
        isNearItem = true;
        break;
      }
    }
    this.nearbyCollectible = isNearItem;

    let isNearSpecial = false;
    for (let i = 0; i < this.world.specialCollectibles.length; i++) {
      const sc = this.world.specialCollectibles[i];
      if (sc.collected) continue;
      const dx = this.player.position.x - sc.position.x;
      const dz = this.player.position.z - sc.position.z;
      const d2 = dx * dx + dz * dz;
      if (this.playerStatus === 'alive' && d2 <= 1.28 * 1.28) {
        this.collectSpecialCollectible(i);
        break;
      }
      if (d2 <= INTERACT_RADIUS * INTERACT_RADIUS) {
        isNearSpecial = true;
      }
    }
    this.nearbySpecialCollectible = isNearSpecial;

    let isNearCup = false;
    for (let i = 0; i < this.world.waterCups.length; i++) {
      const wc = this.world.waterCups[i];
      if (wc.collected) continue;
      const dx = this.player.position.x - wc.position.x;
      const dz = this.player.position.z - wc.position.z;
      const d2 = dx * dx + dz * dz;
      if (this.playerStatus === 'alive' && d2 <= 1.32 * 1.32) {
        this.collectAlmondCup(i);
        break;
      }
      if (d2 <= INTERACT_RADIUS * INTERACT_RADIUS) {
        isNearCup = true;
      }
    }
    this.nearbyAlmondCup = isNearCup;

    let isNearRb = false;
    for (let i = 0; i < this.world.redBulls.length; i++) {
      const rb = this.world.redBulls[i];
      if (rb.collected) continue;
      const dx = this.player.position.x - rb.position.x;
      const dz = this.player.position.z - rb.position.z;
      const d2 = dx * dx + dz * dz;
      if (this.playerStatus === 'alive' && d2 <= 1.32 * 1.32) {
        this.collectRedBull(i);
        break;
      }
      if (d2 <= INTERACT_RADIUS * INTERACT_RADIUS) {
        isNearRb = true;
      }
    }
    this.nearbyRedBull = isNearRb;

    let isNearBd = false;
    for (let i = 0; i < this.world.bandages.length; i++) {
      const bd = this.world.bandages[i];
      if (bd.collected) continue;
      const dx = this.player.position.x - bd.position.x;
      const dz = this.player.position.z - bd.position.z;
      const d2 = dx * dx + dz * dz;
      if (this.playerStatus === 'alive' && d2 <= 1.32 * 1.32) {
        this.collectBandage(i);
        break;
      }
      if (d2 <= INTERACT_RADIUS * INTERACT_RADIUS) {
        isNearBd = true;
      }
    }
    this.nearbyBandage = isNearBd;

    let isNearBat = false;
    for (let i = 0; i < this.world.batteries.length; i++) {
      const bat = this.world.batteries[i];
      if (bat.collected) continue;
      const dx = this.player.position.x - bat.position.x;
      const dz = this.player.position.z - bat.position.z;
      const d2 = dx * dx + dz * dz;
      if (this.playerStatus === 'alive' && d2 <= 1.32 * 1.32) {
        this.collectBattery(i);
        break;
      }
      if (d2 <= INTERACT_RADIUS * INTERACT_RADIUS) {
        isNearBat = true;
      }
    }
    this.nearbyBattery = isNearBat;

    let isNearAmmo = false;
    for (let i = 0; i < this.world.ammos.length; i++) {
      const am = this.world.ammos[i];
      if (am.collected) continue;
      const dx = this.player.position.x - am.position.x;
      const dz = this.player.position.z - am.position.z;
      const d2 = dx * dx + dz * dz;
      if (this.playerStatus === 'alive' && d2 <= 1.32 * 1.32) {
        this.collectAmmo(i);
        break;
      }
      if (d2 <= INTERACT_RADIUS * INTERACT_RADIUS) {
        isNearAmmo = true;
      }
    }
    this.nearbyAmmo = isNearAmmo;

    // 3a. Co-op downed teammate check & [E] Hold Revive
    let nearDownedId: string | null = null;
    let nearDownedName: string | null = null;
    if (this.isMultiplayer && this.playerStatus === 'alive') {
      const localId = this.coopClient?.playerId;
      let bestD2 = REVIVE_RANGE_METERS * REVIVE_RANGE_METERS;
      for (const p of this.latestPlayers) {
        if (p.id === localId || p.status !== 'downed') continue;
        const dx = this.player.position.x - p.x;
        const dz = this.player.position.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= bestD2) {
          bestD2 = d2;
          nearDownedId = p.id;
          nearDownedName = p.name;
        }
      }
    }
    this.nearbyDownedPlayerId = nearDownedId;
    this.nearbyDownedPlayerName = nearDownedName;

    if (
      this.isMultiplayer &&
      this.phase === 'playing' &&
      this.playerStatus === 'alive' &&
      nearDownedId &&
      this.bandages >= 1 &&
      this.player.isKeyEHeld()
    ) {
      if (this.activeReviveHoldTargetId !== nearDownedId) {
        this.activeReviveHoldTargetId = nearDownedId;
        this.coopClient?.sendReviveHold(nearDownedId, true);
      }
    } else if (this.activeReviveHoldTargetId !== null) {
      this.coopClient?.sendReviveHold(null, false);
      this.activeReviveHoldTargetId = null;
    }

    // 3b. Check proximity to Wall Clue Evidence Boards, Puzzle Terminals & Exit Door
    let clueTitle: string | null = null;
    for (const pc of this.world.puzzleClues) {
      const dx = this.player.position.x - pc.position.x;
      const dz = this.player.position.z - pc.position.z;
      if (dx * dx + dz * dz <= 3.6 * 3.6) {
        if (!pc.discovered) {
          pc.discovered = true;
          pc.clue.discovered = true;
          this.audio.playFeaturedImageSound(pc.clue.imageUrl);
        }
        clueTitle = `${pc.clue.titleAr} — ${pc.clue.badgeText}`;
        break;
      }
    }
    this.nearbyClueTitle = clueTitle;

    let nearPuzzle: number | null = null;
    let nearPuzzleD2 = 2.9 * 2.9;
    for (const pt of this.world.puzzleTerminals) {
      const dx = this.player.position.x - pt.position.x;
      const dz = this.player.position.z - pt.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= nearPuzzleD2) {
        nearPuzzleD2 = d2;
        nearPuzzle = pt.puzzle.index;
      }
    }
    this.nearbyPuzzleIndex = nearPuzzle;

    let nearExit = false;
    if (this.world.exitDoorObj) {
      const dx = this.player.position.x - this.world.exitDoorObj.position.x;
      const dz = this.player.position.z - this.world.exitDoorObj.position.z;
      const d2 = dx * dx + dz * dz;
      if (this.exitUnlocked && d2 <= 1.25 * 1.25 && this.playerStatus === 'alive') {
        if (this.isMultiplayer) {
          this.coopClient?.sendExitAttempt();
        } else {
          this.handleLevelCompleted();
          return;
        }
      }
      if (d2 <= 3.2 * 3.2) {
        nearExit = true;
      }
    }
    this.nearbyExitDoor = nearExit;

    // 4. Monster AI (Singleplayer local AI vs Multiplayer authoritative snapshot sync)
    let nearestDist = Infinity;
    if (this.monsters) {
      if (this.isMultiplayer) {
        const mapped = this.latestMonsters.map((m) => ({
          id: m.id,
          x: m.x,
          z: m.z,
          aiState:
            m.state === 'investigate' ? ('search' as const) : (m.state as 'patrol' | 'chase'),
          isMoving: true,
          hp: m.hp,
          maxHp: m.maxHp,
          vanished: m.vanished,
          defeated: m.defeated,
        }));
        nearestDist = this.monsters.syncFromNetwork(
          mapped,
          dt,
          elapsed,
          this.player.position,
          this.audio,
          (x, z) => this.world?.getGroundHeightAt(x, z) ?? 0
        );
      } else {
        nearestDist = this.monsters.update(
          dt,
          elapsed,
          this.player.position,
          this.player.isSprinting,
          this.audio,
          (caughtBy, previewFaceUrl) => this.startGameOverSequence(caughtBy, previewFaceUrl),
          this.world.colliders,
          (x, z) => this.world?.getGroundHeightAt(x, z) ?? 0,
          this.player.flashlightOn,
          {
            onPlayerFrozen: (sec, monster) => {
              this.player?.applyFreeze(sec);
              this.triggerGlitch(0.55);
              this.showTemporaryPrompt(`تجمّد حركتك لـ ٣ ثوانٍ بسبب ${monster.name}!`, 3.0);
            },
            onMonsterVanishEffect: (pos, accent) => {
              this.world?.spawnMonsterDissolveBurst(pos, accent);
            },
            onMonsterRespawned: (pos, accent) => {
              this.world?.spawnMonsterDissolveBurst(pos, accent);
            },
          }
        );
      }
      this.nearestMonsterDist = nearestDist;
      if (this.phase !== 'playing' || this.pendingGameOver) return;
      this.audio.updateProximityHeartbeat(nearestDist);
    }

    // 5. Throttled HUD sync (~15Hz)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.emitHud(nearestDist);
    }
  }

  private async advanceToNextLevel(nextLevel: LevelId): Promise<void> {
    await this.loadLevel(nextLevel, {
      spawnMonsters: true,
      preservedCount: 0,
      resetElapsed: false,
      preserveEnergy: true,
    });
    if (this.disposed) return;

    this.audio.setAmbientActive(true);
    this.setPhase('playing');
    this.persistProgress();
    const cfg = LEVEL_CONFIGS[nextLevel];
    this.showTemporaryPrompt(`${cfg.titleAr} — ${cfg.subtitleAr}`, 4.5);
    this.emitHud();
  }

  private startGameOverSequence(caughtBy: MonsterConfig, previewFaceUrl?: string): void {
    if (this.pendingGameOver) return;

    if (this.player) {
      this.player.movementLocked = true;
      this.player.isMoving = false;
      this.player.isSprinting = false;
    }

    const targetPos = this.monsters
      ? this.monsters.bringMonsterInFrontOfCamera(
          caughtBy.id,
          this.camera.position,
          this.player?.yaw ?? 0,
          0.85
        )
      : this.player
      ? this.player.position.clone()
      : new THREE.Vector3();

    const safeAudioUrl =
      caughtBy.audioUrl || ENEMY_AUDIO_POOL[(this.currentLevel * 4) % ENEMY_AUDIO_POOL.length];

    this.audio.setAmbientActive(false);
    this.audio.setSoundtrackDuck(true);
    this.audio.stopAllMonsterLoops();
    this.audio.playCinematicJumpscare(safeAudioUrl);

    this.pendingGameOver = {
      caughtBy,
      previewFaceUrl: previewFaceUrl || caughtBy.faceImageUrl,
      timer: 0.95,
      targetPos,
    };

    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    this.triggerGlitch(1.0);
    this.emitHud(0.1);
  }

  private finalizeGameOver(caughtBy: MonsterConfig, previewFaceUrl?: string): void {
    this.setPhase('gameover');
    this.emitHud(Infinity);
    this.callbacks.onGameOver({
      levelId: this.currentLevel,
      levelTitle: LEVEL_CONFIGS[this.currentLevel].titleAr,
      itemsCollected: this.itemsCollected,
      totalItems: this.totalItems,
      puzzlesSolved: this.puzzlesSolved,
      totalPuzzles: this.totalPuzzles,
      totalCollectedAllLevels: this.totalCollectedAllLevels,
      elapsedSeconds: this.elapsedSeconds,
      caughtBy: caughtBy.name,
      caughtByFaceUrl: previewFaceUrl || caughtBy.faceImageUrl,
    });
  }

  private handleVictory(): void {
    clearSavedProgress();
    this.callbacks.onProgressUpdated?.();
    this.setPhase('victory');
    this.audio.setAmbientActive(false);
    this.audio.setSoundtrackDuck(true);
    this.audio.stopAllMonsterLoops();
    this.audio.playVictory();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    const { isNewBest, bestTime } = saveBestTimeIfFaster(this.elapsedSeconds);
    this.callbacks.onVictory({
      levelId: this.currentLevel,
      levelTitle: LEVEL_CONFIGS[this.currentLevel].titleAr,
      itemsCollected: this.itemsCollected,
      totalItems: this.totalItems,
      puzzlesSolved: this.puzzlesSolved,
      totalPuzzles: this.totalPuzzles,
      totalCollectedAllLevels: this.totalCollectedAllLevels,
      elapsedSeconds: this.elapsedSeconds,
      isNewBest,
      bestTimeSeconds: bestTime,
    });
  }

  private updateExploration(wx: number, wz: number): void {
    if (!this.world) return;
    const maze = this.world.maze;
    const cell = worldToCell(wx, wz, maze.cellSize, maze.width, maze.height);
    const key = `${cell.gx},${cell.gz}`;
    if (key === this.lastExploredCellKey) return;
    this.lastExploredCellKey = key;

    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cell.gx + dx;
        const nz = cell.gz + dz;
        if (nx >= 0 && nx < maze.width && nz >= 0 && nz < maze.height && maze.grid[nz][nx] === 0) {
          this.exploredSet.add(nz * maze.width + nx);
        }
      }
    }
  }

  private buildMinimapSnapshot(): MinimapSnapshot | null {
    if (!this.exitUnlocked || !this.world || !this.player) return null;
    const maze = this.world.maze;
    const pCell = worldToCell(
      this.player.position.x,
      this.player.position.z,
      maze.cellSize,
      maze.width,
      maze.height
    );
    const path = findGridPath(maze.grid, maze.width, maze.height, pCell, maze.exitDoor);
    const stepsRemaining = Math.max(0, path.length - 1);
    const distanceMeters = Math.round(stepsRemaining * maze.cellSize);

    let directionHintAr = 'اتجه نحو المخرج الأخضر';
    if (stepsRemaining <= 1) {
      directionHintAr = 'أنت أمام باب المخرج!';
    } else if (path.length >= 2) {
      const nextStep = path[Math.min(2, path.length - 1)];
      const nextWorld = cellToWorld(nextStep.gx, nextStep.gz, maze.cellSize);
      const tx = nextWorld.x - this.player.position.x;
      const tz = nextWorld.z - this.player.position.z;
      // Camera forward is (-sin(yaw), -cos(yaw)), right is (cos(yaw), -sin(yaw))
      const fwdX = -Math.sin(this.player.yaw);
      const fwdZ = -Math.cos(this.player.yaw);
      const rightX = Math.cos(this.player.yaw);
      const rightZ = -Math.sin(this.player.yaw);
      const len = Math.max(0.001, Math.hypot(tx, tz));
      const fwdDot = (tx * fwdX + tz * fwdZ) / len;
      const rightDot = (tx * rightX + tz * rightZ) / len;
      if (fwdDot > 0.6) {
        directionHintAr = 'اتجه للأمام';
      } else if (fwdDot < -0.55) {
        directionHintAr = 'استدر للخلف';
      } else if (rightDot > 0) {
        directionHintAr = 'انعطف يميناً';
      } else {
        directionHintAr = 'انعطف يساراً';
      }
    }

    const localId = this.coopClient?.playerId ?? 'local';
    const players: MinimapMarkerPlayer[] = this.isMultiplayer
      ? this.latestPlayers.map((p) => {
          const c = worldToCell(p.x, p.z, maze.cellSize, maze.width, maze.height);
          return {
            id: p.id,
            name: p.name,
            gx: c.gx,
            gz: c.gz,
            status: p.status,
            isLocal: p.id === localId,
          };
        })
      : [
          {
            id: 'local',
            name: 'أنت',
            gx: pCell.gx,
            gz: pCell.gz,
            status: this.playerStatus,
            isLocal: true,
          },
        ];

    return {
      width: maze.width,
      height: maze.height,
      grid: maze.grid,
      playerGx: pCell.gx,
      playerGz: pCell.gz,
      playerYaw: this.player.yaw,
      exitGx: maze.exitDoor.gx,
      exitGz: maze.exitDoor.gz,
      exploredMask: '',
      exploredIndices: Array.from(this.exploredSet),
      pathToExit: path,
      distanceMeters,
      directionHintAr,
      players,
    };
  }

  private emitHud(nearestMonsterDist = Infinity): void {
    const proximityGlitch =
      nearestMonsterDist < 8 ? Math.max(0, (1 - nearestMonsterDist / 8) * 0.48) : 0;
    const jumpActive = Boolean(this.pendingGameOver) || this.coopJumpscareTimer > 0;
    const effectiveGlitch = jumpActive
      ? 1.0
      : Math.min(1, Math.max(this.glitchIntensity, proximityGlitch));

    const levelCol = LEVEL_COLLECTIBLES[this.currentLevel];
    const ammoState = this.player ? this.player.getAmmoState() : { inMag: 6, reserve: 6, isReloading: false };

    this.callbacks.onHudUpdate({
      levelId: this.currentLevel,
      levelTitle: LEVEL_CONFIGS[this.currentLevel].titleAr,
      levelCollectibleUrl: levelCol.imageUrl,
      levelCollectibleTitle: levelCol.titleAr,
      itemsCollected: this.itemsCollected,
      totalItems: this.totalItems,
      puzzlesSolved: this.puzzlesSolved,
      totalPuzzles: this.totalPuzzles,
      exitUnlocked: this.exitUnlocked,
      totalCollectedAllLevels: this.totalCollectedAllLevels,
      specialCollectedCount: this.collectedSpecialIds.length,
      specialTotalCount: SPECIAL_MONSTER_COLLECTIBLES.length,
      bandages: this.bandages,
      stamina: this.player ? this.player.stamina : 100,
      isExhausted: this.player ? this.player.isExhausted : false,
      flashlightOn: this.player ? this.player.flashlightOn : true,
      battery: this.player ? this.player.battery : 100,
      ammoInMag: ammoState.inMag,
      ammoReserve: ammoState.reserve,
      isReloading: ammoState.isReloading,
      frozenSecondsLeft: this.player ? this.player.getFrozenSecondsLeft() : 0,
      monstersDefeated: this.monstersDefeated,
      inWaterDepth: this.inWaterDepth,
      nearbyCollectible: this.nearbyCollectible,
      nearbySpecialCollectible: this.nearbySpecialCollectible,
      nearbyAlmondCup: this.nearbyAlmondCup,
      nearbyRedBull: this.nearbyRedBull,
      nearbyBandage: this.nearbyBandage,
      nearbyBattery: this.nearbyBattery,
      nearbyAmmo: this.nearbyAmmo,
      nearbyPosterTitle: this.nearbyPosterTitle,
      nearbyPuzzleIndex: this.nearbyPuzzleIndex,
      nearbyClueTitle: this.nearbyClueTitle,
      nearbyExitDoor: this.nearbyExitDoor,
      nearbyDownedPlayerId: this.nearbyDownedPlayerId,
      nearbyDownedPlayerName: this.nearbyDownedPlayerName,
      reviveProgress: this.reviveProgress,
      isDowned: this.playerStatus === 'downed',
      downedSecondsLeft: this.downedSecondsLeft,
      playerStatus: this.playerStatus,
      downedTeammatesCount: this.downedTeammatesCount,
      aliveTeammatesCount: this.aliveTeammatesCount,
      isMultiplayer: this.isMultiplayer,
      roomCode: this.coopRoomCode,
      elapsedSeconds: this.elapsedSeconds,
      nearestMonsterDist,
      glitchIntensity: effectiveGlitch,
      jumpscareActive: jumpActive,
      jumpscareImageUrl: this.pendingGameOver
        ? this.pendingGameOver.previewFaceUrl || this.pendingGameOver.caughtBy.faceImageUrl
        : this.coopJumpscareTimer > 0
        ? this.coopJumpscareImageUrl
        : undefined,
      jumpscareMonsterName: this.pendingGameOver
        ? this.pendingGameOver.caughtBy.name
        : this.coopJumpscareTimer > 0
        ? this.coopJumpscareMonsterName
        : undefined,
      pointerLocked: this.pointerLocked,
      pointerLockFallback: this.pointerLockFallback,
      promptMessage: this.promptMessage,
      lastCollectedAt: this.lastCollectedAt,
      minimap: this.buildMinimapSnapshot(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('pointerdown', this.onUserAudioGestureBound);
    window.removeEventListener('keydown', this.onUserAudioGestureBound);
    window.removeEventListener('touchstart', this.onUserAudioGestureBound);
    document.removeEventListener('pointerlockerror', this.onPointerLockErrorBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.player?.dispose();
    this.remotePlayers?.dispose();
    this.monsters?.dispose();
    this.world?.dispose();
    this.textures?.dispose();
    this.envRT?.dispose();
    this.audio.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
