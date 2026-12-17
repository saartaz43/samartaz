import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Triangle,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getMissingImageFallbackUrl } from '../game/monsters/FaceTextureFactory';
import { LevelPuzzleData, PuzzleSymbolId } from '../game/types';

export interface PuzzleSubmitAnswer {
  sequence?: string[];
  matches?: Record<string, PuzzleSymbolId>;
  tallies?: Record<string, number>;
  cipher?: Record<string, string>;
  oddOneUrl?: string;
}

interface PuzzleModalProps {
  puzzle: LevelPuzzleData;
  puzzlesSolved: number;
  totalPuzzles: number;
  onSubmit: (puzzleIndex: number, answer: PuzzleSubmitAnswer) => boolean;
  onClickSound: () => void;
  onClose: () => void;
}

const SYMBOLS: { id: PuzzleSymbolId; labelAr: string }[] = [
  { id: 'triangle', labelAr: 'مثلث' },
  { id: 'eye', labelAr: 'عين' },
  { id: 'crescent', labelAr: 'هلال' },
  { id: 'key', labelAr: 'مفتاح' },
];

const AR_NUMS = ['١', '٢', '٣', '٤'];
const CIPHER_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function SymbolIcon({ id, className }: { id: PuzzleSymbolId; className?: string }) {
  if (id === 'triangle') return <Triangle className={className} />;
  if (id === 'eye') return <Eye className={className} />;
  if (id === 'crescent') return <Moon className={className} />;
  return <KeyRound className={className} />;
}

