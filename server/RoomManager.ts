import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  assignMonstersAcrossLevels,
  createLevelEnemyConfigs,
} from '../src/game/assets/GameAssets.ts';
import {
  DOWNED_BLEEDOUT_SECONDS,
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  REVIVE_HOLD_SECONDS,
  REVIVE_RANGE_METERS,
} from '../src/game/net/protocol.ts';
import type {
  ClientToServerMessage,
  LevelStartPayload,
  NetworkMonsterSnapshot,
  NetworkPlayerTransform,
  RoomLobbyState,
  RoomPlayerInfo,
  RoomSettings,
  ServerToClientMessage,
  WorldEventPayload,
  WorldSnapshot,
} from '../src/game/net/protocol.ts';
import type {
  LevelId,
  MonsterConfig,
  PlayerStatus,
  PuzzleSymbolId,
  RunSummary,
  SurvivorSkinId,
} from '../src/game/types.ts';
import { LEVEL_CONFIGS, TOTAL_LEVELS } from '../src/game/world/LevelConfigs.ts';
import {
  cellToWorld,
  findNextGridStep,
  generateLevelMaze,
  hasLineOfSight,
  mulberry32,
  worldToCell,
} from '../src/game/world/MazeGenerator.ts';
import type { MazeData } from '../src/game/world/MazeGenerator.ts';
import { SupabaseStore } from './SupabaseStore.ts';

interface ServerPlayer {
  id: string;
  token: string;
  userUid: string | null;
  supabaseAccessToken: string | null;
  name: string;
  skin: SurvivorSkinId;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number;
  ws: WebSocket | null;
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
  lastShotAt: number;
  postReviveInvuln: number;
  bandages: number;
  revivingTargetId: string | null;
  reviveProgress: number;
}

interface ServerMonster {
  config: MonsterConfig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: 'patrol' | 'chase' | 'investigate';
  chasingPlayerId: string | null;
  patrolWaypoints: { gx: number; gz: number }[];
  patrolIndex: number;
  targetCell: { gx: number; gz: number } | null;
  investigatePos: { x: number; z: number } | null;
  investigateTimer: number;
  repathCooldown: number;
  hp: number;
  maxHp: number;
  vanished: boolean;
  vanishTimer: number;
  abilityCooldown: number;
  ambushArmed: boolean;
  ambushSurgeTimer: number;
  defeated: boolean;
  respawnTimer: number;
}

interface GameRoom {
  roomId: string;
  isPrivate: boolean;
  hostUid: string | null;
  phase: 'lobby' | 'playing' | 'gameover' | 'victory';
  hostId: string;
  settings: RoomSettings;
  players: Map<string, ServerPlayer>;
  levelId: LevelId;
  levelSeed: number;
  levelEnemyAssignments: Record<LevelId, string[]>;
  maze: MazeData | null;
  monsters: ServerMonster[];
  monstersDefeated: number;
  collectedItems: Set<number>;
  collectedCups: Set<number>;
  collectedRedBulls: Set<number>;
  collectedBandages: Set<number>;
  collectedBatteries: Set<number>;
  collectedAmmos: Set<number>;
  collectedSpecials: Set<string>;
  solvedPuzzleIndices: Set<number>;
  exitUnlocked: boolean;
  elapsedSeconds: number;
  totalCollectedAllLevels: number;
  lastTickMs: number;
  lastPersistedAt: number;
  pendingSquadWipeTimer: number | null;
  lastCaughtMonster: MonsterConfig | null;
  tickHandle: ReturnType<typeof setInterval> | null;
  createdAt: number;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_SKINS: ReadonlySet<SurvivorSkinId> = new Set([
  'hazmat',
  'medic',
  'scout',
  'engineer',
]);
const RECONNECT_GRACE_MS = 45000;
const TICK_MS = 50;

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'ناجي';
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 20);
  return cleaned.length > 0 ? cleaned : 'ناجي';
}

function sanitizeSkin(raw: unknown): SurvivorSkinId {
  if (typeof raw === 'string' && VALID_SKINS.has(raw as SurvivorSkinId)) {
    return raw as SurvivorSkinId;
  }
  return 'hazmat';
}

function clampMaxPlayers(raw: unknown): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : 4;
  return Math.max(MIN_ROOM_PLAYERS, Math.min(MAX_ROOM_PLAYERS, n));
}

function clampLevelId(raw: unknown): LevelId {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : 0;
  return Math.max(0, Math.min(TOTAL_LEVELS - 1, n)) as LevelId;
}

export class RoomManager {
  private readonly rooms = new Map<string, GameRoom>();
  private readonly socketMeta = new Map<WebSocket, { roomId: string; playerId: string }>();
  private readonly supabase = new SupabaseStore();

