/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { CreditsModal } from './components/CreditsModal';
import { EndScreen } from './components/EndScreen';
import { GameHud } from './components/GameHud';
import { MainMenu } from './components/MainMenu';
import { MonsterBookModal } from './components/MonsterBookModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PauseMenu } from './components/PauseMenu';
import { PuzzleModal, PuzzleSubmitAnswer } from './components/PuzzleModal';
import { SettingsModal } from './components/SettingsModal';
import {
  clearCustomAudioFile,
  CustomAudioUrls,
  LEVEL_COLLECTIBLES,
  loadSavedCustomAudio,
  MENU_MUSIC_PLAYLIST,
  saveCustomAudioFile,
  SPECIAL_MONSTER_COLLECTIBLES,
} from './game/assets/GameAssets';
import { BackroomsEngine } from './game/BackroomsEngine';
import { MultiplayerClient } from './game/net/MultiplayerClient';
import type { RoomLobbyState } from './game/net/protocol';
import {
  loadBestTime,
  loadMonsterAlbum,
  loadSavedProgress,
  loadSettings,
  saveSettings,
} from './game/settings';
import {
  GamePhase,
  GameSettings,
  HudState,
  LevelId,
  LevelPuzzleData,
  RunSummary,
  SavedProgress,
} from './game/types';
import { LEVEL_CONFIGS, TOTAL_LEVELS } from './game/world/LevelConfigs';
import { COLLECTIBLES_PER_LEVEL } from './game/world/MazeGenerator';

const INITIAL_HUD: HudState = {
  levelId: 0,
  levelTitle: LEVEL_CONFIGS[0].titleAr,
  levelCollectibleUrl: LEVEL_COLLECTIBLES[0].imageUrl,
  levelCollectibleTitle: LEVEL_COLLECTIBLES[0].titleAr,
  itemsCollected: 0,
  totalItems: COLLECTIBLES_PER_LEVEL,
  puzzlesSolved: 0,
  totalPuzzles: 3,
  exitUnlocked: false,
  totalCollectedAllLevels: 0,
  specialCollectedCount: 0,
  specialTotalCount: SPECIAL_MONSTER_COLLECTIBLES.length,
  bandages: 0,
  stamina: 100,
  isExhausted: false,
  flashlightOn: true,
  battery: 100,
  ammoInMag: 6,
  ammoReserve: 6,
  isReloading: false,
  frozenSecondsLeft: 0,
  monstersDefeated: 0,
  inWaterDepth: 0,
  nearbyCollectible: false,
  nearbySpecialCollectible: false,
  nearbyAlmondCup: false,
  nearbyRedBull: false,
  nearbyBandage: false,
  nearbyBattery: false,
  nearbyAmmo: false,
  nearbyPosterTitle: null,
  nearbyPuzzleIndex: null,
  nearbyClueTitle: null,
  nearbyExitDoor: false,
  nearbyDownedPlayerName: null,
  nearbyDownedPlayerId: null,
  reviveProgress: 0,
  isDowned: false,
  downedSecondsLeft: 0,
  playerStatus: 'alive',
  downedTeammatesCount: 0,
  aliveTeammatesCount: 0,
  isMultiplayer: false,
  roomCode: undefined,
  elapsedSeconds: 0,
  nearestMonsterDist: Infinity,
  glitchIntensity: 0,
  jumpscareActive: false,
  pointerLocked: false,
  pointerLockFallback: false,
  promptMessage: null,
  lastCollectedAt: 0,
  minimap: null,
};

function getRoomParamFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BackroomsEngine | null>(null);
  const coopClientRef = useRef<MultiplayerClient | null>(null);
  if (!coopClientRef.current) {
    coopClientRef.current = new MultiplayerClient();
  }

  const [initialJoinCode] = useState<string>(() => getRoomParamFromUrl());
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedProgress, setSavedProgress] = useState<SavedProgress | null>(() =>
    loadSavedProgress()
  );
  const [monsterAlbum, setMonsterAlbum] = useState<string[]>(() => loadMonsterAlbum());
  const [customAudio, setCustomAudio] = useState<CustomAudioUrls>({});
  const [bestTime, setBestTime] = useState<number | null>(() => loadBestTime());
  const [showSettings, setShowSettings] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showMonsterBook, setShowMonsterBook] = useState(false);
  const [showMultiplayerModal, setShowMultiplayerModal] = useState<boolean>(
    () => getRoomParamFromUrl().length > 0
  );
  const [lobbyState, setLobbyState] = useState<RoomLobbyState | null>(null);
  const [coopError, setCoopError] = useState<string | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<LevelPuzzleData | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [menuMusicMuted, setMenuMusicMuted] = useState(false);
  const [menuMusicTrackIndex, setMenuMusicTrackIndex] = useState(0);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const client = coopClientRef.current!;
    client.setHandlers({
      onLobbyState: (nextLobby) => {
        setLobbyState(nextLobby);
        if (
          nextLobby &&
          nextLobby.phase === 'lobby' &&
          (phaseRef.current === 'gameover' || phaseRef.current === 'victory')
        ) {
          setRunSummary(null);
          setActivePuzzle(null);
          setShowMultiplayerModal(true);
          void engineRef.current?.returnToMenu();
        }
      },
      onError: (msg) => setCoopError(msg),
      onKicked: (reason) => {
        setLobbyState(null);
        setCoopError(reason);
        setShowMultiplayerModal(true);
        void engineRef.current?.returnToMenu();
      },
      onGameStarted: (payload) => {
        setRunSummary(null);
        setActivePuzzle(null);
        setShowSettings(false);
        setShowHowToPlay(false);
        setShowMonsterBook(false);
        setShowMultiplayerModal(false);
        setCoopError(null);
        if (window.location.search.includes('room=')) {
          window.history.replaceState({}, '', window.location.pathname);
        }
        void engineRef.current?.startMultiplayerSession(client, payload);
      },
    });

    if (!initialJoinCode) {
      void client.tryReconnectSaved();
    }

    return () => {
      client.dispose();
    };
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let cancelled = false;

    const engine = new BackroomsEngine(mount, settings, customAudio, {
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onHudUpdate: (nextHud) => setHud(nextHud),
      onGameOver: (summary) => {
        setActivePuzzle(null);
        setRunSummary(summary);
      },
      onVictory: (summary) => {
        setActivePuzzle(null);
        setRunSummary(summary);
        setBestTime(loadBestTime());
        setSavedProgress(loadSavedProgress());
      },
      onContextLost: (lost) => setContextLost(lost),
      onProgressUpdated: () => setSavedProgress(loadSavedProgress()),
      onOpenMonsterBook: () => {
        setMonsterAlbum(loadMonsterAlbum());
        setShowMonsterBook(true);
      },
      onAlbumUpdated: (ids) => setMonsterAlbum(ids),
      onOpenPuzzle: (puzzle) => setActivePuzzle(puzzle),
      onPuzzleUpdated: (puzzles) => {
        setActivePuzzle((prev) =>
          prev ? puzzles.find((p) => p.index === prev.index) ?? prev : null
        );
      },
    });

    engineRef.current = engine;
    engine.audio.onMenuMusicTrackChange = setMenuMusicTrackIndex;
    engine.setMenuMusicMuted(menuMusicMuted);
    engine.setMenuMusicEnabled(phaseRef.current === 'menu' || showMultiplayerModal);

    loadSavedCustomAudio().then((loaded) => {
      if (cancelled) return;
      setCustomAudio(loaded);
      engine.setCustomAudio(loaded);
    });

    return () => {
      cancelled = true;
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL lifecycle once; settings & custom audio propagate through engine methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMenuMusicMuted(menuMusicMuted);
    engine.setMenuMusicEnabled(phase === 'menu' || showMultiplayerModal);
  }, [phase, showMultiplayerModal, menuMusicMuted]);

  const handleToggleMenuMusic = () => {
    setMenuMusicMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMenuMusicMuted(next);
      return next;
    });
  };

  const handleNextMenuMusicTrack = () => {
    const nextIdx = engineRef.current?.nextMenuMusicTrack();
    if (typeof nextIdx === 'number') {
      setMenuMusicTrackIndex(nextIdx);
    } else {
      setMenuMusicTrackIndex((prev) => (prev + 1) % MENU_MUSIC_PLAYLIST.length);
    }
  };

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleUploadAudio = async (kind: 'enemy' | 'collect', file: File) => {
    const url = await saveCustomAudioFile(kind, file);
    const updated: CustomAudioUrls =
      kind === 'enemy'
        ? { ...customAudio, enemyAudioUrl: url, enemyAudioName: file.name }
        : { ...customAudio, collectAudioUrl: url, collectAudioName: file.name };
    setCustomAudio(updated);
    engineRef.current?.setCustomAudio(updated);
  };

  const handleClearAudio = async (kind: 'enemy' | 'collect') => {
    await clearCustomAudioFile(kind);
    const updated: CustomAudioUrls =
      kind === 'enemy'
        ? { ...customAudio, enemyAudioUrl: undefined, enemyAudioName: undefined }
        : { ...customAudio, collectAudioUrl: undefined, collectAudioName: undefined };
    setCustomAudio(updated);
    engineRef.current?.setCustomAudio(updated);
  };

  const handleStartNewGame = () => {
    if (lobbyState) {
      coopClientRef.current?.leaveRoom();
      setLobbyState(null);
    }
    setRunSummary(null);
    setActivePuzzle(null);
    setShowSettings(false);
    setShowHowToPlay(false);
    setShowMonsterBook(false);
    setShowMultiplayerModal(false);
    void engineRef.current?.startNewGame();
  };

  const handleContinueGame = () => {
    const currentSave = loadSavedProgress();
    if (!currentSave) return;
    if (lobbyState) {
      coopClientRef.current?.leaveRoom();
      setLobbyState(null);
    }
    setRunSummary(null);
    setActivePuzzle(null);
    setShowSettings(false);
    setShowHowToPlay(false);
    setShowMonsterBook(false);
    setShowMultiplayerModal(false);
    void engineRef.current?.continueGame(currentSave);
  };

  const handleRestartLevel = () => {
    setRunSummary(null);
    setActivePuzzle(null);
    setShowSettings(false);
    setShowMonsterBook(false);
    void engineRef.current?.restartCurrentLevel();
  };

  const handleResume = () => {
    setShowSettings(false);
    setShowMonsterBook(false);
    engineRef.current?.resumeGame();
  };

  const handleMainMenu = () => {
    if (hud.isMultiplayer || lobbyState) {
      coopClientRef.current?.leaveRoom();
      setLobbyState(null);
    }
    setShowSettings(false);
    setShowHowToPlay(false);
    setShowMonsterBook(false);
    setShowMultiplayerModal(false);
    setActivePuzzle(null);
    setRunSummary(null);
    setSavedProgress(loadSavedProgress());
    setMonsterAlbum(loadMonsterAlbum());
    void engineRef.current?.returnToMenu();
  };

  const handleExit = () => {
    if (lobbyState) {
      coopClientRef.current?.leaveRoom();
      setLobbyState(null);
    }
    setShowSettings(false);
    setShowHowToPlay(false);
    setShowMonsterBook(false);
    setShowMultiplayerModal(false);
    setActivePuzzle(null);
    engineRef.current?.exitGame();
  };

  const handleOpenBookFromHud = () => {
    engineRef.current?.pauseGame();
    setMonsterAlbum(loadMonsterAlbum());
    setShowMonsterBook(true);
  };

  const nextLevelTitle =
    hud.levelId < TOTAL_LEVELS - 1
      ? LEVEL_CONFIGS[(hud.levelId + 1) as LevelId].titleAr
      : '';

  const isRoomHost = Boolean(
    lobbyState &&
      coopClientRef.current?.playerId &&
      lobbyState.hostId === coopClientRef.current.playerId
  );

  return (
    <div dir="rtl" className="relative w-full h-full overflow-hidden bg-[#0d0c08]">
      {/* Isolated WebGL viewport mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0c08]/95 text-[#f7f0d4] p-6 text-center">
          <div className="max-w-sm flex flex-col gap-2">
            <h2 className="font-display text-2xl font-bold">جارٍ استعادة الرسوميات</h2>
            <p className="text-sm text-[#cfc5a5]">
              أعاد المتصفح تهيئة العرض ثلاثي الأبعاد مؤقتاً. يرجى الانتظار أو تحديث الصفحة.
            </p>
          </div>
        </div>
      )}

      {phase === 'menu' && (
        <MainMenu
          bestTimeSeconds={bestTime}
          savedProgress={savedProgress}
          albumCount={monsterAlbum.length}
          albumTotal={SPECIAL_MONSTER_COLLECTIBLES.length}
          menuMusicMuted={menuMusicMuted}
          menuMusicTrackIndex={menuMusicTrackIndex}
          menuMusicTrackCount={MENU_MUSIC_PLAYLIST.length}
          onToggleMenuMusic={handleToggleMenuMusic}
          onNextMenuMusicTrack={handleNextMenuMusicTrack}
          onStartGame={handleStartNewGame}
          onContinueGame={handleContinueGame}
          onOpenMultiplayer={() => {
            setCoopError(null);
            setShowMultiplayerModal(true);
          }}
          onOpenMonsterBook={() => {
            setMonsterAlbum(loadMonsterAlbum());
            setShowMonsterBook(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHowToPlay={() => setShowHowToPlay(true)}
          onExit={handleExit}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          hud={hud}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
          onOpenMonsterBook={handleOpenBookFromHud}
        />
      )}

      {phase === 'puzzle' && activePuzzle && (
        <PuzzleModal
          puzzle={activePuzzle}
          puzzlesSolved={hud.puzzlesSolved}
          totalPuzzles={hud.totalPuzzles}
          onSubmit={(idx, answer: PuzzleSubmitAnswer) =>
            engineRef.current?.submitPuzzleAnswer(idx, answer) ?? false
          }
          onClickSound={() => engineRef.current?.audio.playPuzzleClick()}
          onClose={() => {
            setActivePuzzle(null);
            engineRef.current?.closePuzzleModal();
          }}
        />
      )}

      {phase === 'transition' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0906]/90 px-6 text-center">
          <div className="max-w-md flex flex-col items-center gap-3 bg-[#16140d] border border-[#43d984]/45 rounded-lg px-8 py-7">
            <div className="text-[11px] font-semibold tracking-wider text-[#d6b756]">
              THE HUNT
            </div>
            <div className="font-display text-3xl font-bold text-[#6be8a1]">
              تم عبور مخرج النجاة!
            </div>
            <div className="text-sm text-[#e8dfc2]">
              جارٍ الانتقال تلقائياً إلى {nextLevelTitle}...
            </div>
          </div>
        </div>
      )}

      {phase === 'paused' && !showSettings && !showMonsterBook && (
        <PauseMenu
          levelTitle={hud.levelTitle}
          itemsCollected={hud.itemsCollected}
          totalItems={hud.totalItems}
          puzzlesSolved={hud.puzzlesSolved}
          totalPuzzles={hud.totalPuzzles}
          elapsedSeconds={hud.elapsedSeconds}
          albumCount={monsterAlbum.length}
          albumTotal={SPECIAL_MONSTER_COLLECTIBLES.length}
          isMultiplayer={hud.isMultiplayer}
          roomCode={hud.roomCode}
          onResume={handleResume}
          onRestart={handleRestartLevel}
          onOpenMonsterBook={() => {
            setMonsterAlbum(loadMonsterAlbum());
            setShowMonsterBook(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onQuitToMenu={handleMainMenu}
          onLeaveMultiplayer={handleMainMenu}
        />
      )}

      {(phase === 'gameover' || phase === 'victory') && runSummary && (
        <EndScreen
          mode={phase}
          summary={runSummary}
          isRoomHost={isRoomHost}
          onPlayAgain={phase === 'victory' ? handleStartNewGame : handleRestartLevel}
          onReturnToLobby={() => coopClientRef.current?.returnToLobby()}
          onMainMenu={handleMainMenu}
        />
      )}

      {phase === 'exited' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0b0a06]/92 px-6 text-center">
          <div className="max-w-sm w-full bg-[#16140d] border border-[#e6c34c]/30 rounded-lg p-7 flex flex-col gap-5">
            <div className="text-[11px] font-semibold tracking-wider text-[#d6b756]">
              THE HUNT
            </div>
            <h2 className="font-display text-2xl font-bold text-[#f7f0d4]">
              تم الخروج من الجلسة
            </h2>
            <p className="text-sm text-[#cfc5a5]">
              تم حفظ إعداداتك وتقدمك محلياً. يمكنك العودة إلى القائمة الرئيسية في أي وقت.
            </p>
            <button
              type="button"
              onClick={handleMainMenu}
              className="px-6 py-3 min-h-[44px] bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b] font-bold text-sm rounded-md transition-colors cursor-pointer"
            >
              العودة للقائمة الرئيسية
            </button>
          </div>
        </div>
      )}

      {showMultiplayerModal && coopClientRef.current && (
        <MultiplayerModal
          client={coopClientRef.current}
          lobby={lobbyState}
          initialJoinCode={initialJoinCode}
          errorMessage={coopError}
          menuMusicMuted={menuMusicMuted}
          menuMusicTrackIndex={menuMusicTrackIndex}
          menuMusicTrackCount={MENU_MUSIC_PLAYLIST.length}
          onToggleMenuMusic={handleToggleMenuMusic}
          onNextMenuMusicTrack={handleNextMenuMusicTrack}
          onClearError={() => setCoopError(null)}
          onClose={() => setShowMultiplayerModal(false)}
        />
      )}

      {showMonsterBook && (
        <MonsterBookModal
          collectedIds={monsterAlbum}
          onClose={() => setShowMonsterBook(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          customAudio={customAudio}
          onChangeSettings={handleSettingsChange}
          onUploadAudio={handleUploadAudio}
          onClearAudio={handleClearAudio}
          onTestAudio={(url) => engineRef.current?.audio.testCustomAudio(url)}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showHowToPlay && <CreditsModal onClose={() => setShowHowToPlay(false)} />}
    </div>
  );
}
