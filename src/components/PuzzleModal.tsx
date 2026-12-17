import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Eye,
  KeyRound,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Shapes,
  Sparkles,
  Triangle,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getMissingImageFallbackUrl } from '../game/monsters/FaceTextureFactory';
import type { PuzzleSubmitAnswer } from '../game/net/protocol';
import { LevelPuzzleData, PuzzleSymbolId } from '../game/types';

export type { PuzzleSubmitAnswer } from '../game/net/protocol';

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

const AR_NUMS = ['١', '٢', '٣', '٤', '٥'];
const CIPHER_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function SymbolIcon({ id, className }: { id: PuzzleSymbolId; className?: string }) {
  if (id === 'triangle') return <Triangle className={className} />;
  if (id === 'eye') return <Eye className={className} />;
  if (id === 'crescent') return <Moon className={className} />;
  return <KeyRound className={className} />;
}

function AnalogClockFace({ timeStr, label }: { timeStr: string; label?: string }) {
  const [hhRaw, mmRaw] = timeStr.split(':').map((v) => Number(v) || 0);
  const hourAngle = ((hhRaw % 12) + mmRaw / 60) * 30;
  const minAngle = (mmRaw % 60) * 6;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg viewBox="0 0 80 80" className="w-16 h-16">
        <circle cx="40" cy="40" r="36" fill="#0d0b07" stroke="#e6c34c" strokeWidth="2.2" />
        {[0, 3, 6, 9].map((mark) => {
          const rad = (mark * 30 * Math.PI) / 180;
          return (
            <line
              key={mark}
              x1={40 + Math.sin(rad) * 28}
              y1={40 - Math.cos(rad) * 28}
              x2={40 + Math.sin(rad) * 33}
              y2={40 - Math.cos(rad) * 33}
              stroke="#e6c34c"
              strokeWidth="2"
            />
          );
        })}
        <line
          x1="40"
          y1="40"
          x2={40 + Math.sin((hourAngle * Math.PI) / 180) * 18}
          y2={40 - Math.cos((hourAngle * Math.PI) / 180) * 18}
          stroke="#fde68a"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1="40"
          y1="40"
          x2={40 + Math.sin((minAngle * Math.PI) / 180) * 26}
          y2={40 - Math.cos((minAngle * Math.PI) / 180) * 26}
          stroke="#38bdf8"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="40" cy="40" r="2.8" fill="#f59e0b" />
      </svg>
      <span className="font-mono-tabular text-xs font-bold text-[#fde68a]" dir="ltr">
        {timeStr}
      </span>
      {label && <span className="text-[11px] text-[#b8ae8e]">{label}</span>}
    </div>
  );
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
  const [cipher, setCipher] = useState<Record<string, string>>({});
  const [clockAnswer, setClockAnswer] = useState<string>('');
  const [numberAnswer, setNumberAnswer] = useState<number | null>(null);
  const [colorSequence, setColorSequence] = useState<string[]>([]);
  const [patternAnswer, setPatternAnswer] = useState<string>('');
  const [logicOptionId, setLogicOptionId] = useState<string>('');
  const [objectOrder, setObjectOrder] = useState<string[]>([]);
  const [memoryRevealing, setMemoryRevealing] = useState<boolean>(false);
  const [memoryRevealStep, setMemoryRevealStep] = useState<number>(0);

  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [solvedLocal, setSolvedLocal] = useState(puzzle.solved);

  useEffect(() => {
    setSequence([]);
    setMatches({});
    setCipher({});
    setClockAnswer('');
    setNumberAnswer(null);
    setColorSequence([]);
    setPatternAnswer('');
    setLogicOptionId('');
    setObjectOrder(puzzle.objectArrTargets ? puzzle.objectArrTargets.items.map((i) => i.id) : []);
    setFeedback(
      puzzle.solved ? { ok: true, msg: 'تم حل هذا اللغز بنجاح مسبقاً.' } : null
    );
    setSolvedLocal(puzzle.solved);
    if (puzzle.kind === 'memory' && !puzzle.solved) {
      setMemoryRevealing(true);
      setMemoryRevealStep(0);
    } else {
      setMemoryRevealing(false);
    }
  }, [puzzle]);

  // Memory puzzle reveal sequence timer
  useEffect(() => {
    if (!memoryRevealing || puzzle.kind !== 'memory' || !puzzle.memoryTargets) return;
    const totalLen = puzzle.memoryTargets.sequenceUrls.length;
    const interval = window.setInterval(() => {
      setMemoryRevealStep((prev) => {
        if (prev + 1 >= totalLen) {
          window.clearInterval(interval);
          window.setTimeout(() => setMemoryRevealing(false), 650);
          return prev;
        }
        return prev + 1;
      });
    }, 780);
    return () => window.clearInterval(interval);
  }, [memoryRevealing, puzzle]);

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

  const targetSeqLen =
    puzzle.kind === 'memory'
      ? puzzle.memoryTargets?.sequenceUrls.length ?? 3
      : puzzle.correctSequenceUrls.length || 3;

  const handleToggleSequenceImg = (url: string) => {
    if (solvedLocal || memoryRevealing) return;
    onClickSound();
    setFeedback(null);
    setSequence((prev) => {
      if (prev.includes(url)) {
        return prev.filter((u) => u !== url);
      }
      if (prev.length >= targetSeqLen) {
        return [...prev.slice(0, targetSeqLen - 1), url];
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

  const handleSelectCipherDigit = (imageUrl: string, digit: string) => {
    if (solvedLocal) return;
    onClickSound();
    setFeedback(null);
    setCipher((prev) => ({ ...prev, [imageUrl]: digit }));
  };

  const handleAddColor = (colorId: string) => {
    if (solvedLocal) return;
    const needed = puzzle.colorSeqTargets?.correctColors.length ?? 3;
    if (colorSequence.length >= needed) return;
    onClickSound();
    setFeedback(null);
    setColorSequence((prev) => [...prev, colorId]);
  };

  const handleMoveObject = (idx: number, dir: -1 | 1) => {
    if (solvedLocal) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= objectOrder.length) return;
    onClickSound();
    setFeedback(null);
    setObjectOrder((prev) => {
      const next = [...prev];
      const tmp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = tmp;
      return next;
    });
  };

  const handleResetInputs = () => {
    onClickSound();
    setSequence([]);
    setMatches({});
    setCipher({});
    setClockAnswer('');
    setNumberAnswer(null);
    setColorSequence([]);
    setPatternAnswer('');
    setLogicOptionId('');
    setObjectOrder(puzzle.objectArrTargets ? puzzle.objectArrTargets.items.map((i) => i.id) : []);
    setFeedback(null);
  };

  const handleSubmit = () => {
    if (solvedLocal) {
      onClose();
      return;
    }

    if (puzzle.kind === 'sequence' && sequence.length < targetSeqLen) {
      setFeedback({ ok: false, msg: `يرجى اختيار ${targetSeqLen} صور بالترتيب الصحيح أولاً.` });
      return;
    }
    if (puzzle.kind === 'clock' && !clockAnswer) {
      setFeedback({ ok: false, msg: 'يرجى اختيار التوقيت الرابع الصحيح.' });
      return;
    }
    if (puzzle.kind === 'number_sequence' && numberAnswer === null) {
      setFeedback({ ok: false, msg: 'يرجى اختيار الرقم المفقود في المتتالية.' });
      return;
    }
    if (puzzle.kind === 'match' && puzzle.matchTargets.some((t) => !matches[t.imageUrl])) {
      setFeedback({ ok: false, msg: 'يرجى تحديد رمز لكل صورة قبل التأكيد.' });
      return;
    }
    if (puzzle.kind === 'memory' && sequence.length < targetSeqLen) {
      setFeedback({ ok: false, msg: `يرجى إعادة ترتيب ${targetSeqLen} صور كما ظهرت في الوميض.` });
      return;
    }
    if (
      puzzle.kind === 'color_sequence' &&
      colorSequence.length < (puzzle.colorSeqTargets?.correctColors.length ?? 3)
    ) {
      setFeedback({ ok: false, msg: 'يرجى إكمال تسلسل الألوان المطلوب قبل التأكيد.' });
      return;
    }
    if (puzzle.kind === 'pattern' && !patternAnswer) {
      setFeedback({ ok: false, msg: 'يرجى اختيار الرمز المكمل للمصفوفة.' });
      return;
    }
    if (puzzle.kind === 'logic' && !logicOptionId) {
      setFeedback({ ok: false, msg: 'يرجى اختيار الاستنتاج المنطقي الصحيح.' });
      return;
    }
    if (
      puzzle.kind === 'cipher' &&
      (puzzle.cipherTargets ?? []).some((t) => typeof cipher[t.imageUrl] !== 'string')
    ) {
      setFeedback({ ok: false, msg: 'يرجى اختيار الرقم السري لكل صورة قبل التأكيد.' });
      return;
    }

    const payload: PuzzleSubmitAnswer = {
      sequence,
      matches,
      cipher,
      clockAnswer,
      numberAnswer: numberAnswer ?? undefined,
      colorSequence,
      patternAnswer,
      logicOptionId,
      objectOrder,
    };

    const ok = onSubmit(puzzle.index, payload);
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
        msg: 'الحل غير مطابق للأدلة أو القاعدة المطلوبة. راجع اللوحات القريبة وحاول مجدداً.',
      });
    }
  };

  const discoveredCount = puzzle.clues.filter((c) => c.discovered).length;
  const colorPalette = puzzle.colorSeqTargets?.palette ?? [];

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
                const colDef = clue.colorId
                  ? colorPalette.find((c) => c.id === clue.colorId)
                  : undefined;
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
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#fde68a]">
                            {clue.symbolId && (
                              <SymbolIcon id={clue.symbolId} className="w-3.5 h-3.5 text-[#38bdf8]" />
                            )}
                            {colDef && (
                              <span
                                className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                                style={{ backgroundColor: colDef.hex }}
                              />
                            )}
                            <span className="truncate">{clue.badgeText}</span>
                          </div>
                          {clue.logicStatementAr && (
                            <span className="text-[11px] text-[#cfc5a5] leading-snug">
                              {clue.logicStatementAr}
                            </span>
                          )}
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

          {/* 1. SEQUENCE PUZZLE */}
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

          {/* 2. CLOCK PUZZLE */}
          {puzzle.kind === 'clock' && puzzle.clockTargets && (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-md bg-[#19160e] border border-[#e6c34c]/25 flex flex-wrap items-center justify-around gap-4">
                {puzzle.clockTargets.clueTimes.map((t, idx) => (
                  <AnalogClockFace key={t + idx} timeStr={t} label={`الساعة ${AR_NUMS[idx]}`} />
                ))}
                <div className="flex flex-col items-center gap-1">
                  <div className="w-16 h-16 rounded-full border-2 border-dashed border-[#38bdf8]/65 bg-[#0c1620] flex items-center justify-center">
                    <Clock className="w-6 h-6 text-[#38bdf8]" />
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-[#7dd3fc]">
                    {clockAnswer || '??:??'}
                  </span>
                  <span className="text-[11px] text-[#7dd3fc]">الساعة ٤</span>
                </div>
              </div>

              <div className="text-xs font-semibold text-[#f3ebd1]">
                {puzzle.clockTargets.questionAr}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" dir="ltr">
                {puzzle.clockTargets.options.map((opt) => {
                  const active = clockAnswer === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={solvedLocal}
                      onClick={() => {
                        onClickSound();
                        setFeedback(null);
                        setClockAnswer(opt);
                      }}
                      className={`py-3 rounded-md border font-mono-tabular text-base font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#38bdf8] text-[#09151d] border-[#7dd3fc]'
                          : 'bg-[#12100b] text-[#f7f0d4] border-[#e6c34c]/25 hover:border-[#38bdf8]/65'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. NUMBER SEQUENCE PUZZLE */}
          {puzzle.kind === 'number_sequence' && puzzle.numberSeqTargets && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-center gap-2.5 p-4 rounded-md bg-[#19160e] border border-[#e6c34c]/25" dir="ltr">
                {puzzle.numberSeqTargets.sequenceDisplay.map((val, idx) => (
                  <div
                    key={idx}
                    className={`w-14 h-14 rounded-md border flex items-center justify-center font-mono-tabular text-xl font-bold ${
                      val === null
                        ? 'bg-[#0e202c] border-dashed border-[#38bdf8] text-[#7dd3fc]'
                        : 'bg-[#12100b] border-[#e6c34c]/30 text-[#fde68a]'
                    }`}
                  >
                    {val === null ? (numberAnswer !== null ? numberAnswer : '?') : val}
                  </div>
                ))}
              </div>

              <div className="text-xs font-semibold text-[#f3ebd1]">
                {puzzle.numberSeqTargets.questionAr}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" dir="ltr">
                {puzzle.numberSeqTargets.options.map((opt) => {
                  const active = numberAnswer === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={solvedLocal}
                      onClick={() => {
                        onClickSound();
                        setFeedback(null);
                        setNumberAnswer(opt);
                      }}
                      className={`py-3 rounded-md border font-mono-tabular text-lg font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#e6c34c] text-[#14120b] border-[#f7f0d4]'
                          : 'bg-[#12100b] text-[#f7f0d4] border-[#e6c34c]/25 hover:border-[#e6c34c]/65'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. MATCH PUZZLE */}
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
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallbackApplied) {
                            img.dataset.fallbackApplied = '1';
                            img.src = getMissingImageFallbackUrl();
                          }
                        }}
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

          {/* 5. MEMORY PUZZLE */}
          {puzzle.kind === 'memory' && puzzle.memoryTargets && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#d8b4fe]">
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {memoryRevealing
                      ? 'احفظ هذا التسلسل المضيء قبل اختفائه...'
                      : 'اختر الصور الآن بنفس ترتيب الوميض:'}
                  </span>
                </div>
                {!solvedLocal && !memoryRevealing && (
                  <button
                    type="button"
                    onClick={() => {
                      onClickSound();
                      setSequence([]);
                      setMemoryRevealStep(0);
                      setMemoryRevealing(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#241b31] hover:bg-[#312442] border border-[#c084fc]/45 text-xs font-semibold text-[#e9d5ff] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>إعادة العرض</span>
                  </button>
                )}
              </div>

              {memoryRevealing ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {puzzle.memoryTargets.sequenceUrls.map((url, idx) => {
                    const lit = idx <= memoryRevealStep;
                    const item = puzzle.memoryTargets!.optionsImages.find((o) => o.imageUrl === url);
                    return (
                      <div
                        key={url + idx}
                        className={`h-32 rounded-md border flex flex-col items-center justify-center p-2 transition-all ${
                          idx === memoryRevealStep
                            ? 'bg-[#2a1f3d] border-[#c084fc] shadow-[0_0_20px_rgba(192,132,252,0.45)]'
                            : lit
                            ? 'bg-[#1a1524] border-[#c084fc]/45'
                            : 'bg-[#0e0c12] border-[#c084fc]/15 opacity-35'
                        }`}
                      >
                        <span className="text-[11px] font-bold text-[#d8b4fe] mb-1">
                          الومضة {AR_NUMS[idx]}
                        </span>
                        {lit && item && (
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
                            className="h-20 w-full object-contain rounded-sm"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {Array.from({ length: targetSeqLen }).map((_, slotIdx) => {
                      const url = sequence[slotIdx];
                      const item = puzzle.memoryTargets!.optionsImages.find(
                        (o) => o.imageUrl === url
                      );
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
                          className={`h-28 rounded-md border flex flex-col items-center justify-center gap-1 p-2 ${
                            url
                              ? 'bg-[#231b30] border-[#c084fc]/70 cursor-pointer'
                              : 'bg-[#100e14] border-dashed border-[#c084fc]/25'
                          }`}
                        >
                          <span className="text-[11px] font-bold text-[#d8b4fe]">
                            {AR_NUMS[slotIdx]}
                          </span>
                          {item ? (
                            <img
                              src={item.imageUrl}
                              alt={item.titleAr}
                              className="h-16 w-full object-contain rounded-sm"
                            />
                          ) : (
                            <span className="text-xs text-[#7c738f]">اختر</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {puzzle.memoryTargets.optionsImages.map((opt) => {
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
                              ? 'bg-[#281f38] border-[#c084fc] text-[#f3e8ff]'
                              : 'bg-[#19160e] border-[#e6c34c]/22 hover:border-[#c084fc]/60 text-[#dfd6b8]'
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
                              <span className="absolute top-1.5 right-1.5 px-2 py-0.5 text-xs font-bold bg-[#c084fc] text-[#140e1c] rounded">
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
                </>
              )}
            </div>
          )}

          {/* 6. COLOR SEQUENCE PUZZLE */}
          {puzzle.kind === 'color_sequence' && puzzle.colorSeqTargets && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#cfc5a5]">
                <Palette className="w-4 h-4 text-[#e6c34c]" />
                <span>تسلسل الألوان المختار (اضغط على الخانة لحذفها):</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {Array.from({ length: puzzle.colorSeqTargets.correctColors.length }).map(
                  (_, slotIdx) => {
                    const colId = colorSequence[slotIdx];
                    const def = colorPalette.find((c) => c.id === colId);
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        disabled={!def || solvedLocal}
                        onClick={() => {
                          if (!def || solvedLocal) return;
                          onClickSound();
                          setColorSequence((prev) => prev.filter((_, i) => i !== slotIdx));
                        }}
                        className={`w-20 h-20 rounded-md border flex flex-col items-center justify-center gap-1.5 ${
                          def
                            ? 'bg-[#1f1c12] border-[#e6c34c]/65 cursor-pointer'
                            : 'bg-[#100e09] border-dashed border-[#e6c34c]/25'
                        }`}
                      >
                        <span className="text-[11px] font-bold text-[#c9be9a]">
                          {AR_NUMS[slotIdx]}
                        </span>
                        {def ? (
                          <>
                            <span
                              className="w-7 h-7 rounded-full border border-white/40"
                              style={{ backgroundColor: def.hex }}
                            />
                            <span className="text-[11px] text-[#f7f0d4]">{def.labelAr}</span>
                          </>
                        ) : (
                          <span className="text-xs text-[#7c7356]">—</span>
                        )}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {colorPalette.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    disabled={solvedLocal}
                    onClick={() => handleAddColor(col.id)}
                    className="p-3 rounded-md bg-[#18150e] hover:bg-[#231e14] border border-[#e6c34c]/25 flex items-center justify-center gap-2 text-xs font-bold text-[#f7f0d4] cursor-pointer transition-colors"
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/50 shrink-0"
                      style={{ backgroundColor: col.hex }}
                    />
                    <span>{col.labelAr}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 7. PATTERN PUZZLE */}
          {puzzle.kind === 'pattern' && puzzle.patternTargets && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col items-center gap-2 p-4 rounded-md bg-[#19160e] border border-[#e6c34c]/25">
                <div className="grid grid-cols-3 gap-2.5" dir="ltr">
                  {puzzle.patternTargets.rows.flat().map((cell, idx) => (
                    <div
                      key={idx}
                      className={`w-16 h-16 rounded-md border flex items-center justify-center text-2xl font-bold ${
                        cell === '?'
                          ? 'bg-[#0e202c] border-dashed border-[#38bdf8] text-[#7dd3fc]'
                          : 'bg-[#12100b] border-[#e6c34c]/28 text-[#fde68a]'
                      }`}
                    >
                      {cell === '?' ? patternAnswer || '?' : cell}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold text-[#f3ebd1]">
                <Shapes className="w-4 h-4 text-[#e6c34c]" />
                <span>{puzzle.patternTargets.questionAr}</span>
              </div>

              <div className="grid grid-cols-4 gap-2.5" dir="ltr">
                {puzzle.patternTargets.options.map((opt) => {
                  const active = patternAnswer === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={solvedLocal}
                      onClick={() => {
                        onClickSound();
                        setFeedback(null);
                        setPatternAnswer(opt);
                      }}
                      className={`py-3 rounded-md border text-2xl font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#38bdf8] text-[#09151d] border-[#7dd3fc]'
                          : 'bg-[#12100b] text-[#fde68a] border-[#e6c34c]/25 hover:border-[#38bdf8]/65'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. LOGIC PUZZLE */}
          {puzzle.kind === 'logic' && puzzle.logicTargets && (
            <div className="flex flex-col gap-4">
              <div className="bg-[#18150e] border border-[#e6c34c]/22 rounded-md p-4 flex flex-col gap-2">
                {puzzle.logicTargets.statementsAr.map((st, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-sm text-[#f3ebd1]">
                    <span className="font-bold text-[#e6c34c] shrink-0">{AR_NUMS[idx]}.</span>
                    <span>{st}</span>
                  </div>
                ))}
              </div>

              <div className="text-xs font-semibold text-[#fde68a]">
                {puzzle.logicTargets.questionAr}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {puzzle.logicTargets.options.map((opt) => {
                  const active = logicOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={solvedLocal}
                      onClick={() => {
                        onClickSound();
                        setFeedback(null);
                        setLogicOptionId(opt.id);
                      }}
                      className={`p-3 rounded-md border text-sm font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#e6c34c] text-[#14120b] border-[#f7f0d4]'
                          : 'bg-[#18150e] text-[#f3ebd1] border-[#e6c34c]/25 hover:border-[#e6c34c]/60'
                      }`}
                    >
                      {opt.imageUrl && (
                        <img
                          src={opt.imageUrl}
                          alt={opt.labelAr}
                          className="w-10 h-10 rounded object-contain bg-[#0c0a07] shrink-0"
                        />
                      )}
                      <span>{opt.labelAr}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. OBJECT ARRANGEMENT PUZZLE */}
          {puzzle.kind === 'object_arrangement' && puzzle.objectArrTargets && (
            <div className="flex flex-col gap-3">
              <div className="text-xs font-semibold text-[#cfc5a5]">
                رتّب الأدوات من ١ (الأعلى) إلى ٤ (الأسفل) باستخدام الأسهم:
              </div>
              {objectOrder.map((id, idx) => {
                const item = puzzle.objectArrTargets!.items.find((i) => i.id === id);
                if (!item) return null;
                return (
                  <div
                    key={id}
                    className="p-3 rounded-md bg-[#1a170f] border border-[#e6c34c]/25 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded bg-[#282214] border border-[#e6c34c]/45 text-[#e6c34c] text-xs font-bold flex items-center justify-center">
                        {AR_NUMS[idx]}
                      </span>
                      <span className="text-xl" aria-hidden="true">
                        {item.iconKey}
                      </span>
                      <span className="text-sm font-semibold text-[#f7f0d4]">{item.labelAr}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={solvedLocal || idx === 0}
                        onClick={() => handleMoveObject(idx, -1)}
                        aria-label="تحريك لأعلى"
                        className="p-2 rounded bg-[#12100b] border border-[#e6c34c]/25 text-[#f7f0d4] hover:border-[#e6c34c]/60 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={solvedLocal || idx === objectOrder.length - 1}
                        onClick={() => handleMoveObject(idx, 1)}
                        aria-label="تحريك لأسفل"
                        className="p-2 rounded bg-[#12100b] border border-[#e6c34c]/25 text-[#f7f0d4] hover:border-[#e6c34c]/60 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 10. CIPHER PUZZLE */}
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
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallbackApplied) {
                            img.dataset.fallbackApplied = '1';
                            img.src = getMissingImageFallbackUrl();
                          }
                        }}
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
