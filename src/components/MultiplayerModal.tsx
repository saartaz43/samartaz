import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  DoorOpen,
  Link2,
  Play,
  ShieldAlert,
  SkipForward,
  UserPlus,
  Users,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  fetchRoomPreview,
  MultiplayerClient,
  RoomPreviewResponse,
} from '../game/net/MultiplayerClient';
import {
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  RoomLobbyState,
} from '../game/net/protocol';
import { SURVIVOR_SKINS } from '../game/player/RemotePlayerManager';
import { LevelId, SurvivorSkinId } from '../game/types';
import { ALL_LEVEL_IDS, LEVEL_CONFIGS } from '../game/world/LevelConfigs';

interface MultiplayerModalProps {
  client: MultiplayerClient;
  lobby: RoomLobbyState | null;
  initialJoinCode?: string;
  errorMessage: string | null;
  menuMusicMuted?: boolean;
  menuMusicTrackIndex?: number;
  menuMusicTrackCount?: number;
  onToggleMenuMusic?: () => void;
  onNextMenuMusicTrack?: () => void;
  onClearError: () => void;
  onClose: () => void;
}

const PLAYER_NAME_KEY = 'the_hunt_player_name_v1';
const PLAYER_SKIN_KEY = 'the_hunt_player_skin_v1';

function loadSavedName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

