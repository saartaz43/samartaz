import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

// Public Supabase URL & Publishable Key only (never place service_role or DB secrets in frontend code)
const DEFAULT_SUPABASE_URL = 'https://xrzqpitjduszfzdejshc.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_a7d-qyn1JHG_vgM1MMYDxg_8i5myeWp';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return clientInstance;
}

export interface SupabaseAuthIdentity {
  userId: string;
  accessToken: string;
  isAnonymous: boolean;
}

/**
 * Ensures the browser player has a valid Supabase session using Anonymous Sign-In
 * so friends can join private rooms without email/password registration.
 * Falls back gracefully if Anonymous Sign-Ins are not yet enabled in the project.
 */
export async function ensureSupabaseAnonSession(): Promise<SupabaseAuthIdentity | null> {
  const supabase = getSupabaseClient();
  try {
    const { data: existing } = await supabase.auth.getSession();
    if (existing.session?.access_token && existing.session.user?.id) {
      return {
        userId: existing.session.user.id,
        accessToken: existing.session.access_token,
        isAnonymous: Boolean(existing.session.user.is_anonymous),
      };
    }

    const { data: signedIn, error } = await supabase.auth.signInAnonymously();
    if (error || !signedIn.session?.access_token || !signedIn.user?.id) {
      return null;
    }

    return {
      userId: signedIn.user.id,
      accessToken: signedIn.session.access_token,
      isAnonymous: Boolean(signedIn.user.is_anonymous),
    };
  } catch {
    return null;
  }
}

export interface RoomRealtimeCallbacks {
  onPresenceSync?: (onlineUserIds: string[]) => void;
  onDatabaseChanged?: () => void;
}

/**
 * Subscribes to Supabase Realtime Presence and Postgres Changes for the active room.
 * Supplements the authoritative Express WebSocket simulation with live Supabase presence
 * and database synchronization events.
 */
export function subscribeToSupabaseRoom(
  roomCode: string,
  userId: string | null,
  playerName: string,
  callbacks: RoomRealtimeCallbacks
): RealtimeChannel {
  const supabase = getSupabaseClient();
  const cleanCode = roomCode.trim().toUpperCase();
  const presenceKey = userId || `guest-${Math.random().toString(36).slice(2, 8)}`;

  const channel = supabase.channel(`hunt_room_${cleanCode}`, {
    config: {
      presence: { key: presenceKey },
    },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<{ userId?: string; name?: string }>();
      const ids = Object.keys(state);
      callbacks.onPresenceSync?.(ids);
    })
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'coop_rooms',
        filter: `room_code=eq.${cleanCode}`,
      },
      () => {
        callbacks.onDatabaseChanged?.();
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'coop_room_players',
        filter: `room_code=eq.${cleanCode}`,
      },
      () => {
        callbacks.onDatabaseChanged?.();
      }
    )
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        try {
          await channel.track({
            userId: presenceKey,
            name: playerName,
            joinedAt: new Date().toISOString(),
          });
        } catch {
          // Ignore presence track failures before schema/auth activation
        }
      }
    });

  return channel;
}
