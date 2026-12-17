export type LevelId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type GamePhase =
  | 'menu'
  | 'playing'
  | 'puzzle'
  | 'paused'
  | 'transition'
  | 'gameover'
  | 'victory'
  | 'exited';

export type GraphicsQuality = 'performance' | 'balanced' | 'high';

export type MonsterAIBehavior =
  | 'fast'
  | 'slow'
  | 'disappearing'
  | 'freezing'
  | 'ambush'
  | 'patrolling';

export type MonsterFaceStyle = 'smiler' | 'hound' | 'static' | 'custom';

export type MonsterVisualVariant = 'normal' | 'crimson' | 'toxic' | 'void' | 'frost' | 'amber';

export interface MonsterConfig {
  id: string;
  name: string;
  subtitle: string;
  enabled: boolean;
  patrolSpeed: number;
  chaseSpeed: number;
  detectionRadius: number;
  loseSightRadius: number;
  catchRadius: number;
  aiBehavior: MonsterAIBehavior;
  faceStyle: MonsterFaceStyle;
  photoScale?: number;
  visualVariant?: MonsterVisualVariant;
  pitchRate?: number;
  faceImageUrl?: string;
  faceImageName?: string;
  audioUrl?: string;
  audioName?: string;
  accentColor: string;
  maxHp?: number;
}

export interface SpecialMonsterCollectible {
  id: string;
  titleAr: string;
  descriptionAr: string;
  preferredLevels: LevelId[];
  imageUrl: string;
}

export interface PuzzleClueImage {
  id: string;
  titleAr: string;
  imageUrl: string;
}

export type PuzzleKind =
  | 'sequence'
  | 'clock'
  | 'number_sequence'
  | 'match'
  | 'memory'
  | 'color_sequence'
  | 'pattern'
  | 'logic'
  | 'object_arrangement'
  | 'cipher';

export type PuzzleSymbolId = 'triangle' | 'eye' | 'crescent' | 'key';

export type ColorTokenId = 'red' | 'cyan' | 'gold' | 'emerald' | 'violet';

export interface PuzzleCluePlacement {
  id: string;
  puzzleIndex: number;
  clueSlot: number; // 0..2
  titleAr: string;
  imageUrl: string;
  symbolId?: PuzzleSymbolId;
  countValue?: number;
  cipherDigit?: string;
  clockTime?: string;
  numberValue?: number;
  colorId?: ColorTokenId;
  patternToken?: string;
  logicStatementAr?: string;
  objectLabelAr?: string;
  badgeText: string;
  wx: number;
  wz: number;
  nx: number;
  nz: number;
  floorX: number;
  floorZ: number;
  discovered?: boolean;
}

export interface ClockPuzzleTargets {
  clueTimes: string[];
  questionAr: string;
  options: string[];
  correctAnswer: string;
}

export interface NumberSequenceTargets {
  sequenceDisplay: (number | null)[];
  options: number[];
  correctAnswer: number;
  questionAr: string;
  ruleHintAr: string;
}

export interface MemoryPuzzleTargets {
  sequenceUrls: string[];
  optionsImages: PuzzleClueImage[];
}

export interface ColorSequenceTargets {
  correctColors: ColorTokenId[];
  palette: { id: ColorTokenId; labelAr: string; hex: string }[];
}

export interface PatternPuzzleTargets {
  rows: string[][];
  options: string[];
  correctAnswer: string;
  questionAr: string;
}

export interface LogicPuzzleTargets {
  statementsAr: string[];
  questionAr: string;
  options: { id: string; labelAr: string; imageUrl?: string }[];
  correctOptionId: string;
}

export interface ObjectArrangementTargets {
  items: { id: string; labelAr: string; iconKey: string }[];
  correctOrderIds: string[];
}

export interface LevelPuzzleData {
  index: number; // 0, 1, 2
  kind: PuzzleKind;
  titleAr: string;
  instructionAr: string;
  hintAr: string;
  gx: number;
  gz: number;
  accentColor: string;
  clues: PuzzleCluePlacement[];
  optionsImages: PuzzleClueImage[];
  correctSequenceUrls: string[];
  matchTargets: { imageUrl: string; titleAr: string; expectedSymbol: PuzzleSymbolId }[];
  cipherTargets?: { imageUrl: string; titleAr: string; codeDigit: string }[];
  clockTargets?: ClockPuzzleTargets;
  numberSeqTargets?: NumberSequenceTargets;
  memoryTargets?: MemoryPuzzleTargets;
  colorSeqTargets?: ColorSequenceTargets;
  patternTargets?: PatternPuzzleTargets;
  logicTargets?: LogicPuzzleTargets;
  objectArrTargets?: ObjectArrangementTargets;
  solved: boolean;
}