function loadSavedSkin(): SurvivorSkinId {
  try {
    const val = localStorage.getItem(PLAYER_SKIN_KEY);
    if (val === 'hazmat' || val === 'medic' || val === 'scout' || val === 'engineer') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'hazmat';
}

export function MultiplayerModal({
  client,
  lobby,
  initialJoinCode = '',
  errorMessage,
  menuMusicMuted = false,
  menuMusicTrackIndex = 0,
  menuMusicTrackCount = 2,
  onToggleMenuMusic,
  onNextMenuMusicTrack,
  onClearError,
  onClose,
}: MultiplayerModalProps) {
  const [mode, setMode] = useState<'create' | 'join'>(
    initialJoinCode.trim() ? 'join' : 'create'
  );
  const [playerName, setPlayerName] = useState<string>(() => loadSavedName());
  const [skin, setSkin] = useState<SurvivorSkinId>(() => loadSavedSkin());
  const [maxPlayers, setMaxPlayers] = useState<number>(6);
  const [startLevel, setStartLevel] = useState<LevelId>(0);
  const [joinCode, setJoinCode] = useState<string>(initialJoinCode.trim().toUpperCase());
  const [preview, setPreview] = useState<RoomPreviewResponse | null>(null);
  const [checkingRoom, setCheckingRoom] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYER_NAME_KEY, playerName);
    } catch {
      // ignore
    }
  }, [playerName]);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYER_SKIN_KEY, skin);
    } catch {
      // ignore
    }
  }, [skin]);

  useEffect(() => {
    if (initialJoinCode.trim()) {
      const upper = initialJoinCode.trim().toUpperCase();
      setMode('join');
      setJoinCode(upper);
    }
  }, [initialJoinCode]);

  useEffect(() => {
    if (lobby || mode !== 'join') return;
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setCheckingRoom(true);
    const timer = window.setTimeout(async () => {
      const res = await fetchRoomPreview(clean);
      if (!cancelled) {
        setPreview(res);
        setCheckingRoom(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [joinCode, mode, lobby]);

  const handleCreateRoom = async () => {
    onClearError();
    const cleanName = playerName.trim() || 'لاعب';
    setSubmitting(true);
    try {
      await client.createRoom(cleanName, skin, maxPlayers, startLevel);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinRoom = async () => {
    onClearError();
    const cleanCode = joinCode.trim().toUpperCase();
    if (!cleanCode) return;
    const cleanName = playerName.trim() || 'لاعب';
    setSubmitting(true);
    try {
      await client.joinRoom(cleanCode, cleanName, skin);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!lobby) return;
    const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(lobby.roomId)}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2400);
    } catch {
      setCopiedInvite(false);
    }
  };

  const me = lobby?.players.find((p) => p.id === client.playerId) ?? null;
  const isHost = Boolean(lobby && client.playerId && lobby.hostId === client.playerId);
  const nonHostPlayers = lobby ? lobby.players.filter((p) => p.id !== lobby.hostId) : [];
  const allGuestsReady = nonHostPlayers.every((p) => p.ready);
  const canHostStart = Boolean(isHost && lobby && lobby.players.length >= 1 && allGuestsReady);

  return (
    <div dir="rtl" className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0906]/88 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#16140d] border border-[#e6c34c]/30 rounded-lg flex flex-col overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#e6c34c]/18">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-[#231e11] border border-[#e6c34c]/35 flex items-center justify-center">
              <Users className="w-5 h-5 text-[#e6c34c]" />
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-wider text-[#d6b756]">
                THE HUNT · CO-OP
              </div>
              <h2 className="font-display text-2xl font-bold text-[#f7f0d4]">
                {lobby ? `غرفة اللعب الجماعي #${lobby.roomId}` : 'اللعب مع الأصدقاء'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onToggleMenuMusic && (
              <button
                type="button"
                onClick={onToggleMenuMusic}
                aria-label={menuMusicMuted ? 'تشغيل موسيقى اللوبي' : 'كتم موسيقى اللوبي'}
                className={`p-2 rounded-md border transition-colors cursor-pointer ${
                  menuMusicMuted
                    ? 'bg-[#1a1610] border-[#e6c34c]/20 text-[#9e9474]'
                    : 'bg-[#221d12] border-[#e6c34c]/45 text-[#fde68a]'
                }`}
              >
                {menuMusicMuted ? (
                  <VolumeX className="w-4 h-4 text-[#d96256]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#e6c34c]" />
                )}
              </button>
            )}
            {onNextMenuMusicTrack && menuMusicTrackCount > 1 && (
              <button
                type="button"
                onClick={onNextMenuMusicTrack}
                title="تبديل أغنية اللوبي"
                className="flex items-center gap-1 px-2.5 py-2 rounded-md border border-[#e6c34c]/30 bg-[#1c180f] hover:bg-[#272115] text-xs font-semibold text-[#e6c34c] transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span className="font-mono-tabular" dir="ltr">
                  {menuMusicTrackIndex + 1}/{menuMusicTrackCount}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 text-[#c4ba99] hover:text-[#fff5cc] rounded-md hover:bg-[#242015] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scroll flex-1 flex flex-col gap-5">
          {errorMessage && (
            <div className="px-4 py-3 rounded-md bg-[#2b100e] border border-[#ef4444]/55 text-[#fca5a5] text-sm font-medium flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-[#f87171]" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onClearError}
                className="text-xs underline text-[#fecaca] cursor-pointer"
              >
                إخفاء
              </button>
            </div>
          )}

          {!lobby ? (
            <>
              {/* Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#100e09] border border-[#e6c34c]/20 rounded-md">
                <button
                  type="button"
                  onClick={() => {
                    onClearError();
                    setMode('create');
                  }}
                  className={`py-2.5 px-4 rounded text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    mode === 'create'
                      ? 'bg-[#e6c34c] text-[#14120b]'
                      : 'text-[#cfc5a5] hover:bg-[#1c180f]'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>إنشاء غرفة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearError();
                    setMode('join');
                  }}
                  className={`py-2.5 px-4 rounded text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    mode === 'join'
                      ? 'bg-[#e6c34c] text-[#14120b]'
                      : 'text-[#cfc5a5] hover:bg-[#1c180f]'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>انضمام إلى غرفة</span>
                </button>
              </div>

              {/* Player Identity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#e6c34c]">اسم اللاعب</span>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="أدخل اسمك هنا..."
                    className="px-3.5 py-2.5 rounded-md bg-[#0f0d09] border border-[#e6c34c]/25 text-[#f7f0d4] text-sm focus:outline-none focus:border-[#e6c34c]"
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#e6c34c]">مظهر الناجي</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SURVIVOR_SKINS.map((s) => {
                      const active = skin === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSkin(s.id)}
                          className={`px-2.5 py-2 rounded border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#262012] border-[#e6c34c] text-[#fff5cc]'
                              : 'bg-[#100e09] border-[#e6c34c]/18 text-[#c8be9d] hover:border-[#e6c34c]/45'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-sm shrink-0 border border-black/40"
                            style={{ backgroundColor: s.hex }}
                          />
                          <span className="truncate">{s.labelAr}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {mode === 'create' ? (
                <div className="flex flex-col gap-4 p-4 bg-[#12100a] border border-[#e6c34c]/18 rounded-md">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#f7f0d4]">
                        الحد الأقصى للاعبين في الغرفة
                      </span>
                      <span className="font-mono-tabular font-bold text-[#e6c34c]" dir="ltr">
                        {maxPlayers} / {MAX_ROOM_PLAYERS}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={MIN_ROOM_PLAYERS}
                      max={MAX_ROOM_PLAYERS}
                      step={1}
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                      className="w-full accent-[#e6c34c] cursor-pointer"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[2, 4, 6, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setMaxPlayers(n)}
                          className={`px-3 py-1 rounded border text-xs font-mono-tabular font-semibold cursor-pointer ${
                            maxPlayers === n
                              ? 'bg-[#e6c34c] text-[#14120b] border-[#e6c34c]'
                              : 'bg-[#19160e] text-[#cfc5a5] border-[#e6c34c]/22 hover:border-[#e6c34c]/55'
                          }`}
                        >
                          {n} لاعبين
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#f7f0d4]">مستوى البداية</span>
                    <select
                      value={startLevel}
                      onChange={(e) => setStartLevel(Number(e.target.value) as LevelId)}
                      className="px-3.5 py-2.5 rounded-md bg-[#0f0d09] border border-[#e6c34c]/25 text-[#f7f0d4] text-sm focus:outline-none focus:border-[#e6c34c]"
                    >
                      {ALL_LEVEL_IDS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {LEVEL_CONFIGS[lvl].titleAr}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCreateRoom}
                    className="w-full py-3 px-5 min-h-[46px] bg-[#e6c34c] hover:bg-[#f0cf5e] disabled:opacity-60 text-[#14120b] font-bold text-sm rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>{submitting ? 'جارٍ إنشاء الغرفة...' : 'إنشاء غرفة وبدء اللوبي'}</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-4 p-4 bg-[#12100a] border border-[#e6c34c]/18 rounded-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#f7f0d4]">رمز الغرفة أو كود الدعوة</span>
                    <input
                      type="text"
                      maxLength={10}
                      dir="ltr"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="HUNT7X"
                      className="px-3.5 py-2.5 rounded-md bg-[#0f0d09] border border-[#e6c34c]/25 text-[#f7f0d4] font-mono-tabular text-base tracking-widest uppercase text-center focus:outline-none focus:border-[#e6c34c]"
                    />
                  </label>

                  {checkingRoom && (
                    <div className="text-xs text-[#b8ae8e]">جارٍ التحقق من حالة الغرفة...</div>
                  )}

                  {!checkingRoom && preview && (
                    <div
                      className={`px-3.5 py-2.5 rounded border text-xs font-medium ${
                        preview.ok
                          ? 'bg-[#0f2416] border-[#43d984]/45 text-[#86efac]'
                          : 'bg-[#281210] border-[#ef4444]/40 text-[#fca5a5]'
                      }`}
                    >
                      {preview.ok
                        ? `غرفة متاحة (${preview.roomId}): ${preview.playerCount} / ${preview.maxPlayers} لاعبين`
                        : preview.messageAr || 'لم يتم العثور على الغرفة.'}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting || joinCode.trim().length < 4}
                    onClick={handleJoinRoom}
                    className="w-full py-3 px-5 min-h-[46px] bg-[#e6c34c] hover:bg-[#f0cf5e] disabled:opacity-50 text-[#14120b] font-bold text-sm rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{submitting ? 'جارٍ الانضمام...' : 'انضمام إلى الغرفة'}</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Invite Banner */}
              <div className="p-4 bg-[#12100a] border border-[#e6c34c]/28 rounded-md flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-[#b8ae8e]">رمز الغرفة للمشاركة</span>
                  <div className="flex items-center gap-2">
                    <span
                      dir="ltr"
                      className="font-mono-tabular text-xl font-bold tracking-widest text-[#f4c842]"
                    >
                      {lobby.roomId}
                    </span>
                    <span className="text-xs text-[#cfc5a5]">
                      ({lobby.players.length} / {lobby.settings.maxPlayers} لاعبين)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="px-4 py-2 min-h-[38px] bg-[#211d13] hover:bg-[#2c271a] border border-[#e6c34c]/40 text-[#f7f0d4] text-xs font-bold rounded-md flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-4 h-4 text-[#43d984]" />
                      <span className="text-[#86efac]">تم نسخ رابط الدعوة!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4 text-[#e6c34c]" />
                      <Copy className="w-3.5 h-3.5 text-[#c8be9d]" />
                      <span>نسخ رابط الدعوة</span>
                    </>
                  )}
                </button>
              </div>

              {/* Host Settings & Local Skin Switcher */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 bg-[#12100a] border border-[#e6c34c]/18 rounded-md flex flex-col gap-2">
                  <span className="text-xs font-semibold text-[#e6c34c]">تغيير المظهر</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SURVIVOR_SKINS.map((s) => {
                      const active = me?.skin === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSkin(s.id);
                            client.selectSkin(s.id);
                          }}
                          className={`px-2 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[#262012] border-[#e6c34c] text-[#fff5cc]'
                              : 'bg-[#0e0c08] border-[#e6c34c]/16 text-[#c8be9d] hover:border-[#e6c34c]/45'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: s.hex }}
                          />
                          <span className="truncate">{s.labelAr}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3.5 bg-[#12100a] border border-[#e6c34c]/18 rounded-md flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#e6c34c]">إعدادات المهمة</span>
                    {!isHost && <span className="text-[#8f8566]">يتحكم بها المضيف</span>}
                  </div>
                  <select
                    disabled={!isHost}
                    value={lobby.settings.startLevel}
                    onChange={(e) =>
                      client.updateSettings(
                        lobby.settings.maxPlayers,
                        Number(e.target.value) as LevelId
                      )
                    }
                    className="px-3 py-2 rounded bg-[#0e0c08] border border-[#e6c34c]/22 text-xs text-[#f7f0d4] disabled:opacity-65"
                  >
                    {ALL_LEVEL_IDS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {LEVEL_CONFIGS[lvl].titleAr}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#cfc5a5]">
                    <span>السعة القصوى:</span>
                    <div className="flex items-center gap-1">
                      {[2, 4, 6, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={!isHost}
                          onClick={() => client.updateSettings(n, lobby.settings.startLevel)}
                          className={`px-2 py-0.5 rounded border font-mono-tabular text-[11px] ${
                            lobby.settings.maxPlayers === n
                              ? 'bg-[#e6c34c] text-[#14120b] border-[#e6c34c] font-bold'
                              : 'bg-[#16140d] text-[#cfc5a5] border-[#e6c34c]/20'
                          } disabled:opacity-55 cursor-pointer`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Player Roster */}
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold text-[#e6c34c]">
                  قائمة اللاعبين في الغرفة
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {lobby.players.map((p) => {
                    const skinMeta =
                      SURVIVOR_SKINS.find((s) => s.id === p.skin) ?? SURVIVOR_SKINS[0];
                    const isSelf = p.id === client.playerId;
                    return (
                      <div
                        key={p.id}
                        className={`px-3.5 py-2.5 rounded-md border flex items-center justify-between gap-2 ${
                          isSelf
                            ? 'bg-[#1d190f] border-[#e6c34c]/45'
                            : 'bg-[#12100a] border-[#e6c34c]/16'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/40"
                            style={{ backgroundColor: skinMeta.hex }}
                          />
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-semibold text-[#f7f0d4] truncate">
                                {p.name}
                              </span>
                              {p.isHost && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#2d2410] border border-[#e6c34c]/45 text-[10px] font-bold text-[#f4c842]">
                                  <Crown className="w-3 h-3" />
                                  المضيف
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-[#9e9474] truncate">
                              {skinMeta.labelAr}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {p.isHost || p.ready ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0f2918] border border-[#43d984]/45 text-[11px] font-semibold text-[#86efac]">
                              <CheckCircle2 className="w-3 h-3" />
                              جاهز
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-[#1d1a11] border border-[#e6c34c]/20 text-[11px] text-[#b8ae8e]">
                              ينتظر
                            </span>
                          )}

                          {isHost && !p.isHost && (
                            <button
                              type="button"
                              onClick={() => client.kickPlayer(p.id)}
                              title="طرد اللاعب"
                              className="p-1.5 rounded bg-[#291311] hover:bg-[#3d1916] border border-[#ef4444]/40 text-[#fca5a5] cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Cooperative Hints */}
              <div className="px-3.5 py-2.5 rounded-md bg-[#110f0a] border border-[#e6c34c]/14 text-xs text-[#b8ae8e] leading-relaxed">
                عند إصابة أي لاعب على يد مطارد، يسقط مصاباً لمدة ٣٥ ثانية — يمكن لزميله الذي يحمل <span className="text-[#f87171] font-semibold">ضمادة إسعاف</span> الاقتراب والضغط مطولاً على <span className="text-[#f7f0d4] font-semibold">E</span> لإنقاذه.
              </div>
            </>
          )}
        </div>

        {/* Footer Actions (Active Lobby) */}
        {lobby && (
          <div className="px-6 py-4 border-t border-[#e6c34c]/18 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => client.leaveRoom()}
              className="px-4 py-2.5 min-h-[40px] bg-[#241412] hover:bg-[#331a17] border border-[#ef4444]/35 text-[#fecaca] text-xs font-semibold rounded-md flex items-center gap-2 transition-colors cursor-pointer"
            >
              <DoorOpen className="w-4 h-4" />
              <span>مغادرة الغرفة</span>
            </button>

            <div className="flex items-center gap-2.5">
              {!isHost && me && (
                <button
                  type="button"
                  onClick={() => client.setReady(!me.ready)}
                  className={`px-5 py-2.5 min-h-[42px] font-bold text-sm rounded-md flex items-center gap-2 transition-colors cursor-pointer ${
                    me.ready
                      ? 'bg-[#211d13] border border-[#e6c34c]/40 text-[#f7f0d4]'
                      : 'bg-[#43d984] hover:bg-[#5ce897] text-[#0c1a12]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{me.ready ? 'إلغاء الجاهزية' : 'أنا جاهز'}</span>
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  disabled={!canHostStart}
                  onClick={() => client.startGame()}
                  className="px-6 py-2.5 min-h-[42px] bg-[#e6c34c] hover:bg-[#f0cf5e] disabled:opacity-45 text-[#14120b] font-bold text-sm rounded-md flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {allGuestsReady ? 'بدء المهمة' : 'بانتظار جاهزية اللاعبين...'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