  public getRoomPreview(roomIdRaw: string): {
    ok: boolean;
    roomId?: string;
    phase?: GameRoom['phase'];
    playerCount?: number;
    maxPlayers?: number;
    messageAr?: string;
  } {
    const roomId = roomIdRaw.trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, messageAr: 'الغرفة غير موجودة أو انتهت الجلسة.' };
    }
    return {
      ok: true,
      roomId: room.roomId,
      phase: room.phase,
      playerCount: room.players.size,
      maxPlayers: room.settings.maxPlayers,
    };
  }

  public async getRoomPreviewAsync(roomIdRaw: string): Promise<{
    ok: boolean;
    roomId?: string;
    phase?: GameRoom['phase'];
    playerCount?: number;
    maxPlayers?: number;
    messageAr?: string;
  }> {
    const local = this.getRoomPreview(roomIdRaw);
    if (local.ok) return local;
    const roomId = roomIdRaw.trim().toUpperCase();
    const remote = await this.supabase.loadRoomPreview(roomId);
    if (!remote) {
      return local;
    }
    return {
      ok: true,
      roomId: remote.room_code,
      phase: remote.phase,
      playerCount: remote.player_count,
      maxPlayers: remote.max_players,
    };
  }

  private getHostToken(room: GameRoom): string | null {
    return room.players.get(room.hostId)?.supabaseAccessToken ?? null;
  }

  private persistRoom(room: GameRoom): void {
    room.lastPersistedAt = Date.now();
    void this.supabase.upsertRoom(
      {
        room_code: room.roomId,
        is_private: room.isPrivate,
        host_uid: room.hostUid,
        phase: room.phase,
        max_players: room.settings.maxPlayers,
        start_level: room.settings.startLevel,
        current_level: room.levelId,
        level_seed: room.levelSeed,
        level_enemy_assignments: room.levelEnemyAssignments,
        solved_puzzle_indices: Array.from(room.solvedPuzzleIndices),
        exit_unlocked: room.exitUnlocked,
        collected_items: Array.from(room.collectedItems),
        collected_cups: Array.from(room.collectedCups),
        collected_redbulls: Array.from(room.collectedRedBulls),
        collected_bandages: Array.from(room.collectedBandages),
        collected_specials: Array.from(room.collectedSpecials),
        elapsed_seconds: room.elapsedSeconds,
        total_collected_all_levels: room.totalCollectedAllLevels,
      },
      this.getHostToken(room)
    );
  }

  private persistPlayer(room: GameRoom, player: ServerPlayer): void {
    void this.supabase.upsertRoomPlayer(
      {
        id: player.id,
        room_code: room.roomId,
        user_uid: player.userUid,
        display_name: player.name,
        skin: player.skin,
        is_host: player.isHost,
        ready: player.ready,
        connected: player.connected,
        status: player.status,
        bandages: player.bandages,
        downed_seconds_left: player.downedSecondsLeft,
      },
      player.supabaseAccessToken || this.getHostToken(room)
    );
  }

  public handleDisconnect(ws: WebSocket): void {
    const meta = this.socketMeta.get(ws);
    this.socketMeta.delete(ws);
    if (!meta) return;

    const room = this.rooms.get(meta.roomId);
    if (!room) return;
    const player = room.players.get(meta.playerId);
    if (!player || player.ws !== ws) return;

    player.ws = null;
    player.connected = false;
    player.disconnectedAt = Date.now();
    player.revivingTargetId = null;
    player.reviveProgress = 0;

    if (room.phase === 'lobby') {
      // Short grace or immediate leave? In lobby keep 12s grace if host/player reloads,
      // unless all players are disconnected, then clean up shortly.
      setTimeout(() => {
        const curRoom = this.rooms.get(room.roomId);
        if (!curRoom) return;
        const p = curRoom.players.get(player.id);
        if (p && !p.connected && Date.now() - p.disconnectedAt >= 11000 && curRoom.phase === 'lobby') {
          this.removePlayerFromRoom(curRoom, p.id);
        }
      }, 11500);
    }

    this.broadcastLobby(room);
  }

  public handleMessage(ws: WebSocket, rawText: string): void {
    let msg: ClientToServerMessage;
    try {
      msg = JSON.parse(rawText) as ClientToServerMessage;
    } catch {
      this.send(ws, { type: 'room:error', code: 'BAD_JSON', messageAr: 'رسالة غير صالحة.' });
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      this.send(ws, { type: 'pong', t: Number(msg.t) || Date.now() });
      return;
    }

    if (msg.type === 'room:create') {
      void this.onCreateRoom(ws, msg);
      return;
    }
    if (msg.type === 'room:join') {
      void this.onJoinRoom(ws, msg);
      return;
    }
    if (msg.type === 'room:reconnect') {
      void this.onReconnectRoom(ws, msg);
      return;
    }

    const meta = this.socketMeta.get(ws);
    if (!meta) {
      this.send(ws, {
        type: 'room:error',
        code: 'NO_ROOM',
        messageAr: 'أنت غير متصل بأي غرفة حالياً.',
      });
      return;
    }

    const room = this.rooms.get(meta.roomId);
    if (!room) {
      this.send(ws, {
        type: 'room:error',
        code: 'ROOM_CLOSED',
        messageAr: 'تم إغلاق الغرفة.',
      });
      return;
    }

    const player = room.players.get(meta.playerId);
    if (!player) return;

    switch (msg.type) {
      case 'room:leave':
        this.removePlayerFromRoom(room, player.id);
        this.socketMeta.delete(ws);
        break;
      case 'room:update_settings':
        this.onUpdateSettings(room, player, msg);
        break;
      case 'room:select_skin':
        player.skin = sanitizeSkin(msg.skin);
        this.persistPlayer(room, player);
        this.broadcastLobby(room);
        break;
      case 'room:ready':
        if (room.phase === 'lobby') {
          player.ready = Boolean(msg.ready);
          this.persistPlayer(room, player);
          this.broadcastLobby(room);
        }
        break;
      case 'room:kick':
        this.onKickPlayer(room, player, msg.targetId);
        break;
      case 'room:start':
        this.onStartGame(room, player);
        break;
      case 'room:return_lobby':
        this.onReturnToLobby(room, player);
        break;
      case 'player:state':
        this.onPlayerState(room, player, msg);
        break;
      case 'player:shoot':
        this.onPlayerShoot(room, player, msg);
        break;
      case 'interact:pickup':
        this.onPickup(room, player, msg);
        break;
      case 'puzzle:submit':
        this.onPuzzleSubmit(room, player, msg);
        break;
      case 'revive:hold':
        this.onReviveHold(room, player, msg);
        break;
      case 'exit:attempt':
        this.onExitAttempt(room, player);
        break;
      default:
        break;
    }
  }

  private generateRoomId(): string {
    for (let attempt = 0; attempt < 40; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_ALPHABET[crypto.randomInt(ROOM_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `R${Date.now().toString(36).toUpperCase().slice(-5)}`;
  }

  private detachExistingSocket(ws: WebSocket): void {
    const prev = this.socketMeta.get(ws);
    if (!prev) return;
    const prevRoom = this.rooms.get(prev.roomId);
    if (prevRoom) {
      this.removePlayerFromRoom(prevRoom, prev.playerId);
    }
    this.socketMeta.delete(ws);
  }

  private async onCreateRoom(
    ws: WebSocket,
    msg: Extract<ClientToServerMessage, { type: 'room:create' }>
  ): Promise<void> {
    const authUid = await this.supabase.verifyAccessToken(msg.supabaseAccessToken);
    if (ws.readyState !== 1) return;

    this.detachExistingSocket(ws);

    const roomId = this.generateRoomId();
    const playerId = crypto.randomUUID();
    const token = crypto.randomBytes(16).toString('hex');

    const hostPlayer: ServerPlayer = {
      id: playerId,
      token,
      userUid: authUid,
      supabaseAccessToken: authUid ? msg.supabaseAccessToken ?? null : null,
      name: sanitizeName(msg.name),
      skin: sanitizeSkin(msg.skin),
      isHost: true,
      ready: true,
      connected: true,
      disconnectedAt: 0,
      ws,
      x: 0,
      y: 1.65,
      z: 0,
      yaw: 0,
      flashlightOn: true,
      isMoving: false,
      isSprinting: false,
      status: 'alive',
      downedSecondsLeft: 0,
      frozenSecondsLeft: 0,
      lastShotAt: 0,
      postReviveInvuln: 0,
      bandages: 0,
      revivingTargetId: null,
      reviveProgress: 0,
    };

    const room: GameRoom = {
      roomId,
      isPrivate: true,
      hostUid: authUid,
      phase: 'lobby',
      hostId: playerId,
      settings: {
        maxPlayers: clampMaxPlayers(msg.maxPlayers),
        startLevel: clampLevelId(msg.startLevel),
      },
      players: new Map([[playerId, hostPlayer]]),
      levelId: clampLevelId(msg.startLevel),
      levelSeed: 1,
      levelEnemyAssignments: assignMonstersAcrossLevels(),
      maze: null,
      monsters: [],
      monstersDefeated: 0,
      collectedItems: new Set(),
      collectedCups: new Set(),
      collectedRedBulls: new Set(),
      collectedBandages: new Set(),
      collectedBatteries: new Set(),
      collectedAmmos: new Set(),
      collectedSpecials: new Set(),
      solvedPuzzleIndices: new Set(),
      exitUnlocked: false,
      elapsedSeconds: 0,
      totalCollectedAllLevels: 0,
      lastTickMs: Date.now(),
      lastPersistedAt: Date.now(),
      pendingSquadWipeTimer: null,
      lastCaughtMonster: null,
      tickHandle: null,
      createdAt: Date.now(),
    };

    this.rooms.set(roomId, room);
    this.socketMeta.set(ws, { roomId, playerId });
    this.persistRoom(room);
    this.persistPlayer(room, hostPlayer);

    this.send(ws, {
      type: 'room:joined',
      playerId,
      token,
      lobby: this.serializeLobby(room),
    });
  }

  private async onJoinRoom(
    ws: WebSocket,
    msg: Extract<ClientToServerMessage, { type: 'room:join' }>
  ): Promise<void> {
    const authUid = await this.supabase.verifyAccessToken(msg.supabaseAccessToken);
    if (ws.readyState !== 1) return;

    const roomId = (msg.roomId || '').trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      this.send(ws, {
        type: 'room:error',
        code: 'NOT_FOUND',
        messageAr: 'لم يتم العثور على الغرفة. تحقق من رمز الغرفة أو رابط الدعوة.',
      });
      return;
    }
    if (room.phase !== 'lobby') {
      this.send(ws, {
        type: 'room:error',
        code: 'ALREADY_STARTED',
        messageAr: 'بدأت اللعبة بالفعل في هذه الغرفة.',
      });
      return;
    }
    if (room.players.size >= room.settings.maxPlayers) {
      this.send(ws, {
        type: 'room:error',
        code: 'ROOM_FULL',
        messageAr: `الغرفة ممتلئة (${room.players.size} / ${room.settings.maxPlayers}).`,
      });
      return;
    }

    this.detachExistingSocket(ws);

    const playerId = crypto.randomUUID();
    const token = crypto.randomBytes(16).toString('hex');
    const player: ServerPlayer = {
      id: playerId,
      token,
      userUid: authUid,
      supabaseAccessToken: authUid ? msg.supabaseAccessToken ?? null : null,
      name: sanitizeName(msg.name),
      skin: sanitizeSkin(msg.skin),
      isHost: false,
      ready: false,
      connected: true,
      disconnectedAt: 0,
      ws,
      x: 0,
      y: 1.65,
      z: 0,
      yaw: 0,
      flashlightOn: true,
      isMoving: false,
      isSprinting: false,
      status: 'alive',
      downedSecondsLeft: 0,
      frozenSecondsLeft: 0,
      lastShotAt: 0,
      postReviveInvuln: 0,
      bandages: 0,
      revivingTargetId: null,
      reviveProgress: 0,
    };

    room.players.set(playerId, player);
    this.socketMeta.set(ws, { roomId, playerId });
    this.persistPlayer(room, player);

    this.send(ws, {
      type: 'room:joined',
      playerId,
      token,
      lobby: this.serializeLobby(room),
    });
    this.broadcastLobby(room);
  }

  private async onReconnectRoom(
    ws: WebSocket,
    msg: Extract<ClientToServerMessage, { type: 'room:reconnect' }>
  ): Promise<void> {
    const authUid = await this.supabase.verifyAccessToken(msg.supabaseAccessToken);
    if (ws.readyState !== 1) return;

    const roomId = (msg.roomId || '').trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      this.send(ws, {
        type: 'room:error',
        code: 'NOT_FOUND',
        messageAr: 'انتهت جلسة هذه الغرفة.',
      });
      return;
    }
    const player = room.players.get(msg.playerId);
    if (!player || player.token !== msg.token) {
      this.send(ws, {
        type: 'room:error',
        code: 'INVALID_TOKEN',
        messageAr: 'تعذر استعادة الاتصال بهذه الغرفة.',
      });
      return;
    }

    if (authUid) {
      player.userUid = authUid;
      player.supabaseAccessToken = msg.supabaseAccessToken ?? player.supabaseAccessToken;
      if (player.isHost) {
        room.hostUid = authUid;
      }
    }
    player.ws = ws;
    player.connected = true;
    player.disconnectedAt = 0;
    this.socketMeta.set(ws, { roomId, playerId: player.id });
    this.persistPlayer(room, player);

    this.send(ws, {
      type: 'room:joined',
      playerId: player.id,
      token: player.token,
      lobby: this.serializeLobby(room),
    });

    if (room.phase === 'playing' && room.maze) {
      this.send(ws, {
        type: 'game:started',
        payload: this.buildLevelStartPayload(room),
      });
      this.send(ws, {
        type: 'world:snapshot',
        snapshot: this.buildWorldSnapshot(room),
      });
    }
    this.broadcastLobby(room);
  }

  private onUpdateSettings(
    room: GameRoom,
    player: ServerPlayer,
    msg: Extract<ClientToServerMessage, { type: 'room:update_settings' }>
  ): void {
    if (!player.isHost || room.phase !== 'lobby') return;
    if (typeof msg.maxPlayers === 'number') {
      const clamped = clampMaxPlayers(msg.maxPlayers);
      room.settings.maxPlayers = Math.max(room.players.size, clamped);
    }
    if (typeof msg.startLevel === 'number') {
      room.settings.startLevel = clampLevelId(msg.startLevel);
    }
    this.persistRoom(room);
    this.broadcastLobby(room);
  }

  private onKickPlayer(room: GameRoom, actor: ServerPlayer, targetId: string): void {
    if (!actor.isHost || room.phase !== 'lobby') return;
    if (targetId === actor.id) return;
    const target = room.players.get(targetId);
    if (!target) return;

    if (target.ws) {
      this.send(target.ws, {
        type: 'room:kicked',
        reasonAr: 'قام مضيف الغرفة بإزالتك من اللوبي.',
      });
      this.socketMeta.delete(target.ws);
    }
    room.players.delete(targetId);
    void this.supabase.deleteRoomPlayer(room.roomId, targetId, this.getHostToken(room));
    this.broadcastLobby(room);
  }

  private onStartGame(room: GameRoom, actor: ServerPlayer): void {
    if (!actor.isHost || room.phase !== 'lobby') return;

    const allNonHostReady = Array.from(room.players.values()).every(
      (p) => p.isHost || p.ready
    );
    if (!allNonHostReady) {
      this.send(actor.ws, {
        type: 'room:error',
        code: 'NOT_READY',
        messageAr: 'يجب أن يكون جميع اللاعبين مستعدين قبل بدء اللعبة.',
      });
      return;
    }

    room.phase = 'playing';
    room.elapsedSeconds = 0;
    room.totalCollectedAllLevels = 0;
    room.monstersDefeated = 0;
    room.collectedSpecials.clear();
    room.levelEnemyAssignments = assignMonstersAcrossLevels();
    for (const p of room.players.values()) {
      p.bandages = 0;
      p.status = 'alive';
      p.downedSecondsLeft = 0;
      p.frozenSecondsLeft = 0;
      p.lastShotAt = 0;
      p.postReviveInvuln = 0;
      p.revivingTargetId = null;
      p.reviveProgress = 0;
    }

    this.initLevel(room, room.settings.startLevel);
    this.persistRoom(room);
    for (const p of room.players.values()) {
      this.persistPlayer(room, p);
    }
    const payload = this.buildLevelStartPayload(room);
    this.broadcast(room, { type: 'game:started', payload });
    this.broadcastLobby(room);
    this.startRoomLoop(room);
  }

  private onReturnToLobby(room: GameRoom, actor: ServerPlayer): void {
    if (!actor.isHost) return;
    this.stopRoomLoop(room);
    room.phase = 'lobby';
    room.maze = null;
    room.monsters = [];
    for (const p of room.players.values()) {
      p.ready = p.isHost;
      p.status = 'alive';
      p.downedSecondsLeft = 0;
      p.frozenSecondsLeft = 0;
      p.postReviveInvuln = 0;
      p.bandages = 0;
      p.revivingTargetId = null;
      p.reviveProgress = 0;
      this.persistPlayer(room, p);
    }
    this.persistRoom(room);
    this.broadcastLobby(room);
  }

  private initLevel(room: GameRoom, levelId: LevelId): void {
    room.levelId = levelId;
    room.levelSeed = crypto.randomInt(1, 0x7fffffff);
    const assignedIds = room.levelEnemyAssignments[levelId] ?? [];
    const configs = createLevelEnemyConfigs(levelId, assignedIds);
    const activeChaserUrls = new Set(
      configs.map((c) => c.faceImageUrl).filter((u): u is string => Boolean(u))
    );
    const collectedSpecialArr = Array.from(room.collectedSpecials);
    const maze = generateLevelMaze(levelId, collectedSpecialArr, room.levelSeed, activeChaserUrls);
    room.maze = maze;

    room.collectedItems.clear();
    room.collectedCups.clear();
    room.collectedRedBulls.clear();
    room.collectedBandages.clear();
    room.collectedBatteries.clear();
    room.collectedAmmos.clear();
    room.solvedPuzzleIndices.clear();
    room.exitUnlocked = false;
    room.pendingSquadWipeTimer = null;
    room.lastCaughtMonster = null;

    // Position all players at staggered spawn spots around playerSpawn
    const spawnCenter = cellToWorld(maze.playerSpawn.gx, maze.playerSpawn.gz, maze.cellSize);
    let idx = 0;
    for (const p of room.players.values()) {
      const offsetAngle = (idx * Math.PI * 2) / Math.max(1, room.players.size);
      const offsetR = room.players.size > 1 ? 0.55 : 0;
      p.x = spawnCenter.x + Math.cos(offsetAngle) * offsetR;
      p.y = 1.65;
      p.z = spawnCenter.z + Math.sin(offsetAngle) * offsetR;
      p.yaw = 0;
      p.frozenSecondsLeft = 0;
      if (p.status === 'downed') {
        p.status = 'alive';
        p.downedSecondsLeft = 0;
      }
      p.postReviveInvuln = 2.0;
      p.revivingTargetId = null;
      p.reviveProgress = 0;
      idx++;
    }

    // Spawn 5 authoritative monsters matching client configs
    const openCells: { gx: number; gz: number }[] = [];
    for (let z = 1; z < maze.height - 1; z++) {
      for (let x = 1; x < maze.width - 1; x++) {
        if (maze.grid[z][x] === 0) openCells.push({ gx: x, gz: z });
      }
    }

    const rand = mulberry32(room.levelSeed ^ 0x55aa3311);
    room.monsters = configs.map((cfg, mIdx) => {
      const spawnCell = maze.monsterSpawns[mIdx % maze.monsterSpawns.length] ?? { gx: 3, gz: 3 };
      const world = cellToWorld(spawnCell.gx, spawnCell.gz, maze.cellSize);
      const waypoints: { gx: number; gz: number }[] = [];
      for (let k = 0; k < 6 && openCells.length > 0; k++) {
        const pick = openCells[Math.floor(rand() * openCells.length)];
        waypoints.push(pick);
      }
      const maxHp = cfg.maxHp ?? (cfg.aiBehavior === 'slow' ? 4 : 3);
      return {
        config: cfg,
        x: world.x,
        y: 1.45,
        z: world.z,
        yaw: 0,
        state: 'patrol',
        chasingPlayerId: null,
        patrolWaypoints: waypoints.length > 0 ? waypoints : [spawnCell],
        patrolIndex: 0,
        targetCell: null,
        investigatePos: null,
        investigateTimer: 0,
        repathCooldown: mIdx * 0.12,
        hp: maxHp,
        maxHp,
        vanished: false,
        vanishTimer: 0,
        abilityCooldown: 3 + mIdx * 1.5,
        ambushArmed: cfg.aiBehavior === 'ambush',
        ambushSurgeTimer: 0,
        defeated: false,
        respawnTimer: 0,
      };
    });
  }

  private startRoomLoop(room: GameRoom): void {
    this.stopRoomLoop(room);
    room.lastTickMs = Date.now();
    room.tickHandle = setInterval(() => {
      this.tickRoom(room);
    }, TICK_MS);
  }

  private stopRoomLoop(room: GameRoom): void {
    if (room.tickHandle) {
      clearInterval(room.tickHandle);
      room.tickHandle = null;
    }
  }

  private tickRoom(room: GameRoom): void {
    if (room.phase !== 'playing' || !room.maze) return;
    const now = Date.now();
    const dt = Math.min(0.1, Math.max(0.01, (now - room.lastTickMs) / 1000));
    room.lastTickMs = now;
    room.elapsedSeconds += dt;

    // 1. Clean up timed-out disconnected players (>45s)
    for (const p of Array.from(room.players.values())) {
      if (!p.connected && now - p.disconnectedAt > RECONNECT_GRACE_MS) {
        this.removePlayerFromRoom(room, p.id);
      }
    }
    if (!this.rooms.has(room.roomId) || room.phase !== 'playing') return;

    // 2. Pending squad wipe countdown (allows dramatic jumpscare on clients before gameover screen)
    if (room.pendingSquadWipeTimer !== null) {
      room.pendingSquadWipeTimer -= dt;
      if (room.pendingSquadWipeTimer <= 0) {
        this.finalizeGameOver(room);
        return;
      }
      this.broadcast(room, {
        type: 'world:snapshot',
        snapshot: this.buildWorldSnapshot(room),
      });
      return;
    }

    // 3. Player timers (freeze, post-revive invulnerability & downed bleed-out)
    for (const p of room.players.values()) {
      if (p.frozenSecondsLeft > 0) {
        p.frozenSecondsLeft = Math.max(0, p.frozenSecondsLeft - dt);
      }
      if (p.postReviveInvuln > 0) {
        p.postReviveInvuln = Math.max(0, p.postReviveInvuln - dt);
      }
      if (p.status === 'downed') {
        p.downedSecondsLeft = Math.max(0, p.downedSecondsLeft - dt);
        if (p.downedSecondsLeft <= 0) {
          p.status = 'eliminated';
          // Cancel any active revive targeting this player
          for (const other of room.players.values()) {
            if (other.revivingTargetId === p.id) {
              other.revivingTargetId = null;
              other.reviveProgress = 0;
            }
          }
          this.broadcastEvent(room, {
            kind: 'player_eliminated',
            targetId: p.id,
            targetName: p.name,
            messageAr: `سقط ${p.name} بعد انتهاء وقت الإنقاذ!`,
          });
        }
      }
    }

    // 4. Process active Bandage Revive holds
    for (const rescuer of room.players.values()) {
      if (!rescuer.revivingTargetId) continue;
      if (rescuer.status !== 'alive' || rescuer.bandages < 1) {
        rescuer.revivingTargetId = null;
        rescuer.reviveProgress = 0;
        continue;
      }
      const target = room.players.get(rescuer.revivingTargetId);
      if (!target || target.status !== 'downed') {
        rescuer.revivingTargetId = null;
        rescuer.reviveProgress = 0;
        continue;
      }
      const dist = Math.hypot(rescuer.x - target.x, rescuer.z - target.z);
      if (dist > REVIVE_RANGE_METERS + 0.6) {
        rescuer.revivingTargetId = null;
        rescuer.reviveProgress = 0;
        continue;
      }

      rescuer.reviveProgress = Math.min(1, rescuer.reviveProgress + dt / REVIVE_HOLD_SECONDS);
      if (rescuer.reviveProgress >= 1) {
        rescuer.bandages = Math.max(0, rescuer.bandages - 1);
        rescuer.revivingTargetId = null;
        rescuer.reviveProgress = 0;
        target.status = 'alive';
        target.downedSecondsLeft = 0;
        target.postReviveInvuln = 3.5;
        this.broadcastEvent(room, {
          kind: 'player_revived',
          actorId: rescuer.id,
          actorName: rescuer.name,
          targetId: target.id,
          targetName: target.name,
          messageAr: `قام ${rescuer.name} بتضميد وإنقاذ ${target.name}!`,
        });
      }
    }

    // 5. Monster AI simulation targeting alive players
    const alivePlayers = Array.from(room.players.values()).filter(
      (p) => p.status === 'alive' && p.connected
    );
    const maze = room.maze;

    for (const m of room.monsters) {
      if (!m.config.enabled) continue;
      if (m.repathCooldown > 0) m.repathCooldown -= dt;
      if (m.abilityCooldown > 0) m.abilityCooldown = Math.max(0, m.abilityCooldown - dt);
      if (m.ambushSurgeTimer > 0) m.ambushSurgeTimer = Math.max(0, m.ambushSurgeTimer - dt);

      if (m.defeated) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          const safeCell = this.pickSafeCellFromPlayers(maze, alivePlayers, 10);
          const world = cellToWorld(safeCell.gx, safeCell.gz, maze.cellSize);
          m.x = world.x;
          m.z = world.z;
          m.hp = m.maxHp;
          m.defeated = false;
          m.vanished = false;
          m.vanishTimer = 0;
          m.abilityCooldown = 4.5;
          m.state = 'patrol';
          m.chasingPlayerId = null;
          m.ambushArmed = m.config.aiBehavior === 'ambush';
          m.ambushSurgeTimer = 0;
          m.targetCell = null;
          this.broadcastEvent(room, {
            kind: 'monster_respawned',
            monsterId: m.config.id,
            x: m.x,
            y: m.y,
            z: m.z,
          });
        }
        continue;
      }

      const behavior = m.config.aiBehavior;
      if (behavior === 'disappearing' && m.vanished) {
        m.vanishTimer -= dt;
        if (m.vanishTimer <= 0) {
          m.vanished = false;
          const relocateCell = this.pickSafeCellFromPlayers(maze, alivePlayers, 8, 13);
          const world = cellToWorld(relocateCell.gx, relocateCell.gz, maze.cellSize);
          m.x = world.x;
          m.z = world.z;
          m.targetCell = null;
          this.broadcastEvent(room, {
            kind: 'monster_vanished',
            monsterId: m.config.id,
            x: m.x,
            y: m.y,
            z: m.z,
          });
        }
        continue;
      }

      // Pick nearest detectable alive player
      let detectedPlayer: ServerPlayer | null = null;
      let nearestAlive: ServerPlayer | null = null;
      let nearestAliveDist = Infinity;

      for (const p of alivePlayers) {
        const d = Math.hypot(p.x - m.x, p.z - m.z);
        if (d < nearestAliveDist) {
          nearestAliveDist = d;
          nearestAlive = p;
        }
        if (p.postReviveInvuln > 0) continue;

        const noiseMult = p.isSprinting ? 1.35 : p.flashlightOn ? 1.1 : 0.92;
        const effectiveRadius = m.config.detectionRadius * noiseMult;
        const hasLos = hasLineOfSight(
          maze.grid,
          maze.width,
          maze.height,
          maze.cellSize,
          m.x,
          m.z,
          p.x,
          p.z
        );

        const canDetect =
          (hasLos && d <= effectiveRadius) ||
          (p.isSprinting && d <= effectiveRadius * 0.72) ||
          (m.state === 'chase' && d <= m.config.loseSightRadius);

        if (canDetect) {
          if (
            !detectedPlayer ||
            d < Math.hypot(detectedPlayer.x - m.x, detectedPlayer.z - m.z)
          ) {
            detectedPlayer = p;
          }
        }
      }

      if (behavior === 'disappearing' && m.state === 'chase' && nearestAliveDist <= 9.5 && m.abilityCooldown <= 0) {
        m.vanished = true;
        m.vanishTimer = 1.9;
        m.abilityCooldown = 11.0;
        this.broadcastEvent(room, {
          kind: 'monster_vanished',
          monsterId: m.config.id,
          x: m.x,
          y: m.y,
          z: m.z,
        });
        continue;
      }

      if (behavior === 'freezing' && detectedPlayer && m.abilityCooldown <= 0) {
        const distToDet = Math.hypot(detectedPlayer.x - m.x, detectedPlayer.z - m.z);
        if (distToDet <= 2.35) {
          m.abilityCooldown = 9.0;
          detectedPlayer.frozenSecondsLeft = 3.0;
          this.broadcastEvent(room, {
            kind: 'player_frozen',
            targetId: detectedPlayer.id,
            targetName: detectedPlayer.name,
            monsterId: m.config.id,
            monsterName: m.config.name,
            messageAr: `تجمّد ${detectedPlayer.name} لـ ٣ ثوانٍ بسبب ${m.config.name}!`,
          });
        }
      }

      if (detectedPlayer) {
        const distToDet = Math.hypot(detectedPlayer.x - m.x, detectedPlayer.z - m.z);
        if (behavior === 'ambush' && m.ambushArmed && distToDet <= 7.2) {
          m.ambushArmed = false;
          m.ambushSurgeTimer = 3.5;
        }
        m.state = 'chase';
        m.chasingPlayerId = detectedPlayer.id;
        m.investigatePos = { x: detectedPlayer.x, z: detectedPlayer.z };
        m.investigateTimer = 4.5;
      } else if (m.state === 'chase') {
        m.state = 'investigate';
        m.chasingPlayerId = null;
      } else if (m.state === 'investigate') {
        m.investigateTimer -= dt;
        if (m.investigateTimer <= 0) {
          m.state = 'patrol';
          m.investigatePos = null;
          m.ambushArmed = behavior === 'ambush';
        }
      }

      let moveTargetX = m.x;
      let moveTargetZ = m.z;
      let moveSpeed = m.config.patrolSpeed;

      if (m.state === 'chase' && detectedPlayer) {
        moveSpeed = m.config.chaseSpeed;
        if (behavior === 'fast') moveSpeed *= 1.12;
        else if (behavior === 'slow') moveSpeed *= 0.85;
        else if (behavior === 'ambush' && m.ambushSurgeTimer > 0) moveSpeed *= 1.15;
        const los = hasLineOfSight(
          maze.grid,
          maze.width,
          maze.height,
          maze.cellSize,
          m.x,
          m.z,
          detectedPlayer.x,
          detectedPlayer.z
        );
        if (los) {
          moveTargetX = detectedPlayer.x;
          moveTargetZ = detectedPlayer.z;
        } else {
          if (m.repathCooldown <= 0 || !m.targetCell) {
            const fromCell = worldToCell(m.x, m.z, maze.cellSize, maze.width, maze.height);
            const toCell = worldToCell(
              detectedPlayer.x,
              detectedPlayer.z,
              maze.cellSize,
              maze.width,
              maze.height
            );
            m.targetCell = findNextGridStep(maze.grid, maze.width, maze.height, fromCell, toCell);
            m.repathCooldown = 0.4;
          }
          const wp = cellToWorld(m.targetCell.gx, m.targetCell.gz, maze.cellSize);
          moveTargetX = wp.x;
          moveTargetZ = wp.z;
        }
      } else if (m.state === 'investigate' && m.investigatePos) {
        moveSpeed = m.config.patrolSpeed * 1.15;
        if (m.repathCooldown <= 0 || !m.targetCell) {
          const fromCell = worldToCell(m.x, m.z, maze.cellSize, maze.width, maze.height);
          const toCell = worldToCell(
            m.investigatePos.x,
            m.investigatePos.z,
            maze.cellSize,
            maze.width,
            maze.height
          );
          m.targetCell = findNextGridStep(maze.grid, maze.width, maze.height, fromCell, toCell);
          m.repathCooldown = 0.55;
        }
        const wp = cellToWorld(m.targetCell.gx, m.targetCell.gz, maze.cellSize);
        moveTargetX = wp.x;
        moveTargetZ = wp.z;
        if (Math.hypot(m.investigatePos.x - m.x, m.investigatePos.z - m.z) < 0.7) {
          m.state = 'patrol';
          m.investigatePos = null;
          m.ambushArmed = behavior === 'ambush';
        }
      } else {
        // Patrol waypoints
        if (behavior === 'ambush' && m.ambushArmed && nearestAliveDist < 11.5 && nearestAliveDist > 7.2) {
          moveSpeed *= 0.35;
        }
        const wpCell = m.patrolWaypoints[m.patrolIndex % m.patrolWaypoints.length];
        const wpCenter = cellToWorld(wpCell.gx, wpCell.gz, maze.cellSize);
        if (Math.hypot(wpCenter.x - m.x, wpCenter.z - m.z) < 0.9) {
          m.patrolIndex = (m.patrolIndex + 1) % m.patrolWaypoints.length;
          m.targetCell = null;
        }
        if (m.repathCooldown <= 0 || !m.targetCell) {
          const nextWp = m.patrolWaypoints[m.patrolIndex % m.patrolWaypoints.length];
          const fromCell = worldToCell(m.x, m.z, maze.cellSize, maze.width, maze.height);
          m.targetCell = findNextGridStep(maze.grid, maze.width, maze.height, fromCell, nextWp);
          m.repathCooldown = 0.55;
        }
        const stepPos = cellToWorld(m.targetCell.gx, m.targetCell.gz, maze.cellSize);
        moveTargetX = stepPos.x;
        moveTargetZ = stepPos.z;
      }

      const dx = moveTargetX - m.x;
      const dz = moveTargetZ - m.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const step = Math.min(d, moveSpeed * dt);
        const nx = m.x + (dx / d) * step;
        const nz = m.z + (dz / d) * step;
        const cellCheck = worldToCell(nx, nz, maze.cellSize, maze.width, maze.height);
        if (maze.grid[cellCheck.gz]?.[cellCheck.gx] === 0) {
          m.x = nx;
          m.z = nz;
        }
        m.yaw = Math.atan2(dx, dz);
      }

      // Catch check against alive invulnerability-free players
      for (const p of alivePlayers) {
        if (p.postReviveInvuln > 0) continue;
        const catchDist = Math.hypot(p.x - m.x, p.z - m.z);
        if (catchDist <= m.config.catchRadius) {
          const remainingAliveAfterHit = Array.from(room.players.values()).filter(
            (other) => other.id !== p.id && other.status === 'alive' && other.connected
          );
          if (remainingAliveAfterHit.length > 0) {
            p.status = 'downed';
            p.downedSecondsLeft = DOWNED_BLEEDOUT_SECONDS;
            p.revivingTargetId = null;
            p.reviveProgress = 0;
            this.broadcastEvent(room, {
              kind: 'player_downed',
              targetId: p.id,
              targetName: p.name,
              monsterName: m.config.name,
              monsterFaceUrl: m.config.faceImageUrl,
              monsterAudioUrl: m.config.audioUrl,
              messageAr: `أصيب ${p.name} على يد ${m.config.name}! ساعدوه بضمادة قبل نفاد الوقت!`,
            });
          } else {
            // Last standing survivor caught -> squad wipe!
            p.status = 'downed';
            p.downedSecondsLeft = 0;
            room.pendingSquadWipeTimer = 0.95;
            room.lastCaughtMonster = m.config;
            this.broadcastEvent(room, {
              kind: 'player_downed',
              targetId: p.id,
              targetName: p.name,
              monsterName: m.config.name,
              monsterFaceUrl: m.config.faceImageUrl,
              monsterAudioUrl: m.config.audioUrl,
              messageAr: `أُمسك آخر ناجٍ (${p.name}) على يد ${m.config.name}!`,
            });
          }
          break;
        }
      }

      // Keep subtle awareness if no alive players remain (e.g. everyone downed/eliminated)
      void nearestAlive;
    }

    // Check if all connected players ended up downed/eliminated from bleedout
    const anyAlive = Array.from(room.players.values()).some(
      (p) => p.status === 'alive' && p.connected
    );
    if (!anyAlive && room.pendingSquadWipeTimer === null && room.players.size > 0) {
      room.pendingSquadWipeTimer = 0.5;
      room.lastCaughtMonster = room.monsters[0]?.config ?? null;
    }

    // Periodic 5s snapshot persistence to Supabase Postgres
    if (now - room.lastPersistedAt >= 5000) {
      this.persistRoom(room);
    }

    // Broadcast authoritative snapshot at 20Hz
    this.broadcast(room, {
      type: 'world:snapshot',
      snapshot: this.buildWorldSnapshot(room),
    });
  }

  private pickSafeCellFromPlayers(
    maze: MazeData,
    players: ServerPlayer[],
    minDistMeters: number,
    maxDistMeters = Infinity
  ): { gx: number; gz: number } {
    const candidatesInBand: { gx: number; gz: number }[] = [];
    const candidatesFar: { gx: number; gz: number }[] = [];
    let bestCell = { gx: 12, gz: 12 };
    let bestMinD = -1;

    for (let z = 1; z < maze.height - 1; z++) {
      for (let x = 1; x < maze.width - 1; x++) {
        if (maze.grid[z][x] !== 0) continue;
        const w = cellToWorld(x, z, maze.cellSize);
        let minD = Infinity;
        for (const p of players) {
          const d = Math.hypot(w.x - p.x, w.z - p.z);
          if (d < minD) minD = d;
        }
        if (players.length === 0) minD = 20;
        if (minD > bestMinD) {
          bestMinD = minD;
          bestCell = { gx: x, gz: z };
        }
        if (minD >= minDistMeters) {
          candidatesFar.push({ gx: x, gz: z });
          if (minD <= maxDistMeters) {
            candidatesInBand.push({ gx: x, gz: z });
          }
        }
      }
    }
    if (candidatesInBand.length > 0) {
      return candidatesInBand[crypto.randomInt(candidatesInBand.length)];
    }
    if (candidatesFar.length > 0) {
      return candidatesFar[crypto.randomInt(candidatesFar.length)];
    }
    return bestCell;
  }

  private onPlayerState(
    room: GameRoom,
    player: ServerPlayer,
    msg: Extract<ClientToServerMessage, { type: 'player:state' }>
  ): void {
    if (room.phase !== 'playing' || !room.maze) return;
    if (player.status !== 'alive' || player.frozenSecondsLeft > 0.1) {
      player.isMoving = false;
      player.isSprinting = false;
      if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) {
        player.yaw = msg.yaw;
      }
      if (typeof msg.flashlightOn === 'boolean') {
        player.flashlightOn = msg.flashlightOn;
      }
      return;
    }

    const maxX = room.maze.width * room.maze.cellSize;
    const maxZ = room.maze.height * room.maze.cellSize;
    if (
      typeof msg.x === 'number' &&
      Number.isFinite(msg.x) &&
      typeof msg.z === 'number' &&
      Number.isFinite(msg.z)
    ) {
      const clampedX = Math.max(0.5, Math.min(maxX - 0.5, msg.x));
      const clampedZ = Math.max(0.5, Math.min(maxZ - 0.5, msg.z));
      // Prevent huge teleport cheats (> 8m per packet unless spawning)
      const jumpDist = Math.hypot(clampedX - player.x, clampedZ - player.z);
      if (jumpDist < 12) {
        player.x = clampedX;
        player.z = clampedZ;
      }
    }
    if (typeof msg.y === 'number' && Number.isFinite(msg.y)) {
      player.y = Math.max(0, Math.min(6, msg.y));
    }
    if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) {
      player.yaw = msg.yaw;
    }
    player.flashlightOn = Boolean(msg.flashlightOn);
    player.isMoving = Boolean(msg.isMoving);
    player.isSprinting = Boolean(msg.isSprinting);
  }

  private onPlayerShoot(
    room: GameRoom,
    player: ServerPlayer,
    msg: Extract<ClientToServerMessage, { type: 'player:shoot' }>
  ): void {
    if (room.phase !== 'playing' || !room.maze || player.status !== 'alive') return;
    const now = Date.now();
    if (now - player.lastShotAt < 260) return;
    player.lastShotAt = now;

    if (
      !Number.isFinite(msg.originX) ||
      !Number.isFinite(msg.originY) ||
      !Number.isFinite(msg.originZ) ||
      !Number.isFinite(msg.dirX) ||
      !Number.isFinite(msg.dirY) ||
      !Number.isFinite(msg.dirZ)
    ) {
      return;
    }

    const dLen = Math.hypot(msg.dirX, msg.dirY, msg.dirZ);
    if (dLen < 1e-5) return;
    const dx = msg.dirX / dLen;
    const dy = msg.dirY / dLen;
    const dz = msg.dirZ / dLen;

    const maze = room.maze;
    let bestT = 28;
    let bestMonster: ServerMonster | null = null;
    const radius = 0.92;

    for (const m of room.monsters) {
      if (!m.config.enabled || m.defeated || m.vanished) continue;
      const ocX = msg.originX - m.x;
      const ocY = msg.originY - 1.5;
      const ocZ = msg.originZ - m.z;
      const b = ocX * dx + ocY * dy + ocZ * dz;
      const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
      const disc = b * b - c;
      if (disc < 0) continue;

      const t1 = -b - Math.sqrt(disc);
      const tHit = t1 >= 0.2 ? t1 : -b + Math.sqrt(disc);
      if (tHit < 0.2 || tHit >= bestT) continue;

      if (
        !hasLineOfSight(
          maze.grid,
          maze.width,
          maze.height,
          maze.cellSize,
          msg.originX,
          msg.originZ,
          m.x,
          m.z
        )
      ) {
        continue;
      }
      bestT = tHit;
      bestMonster = m;
    }

    if (!bestMonster) return;

    bestMonster.hp -= 1;
    if (bestMonster.hp <= 0) {
      bestMonster.hp = 0;
      bestMonster.defeated = true;
      bestMonster.vanished = false;
      bestMonster.respawnTimer = 16.0;
      room.monstersDefeated += 1;
      this.broadcastEvent(room, {
        kind: 'monster_hit',
        actorId: player.id,
        actorName: player.name,
        monsterId: bestMonster.config.id,
        monsterName: bestMonster.config.name,
        x: bestMonster.x,
        y: bestMonster.y,
        z: bestMonster.z,
        messageAr: `أبعد ${player.name} المطارد ${bestMonster.config.name} مؤقتاً!`,
      });
    } else {
      const horizLen = Math.max(0.01, Math.hypot(dx, dz));
      const nx = bestMonster.x + (dx / horizLen) * 0.45;
      const nz = bestMonster.z + (dz / horizLen) * 0.45;
      const cell = worldToCell(nx, nz, maze.cellSize, maze.width, maze.height);
      if (maze.grid[cell.gz]?.[cell.gx] === 0) {
        bestMonster.x = nx;
        bestMonster.z = nz;
      }
      bestMonster.state = 'chase';
      this.broadcastEvent(room, {
        kind: 'monster_hit',
        actorId: player.id,
        monsterId: bestMonster.config.id,
        x: bestMonster.x,
        y: bestMonster.y,
        z: bestMonster.z,
      });
    }
  }

  private onPickup(
    room: GameRoom,
    player: ServerPlayer,
    msg: Extract<ClientToServerMessage, { type: 'interact:pickup' }>
  ): void {
    if (room.phase !== 'playing' || !room.maze || player.status !== 'alive') return;
    const maze = room.maze;
    const maxRange = 4.2;

    if (msg.kind === 'item' && typeof msg.index === 'number') {
      const idx = msg.index;
      if (idx < 0 || idx >= maze.collectibleCells.length || room.collectedItems.has(idx)) return;
      const cell = maze.collectibleCells[idx];
      const pos = cellToWorld(cell.gx, cell.gz, maze.cellSize);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) > maxRange) return;

      room.collectedItems.add(idx);
      room.totalCollectedAllLevels++;
      this.broadcastEvent(room, {
        kind: 'pickup_item',
        actorId: player.id,
        actorName: player.name,
        index: idx,
        messageAr: `جمع ${player.name} عنصراً (${room.collectedItems.size} / ${maze.collectibleCells.length})`,
      });
    } else if (msg.kind === 'cup' && typeof msg.index === 'number') {
      const idx = msg.index;
      if (idx < 0 || idx >= maze.almondCupCells.length || room.collectedCups.has(idx)) return;
      const cell = maze.almondCupCells[idx];
      const pos = cellToWorld(cell.gx, cell.gz, maze.cellSize);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) > maxRange) return;

      room.collectedCups.add(idx);
      this.broadcastEvent(room, {
        kind: 'pickup_cup',
        actorId: player.id,
        actorName: player.name,
        index: idx,
      });
    } else if (msg.kind === 'redbull' && typeof msg.index === 'number') {
      const idx = msg.index;
      if (idx < 0 || idx >= maze.redBullCells.length || room.collectedRedBulls.has(idx)) return;
      const cell = maze.redBullCells[idx];
      const pos = cellToWorld(cell.gx, cell.gz, maze.cellSize);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) > maxRange) return;

      room.collectedRedBulls.add(idx);
      this.broadcastEvent(room, {
        kind: 'pickup_redbull',
        actorId: player.id,
        actorName: player.name,
        index: idx,
      });
    } else if (msg.kind === 'bandage' && typeof msg.index === 'number') {
      const idx = msg.index;
      if (idx < 0 || idx >= maze.bandageCells.length || room.collectedBandages.has(idx)) return;
      const cell = maze.bandageCells[idx];
      const pos = cellToWorld(cell.gx, cell.gz, maze.cellSize);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) > maxRange) return;

      room.collectedBandages.add(idx);
      player.bandages += 1;
      this.persistPlayer(room, player);
      this.broadcastEvent(room, {
        kind: 'pickup_bandage',
        actorId: player.id,
        actorName: player.name,
        index: idx,
        messageAr: `حصل ${player.name} على ضمادة إسعاف (${player.bandages})`,
      });
    } else if (msg.kind === 'battery' && typeof msg.index === 'number') {
      const idx = msg.index;
      if (idx < 0 || idx >= maze.batteryCells.length || room.collectedBatteries.has(idx)) return;
      const cell = maze.batteryCells[idx];
      const pos = cellToWorld(cell.gx, cell.gz, maze.cellSize);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) > maxRange) return;

      room.collectedBatteries.add(idx);
      this.broadcastEvent(room, {
        kind: 'pickup_battery',
        actorId: player.id,
        actorName: player.name,
        index: idx,
      });
    } else if (msg.kind === 'ammo' && typeof msg.index === 'number') {
      const idx = msg.index;
      if (idx < 0 || idx >= maze.ammoCells.length || room.collectedAmmos.has(idx)) return;
      const cell = maze.ammoCells[idx];
      const pos = cellToWorld(cell.gx, cell.gz, maze.cellSize);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) > maxRange) return;

      room.collectedAmmos.add(idx);
      this.broadcastEvent(room, {
        kind: 'pickup_ammo',
        actorId: player.id,
        actorName: player.name,
        index: idx,
      });
    } else if (msg.kind === 'special' && typeof msg.specialId === 'string') {
      const sp = maze.specialCollectibles.find((s) => s.item.id === msg.specialId);
      if (!sp || room.collectedSpecials.has(sp.item.id)) return;
      const pos = cellToWorld(sp.gx, sp.gz, maze.cellSize);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) > maxRange) return;

      room.collectedSpecials.add(sp.item.id);
      this.broadcastEvent(room, {
        kind: 'pickup_special',
        actorId: player.id,
        actorName: player.name,
        specialId: sp.item.id,
        messageAr: `اكتشف ${player.name} صورة نادرة: ${sp.item.titleAr}`,
      });
    } else {
      return;
    }

    this.persistRoom(room);
  }

  private onPuzzleSubmit(
    room: GameRoom,
    player: ServerPlayer,
    msg: Extract<ClientToServerMessage, { type: 'puzzle:submit' }>
  ): void {
    if (room.phase !== 'playing' || !room.maze || player.status !== 'alive') return;
    const puzzle = room.maze.puzzles.find((p) => p.index === msg.puzzleIndex);
    if (!puzzle || room.solvedPuzzleIndices.has(puzzle.index)) return;

    let isCorrect = false;
    if (puzzle.kind === 'sequence') {
      const seq = msg.sequence ?? [];
      isCorrect =
        seq.length === puzzle.correctSequenceUrls.length &&
        puzzle.correctSequenceUrls.every((url, i) => seq[i] === url);
    } else if (puzzle.kind === 'clock') {
      isCorrect = Boolean(
        puzzle.clockTargets && msg.clockAnswer === puzzle.clockTargets.correctAnswer
      );
    } else if (puzzle.kind === 'number_sequence') {
      isCorrect = Boolean(
        puzzle.numberSeqTargets && msg.numberAnswer === puzzle.numberSeqTargets.correctAnswer
      );
    } else if (puzzle.kind === 'match') {
      const matches = (msg.matches ?? {}) as Record<string, PuzzleSymbolId>;
      isCorrect =
        puzzle.matchTargets.length > 0 &&
        puzzle.matchTargets.every((t) => matches[t.imageUrl] === t.expectedSymbol);
    } else if (puzzle.kind === 'memory') {
      const seq = msg.sequence ?? [];
      isCorrect = Boolean(
        puzzle.memoryTargets &&
          seq.length === puzzle.memoryTargets.sequenceUrls.length &&
          puzzle.memoryTargets.sequenceUrls.every((u, i) => seq[i] === u)
      );
    } else if (puzzle.kind === 'color_sequence') {
      const cols = msg.colorSequence ?? [];
      isCorrect = Boolean(
        puzzle.colorSeqTargets &&
          cols.length === puzzle.colorSeqTargets.correctColors.length &&
          puzzle.colorSeqTargets.correctColors.every((c, i) => cols[i] === c)
      );
    } else if (puzzle.kind === 'pattern') {
      isCorrect = Boolean(
        puzzle.patternTargets && msg.patternAnswer === puzzle.patternTargets.correctAnswer
      );
    } else if (puzzle.kind === 'logic') {
      isCorrect = Boolean(
        puzzle.logicTargets && msg.logicOptionId === puzzle.logicTargets.correctOptionId
      );
    } else if (puzzle.kind === 'object_arrangement') {
      const order = msg.objectOrder ?? [];
      isCorrect = Boolean(
        puzzle.objectArrTargets &&
          order.length === puzzle.objectArrTargets.correctOrderIds.length &&
          puzzle.objectArrTargets.correctOrderIds.every((id, i) => order[i] === id)
      );
    } else if (puzzle.kind === 'cipher') {
      const cipher = msg.cipher ?? {};
      const targets = puzzle.cipherTargets ?? [];
      isCorrect =
        targets.length > 0 && targets.every((t) => cipher[t.imageUrl] === t.codeDigit);
    }

    if (!isCorrect) {
      this.send(player.ws, {
        type: 'world:event',
        event: {
          kind: 'puzzle_failed',
          actorId: player.id,
          index: puzzle.index,
          messageAr: 'إجابة غير صحيحة! راجع أدلة الجدران.',
        },
      });
      return;
    }

    puzzle.solved = true;
    room.solvedPuzzleIndices.add(puzzle.index);
    const wasUnlocked = room.exitUnlocked;
    room.exitUnlocked = room.solvedPuzzleIndices.size >= room.maze.puzzles.length;

    this.broadcastEvent(room, {
      kind: 'puzzle_solved',
      actorId: player.id,
      actorName: player.name,
      index: puzzle.index,
      messageAr: `حلّ ${player.name} اللغز ${puzzle.index + 1} (${room.solvedPuzzleIndices.size}/${room.maze.puzzles.length})`,
    });

    if (!wasUnlocked && room.exitUnlocked) {
      this.broadcastEvent(room, {
        kind: 'exit_unlocked',
        messageAr: 'تم حل جميع الألغاز! مخرج النجاة والخريطة مفتوحان الآن!',
      });
    }
    this.persistRoom(room);
  }

  private onReviveHold(
    room: GameRoom,
    rescuer: ServerPlayer,
    msg: Extract<ClientToServerMessage, { type: 'revive:hold' }>
  ): void {
    if (room.phase !== 'playing') return;
    if (!msg.active || !msg.targetId) {
      rescuer.revivingTargetId = null;
      rescuer.reviveProgress = 0;
      return;
    }
    if (rescuer.status !== 'alive' || rescuer.bandages < 1) {
      rescuer.revivingTargetId = null;
      rescuer.reviveProgress = 0;
      return;
    }
    const target = room.players.get(msg.targetId);
    if (!target || target.status !== 'downed') return;
    const dist = Math.hypot(rescuer.x - target.x, rescuer.z - target.z);
    if (dist > REVIVE_RANGE_METERS + 0.6) return;

    // Enforce single-rescuer lock so two players don't accidentally burn 2 bandages
    const anotherRescuing = Array.from(room.players.values()).some(
      (other) => other.id !== rescuer.id && other.revivingTargetId === target.id
    );
    if (anotherRescuing) return;

    if (rescuer.revivingTargetId !== target.id) {
      rescuer.revivingTargetId = target.id;
      rescuer.reviveProgress = 0;
    }
  }

  private onExitAttempt(room: GameRoom, player: ServerPlayer): void {
    if (room.phase !== 'playing' || !room.maze || player.status !== 'alive') return;
    const exitPos = cellToWorld(room.maze.exitDoor.gx, room.maze.exitDoor.gz, room.maze.cellSize);
    const d = Math.hypot(player.x - exitPos.x, player.z - exitPos.z);
    if (d > 4.5) return;

    if (!room.exitUnlocked) {
      this.send(player.ws, {
        type: 'world:event',
        event: {
          kind: 'exit_locked',
          messageAr: `مخرج النجاة مقفل! حل الألغاز الثلاثة أولاً (${room.solvedPuzzleIndices.size}/${room.maze.puzzles.length})`,
        },
      });
      return;
    }

    if (room.levelId < TOTAL_LEVELS - 1) {
      const nextLevel = (room.levelId + 1) as LevelId;
      this.initLevel(room, nextLevel);
      this.persistRoom(room);
      const payload = this.buildLevelStartPayload(room);
      this.broadcast(room, { type: 'level:advance', payload });
    } else {
      this.finalizeVictory(room);
    }
  }

  private finalizeGameOver(room: GameRoom): void {
    this.stopRoomLoop(room);
    room.phase = 'gameover';
    this.persistRoom(room);
    const summary = this.buildRunSummary(room, room.lastCaughtMonster);
    this.broadcast(room, { type: 'game:over', summary });
    this.broadcastLobby(room);
  }

  private finalizeVictory(room: GameRoom): void {
    this.stopRoomLoop(room);
    room.phase = 'victory';
    this.persistRoom(room);
    const summary = this.buildRunSummary(room, null);
    this.broadcast(room, { type: 'game:victory', summary });
    this.broadcastLobby(room);
  }

  private buildRunSummary(room: GameRoom, caughtBy: MonsterConfig | null): RunSummary {
    const cfg = LEVEL_CONFIGS[room.levelId];
    return {
      levelId: room.levelId,
      levelTitle: cfg.titleAr,
      itemsCollected: room.collectedItems.size,
      totalItems: room.maze?.collectibleCells.length ?? 20,
      puzzlesSolved: room.solvedPuzzleIndices.size,
      totalPuzzles: room.maze?.puzzles.length ?? 3,
      totalCollectedAllLevels: room.totalCollectedAllLevels,
      elapsedSeconds: room.elapsedSeconds,
      caughtBy: caughtBy?.name,
      caughtByFaceUrl: caughtBy?.faceImageUrl,
      isMultiplayer: true,
      teamMembers: Array.from(room.players.values()).map((p) => ({
        name: p.name,
        status: p.status,
        skin: p.skin,
      })),
    };
  }

  private removePlayerFromRoom(room: GameRoom, playerId: string): void {
    const target = room.players.get(playerId);
    if (!target) return;
    const prevHostToken = this.getHostToken(room);
    room.players.delete(playerId);
    void this.supabase.deleteRoomPlayer(
      room.roomId,
      playerId,
      target.supabaseAccessToken || prevHostToken
    );

    // Clear revive links to this player
    for (const other of room.players.values()) {
      if (other.revivingTargetId === playerId) {
        other.revivingTargetId = null;
        other.reviveProgress = 0;
      }
    }

    if (room.players.size === 0) {
      this.stopRoomLoop(room);
      this.rooms.delete(room.roomId);
      void this.supabase.deleteRoom(room.roomId, target.supabaseAccessToken || prevHostToken);
      return;
    }

    if (room.hostId === playerId) {
      const nextHost =
        Array.from(room.players.values()).find((p) => p.connected) ??
        Array.from(room.players.values())[0];
      if (nextHost) {
        nextHost.isHost = true;
        nextHost.ready = true;
        room.hostId = nextHost.id;
        room.hostUid = nextHost.userUid;
        this.persistPlayer(room, nextHost);
        this.persistRoom(room);
      }
    }
    this.broadcastLobby(room);
  }

  private serializeLobby(room: GameRoom): RoomLobbyState {
    const players: RoomPlayerInfo[] = Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      skin: p.skin,
      isHost: p.isHost,
      ready: p.ready,
      connected: p.connected,
      status: p.status,
      downedSecondsLeft: p.downedSecondsLeft,
      bandages: p.bandages,
      revivingTargetId: p.revivingTargetId,
    }));
    return {
      roomId: room.roomId,
      isPrivate: room.isPrivate,
      phase: room.phase,
      hostId: room.hostId,
      settings: { ...room.settings },
      players,
    };
  }

  private buildLevelStartPayload(room: GameRoom): LevelStartPayload {
    const bandagesByPlayer: Record<string, number> = {};
    for (const p of room.players.values()) {
      bandagesByPlayer[p.id] = p.bandages;
    }
    return {
      roomId: room.roomId,
      levelId: room.levelId,
      levelSeed: room.levelSeed,
      levelEnemyAssignments: room.levelEnemyAssignments,
      collectedSpecialIds: Array.from(room.collectedSpecials),
      elapsedSeconds: room.elapsedSeconds,
      totalCollectedAllLevels: room.totalCollectedAllLevels,
      bandagesByPlayer,
      players: this.serializeLobby(room).players,
    };
  }

  private buildWorldSnapshot(room: GameRoom): WorldSnapshot {
    const players: NetworkPlayerTransform[] = Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      skin: p.skin,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      flashlightOn: p.flashlightOn,
      isMoving: p.isMoving,
      isSprinting: p.isSprinting,
      status: p.status,
      downedSecondsLeft: p.downedSecondsLeft,
      frozenSecondsLeft: p.frozenSecondsLeft,
      bandages: p.bandages,
      revivingTargetId: p.revivingTargetId,
      reviveProgress: p.reviveProgress,
    }));

    const monsters: NetworkMonsterSnapshot[] = room.monsters.map((m) => ({
      id: m.config.id,
      x: m.x,
      y: m.y,
      z: m.z,
      yaw: m.yaw,
      state: m.state,
      chasingPlayerId: m.chasingPlayerId,
      hp: m.hp,
      maxHp: m.maxHp,
      vanished: m.vanished,
      defeated: m.defeated,
    }));

    return {
      levelId: room.levelId,
      elapsedSeconds: room.elapsedSeconds,
      itemsCollected: room.collectedItems.size,
      totalItems: room.maze?.collectibleCells.length ?? 20,
      solvedPuzzleIndices: Array.from(room.solvedPuzzleIndices),
      exitUnlocked: room.exitUnlocked,
      monstersDefeated: room.monstersDefeated,
      players,
      monsters,
      collectedItems: Array.from(room.collectedItems),
      collectedCups: Array.from(room.collectedCups),
      collectedRedBulls: Array.from(room.collectedRedBulls),
      collectedBandages: Array.from(room.collectedBandages),
      collectedBatteries: Array.from(room.collectedBatteries),
      collectedAmmos: Array.from(room.collectedAmmos),
      collectedSpecials: Array.from(room.collectedSpecials),
    };
  }

  private broadcastLobby(room: GameRoom): void {
    this.broadcast(room, { type: 'room:state', lobby: this.serializeLobby(room) });
  }

  private broadcastEvent(room: GameRoom, event: WorldEventPayload): void {
    this.broadcast(room, { type: 'world:event', event });
  }

  private broadcast(room: GameRoom, msg: ServerToClientMessage): void {
    const raw = JSON.stringify(msg);
    for (const p of room.players.values()) {
      if (p.ws && p.ws.readyState === 1) {
        p.ws.send(raw);
      }
    }
  }

  private send(ws: WebSocket | null, msg: ServerToClientMessage): void {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }

  public dispose(): void {
    for (const room of this.rooms.values()) {
      this.stopRoomLoop(room);
      for (const p of room.players.values()) {
        p.ws?.close();
      }
    }
    this.rooms.clear();
  }
}