export interface GameSettings {
  mouseSensitivity: number; // 0.3 to 2.5
  masterVolume: number; // 0 to 1
  musicVolume: number; // 0 to 1 (official background soundtrack)
  fov: number; // 65 to 100
  graphicsQuality: GraphicsQuality;
  headBob: boolean;
}

export interface SavedProgress {
  currentLevel: LevelId;
  collectedCount: number;
  totalCollectedAllLevels: number;
  solvedPuzzleIndices?: number[];
  bandages?: number;
  battery?: number;
  ammoInMag?: number;
  ammoReserve?: number;
  elapsedSeconds: number;
  energy?: number;
  flashlightOn?: boolean;
  levelEnemyAssignments: Record<LevelId, string[]>;
  savedAt: number;
}

export type PlayerStatus = 'alive' | 'downed' | 'eliminated';

export type SurvivorSkinId = 'hazmat' | 'medic' | 'scout' | 'engineer';

export interface MinimapMarkerPlayer {
  id: string;
  name: string;
  gx: number;
  gz: number;
  status: PlayerStatus;
  isLocal: boolean;
}

export interface MinimapSnapshot {
  width: number;
  height: number;
  grid: number[][]; // 0 open, 1 wall
  playerGx: number;
  playerGz: number;
  playerYaw: number;
  exitGx: number;
  exitGz: number;
  exploredMask: string;
  exploredIndices: number[];
  pathToExit: GridCoord[];
  distanceMeters: number;
  directionHintAr: string;
  players: MinimapMarkerPlayer[];
}

export interface HudState {
  levelId: LevelId;
  levelTitle: string;
  levelCollectibleUrl: string;
  levelCollectibleTitle: string;
  itemsCollected: number;
  totalItems: number;
  puzzlesSolved: number;
  totalPuzzles: number;
  exitUnlocked: boolean;
  totalCollectedAllLevels: number;
  specialCollectedCount: number;
  specialTotalCount: number;
  bandages: number;
  stamina: number; // 0 to 500 (100 normal max, 200 Almond Cup, 500 Red Bull)
  isExhausted: boolean;
  flashlightOn: boolean;
  battery: number; // 0 to 100%
  ammoInMag: number;
  ammoReserve: number;
  isReloading: boolean;
  frozenSecondsLeft: number;
  monstersDefeated: number;
  inWaterDepth: 0 | 1 | 2;
  nearbyCollectible: boolean;
  nearbySpecialCollectible: boolean;
  nearbyAlmondCup: boolean;
  nearbyRedBull: boolean;
  nearbyBandage: boolean;
  nearbyBattery: boolean;
  nearbyAmmo: boolean;
  nearbyPosterTitle: string | null;
  nearbyPuzzleIndex: number | null;
  nearbyClueTitle: string | null;
  nearbyExitDoor: boolean;
  nearbyDownedPlayerName: string | null;
  nearbyDownedPlayerId: string | null;
  reviveProgress: number; // 0 to 1 while holding E to revive
  isDowned: boolean;
  downedSecondsLeft: number;
  playerStatus: PlayerStatus;
  downedTeammatesCount: number;
  aliveTeammatesCount: number;
  isMultiplayer: boolean;
  roomCode?: string;
  elapsedSeconds: number;
  nearestMonsterDist: number;
  glitchIntensity: number; // 0 to 1 subtle horror visual glitch
  jumpscareActive: boolean;
  jumpscareImageUrl?: string;
  jumpscareMonsterName?: string;
  pointerLocked: boolean;
  pointerLockFallback: boolean;
  promptMessage: string | null;
  lastCollectedAt: number;
  minimap: MinimapSnapshot | null;
}

export interface RunSummary {
  levelId: LevelId;
  levelTitle: string;
  itemsCollected: number;
  totalItems: number;
  puzzlesSolved: number;
  totalPuzzles: number;
  totalCollectedAllLevels: number;
  elapsedSeconds: number;
  caughtBy?: string;
  caughtByFaceUrl?: string;
  isNewBest?: boolean;
  bestTimeSeconds?: number | null;
  isMultiplayer?: boolean;
  teamMembers?: { name: string; status: PlayerStatus; skin: SurvivorSkinId }[];
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface GridCoord {
  gx: number;
  gz: number;
}
