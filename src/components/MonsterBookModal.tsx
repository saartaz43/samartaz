import {
  BookOpen,
  CheckCircle2,
  Lock,
  Skull,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  MONSTER_ROSTER,
  SPECIAL_MONSTER_COLLECTIBLES,
} from '../game/assets/GameAssets';
import { getMissingImageFallbackUrl } from '../game/monsters/FaceTextureFactory';
import { MonsterAIBehavior, MonsterVisualVariant } from '../game/types';

interface MonsterBookModalProps {
  collectedIds: string[];
  onClose: () => void;
}

const BEHAVIOR_LABELS: Record<MonsterAIBehavior, string> = {
  fast: 'سريع (مندفع)',
  slow: 'بطيء (مدرّع)',
  disappearing: 'متخفٍ (شبح)',
  freezing: 'مجمّد (صقيع)',
  ambush: 'كمين (مباغت)',
  patrolling: 'دورية (طوّاف)',
};

const VARIANT_LABELS: Record<MonsterVisualVariant, string> = {
  normal: 'أصلي',
  crimson: 'قرمزي',
  toxic: 'سام',
  void: 'فراغي',
  frost: 'جليدي',
  amber: 'عنبر',
};

export function MonsterBookModal({ collectedIds, onClose }: MonsterBookModalProps) {
  const [tab, setTab] = useState<'relics' | 'roster'>('relics');
  const [behaviorFilter, setBehaviorFilter] = useState<'all' | MonsterAIBehavior>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const collectedSet = new Set(collectedIds);
  const total = SPECIAL_MONSTER_COLLECTIBLES.length;
  const collectedCount = SPECIAL_MONSTER_COLLECTIBLES.filter((s) =>
    collectedSet.has(s.id)
  ).length;
  const allCollected = collectedCount >= total;

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  const handleToggleAudio = (monsterId: string, url: string, pitchRate: number) => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (playingId === monsterId) {
      setPlayingId(null);
      return;
    }
    const el = new Audio(url);
    el.volume = 0.55;
    el.playbackRate = pitchRate || 1.0;
    el.onended = () => setPlayingId(null);
    el.onerror = () => setPlayingId(null);
    previewAudioRef.current = el;
    setPlayingId(monsterId);
    void el.play().catch(() => setPlayingId(null));
  };

  const filteredRoster =
    behaviorFilter === 'all'
      ? MONSTER_ROSTER
      : MONSTER_ROSTER.filter((m) => m.behavior === behaviorFilter);

  return (
    <div dir="rtl" className="fixed inset-0 z-40 flex items-center justify-center bg-[#090805]/92 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#15130c] border border-[#c084fc]/40 rounded-lg flex flex-col overflow-hidden shadow-[0_18px_60px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#e6c34c]/18">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-[#241a2e] border border-[#c084fc]/45 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-[#d8b4fe]" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#f7f0d4]">
                كتاب الوحوش
              </h2>
              <div className="text-xs text-[#b8ae8e]">
                THE HUNT · الصور المفقودة ({collectedCount} / {total}) · موسوعة ٥٠ مطارداً
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('relics')}
              className={`px-3.5 py-2 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                tab === 'relics'
                  ? 'bg-[#c084fc] text-[#140e1c] border-[#d8b4fe]'
                  : 'bg-[#1c1824] text-[#d5c8e8] border-[#c084fc]/25 hover:border-[#c084fc]/55'
              }`}
            >
              الصور المفقودة ({collectedCount}/{total})
            </button>
            <button
              type="button"
              onClick={() => setTab('roster')}
              className={`px-3.5 py-2 rounded-md text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                tab === 'roster'
                  ? 'bg-[#e6c34c] text-[#14120b] border-[#f0cf5e]'
                  : 'bg-[#1f1c12] text-[#dfd6b8] border-[#e6c34c]/25 hover:border-[#e6c34c]/55'
              }`}
            >
              <Skull className="w-3.5 h-3.5" />
              <span>موسوعة المطاردين (٥٠)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق كتاب الوحوش"
              className="p-2 text-[#c4ba99] hover:text-[#fff5cc] rounded-md hover:bg-[#242015] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto custom-scroll flex-1 flex flex-col gap-5">
          {tab === 'relics' ? (
            <>
              {allCollected ? (
                <div className="flex items-center gap-3 px-4 py-3.5 rounded-md bg-[#182c1f] border border-[#43d984]/50 text-[#9ff7c3]">
                  <Sparkles className="w-5 h-5 shrink-0 text-[#5ce897]" />
                  <span className="font-bold text-base">لقد جمعت جميع صور الوحوش!</span>
                </div>
              ) : (
                <p className="text-sm text-[#cfc5a5] leading-relaxed">
                  تختبئ <span className="text-[#d8b4fe] font-semibold">٣ صور نادرة خاصة</span> في أنحاء مختلفة من مستويات THE HUNT العشرة. ابحث عنها لفتح صفحات كتاب الوحوش بالكامل.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {SPECIAL_MONSTER_COLLECTIBLES.map((item, idx) => {
                  const unlocked = collectedSet.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-lg border overflow-hidden flex flex-col transition-colors ${
                        unlocked
                          ? 'bg-[#1c1810] border-[#e6c34c]/55 shadow-[0_8px_24px_rgba(230,195,76,0.12)]'
                          : 'bg-[#100e09] border-[#3d3726]/60'
                      }`}
                    >
                      <div className="relative aspect-[4/4.3] bg-[#080705] flex items-center justify-center overflow-hidden border-b border-[#e6c34c]/15">
                        {unlocked ? (
                          <img
                            src={item.imageUrl}
                            alt={item.titleAr}
                            className="w-full h-full object-contain p-1.5"
                          />
                        ) : (
                          <>
                            <img
                              src={item.imageUrl}
                              alt="صورة مقفلة"
                              className="w-full h-full object-contain p-4 opacity-40 select-none pointer-events-none"
                              style={{ filter: 'brightness(0)' }}
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45">
                              <div className="w-11 h-11 rounded-md bg-[#1a1710] border border-[#e6c34c]/30 flex items-center justify-center">
                                <Lock className="w-5 h-5 text-[#9c9272]" />
                              </div>
                              <span className="text-xs font-semibold text-[#9c9272]">
                                صورة مفقودة #{idx + 1}
                              </span>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="p-3.5 flex flex-col gap-1.5 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm font-bold ${
                              unlocked ? 'text-[#f7f0d4]' : 'text-[#877f66]'
                            }`}
                          >
                            {unlocked ? item.titleAr : `الصفحة #${idx + 1} — مقفلة`}
                          </span>
                          {unlocked && (
                            <CheckCircle2 className="w-4 h-4 text-[#5ce897] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[#a59b7d] leading-relaxed">
                          {unlocked
                            ? item.descriptionAr
                            : 'استكشف الممرات والغرف المخفية للعثور على هذه الصورة النادرة.'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#cfc5a5]">
                  يواجه اللاعبون ٥٠ كائناً مطارداً مختلفاً (٥ وحوش فريدة في كل خريطة من الخرائط العشر).
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'الكل (٥٠)'],
                      ['fast', 'سريع'],
                      ['slow', 'بطيء'],
                      ['disappearing', 'متخفٍ'],
                      ['freezing', 'مجمّد'],
                      ['ambush', 'كمين'],
                      ['patrolling', 'دورية'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setBehaviorFilter(val)}
                      className={`px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                        behaviorFilter === val
                          ? 'bg-[#e6c34c] text-[#14120b] border-[#f0cf5e]'
                          : 'bg-[#1a170f] text-[#c4ba99] border-[#e6c34c]/20 hover:border-[#e6c34c]/45'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredRoster.map((monster) => {
                  const isPlaying = playingId === monster.id;
                  return (
                    <div
                      key={monster.id}
                      className="rounded-md bg-[#1a170f] border border-[#e6c34c]/22 p-3 flex items-center gap-3"
                    >
                      <div className="relative w-16 h-16 rounded bg-[#0a0906] border border-[#e6c34c]/25 overflow-hidden shrink-0">
                        <img
                          src={monster.imageUrl}
                          alt={monster.name}
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied) {
                              img.dataset.fallbackApplied = '1';
                              img.src = getMissingImageFallbackUrl();
                            }
                          }}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className="absolute bottom-0 left-0 right-0 h-1"
                          style={{ backgroundColor: monster.accentColor }}
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-[#f7f0d4] truncate">
                            {monster.name}
                          </span>
                          <span className="text-[10px] font-mono-tabular text-[#8f8566]" dir="ltr">
                            {monster.id}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#afa484] line-clamp-2 leading-snug">
                          {monster.subtitle}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex items-center gap-1.5 text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-[#252015] text-[#fde68a] border border-[#e6c34c]/20">
                              {BEHAVIOR_LABELS[monster.behavior]}
                            </span>
                            {monster.visualVariant !== 'normal' && (
                              <span className="px-1.5 py-0.5 rounded bg-[#221a2d] text-[#d8b4fe] border border-[#c084fc]/25">
                                {VARIANT_LABELS[monster.visualVariant]}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleAudio(monster.id, monster.audioUrl, monster.pitchRate)
                            }
                            aria-label={`استماع لصوت ${monster.name}`}
                            className={`p-1.5 rounded border transition-colors cursor-pointer ${
                              isPlaying
                                ? 'bg-[#ef4444]/25 border-[#ef4444] text-[#fca5a5]'
                                : 'bg-[#12100a] border-[#e6c34c]/20 text-[#d6ccb0] hover:border-[#e6c34c]/55'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#e6c34c]/15 flex items-center justify-between">
          <div className="text-xs text-[#9c9272]">
            الاختصار أثناء اللعب: <span className="text-[#e6c34c] font-semibold">B</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 min-h-[40px] bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b] font-bold text-sm rounded-md transition-colors cursor-pointer"
          >
            رجوع
          </button>
        </div>
      </div>
    </div>
  );
}

