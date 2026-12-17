import {
  Award,
  BookOpen,
  HelpCircle,
  LogOut,
  Play,
  RotateCw,
  Settings,
  SkipForward,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SavedProgress } from '../game/types';
import { LEVEL_CONFIGS } from '../game/world/LevelConfigs';
import { formatTime } from './GameHud';

interface MainMenuProps {
  bestTimeSeconds: number | null;
  savedProgress: SavedProgress | null;
  albumCount: number;
  albumTotal: number;
  menuMusicMuted: boolean;
  menuMusicTrackIndex: number;
  menuMusicTrackCount: number;
  onToggleMenuMusic: () => void;
  onNextMenuMusicTrack: () => void;
  onStartGame: () => void;
  onContinueGame: () => void;
  onOpenMultiplayer: () => void;
  onOpenMonsterBook: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
  onExit: () => void;
}

export function MainMenu({
  bestTimeSeconds,
  savedProgress,
  albumCount,
  albumTotal,
  menuMusicMuted,
  menuMusicTrackIndex,
  menuMusicTrackCount,
  onToggleMenuMusic,
  onNextMenuMusicTrack,
  onStartGame,
  onContinueGame,
  onOpenMultiplayer,
  onOpenMonsterBook,
  onOpenSettings,
  onOpenHowToPlay,
  onExit,
}: MainMenuProps) {
  const savedLevelTitle = savedProgress
    ? LEVEL_CONFIGS[savedProgress.currentLevel].titleAr
    : null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-20 flex items-center justify-start bg-gradient-to-l from-[#0d0c07]/95 via-[#0d0c07]/78 to-[#0d0c07]/25 px-8 md:px-20"
    >
      <div className="vhs-scanlines fixed inset-0 z-0 opacity-45" />

      <div className="fixed top-5 left-5 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleMenuMusic}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
            menuMusicMuted
              ? 'bg-[#1a1610]/90 border-[#e6c34c]/22 text-[#9e9474] hover:text-[#f7f0d4]'
              : 'bg-[#1f1b10]/95 border-[#e6c34c]/50 text-[#fde68a] hover:bg-[#2a2416]'
          }`}
          aria-label={menuMusicMuted ? 'تشغيل موسيقى اللوبي' : 'كتم موسيقى اللوبي'}
        >
          {menuMusicMuted ? (
            <VolumeX className="w-4 h-4 text-[#d96256]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#e6c34c]" />
          )}
          <span>{menuMusicMuted ? 'الموسيقى مكتومة' : 'موسيقى اللوبي'}</span>
        </button>

        {menuMusicTrackCount > 1 && (
          <button
            type="button"
            onClick={onNextMenuMusicTrack}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#e6c34c]/35 bg-[#19150d]/95 hover:bg-[#262014] text-xs font-semibold text-[#e6c34c] transition-colors cursor-pointer"
            title="تبديل أغنية اللوبي"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span className="font-mono-tabular" dir="ltr">
              {menuMusicTrackIndex + 1}/{menuMusicTrackCount}
            </span>
          </button>
        )}
      </div>

      <div className="relative z-10 max-w-xl w-full flex flex-col gap-6 text-right">
        <div className="flex flex-col gap-2">
          <div className="text-xs font-semibold text-[#d6b756]">
            رعب وبقاء فردي وجماعي · عشرة مستويات متصلة · ٥٠ مطارداً
          </div>
          <h1
            className="font-display text-4xl sm:text-6xl font-bold text-[#f7f0d4] leading-[1.12] tracking-wide"
            dir="ltr"
            style={{ textAlign: 'right', textWrap: 'balance' }}
          >
            THE HUNT
          </h1>
          <p className="text-[#c8be9d] text-base leading-relaxed max-w-md mt-1">
            استكشف عشرة مستويات مترابطة بمفردك أو مع أصدقائك، وحل ٣ ألغاز في كل مستوى لفتح خريطة الهروب ومخرج النجاة وسط ٥ مطاردين في كل مرحلة.
          </p>
        </div>

        {bestTimeSeconds !== null && (
          <div className="flex items-center gap-2.5 text-sm text-[#e6c34c]">
            <Award className="w-4 h-4 shrink-0" />
            <span>أفضل زمن للهروب:</span>
            <span className="font-mono-tabular font-semibold text-[#fff5cc]" dir="ltr">
              {formatTime(bestTimeSeconds)}
            </span>
          </div>
        )}

        <div className="flex flex-col gap-2.5 max-w-xs">
          <button
            type="button"
            onClick={onStartGame}
            className="flex items-center justify-center gap-3 px-6 py-3.5 min-h-[48px] bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b] font-bold text-base rounded-md transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>لاعب واحد</span>
          </button>

          <button
            type="button"
            disabled={!savedProgress}
            onClick={onContinueGame}
            className={`flex flex-col items-center justify-center px-6 py-2.5 min-h-[46px] rounded-md border transition-colors ${
              savedProgress
                ? 'bg-[#1f1b10]/95 hover:bg-[#2b2516] border-[#e6c34c]/45 text-[#f7f0d4] cursor-pointer'
                : 'bg-[#16130c]/60 border-[#e6c34c]/12 text-[#7a7258] cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-2.5 font-semibold text-base">
              <RotateCw className="w-4 h-4 text-[#e6c34c]" />
              <span>استمرار</span>
            </div>
            {savedLevelTitle && (
              <span className="text-[11px] text-[#c8be9d] mt-0.5">{savedLevelTitle}</span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="flex items-center justify-center gap-3 px-6 py-3 min-h-[46px] bg-[#13211a]/95 hover:bg-[#1a2e24] border border-[#43d984]/45 text-[#d7fce6] font-bold text-base rounded-md transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#43d984]" />
            <span>اللعب مع الأصدقاء</span>
          </button>

          <button
            type="button"
            onClick={onOpenMonsterBook}
            className="flex items-center justify-between px-5 py-3 min-h-[44px] bg-[#1a1521]/92 hover:bg-[#261e30] border border-[#c084fc]/40 text-[#f3e8ff] font-medium text-base rounded-md transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <BookOpen className="w-4 h-4 text-[#d8b4fe]" />
              <span>كتاب الوحوش</span>
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-[#e9d5ff]" dir="ltr">
              {albumCount} / {albumTotal}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-3 px-6 py-3 min-h-[44px] bg-[#1a170e]/92 hover:bg-[#252115] border border-[#e6c34c]/30 text-[#efe8cc] font-medium text-base rounded-md transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#d6b756]" />
            <span>الإعدادات</span>
          </button>

          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="flex items-center justify-center gap-3 px-6 py-3 min-h-[44px] bg-[#1a170e]/92 hover:bg-[#252115] border border-[#e6c34c]/25 text-[#cfc5a5] font-medium text-base rounded-md transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-[#b5a97d]" />
            <span>كيفية اللعب</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="flex items-center justify-center gap-3 px-6 py-3 min-h-[44px] bg-[#16120c]/88 hover:bg-[#281614] border border-[#d9483b]/28 text-[#d4b6ac] font-medium text-base rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#d96256]" />
            <span>خروج</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#e6c34c]/15 text-xs text-[#9e9474] flex flex-wrap gap-x-3 gap-y-1">
          <span>WASD الحركة</span>
          <span aria-hidden="true">·</span>
          <span>الفأرة النظر</span>
          <span aria-hidden="true">·</span>
          <span>LMB/V النبض</span>
          <span aria-hidden="true">·</span>
          <span>R شحن</span>
          <span aria-hidden="true">·</span>
          <span>Shift الجري</span>
          <span aria-hidden="true">·</span>
          <span>F المصباح</span>
          <span aria-hidden="true">·</span>
          <span>E تفاعل وحل الألغاز</span>
          <span aria-hidden="true">·</span>
          <span>B كتاب الوحوش</span>
          <span aria-hidden="true">·</span>
          <span>ESC إيقاف مؤقت</span>
        </div>
      </div>
    </div>
  );
}