export function PuzzleModal({
  puzzle,
  puzzlesSolved,
  totalPuzzles,
  onSubmit,
  onClickSound,
  onClose,
}: PuzzleModalProps) {
  const [sequence, setSequence] = useState<string[]>([]);
  const [matches, setMatches] = useState<Record<string, PuzzleSymbolId>>({});
  const [tallies, setTallies] = useState<Record<string, number>>({});
  const [cipher, setCipher] = useState<Record<string, string>>({});
  const [oddOneUrl, setOddOneUrl] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [solvedLocal, setSolvedLocal] = useState(puzzle.solved);

  useEffect(() => {
    setSequence([]);
    setMatches({});
    setTallies({});
    setCipher({});
    setOddOneUrl('');
    setFeedback(
      puzzle.solved ? { ok: true, msg: 'تم حل هذا اللغز بنجاح مسبقاً.' } : null
    );
    setSolvedLocal(puzzle.solved);
  }, [puzzle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleToggleSequenceImg = (url: string) => {
    if (solvedLocal) return;
    onClickSound();
    setFeedback(null);
    setSequence((prev) => {
      if (prev.includes(url)) {
        return prev.filter((u) => u !== url);
      }
      if (prev.length >= 3) {
        return [...prev.slice(0, 2), url];
      }
      return [...prev, url];
    });
  };

  const handleSelectMatch = (imageUrl: string, sym: PuzzleSymbolId) => {
    if (solvedLocal) return;
    onClickSound();
    setFeedback(null);
    setMatches((prev) => ({ ...prev, [imageUrl]: sym }));
  };

  const handleSelectTally = (imageUrl: string, count: number) => {
    if (solvedLocal) return;
    onClickSound();
    setFeedback(null);
    setTallies((prev) => ({ ...prev, [imageUrl]: count }));
  };

  const handleSelectCipherDigit = (imageUrl: string, digit: string) => {
    if (solvedLocal) return;
    onClickSound();
    setFeedback(null);
    setCipher((prev) => ({ ...prev, [imageUrl]: digit }));
  };

  const handleSelectOddOne = (imageUrl: string) => {
    if (solvedLocal) return;
    onClickSound();
    setFeedback(null);
    setOddOneUrl(imageUrl);
  };

  const handleResetInputs = () => {
    onClickSound();
    setSequence([]);
    setMatches({});
    setTallies({});
    setCipher({});
    setOddOneUrl('');
    setFeedback(null);
  };

  const handleSubmit = () => {
    if (solvedLocal) {
      onClose();
      return;
    }

    if (puzzle.kind === 'sequence' && sequence.length < 3) {
      setFeedback({ ok: false, msg: 'يرجى اختيار ٣ صور بالترتيب الصحيح أولاً.' });
      return;
    }
    if (
      puzzle.kind === 'match' &&
      puzzle.matchTargets.some((t) => !matches[t.imageUrl])
    ) {
      setFeedback({ ok: false, msg: 'يرجى تحديد رمز لكل صورة قبل التأكيد.' });
      return;
    }
    if (
      puzzle.kind === 'tally' &&
      puzzle.tallyTargets.some((t) => typeof tallies[t.imageUrl] !== 'number')
    ) {
      setFeedback({ ok: false, msg: 'يرجى اختيار عدد الإشارات لكل صورة.' });
      return;
    }
    if (
      puzzle.kind === 'cipher' &&
      (puzzle.cipherTargets ?? []).some((t) => typeof cipher[t.imageUrl] !== 'string')
    ) {
      setFeedback({ ok: false, msg: 'يرجى اختيار الرقم السري لكل صورة قبل التأكيد.' });
      return;
    }
    if (puzzle.kind === 'oddOne' && !oddOneUrl) {
      setFeedback({ ok: false, msg: 'يرجى تحديد الصورة الشاذة والمخالفة أولاً.' });
      return;
    }

    const ok = onSubmit(puzzle.index, { sequence, matches, tallies, cipher, oddOneUrl });
    if (ok) {
      setSolvedLocal(true);
      setFeedback({
        ok: true,
        msg:
          puzzlesSolved + 1 >= totalPuzzles
            ? 'إجابة صحيحة! تم فتح مخرج النجاة الأخضر.'
            : 'إجابة صحيحة! تم تسجيل حل هذا اللغز.',
      });
    } else {
      setFeedback({
        ok: false,
        msg: 'الحل غير مطابق لأدلة الجدران القريبة. راجع اللوحات المعلقة وحاول مجدداً.',
      });
    }
  };

  const discoveredCount = puzzle.clues.filter((c) => c.discovered).length;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090805]/88 p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#15130c] border border-[#e6c34c]/35 rounded-lg flex flex-col overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.72)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#e6c34c]/20">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2 text-xs text-[#c9be9a]">
              <span>محطة اللغز</span>
              <span aria-hidden="true">·</span>
              <span>
                الألغاز المحلولة:{' '}
                <span className="font-mono-tabular text-[#e6c34c] font-bold" dir="ltr">
                  {solvedLocal && !puzzle.solved ? puzzlesSolved + 1 : puzzlesSolved} / {totalPuzzles}
                </span>
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#f7f0d4]">
              {puzzle.titleAr}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق اللغز"
            className="p-2 text-[#c4ba99] hover:text-[#fff5cc] rounded-md hover:bg-[#242015] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scroll flex-1 flex flex-col gap-5">
          {/* Instructions */}
          <div className="bg-[#1b180f] border border-[#e6c34c]/20 rounded-md p-4 flex flex-col gap-1.5">
            <p className="text-sm text-[#f3ebd1] leading-relaxed font-medium">
              {puzzle.instructionAr}
            </p>
            <p className="text-xs text-[#b5aa86]">{puzzle.hintAr}</p>
          </div>

          {/* Wall Clues Discovery Status */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#e6c34c]">
                الأدلة المكتشفة على الجدران القريبة
              </span>
              <span className="font-mono-tabular text-[#c4ba99]" dir="ltr">
                {discoveredCount} / {puzzle.clues.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {puzzle.clues.map((clue, idx) => {
                const visible = Boolean(clue.discovered) || solvedLocal;
                return (
                  <div
                    key={clue.id}
                    className={`rounded-md border p-2.5 flex items-center gap-3 ${
                      visible
                        ? 'bg-[#1c1910] border-[#e6c34c]/35'
                        : 'bg-[#100e09] border-[#e6c34c]/12'
                    }`}
                  >
                    {visible ? (
                      <>
                        <img
                          src={clue.imageUrl}
                          alt={clue.titleAr}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied) {
                              img.dataset.fallbackApplied = '1';
                              img.src = getMissingImageFallbackUrl();
                            }
                          }}
                          className="w-14 h-12 rounded object-contain bg-[#0c0a07] border border-[#e6c34c]/20 shrink-0"
                        />
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-xs font-semibold text-[#f7f0d4] truncate">
                            {clue.titleAr}
                          </span>
                          <div
                            className={`flex items-center gap-1.5 text-xs font-bold ${
                              clue.isAnomaly
                                ? 'text-[#fca5a5]'
                                : clue.isAnomaly === false
                                ? 'text-[#86efac]'
                                : 'text-[#fde68a]'
                            }`}
                          >
                            {clue.symbolId && (
                              <SymbolIcon id={clue.symbolId} className="w-3.5 h-3.5 text-[#38bdf8]" />
                            )}
                            {clue.isAnomaly === true && (
                              <AlertTriangle className="w-3.5 h-3.5 text-[#f87171] shrink-0" />
                            )}
                            {clue.isAnomaly === false && (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
                            )}
                            <span>{clue.badgeText}</span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2.5 text-xs text-[#8f8566] py-1">
                        <Lock className="w-4 h-4 shrink-0 text-[#8f8566]" />
                        <span>دليل {AR_NUMS[idx]} غير مكتشف بعد — تفقد الجدران المجاورة</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Puzzle Mechanic */}
          {puzzle.kind === 'sequence' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold text-[#cfc5a5]">
                  الترتيب المختار (اضغط على أي خانة لإزالتها):
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[0, 1, 2].map((slotIdx) => {
                    const url = sequence[slotIdx];
                    const item = puzzle.optionsImages.find((o) => o.imageUrl === url);
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        disabled={!url || solvedLocal}
                        onClick={() => {
                          if (!url || solvedLocal) return;
                          onClickSound();
                          setSequence((prev) => prev.filter((_, i) => i !== slotIdx));
                        }}
                        className={`h-28 rounded-md border flex flex-col items-center justify-center gap-1.5 p-2 transition-colors ${
                          url
                            ? 'bg-[#201c11] border-[#f59e0b]/65 cursor-pointer hover:bg-[#2a2416]'
                            : 'bg-[#100e09] border-dashed border-[#e6c34c]/25 cursor-default'
                        }`}
                      >
                        <span className="text-[11px] font-bold text-[#f59e0b]">
                          الخطوة {AR_NUMS[slotIdx]}
                        </span>
                        {item ? (
                          <>
                            <img
                              src={item.imageUrl}
                              alt={item.titleAr}
                              referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied) {
                              img.dataset.fallbackApplied = '1';
                              img.src = getMissingImageFallbackUrl();
                            }
                          }}
                              className="h-14 w-full object-contain rounded-sm"
                            />
                            <span className="text-[11px] text-[#f7f0d4] truncate max-w-full">
                              {item.titleAr}
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-[#7c7356]">اختر صورة</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold text-[#cfc5a5]">الصور المتاحة:</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {puzzle.optionsImages.map((opt) => {
                    const orderIdx = sequence.indexOf(opt.imageUrl);
                    const picked = orderIdx !== -1;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={solvedLocal}
                        onClick={() => handleToggleSequenceImg(opt.imageUrl)}
                        className={`p-2.5 rounded-md border flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                          picked
                            ? 'bg-[#282111] border-[#f59e0b] text-[#fff3d1]'
                            : 'bg-[#19160e] border-[#e6c34c]/22 hover:border-[#e6c34c]/55 text-[#dfd6b8]'
                        }`}
                      >
                        <div className="relative w-full h-24 bg-[#0c0a07] rounded flex items-center justify-center overflow-hidden">
                          <img
                            src={opt.imageUrl}
                            alt={opt.titleAr}
                            referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied) {
                              img.dataset.fallbackApplied = '1';
                              img.src = getMissingImageFallbackUrl();
                            }
                          }}
                            className="w-full h-full object-contain"
                          />
                          {picked && (
                            <span className="absolute top-1.5 right-1.5 px-2 py-0.5 text-xs font-bold bg-[#f59e0b] text-[#14120b] rounded">
                              {AR_NUMS[orderIdx]}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-medium truncate w-full text-center">
                          {opt.titleAr}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {puzzle.kind === 'match' && (
            <div className="flex flex-col gap-3">
              {puzzle.matchTargets.map((target) => {
                const chosen = matches[target.imageUrl];
                return (
                  <div
                    key={target.imageUrl}
                    className="p-3 rounded-md bg-[#1a170f] border border-[#e6c34c]/22 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={target.imageUrl}
                        alt={target.titleAr}
                        referrerPolicy="no-referrer"
                        className="w-20 h-16 rounded object-contain bg-[#0c0a07] border border-[#e6c34c]/20 shrink-0"
                      />
                      <span className="text-sm font-semibold text-[#f7f0d4]">
                        {target.titleAr}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {SYMBOLS.map((sym) => {
                        const active = chosen === sym.id;
                        return (
                          <button
                            key={sym.id}
                            type="button"
                            disabled={solvedLocal}
                            onClick={() => handleSelectMatch(target.imageUrl, sym.id)}
                            className={`px-3 py-2 rounded border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#38bdf8] text-[#09151d] border-[#38bdf8]'
                                : 'bg-[#12100b] text-[#d6ccb0] border-[#e6c34c]/22 hover:border-[#38bdf8]/60'
                            }`}
                          >
                            <SymbolIcon id={sym.id} className="w-3.5 h-3.5" />
                            <span>{sym.labelAr}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {puzzle.kind === 'tally' && (
            <div className="flex flex-col gap-3">
              {puzzle.tallyTargets.map((target) => {
                const chosen = tallies[target.imageUrl];
                return (
                  <div
                    key={target.imageUrl}
                    className="p-3 rounded-md bg-[#1a170f] border border-[#e6c34c]/22 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={target.imageUrl}
                        alt={target.titleAr}
                        referrerPolicy="no-referrer"
                        className="w-20 h-16 rounded object-contain bg-[#0c0a07] border border-[#e6c34c]/20 shrink-0"
                      />
                      <span className="text-sm font-semibold text-[#f7f0d4]">
                        {target.titleAr}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {[1, 2, 3, 4].map((num) => {
                        const active = chosen === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            disabled={solvedLocal}
                            onClick={() => handleSelectTally(target.imageUrl, num)}
                            className={`px-3.5 py-2 rounded border text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#a855f7] text-[#ffffff] border-[#c084fc]'
                                : 'bg-[#12100b] text-[#d6ccb0] border-[#e6c34c]/22 hover:border-[#a855f7]/60'
                            }`}
                          >
                            <span>{AR_NUMS[num - 1]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {puzzle.kind === 'cipher' && (
            <div className="flex flex-col gap-3">
              {(puzzle.cipherTargets ?? []).map((target, idx) => {
                const chosen = cipher[target.imageUrl];
                return (
                  <div
                    key={target.imageUrl}
                    className="p-3 rounded-md bg-[#1a170f] border border-[#e6c34c]/22 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={target.imageUrl}
                        alt={target.titleAr}
                        referrerPolicy="no-referrer"
                        className="w-20 h-16 rounded object-contain bg-[#0c0a07] border border-[#e6c34c]/20 shrink-0"
                      />
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[11px] text-[#38bdf8] font-bold">
                          الخانة {AR_NUMS[idx]}
                        </span>
                        <span className="text-sm font-semibold text-[#f7f0d4]">
                          {target.titleAr}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5" dir="ltr">
                      {CIPHER_DIGITS.map((digit) => {
                        const active = chosen === digit;
                        return (
                          <button
                            key={digit}
                            type="button"
                            disabled={solvedLocal}
                            onClick={() => handleSelectCipherDigit(target.imageUrl, digit)}
                            className={`w-10 h-9 rounded border font-mono-tabular text-sm font-bold flex items-center justify-center transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#38bdf8] text-[#09151d] border-[#7dd3fc]'
                                : 'bg-[#12100b] text-[#d6ccb0] border-[#e6c34c]/22 hover:border-[#38bdf8]/60'
                            }`}
                          >
                            {digit}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {puzzle.kind === 'oddOne' && (
            <div className="flex flex-col gap-3">
              <div className="text-xs font-semibold text-[#cfc5a5]">
                اختر اللوحة التي تم رصد شذوذ فيها على جدران هذا الجناح:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(puzzle.oddOneTargets ?? []).map((target) => {
                  const selected = oddOneUrl === target.imageUrl;
                  return (
                    <button
                      key={target.imageUrl}
                      type="button"
                      disabled={solvedLocal}
                      onClick={() => handleSelectOddOne(target.imageUrl)}
                      className={`p-3 rounded-md border flex flex-col items-center gap-2.5 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#2a1314] border-[#ef4444] text-[#fee2e2]'
                          : 'bg-[#19160e] border-[#e6c34c]/22 hover:border-[#ef4444]/60 text-[#dfd6b8]'
                      }`}
                    >
                      <div className="relative w-full h-28 bg-[#0c0a07] rounded flex items-center justify-center overflow-hidden">
                        <img
                          src={target.imageUrl}
                          alt={target.titleAr}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied) {
                              img.dataset.fallbackApplied = '1';
                              img.src = getMissingImageFallbackUrl();
                            }
                          }}
                          className="w-full h-full object-contain"
                        />
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 px-2 py-0.5 text-[11px] font-bold bg-[#ef4444] text-white rounded flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            محددة
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-center">{target.titleAr}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Feedback */}
          {feedback && (
            <div
              className={`px-4 py-3 rounded-md border text-sm font-semibold flex items-center gap-2 ${
                feedback.ok
                  ? 'bg-[#0e2919] border-[#22c55e]/55 text-[#86efac]'
                  : 'bg-[#2b100e] border-[#ef4444]/55 text-[#fca5a5]'
              }`}
            >
              {feedback.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{feedback.msg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#e6c34c]/18 flex flex-wrap items-center justify-between gap-3">
          {!solvedLocal ? (
            <button
              type="button"
              onClick={handleResetInputs}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#cfc5a5] hover:text-[#fff5cc] bg-[#1f1c12] hover:bg-[#2a2518] border border-[#e6c34c]/20 rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>مسح الاختيارات</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#86efac]">
              <CheckCircle2 className="w-4 h-4" />
              <span>هذا اللغز محلول</span>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 min-h-[40px] bg-[#211d13] hover:bg-[#2c271a] border border-[#e6c34c]/25 text-[#ebe5ce] text-sm font-medium rounded-md transition-colors cursor-pointer"
            >
              متابعة اللعب
            </button>

            {!solvedLocal && (
              <button
                type="button"
                onClick={handleSubmit}
                className="px-6 py-2.5 min-h-[40px] bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b] font-bold text-sm rounded-md transition-colors cursor-pointer"
              >
                تأكيد الحل
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

