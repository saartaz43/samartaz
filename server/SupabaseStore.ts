import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { LevelId, PlayerStatus, SurvivorSkinId } from '../src/game/types.ts';

export interface PersistedRoomRow {
  room_code: string;
  is_private: boolean;
  host_uid: string | null;
  phase: 'lobby' | 'playing' | 'gameover' | 'victory';
  max_players: number;
  start_level: LevelId;
  current_level: LevelId;
  level_seed: number;
  level_enemy_assignments: Record<LevelId, string[]>;
  solved_puzzle_indices: number[];
  exit_unlocked: boolean;
  collected_items: number[];
  collected_cups: number[];
  collected_redbulls: number[];
  collected_bandages: number[];
  collected_specials: string[];
  elapsed_seconds: number;
  total_collected_all_levels: number;
}

export interface PersistedRoomPlayerRow {
  id: string;
  room_code: string;
  user_uid: string | null;
  display_name: string;
  skin: SurvivorSkinId;
  is_host: boolean;
  ready: boolean;
  connected: boolean;
  status: PlayerStatus;
  bandages: number;
  downed_seconds_left: number;
}

const DEFAULT_SUPABASE_URL = 'https://xrzqpitjduszfzdejshc.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_a7d-qyn1JHG_vgM1MMYDxg_8i5myeWp';

export class SupabaseStore {
  private readonly url: string;
  private readonly publishableKey: string;
  private readonly serviceRoleKey: string | null;
  private readonly publicClient: SupabaseClient;
  private readonly adminClient: SupabaseClient | null;
  private warnedMissingSchema = false;

  constructor() {
    this.url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
    this.publishableKey =
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      DEFAULT_SUPABASE_PUBLISHABLE_KEY;
    this.serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;

    this.publicClient = createClient(this.url, this.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    this.adminClient = this.serviceRoleKey
      ? createClient(this.url, this.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;
  }

  public isServiceRoleEnabled(): boolean {
    return Boolean(this.adminClient);
  }

  private getClient(userAccessToken?: string | null): SupabaseClient | null {
    if (this.adminClient) return this.adminClient;
    if (userAccessToken) {
      return createClient(this.url, this.publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          headers: {
            Authorization: `Bearer ${userAccessToken}`,
          },
        },
      });
    }
    return null;
  }

  private handleError(context: string, error: { code?: string; message?: string } | null): void {
    if (!error) return;
    if (
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      error.message?.includes('Could not find the table')
    ) {
      if (!this.warnedMissingSchema) {
        this.warnedMissingSchema = true;
        console.warn(
          '[SupabaseStore] coop_rooms / coop_room_players tables are not created yet; running in memory-only mode until supabase/schema.sql is applied.'
        );
      }
      return;
    }
    console.warn(`[SupabaseStore] ${context}: ${error.message || error.code || 'unknown error'}`);
  }

  public async verifyAccessToken(accessToken?: string | null): Promise<string | null> {
    if (!accessToken || typeof accessToken !== 'string') return null;
    try {
      const { data, error } = await this.publicClient.auth.getUser(accessToken);
      if (error || !data.user?.id) return null;
      return data.user.id;
    } catch {
      return null;
    }
  }

  public async upsertRoom(
    row: PersistedRoomRow,
    hostAccessToken?: string | null
  ): Promise<void> {
    const client = this.getClient(hostAccessToken);
    if (!client) return;
    try {
      const { error } = await client.from('coop_rooms').upsert(row, { onConflict: 'room_code' });
      this.handleError('upsertRoom', error);
    } catch {
      // keep Express simulation uninterrupted
    }
  }

  public async upsertRoomPlayer(
    row: PersistedRoomPlayerRow,
    playerOrHostToken?: string | null
  ): Promise<void> {
    const client = this.getClient(playerOrHostToken);
    if (!client) return;
    try {
      const { error } = await client
        .from('coop_room_players')
        .upsert(row, { onConflict: 'id' });
      this.handleError('upsertRoomPlayer', error);
    } catch {
      // keep Express simulation uninterrupted
    }
  }

  public async deleteRoomPlayer(
    roomCode: string,
    playerId: string,
    playerOrHostToken?: string | null
  ): Promise<void> {
    const client = this.getClient(playerOrHostToken);
    if (!client) return;
    try {
      const { error } = await client
        .from('coop_room_players')
        .delete()
        .eq('room_code', roomCode)
        .eq('id', playerId);
      this.handleError('deleteRoomPlayer', error);
    } catch {
      // ignore
    }
  }

  public async deleteRoom(roomCode: string, hostAccessToken?: string | null): Promise<void> {
    const client = this.getClient(hostAccessToken);
    if (!client) return;
    try {
      const { error } = await client.from('coop_rooms').delete().eq('room_code', roomCode);
      this.handleError('deleteRoom', error);
    } catch {
      // ignore
    }
  }

  public async loadRoomPreview(roomCode: string): Promise<{
    room_code: string;
    phase: PersistedRoomRow['phase'];
    max_players: number;
    player_count: number;
  } | null> {
    const client = this.adminClient;
    if (!client) return null;
    try {
      const { data: roomData, error } = await client
        .from('coop_rooms')
        .select('room_code, phase, max_players')
        .eq('room_code', roomCode)
        .maybeSingle();
      if (error) {
        this.handleError('loadRoomPreview', error);
        return null;
      }
      if (!roomData) return null;

      const { count } = await client
        .from('coop_room_players')
        .select('id', { count: 'exact', head: true })
        .eq('room_code', roomCode);

      return {
        room_code: roomData.room_code,
        phase: roomData.phase,
        max_players: roomData.max_players,
        player_count: count ?? 0,
      };
    } catch {
      return null;
    }
  }

  public async loadRoomForRestore(roomCode: string): Promise<{
    room: PersistedRoomRow;
    players: PersistedRoomPlayerRow[];
  } | null> {
    const client = this.adminClient;
    if (!client) return null;
    try {
      const { data: roomData, error: roomErr } = await client
        .from('coop_rooms')
        .select('*')
        .eq('room_code', roomCode)
        .maybeSingle();
      if (roomErr) {
        this.handleError('loadRoomForRestore', roomErr);
        return null;
      }
      if (!roomData) return null;

      const { data: playersData, error: playersErr } = await client
        .from('coop_room_players')
        .select('*')
        .eq('room_code', roomCode)
        .order('joined_at', { ascending: true });
      if (playersErr) {
        this.handleError('loadRoomForRestore players', playersErr);
        return null;
      }

      return {
        room: roomData as PersistedRoomRow,
        players: (playersData ?? []) as PersistedRoomPlayerRow[],
      };
    } catch {
      return null;
    }
  }
}
