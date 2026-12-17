import { Award, Home, RotateCcw, Skull, Users } from 'lucide-react';
import { LEVEL_COLLECTIBLES } from '../game/assets/GameAssets';
import { RunSummary } from '../game/types';
import { TOTAL_COLLECTIBLES_ALL_LEVELS } from '../game/world/MazeGenerator';
import { formatTime } from './GameHud';

interface EndScreenProps {
  mode: 'gameover' | 'victory';
  summary: RunSummary;
  isRoomHost?: boolean;
  onPlayAgain: () => void;
  onReturnToLobby?: () => void;
  onMainMenu: () => void;
}

export function EndScreen({
  mode,
  summary,
  isRoomHost = false,
  onPlayAgain,
  onReturnToLobby,
  onMainMenu,
}: EndScreenProps) {
  const isVictory = mode === 'victory';
  const levelCollectible = LEVEL_COLLECTIBLES[summary.levelId] ?? LEVEL_COLLECTIBLES[0];

  return (
    <div
      dir="rtl"
      className={`fixed inset-0 z-20 flex items-center justify-center px-4 ${
        isVictory ? 'bg-[#0b130e]/92' : 'bg-[#160908]/92'
      }`}
    >
      <div
        className={`w-full max-w-md max-h-[92vh] overflow-y-auto custom-scroll bg-[#16140d] rounded-lg p-7 flex flex-col gap-5 border ${
          isVictory ? 'border-[#43d984]/40' : 'border-[#d9483b]/45'
        }`}
      >
        <div className="flex flex-col items-center text-center gap-3">
          <div className="text-[11px] font-semibold tracking-wider text-[#d6b756]">
            THE HUNT{summary.isMultiplayer ? ' · CO-OP' : ''}
          </div>

          {isVictory ? (
            <div className="w-14 h-14 rounded-full bg-[#1a3324] border border-[#43d984]/40 flex items-center justify-center">
              <Award className="w-7 h-7 text-[#5ce897]" />
            </div>
          ) : summary.caughtByFaceUrl ? (
            <div className="w-28 h-28 rounded-md bg-[#080706] border border-[#d9483b]/60 p-1 flex items-center justify-center shadow-[0_0_24px_rgba(217,72,59,0.28)]">
              <img
                src={summary.caughtByFaceUrl}
                alt="المطارد"
                className="w-full h-full object-contain rounded-sm"
              />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#301412] border border-[#d9483b]/45 flex items-center justify-center">
              <Skull className="w-7 h-7 text-[#f06459]" />
            </div>
          )}

          <h2
            className={`font-display text-3xl sm:text-4xl font-bold ${
              isVictory ? 'text-[#82f5b1]' : 'text-[#ff786b]'
            }`}
          >
            {isVictory ? 'اكتملت اللعبة!' : 'انتهت اللعبة'}
          </h2>

          <p className="text-sm text-[#cfc5a5]">
            {isVictory
              ? 'لقد حللت جميع الألغاز وفتحت أبواب النجاة عبر المستويات العشرة في THE HUNT بنجاح.'
              : summary.isMultiplayer
              ? `سقط جميع أعضاء الفريق في ${summary.levelTitle}.`
              : `لقد أمسك بك أحد الكيانات في ${summary.levelTitle}.`}
          </p>
        </div>

        {/* Run Stats */}
        <div className="grid grid-cols-2 gap-3 p-4 bg-[#100e09] border border-[#e6c34c]/15 rounded-md">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-[#9c9272]">
              {isVictory ? 'إجمالي العناصر' : 'عناصر المستوى'}
            </span>
            <div className="flex items-center gap-2 font-mono-tabular text-lg font-semibold text-[#f7f0d4]">
              <img
                src={levelCollectible.imageUrl}
                alt={levelCollectible.titleAr}
                className="w-6 h-6 rounded-sm object-contain bg-[#1a0b09] border border-[#ff5a4a]/45 shrink-0"
              />
              <span dir="ltr">
                {isVictory
                  ? `${summary.totalCollectedAllLevels} / ${TOTAL_COLLECTIBLES_ALL_LEVELS}`
                  : `${summary.itemsCollected} / ${summary.totalItems}`}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-[#9c9272]">
              {isVictory ? 'زمن الهروب' : 'مدة البقاء'}
            </span>
            <span className="font-mono-tabular text-lg font-semibold text-[#f7f0d4]" dir="ltr">
              {formatTime(summary.elapsedSeconds)}
            </span>
          </div>

          <div className="col-span-2 pt-2 border-t border-[#e6c34c]/12 flex items-center justify-between text-xs">
            <span className="text-[#9c9272]">الألغاز المحلولة في المستوى</span>
            <span className="font-mono-tabular font-semibold text-[#f4c842]" dir="ltr">
              {summary.puzzlesSolved} / {summary.totalPuzzles}
            </span>
          </div>

          {isVictory && summary.bestTimeSeconds != null && (
            <div className="col-span-2 pt-2 border-t border-[#e6c34c]/12 flex items-center justify-between text-xs">
              <span className="text-[#6be8a1] font-medium">
                {summary.isNewBest ? 'رقم قياسي جديد!' : 'أفضل زمن للهروب'}
              </span>
              <span className="font-mono-tabular text-[#f7f0d4]" dir="ltr">
                {formatTime(summary.bestTimeSeconds)}
              </span>
            </div>
          )}
        </div>

        {/* Team Roster (Co-op only) */}
        {summary.isMultiplayer && summary.teamMembers && summary.teamMembers.length > 0 && (
          <div className="flex flex-col gap-2 p-3.5 bg-[#100e09] border border-[#e6c34c]/15 rounded-md">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6c34c]">
              <Users className="w-3.5 h-3.5" />
              <span>حالة الفريق</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {summary.teamMembers.map((m, i) => (
                <div
                  key={`${m.name}_${i}`}
                  className="px-2.5 py-1.5 rounded bg-[#18150e] border border-[#e6c34c]/14 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#f7f0d4] truncate">{m.name}</span>
                  <span
                    className={`font-semibold shrink-0 ${
                      m.status === 'alive'
                        ? 'text-[#6be8a1]'
                        : m.status === 'downed'
                        ? 'text-[#fbbf24]'
                        : 'text-[#f87171]'
                    }`}
                  >
                    {m.status === 'alive'
                      ? 'ناجٍ'
                      : m.status === 'downed'
                      ? 'مصاب'
                      : 'سقط'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          {summary.isMultiplayer ? (
            isRoomHost && onReturnToLobby ? (
              <button
                type="button"
                onClick={onReturnToLobby}
                className="flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b] font-bold rounded-md transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>العودة إلى لوبي الغرفة</span>
              </button>
            ) : (
              <div className="text-center text-xs text-[#cfc5a5] py-1">
                بانتظار المضيف لإعادة فتح اللوبي أو مغادرة الغرفة...
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={onPlayAgain}
              className={`flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] font-bold rounded-md transition-colors cursor-pointer ${
                isVictory
                  ? 'bg-[#43d984] hover:bg-[#5ce897] text-[#0c1a12]'
                  : 'bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b]'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVictory ? 'العب مجدداً' : 'إعادة المستوى'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] bg-[#211d13] hover:bg-[#2c271a] border border-[#e6c34c]/25 text-[#ebe5ce] font-medium rounded-md transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#d6b756]" />
            <span>{summary.isMultiplayer ? 'مغادرة الغرفة للقائمة الرئيسية' : 'القائمة الرئيسية'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
