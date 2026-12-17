import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  ClientToServerMessage,
  LevelStartPayload,
  PuzzleSubmitAnswer,
  RoomLobbyState,
  ServerToClientMessage,
  WorldEventPayload,
  WorldSnapshot,
} from './protocol';
import {
  ensureSupabaseAnonSession,
  getSupabaseClient,
  subscribeToSupabaseRoom,
} from './supabaseClient';
import type { LevelId, RunSummary, SurvivorSkinId } from '../types';

const SESSION_KEY = 'the_hunt_coop_session_v1';

export interface SavedCoopSession {
  roomId: string;
  playerId: string;
  token: string;
}

export interface RoomPreviewResponse {
  ok: boolean;
  roomId?: string;
  phase?: 'lobby' | 'playing' | 'gameover' | 'victory';
  playerCount?: number;
  maxPlayers?: number;
  messageAr?: string;
}

export interface MultiplayerHandlers {
  onConnectionChange?: (connected: boolean) => void;
  onLobbyState?: (lobby: RoomLobbyState | null) => void;
  onError?: (messageAr: string, code?: string) => void;
  onKicked?: (reasonAr: string) => void;
  onGameStarted?: (payload: LevelStartPayload) => void;
  onLevelAdvance?: (payload: LevelStartPayload) => void;
  onWorldSnapshot?: (snapshot: WorldSnapshot) => void;
  onWorldEvent?: (event: WorldEventPayload) => void;
  onGameOver?: (summary: RunSummary) => void;
  onVictory?: (summary: RunSummary) => void;
}

export async function fetchRoomPreview(roomId: string): Promise<RoomPreviewResponse> {
  const clean = roomId.trim().toUpperCase();
  if (!clean) return { ok: false, messageAr: 'أدخل رمز الغرفة.' };
  try {
    const resp = await fetch(`/api/rooms/${encodeURIComponent(clean)}`);
    const data = (await resp.json()) as RoomPreviewResponse;
    return data;
  } catch {
    return { ok: false, messageAr: 'تعذر الاتصال بالخادم حالياً.' };
  }
}

export function loadSavedCoopSession(): SavedCoopSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCoopSession>;
    if (
      typeof parsed.roomId === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.token === 'string'
    ) {
      return { roomId: parsed.roomId, playerId: parsed.playerId, token: parsed.token };
    }
    return null;
  } catch {
    return null;
  }
}

