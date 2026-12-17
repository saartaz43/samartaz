import { BookOpen, LogOut, Play, RotateCcw, Settings } from 'lucide-react';
import { formatTime } from './GameHud';

interface PauseMenuProps {
  levelTitle: string;
  itemsCollected: number;
  totalItems: number;
  puzzlesSolved: number;
  totalPuzzles: number;
  elapsedSeconds: number;
  albumCount: number;
  albumTotal: number;
  isMultiplayer?: boolean;
  roomCode?: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenMonsterBook: () => void;
  onOpenSettings: () => void;
  onQuitToMenu: () => void;
  onLeaveMultiplayer?: () => void;
}

export function PauseMenu({
  levelTitle,
  itemsCollected,
  totalItems,
  puzzlesSolved,
  totalPuzzles,
  elapsedSeconds,
  albumCount,
  albumTotal,
  isMultiplayer = false,
  roomCode,
  onResume,
  onRestart,
  onOpenMonsterBook,
  onOpenSettings,
  onQuitToMenu,
  onLeaveMultiplayer,
}: PauseMenuProps) {
  return (
    <div dir="rtl" className="fixed inset-0 z-20 flex items-center justify-center bg-[#0c0b07]/82 px-4">
      <div className="w-full max-w-sm bg-[#16140d] border border-[#e6c34c]/30 rounded-lg p-6 flex flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold tracking-wider text-[#d6b756]">
            {isMultiplayer && roomCode ? `THE HUNT · غرفة ${roomCode}` : 'THE HUNT'}
          </div>
          <h2 className="font-display text-3xl font-bold text-[#f7f0d4]">
            {isMultiplayer ? 'القائمة السريعة' : 'إيقاف مؤقت'}
          </h2>
          <div className="text-xs text-[#d6b756] font-medium">{levelTitle}</div>
          {isMultiplayer && (
            <div className="text-[11px] text-[#86efac]">
              الجلسة الجماعية مستمرة في الخلفية
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#b8ae8e]">
            <span>
              الألغاز{' '}
              <span className="font-mono-tabular text-[#f4c842]" dir="ltr">
                {puzzlesSolved}/{totalPuzzles}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              العناصر{' '}
              <span className="font-mono-tabular" dir="ltr">
                {itemsCollected}/{totalItems}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              الوقت{' '}
              <span className="font-mono-tabular" dir="ltr">
                {formatTime(elapsedSeconds)}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b] font-bold rounded-md transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>استئناف اللعب</span>
          </button>

          <button
            type="button"
            onClick={onOpenMonsterBook}
            className="flex items-center justify-between px-5 py-3 min-h-[44px] bg-[#1e1726] hover:bg-[#2a2036] border border-[#c084fc]/35 text-[#f3e8ff] font-medium rounded-md transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-[#d8b4fe]" />
              <span>كتاب الوحوش</span>
            </span>
            <span className="font-mono-tabular text-xs text-[#e9d5ff]" dir="ltr">
              {albumCount}/{albumTotal}
            </span>
          </button>

          {!isMultiplayer && (
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] bg-[#211d13] hover:bg-[#2c271a] border border-[#e6c34c]/25 text-[#f2ebd0] font-medium rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#d6b756]" />
              <span>إعادة المستوى</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] bg-[#211d13] hover:bg-[#2c271a] border border-[#e6c34c]/25 text-[#f2ebd0] font-medium rounded-md transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#d6b756]" />
            <span>الإعدادات</span>
          </button>

          <button
            type="button"
            onClick={isMultiplayer && onLeaveMultiplayer ? onLeaveMultiplayer : onQuitToMenu}
            className="flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] bg-transparent hover:bg-[#261a18] border border-[#e6c34c]/18 text-[#cfc5a5] font-medium rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{isMultiplayer ? 'مغادرة الغرفة والعودة للقائمة' : 'القائمة الرئيسية'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
