import type {
  LevelId,
  PlayerStatus,
  PuzzleSymbolId,
  RunSummary,
  SurvivorSkinId,
} from '../types.ts';

export const MIN_ROOM_PLAYERS = 2;
export const MAX_ROOM_PLAYERS = 8;
export const DOWNED_BLEEDOUT_SECONDS = 35;
export const REVIVE_HOLD_SECONDS = 2.5;
export const REVIVE_RANGE_METERS = 3.2;

export interface RoomPlayerInfo {
  id: string;
  name: string;
  skin: SurvivorSkinId;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  status: PlayerStatus;
  downedSecondsLeft: number;
  bandages: number;
  revivingTargetId: string | null;
}

export interface RoomSettings {
  maxPlayers: number;
  startLevel: LevelId;
}

export interface RoomLobbyState {
  roomId: string;
  isPrivate?: boolean;
  phase: 'lobby' | 'playing' | 'gameover' | 'victory';
  hostId: string;
  settings: RoomSettings;
  players: RoomPlayerInfo[];
}

export interface NetworkPlayerTransform {
  id: string;
  name: string;
  skin: SurvivorSkinId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  flashlightOn: boolean;
  isMoving: boolean;
  isSprinting: boolean;
  status: PlayerStatus;
  downedSecondsLeft: number;
  frozenSecondsLeft: number;
  bandages: number;
  revivingTargetId: string | null;
  reviveProgress: number;
}

export interface NetworkMonsterSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: 'patrol' | 'chase' | 'investigate';
  chasingPlayerId: string | null;
  hp: number;
  maxHp: number;
  vanished: boolean;
  defeated: boolean;
}

export interface WorldSnapshot {
  levelId: LevelId;
  elapsedSeconds: number;
  itemsCollected: number;
  totalItems: number;
  solvedPuzzleIndices: number[];
  exitUnlocked: boolean;
  monstersDefeated: number;
  players: NetworkPlayerTransform[];
  monsters: NetworkMonsterSnapshot[];
  collectedItems: number[];
  collectedCups: number[];
  collectedRedBulls: number[];
  collectedBandages: number[];
  collectedBatteries: number[];
  collectedAmmos: number[];
  collectedSpecials: string[];
}

export interface LevelStartPayload {
  roomId: string;
  levelId: LevelId;
  levelSeed: number;
  levelEnemyAssignments: Record<LevelId, string[]>;
  collectedSpecialIds: string[];
  elapsedSeconds: number;
  totalCollectedAllLevels: number;
  bandagesByPlayer: Record<string, number>;
  players: RoomPlayerInfo[];
}

export type WorldEventKind =
  | 'pickup_item'
  | 'pickup_cup'
  | 'pickup_redbull'
  | 'pickup_bandage'
  | 'pickup_battery'
  | 'pickup_ammo'
  | 'pickup_special'
  | 'puzzle_solved'
  | 'puzzle_failed'
  | 'exit_unlocked'
  | 'exit_locked'
  | 'player_downed'
  | 'player_revived'
  | 'player_eliminated'
  | 'player_frozen'
  | 'monster_hit'
  | 'monster_vanished'
  | 'monster_respawned';

export interface WorldEventPayload {
  kind: WorldEventKind;
  actorId?: string;
  targetId?: string;
  actorName?: string;
  targetName?: string;
  index?: number;
  specialId?: string;
  monsterId?: string;
  monsterName?: string;
  monsterFaceUrl?: string;
  monsterAudioUrl?: string;
  x?: number;
  y?: number;
  z?: number;
  messageAr?: string;
}

export interface PuzzleSubmitAnswer {
  sequence?: string[];
  matches?: Record<string, PuzzleSymbolId>;
  cipher?: Record<string, string>;
  clockAnswer?: string;
  numberAnswer?: number;
  colorSequence?: string[];
  patternAnswer?: string;
  logicOptionId?: string;
  objectOrder?: string[];
}

export type ClientToServerMessage =
  | {
      type: 'room:create';
      name: string;
      skin: SurvivorSkinId;
      maxPlayers: number;
      startLevel?: LevelId;
      supabaseAccessToken?: string;
    }
  | {
      type: 'room:join';
      roomId: string;
      name: string;
      skin: SurvivorSkinId;
      supabaseAccessToken?: string;
    }
  | {
      type: 'room:reconnect';
      roomId: string;
      playerId: string;
      token: string;
      supabaseAccessToken?: string;
    }
  | { type: 'room:leave' }
  | {
      type: 'room:update_settings';
      maxPlayers?: number;
      startLevel?: LevelId;
    }
  | { type: 'room:select_skin'; skin: SurvivorSkinId }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:kick'; targetId: string }
  | { type: 'room:start' }
  | { type: 'room:return_lobby' }
  | {
      type: 'player:state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      flashlightOn: boolean;
      isMoving: boolean;
      isSprinting: boolean;
    }
  | {
      type: 'player:shoot';
      originX: number;
      originY: number;
      originZ: number;
      dirX: number;
      dirY: number;
      dirZ: number;
    }
  | {
      type: 'interact:pickup';
      kind: 'item' | 'cup' | 'redbull' | 'bandage' | 'battery' | 'ammo' | 'special';
      index?: number;
      specialId?: string;
    }
  | ({
      type: 'puzzle:submit';
      puzzleIndex: number;
    } & PuzzleSubmitAnswer)
  | {
      type: 'revive:hold';
      targetId: string | null;
      active: boolean;
    }
  | { type: 'exit:attempt' }
  | { type: 'ping'; t: number };

export type ServerToClientMessage =
  | {
      type: 'room:joined';
      playerId: string;
      token: string;
      lobby: RoomLobbyState;
    }
  | { type: 'room:state'; lobby: RoomLobbyState }
  | { type: 'room:error'; messageAr: string; code: string }
  | { type: 'room:kicked'; reasonAr: string }
  | { type: 'game:started'; payload: LevelStartPayload }
  | { type: 'level:advance'; payload: LevelStartPayload }
  | { type: 'world:snapshot'; snapshot: WorldSnapshot }
  | { type: 'world:event'; event: WorldEventPayload }
  | { type: 'game:over'; summary: RunSummary }
  | { type: 'game:victory'; summary: RunSummary }
  | { type: 'pong'; t: number };