function persistCoopSession(sess: SavedCoopSession | null): void {
  try {
    if (!sess) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    }
  } catch {
    // ignore storage errors
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: MultiplayerHandlers = {};
  private connectPromise: Promise<void> | null = null;
  private pingHandle: number | null = null;
  private reconnectTimer: number | null = null;
  private manualDisconnect = false;
  private realtimeChannel: RealtimeChannel | null = null;
  private realtimeRoomCode: string | null = null;

  public playerId: string | null = null;
  public token: string | null = null;
  public supabaseUserId: string | null = null;
  public lobby: RoomLobbyState | null = null;
  public isConnected = false;

  public setHandlers(handlers: MultiplayerHandlers): void {
    this.handlers = handlers;
  }

  public patchHandlers(partial: Partial<MultiplayerHandlers>): void {
    this.handlers = { ...this.handlers, ...partial };
  }

  public async connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.manualDisconnect = false;
    this.connectPromise = new Promise<void>((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      const onFirstOpen = () => {
        this.isConnected = true;
        this.connectPromise = null;
        this.startPing();
        this.handlers.onConnectionChange?.(true);
        resolve();
      };

      const onFirstError = () => {
        if (this.connectPromise) {
          this.connectPromise = null;
          reject(new Error('تعذر الاتصال بخادم اللعب الجماعي'));
        }
      };

      ws.addEventListener('open', onFirstOpen, { once: true });
      ws.addEventListener('error', onFirstError, { once: true });

      ws.addEventListener('message', (ev) => {
        this.handleRawMessage(String(ev.data));
      });

      ws.addEventListener('close', () => {
        const wasConnected = this.isConnected;
        this.isConnected = false;
        this.connectPromise = null;
        this.stopPing();
        if (this.ws === ws) {
          this.ws = null;
        }
        if (wasConnected) {
          this.handlers.onConnectionChange?.(false);
        }
        // Auto-reconnect seamlessly if dropped mid-session
        if (!this.manualDisconnect && this.lobby && this.playerId && this.token) {
          this.scheduleReconnect();
        }
      });
    });

    return this.connectPromise;
  }

  private async syncRealtimeSubscription(lobby: RoomLobbyState): Promise<void> {
    if (this.realtimeRoomCode === lobby.roomId && this.realtimeChannel) return;
    this.cleanupRealtimeSubscription();
    this.realtimeRoomCode = lobby.roomId;
    const me = lobby.players.find((p) => p.id === this.playerId);
    try {
      this.realtimeChannel = subscribeToSupabaseRoom(
        lobby.roomId,
        this.supabaseUserId,
        me?.name || 'ناجي',
        {}
      );
    } catch {
      // Realtime channel optional if project migration not yet applied
    }
  }

  private cleanupRealtimeSubscription(): void {
    if (this.realtimeChannel) {
      try {
        void getSupabaseClient().removeChannel(this.realtimeChannel);
      } catch {
        // ignore
      }
      this.realtimeChannel = null;
    }
    this.realtimeRoomCode = null;
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(async () => {
      this.reconnectTimer = null;
      if (this.manualDisconnect) return;
      const saved = loadSavedCoopSession();
      if (!saved) return;
      try {
        const auth = await ensureSupabaseAnonSession();
        if (auth) this.supabaseUserId = auth.userId;
        await this.connect();
        this.send({
          type: 'room:reconnect',
          roomId: saved.roomId,
          playerId: saved.playerId,
          token: saved.token,
          supabaseAccessToken: auth?.accessToken,
        });
      } catch {
        if (!this.manualDisconnect && loadSavedCoopSession()) {
          this.scheduleReconnect();
        }
      }
    }, 1800);
  }

  private startPing(): void {
    this.stopPing();
    this.pingHandle = window.setInterval(() => {
      this.send({ type: 'ping', t: Date.now() });
    }, 10000);
  }

  private stopPing(): void {
    if (this.pingHandle !== null) {
      window.clearInterval(this.pingHandle);
      this.pingHandle = null;
    }
  }

  private handleRawMessage(raw: string): void {
    let msg: ServerToClientMessage;
    try {
      msg = JSON.parse(raw) as ServerToClientMessage;
    } catch {
      return;
    }

    if (msg.type === 'pong') return;

    if (msg.type === 'room:joined') {
      this.playerId = msg.playerId;
      this.token = msg.token;
      this.lobby = msg.lobby;
      persistCoopSession({
        roomId: msg.lobby.roomId,
        playerId: msg.playerId,
        token: msg.token,
      });
      void this.syncRealtimeSubscription(msg.lobby);
      this.handlers.onLobbyState?.(msg.lobby);
      return;
    }

    if (msg.type === 'room:state') {
      this.lobby = msg.lobby;
      this.handlers.onLobbyState?.(msg.lobby);
      return;
    }

    if (msg.type === 'room:error') {
      this.handlers.onError?.(msg.messageAr, msg.code);
      return;
    }

    if (msg.type === 'room:kicked') {
      this.clearSessionState();
      this.handlers.onKicked?.(msg.reasonAr);
      return;
    }

    if (msg.type === 'game:started') {
      this.handlers.onGameStarted?.(msg.payload);
      return;
    }

    if (msg.type === 'level:advance') {
      this.handlers.onLevelAdvance?.(msg.payload);
      return;
    }

    if (msg.type === 'world:snapshot') {
      this.handlers.onWorldSnapshot?.(msg.snapshot);
      return;
    }

    if (msg.type === 'world:event') {
      this.handlers.onWorldEvent?.(msg.event);
      return;
    }

    if (msg.type === 'game:over') {
      this.handlers.onGameOver?.(msg.summary);
      return;
    }

    if (msg.type === 'game:victory') {
      this.handlers.onVictory?.(msg.summary);
    }
  }

  private send(msg: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public async createRoom(
    name: string,
    skin: SurvivorSkinId,
    maxPlayers: number,
    startLevel: LevelId = 0
  ): Promise<void> {
    const auth = await ensureSupabaseAnonSession();
    if (auth) this.supabaseUserId = auth.userId;
    await this.connect();
    this.send({
      type: 'room:create',
      name,
      skin,
      maxPlayers,
      startLevel,
      supabaseAccessToken: auth?.accessToken,
    });
  }

  public async joinRoom(roomId: string, name: string, skin: SurvivorSkinId): Promise<void> {
    const auth = await ensureSupabaseAnonSession();
    if (auth) this.supabaseUserId = auth.userId;
    await this.connect();
    this.send({
      type: 'room:join',
      roomId: roomId.trim().toUpperCase(),
      name,
      skin,
      supabaseAccessToken: auth?.accessToken,
    });
  }

  public async tryReconnectSaved(): Promise<boolean> {
    const saved = loadSavedCoopSession();
    if (!saved) return false;
    try {
      const auth = await ensureSupabaseAnonSession();
      if (auth) this.supabaseUserId = auth.userId;
      await this.connect();
      this.send({
        type: 'room:reconnect',
        roomId: saved.roomId,
        playerId: saved.playerId,
        token: saved.token,
        supabaseAccessToken: auth?.accessToken,
      });
      return true;
    } catch {
      return false;
    }
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
    this.clearSessionState();
    this.handlers.onLobbyState?.(null);
  }

  public updateSettings(maxPlayers?: number, startLevel?: LevelId): void {
    this.send({ type: 'room:update_settings', maxPlayers, startLevel });
  }

  public selectSkin(skin: SurvivorSkinId): void {
    this.send({ type: 'room:select_skin', skin });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready });
  }

  public kickPlayer(targetId: string): void {
    this.send({ type: 'room:kick', targetId });
  }

  public startGame(): void {
    this.send({ type: 'room:start' });
  }

  public returnToLobby(): void {
    this.send({ type: 'room:return_lobby' });
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    flashlightOn: boolean;
    isMoving: boolean;
    isSprinting: boolean;
  }): void {
    this.send({ type: 'player:state', ...state });
  }

  public sendShoot(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number }
  ): void {
    this.send({
      type: 'player:shoot',
      originX: origin.x,
      originY: origin.y,
      originZ: origin.z,
      dirX: dir.x,
      dirY: dir.y,
      dirZ: dir.z,
    });
  }

  public sendPickup(
    kind: 'item' | 'cup' | 'redbull' | 'bandage' | 'battery' | 'ammo' | 'special',
    opts: { index?: number; specialId?: string }
  ): void {
    this.send({ type: 'interact:pickup', kind, ...opts });
  }

  public sendPuzzleSubmit(puzzleIndex: number, answer: PuzzleSubmitAnswer): void {
    this.send({ type: 'puzzle:submit', puzzleIndex, ...answer });
  }

  public sendReviveHold(targetId: string | null, active: boolean): void {
    this.send({ type: 'revive:hold', targetId, active });
  }

  public sendExitAttempt(): void {
    this.send({ type: 'exit:attempt' });
  }

  private clearSessionState(): void {
    this.cleanupRealtimeSubscription();
    this.playerId = null;
    this.token = null;
    this.lobby = null;
    persistCoopSession(null);
  }

  public dispose(): void {
    this.manualDisconnect = true;
    this.stopPing();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.clearSessionState();
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
    this.ws = null;
  }
}
