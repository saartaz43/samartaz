import {
  AlertOctagon,
  Battery,
  BatteryWarning,
  BookOpen,
  Cross,
  Crosshair,
  DoorOpen,
  Droplets,
  Flashlight,
  HeartPulse,
  Lock,
  Puzzle,
  Snowflake,
  Users,
  Zap,
} from 'lucide-react';
import { getMissingImageFallbackUrl } from '../game/monsters/FaceTextureFactory';
import { HudState } from '../game/types';
import { ExitMinimap } from './ExitMinimap';

interface GameHudProps {
  hud: HudState;
  onRequestPointerLock: () => void;
  onOpenMonsterBook: () => void;
}

export function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Maps 0..500% energy smoothly to a piecewise 0..100% bar width:
 * - 0..100% occupies 0..42% width (normal stamina)
 * - 100..200% (Almond Drink Cup) occupies 42..66% width
 * - 200..500% (Red Bull) occupies 66..100% width
 */
function computeEnergyBarPercent(stamina: number): number {
  const s = Math.max(0, Math.min(500, stamina));
  if (s <= 100) return (s / 100) * 42;
  if (s <= 200) return 42 + ((s - 100) / 100) * 24;
  return 66 + ((s - 200) / 300) * 34;
}

export function GameHud({
  hud,
  onRequestPointerLock,
  onOpenMonsterBook,
}: GameHudProps) {
  const dangerIntensity =
    hud.nearestMonsterDist < 15
      ? Math.max(0, Math.min(0.68, (1 - hud.nearestMonsterDist / 15) * 0.68))
      : 0;

  const isRedBullBoost = hud.stamina > 200;
  const isAlmondBoost = hud.stamina > 100 && hud.stamina <= 200;
  const energyFillPct = computeEnergyBarPercent(hud.stamina);
  const glitchAlpha = Math.max(0, Math.min(0.85, hud.glitchIntensity));

  const hasInteractTarget =
    !hud.isDowned &&
    (hud.nearbyDownedPlayerName !== null ||
      hud.nearbyCollectible ||
      hud.nearbySpecialCollectible ||
      hud.nearbyBandage ||
      hud.nearbyAlmondCup ||
      hud.nearbyRedBull ||
      hud.nearbyBattery ||
      hud.nearbyAmmo ||
      hud.nearbyPuzzleIndex !== null ||
      hud.nearbyExitDoor ||
      hud.nearbyPosterTitle !== null);

  return (
    <div dir="rtl" className="fixed inset-0 z-10 pointer-events-none">
      {/* Subtle VHS/chromatic horror glitch overlay during scares & apparitions */}
      {glitchAlpha > 0.04 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: glitchAlpha,
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(255,40,40,0.09) 0px, rgba(0,0,0,0) 3px, rgba(56,189,248,0.07) 6px, rgba(0,0,0,0.24) 8px)',
          }}
        />
      )}

      {/* Subtle proximity danger vignette or injured bleed vignette */}
      {(dangerIntensity > 0.02 || hud.isDowned) && !hud.jumpscareActive && (
        <div
          className="absolute inset-0 transition-opacity duration-150"
          style={{
            opacity: hud.isDowned ? 0.78 : dangerIntensity,
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(145, 18, 14, 0.92) 100%)',
          }}
        />
      )}

      {/* Icy frost overlay when hit by a Freezing Monster (exact 3s freeze countdown) */}
      {hud.frozenSecondsLeft > 0 && !hud.jumpscareActive && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, rgba(125,211,252,0.08) 38%, rgba(14,116,144,0.68) 100%)',
              boxShadow: 'inset 0 0 85px rgba(56,189,248,0.55)',
            }}
          />
          <div className="fixed inset-x-0 top-24 flex justify-center px-4">
            <div className="bg-[#092132]/95 border border-[#38bdf8]/75 rounded-md px-5 py-2.5 flex items-center gap-2.5 shadow-[0_10px_28px_rgba(14,116,144,0.5)]">
              <Snowflake className="w-5 h-5 text-[#7dd3fc]" />
              <span className="text-sm font-bold text-[#e0f2fe]">أنت مجمّد!</span>
              <span className="font-mono-tabular text-base font-bold text-[#ffffff]" dir="ltr">
                {hud.frozenSecondsLeft.toFixed(1)}s
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic Jumpscare Overlay: huge monster face right in front of the camera */}
      {hud.jumpscareActive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180303]/92 overflow-hidden"
          style={{
            backgroundImage:
              'radial-gradient(circle at center, rgba(185,20,20,0.32) 0%, rgba(10,0,0,0.96) 76%)',
          }}
        >
          <div
            className="vhs-scanlines fixed inset-0 opacity-75"
            aria-hidden="true"
          />
          {hud.jumpscareImageUrl && (
            <img
              src={hud.jumpscareImageUrl}
              alt={hud.jumpscareMonsterName || 'المطارد'}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallbackApplied) {
                  img.dataset.fallbackApplied = '1';
                  img.src = getMissingImageFallbackUrl();
                }
              }}
              className="w-[min(86vw,540px)] h-[min(86vh,540px)] object-contain drop-shadow-[0_0_45px_rgba(255,30,30,0.65)] scale-110 select-none"
            />
          )}
        </div>
      )}

      {/* Top Left Monster Book Button (B) + Squad Status Badge in Co-op */}
      {!hud.jumpscareActive && (
        <div className="absolute top-4 left-4 flex flex-col items-start gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onOpenMonsterBook}
            className="bg-[#14110b]/92 hover:bg-[#231d13] border border-[#c084fc]/45 px-3.5 py-2 rounded-md flex items-center gap-2 text-xs font-semibold text-[#f3e8ff] shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#d8b4fe]" />
            <span>كتاب الوحوش</span>
            <span className="font-mono-tabular text-[#e9d5ff]" dir="ltr">
              {hud.specialCollectedCount}/{hud.specialTotalCount}
            </span>
          </button>

          {hud.isMultiplayer && (
            <div className="pointer-events-none bg-[#12100a]/92 border border-[#38bdf8]/35 px-3 py-1.5 rounded-md flex flex-col gap-1 text-[11px] shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
              <div className="flex items-center gap-2 text-[#bae6fd] font-bold">
                <Users className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>فريق الغرفة</span>
                {hud.roomCode && (
                  <span className="font-mono-tabular text-[#e6c34c]" dir="ltr">
                    {hud.roomCode}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[#d6ccb0]">
                <span>أحياء: {hud.aliveTeammatesCount}</span>
                {hud.downedTeammatesCount > 0 && (
                  <span className="text-[#fca5a5] font-bold">
                    · مصابون بحاجة للإنقاذ: {hud.downedTeammatesCount}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top HUD Bar + Interactive Exit Minimap (unlocked only after 3/3 puzzles) */}
      {!hud.jumpscareActive && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-max max-w-[94vw]">
          <div className="bg-[#12100a]/92 border border-[#e6c34c]/30 px-4 py-2 rounded-md flex flex-wrap items-center justify-center gap-3 shadow-[0_6px_22px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2" title={hud.levelCollectibleTitle}>
              <img
                src={hud.levelCollectibleUrl}
                alt={hud.levelCollectibleTitle}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackApplied) {
                    img.dataset.fallbackApplied = '1';
                    img.src = getMissingImageFallbackUrl();
                  }
                }}
                className="w-8 h-8 rounded-sm object-contain bg-[#1a0b09] border border-[#ff5a4a]/55 shrink-0"
              />
              <div className="flex flex-col leading-tight">
                <span className="font-mono-tabular text-base font-bold text-[#f7f2dc]" dir="ltr">
                  {hud.itemsCollected} / {hud.totalItems}
                </span>
                <span className="text-[10px] text-[#c9be9a] truncate max-w-[92px]">
                  {hud.levelCollectibleTitle}
                </span>
              </div>
            </div>

            <span className="text-[#8e8568]" aria-hidden="true">
              |
            </span>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#fde68a]">
              <Puzzle className="w-4 h-4 text-[#f59e0b]" />
              <span>الألغاز</span>
              <span className="font-mono-tabular text-sm text-[#fff5d6]" dir="ltr">
                {hud.puzzlesSolved}/{hud.totalPuzzles}
              </span>
            </div>

            <span className="text-[#8e8568]" aria-hidden="true">
              |
            </span>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#fee2e2]">
              <Cross className="w-3.5 h-3.5 text-[#ef4444]" />
              <span>الضمادات</span>
              <span className="font-mono-tabular text-sm text-[#ffffff]" dir="ltr">
                {hud.bandages}
              </span>
            </div>

            <span className="text-[#8e8568]" aria-hidden="true">
              |
            </span>

            <div
              className="flex items-center gap-1.5 text-xs font-semibold text-[#bae6fd]"
              title="المطاردون المبعدون"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>المبعدون</span>
              <span className="font-mono-tabular text-sm text-[#ffffff]" dir="ltr">
                {hud.monstersDefeated}
              </span>
            </div>

            <span className="text-[#8e8568]" aria-hidden="true">
              |
            </span>

            <div
              className={`flex items-center gap-1.5 text-xs font-semibold ${
                hud.exitUnlocked ? 'text-[#86efac]' : 'text-[#fca5a5]'
              }`}
            >
              {hud.exitUnlocked ? (
                <DoorOpen className="w-4 h-4 text-[#22c55e]" />
              ) : (
                <Lock className="w-4 h-4 text-[#ef4444]" />
              )}
              <span>{hud.exitUnlocked ? 'المخرج مفتوح' : 'المخرج مقفل'}</span>
            </div>

            <span className="text-[#8e8568]" aria-hidden="true">
              |
            </span>

            <div className="text-sm font-medium text-[#e6c34c] whitespace-nowrap">
              {hud.levelTitle}
            </div>

            <span className="text-[#8e8568]" aria-hidden="true">
              |
            </span>

            <span className="font-mono-tabular text-sm text-[#c4ba99]" dir="ltr">
              {formatTime(hud.elapsedSeconds)}
            </span>
          </div>

          {hud.exitUnlocked && hud.minimap && <ExitMinimap minimap={hud.minimap} />}

          {hud.inWaterDepth > 0 && (
            <div className="bg-[#091b29]/92 border border-[#38bdf8]/45 px-3 py-1 rounded text-xs font-medium text-[#7dd3fc] flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>
                {hud.inWaterDepth === 2 ? 'مياه عميقة — حركة أبطأ' : 'مياه ضحلة'}
              </span>
            </div>
          )}

          {hud.nearbyClueTitle && (
            <div className="bg-[#18140c]/94 border border-[#f59e0b]/55 px-4 py-1.5 rounded-md text-xs font-semibold text-[#fde68a] text-center">
              دليل جدار مكتشف: {hud.nearbyClueTitle}
            </div>
          )}

          {hud.promptMessage && (
            <div className="bg-[#18150d]/94 border border-[#f4c842]/50 px-4 py-2 rounded-md text-sm font-semibold text-[#fff4c7] text-center">
              {hud.promptMessage}
            </div>
          )}
        </div>
      )}

      {/* Injured / Downed State Waiting Overlay (Co-op) */}
      {!hud.jumpscareActive && hud.isDowned && (
        <div className="fixed inset-x-0 top-[42%] flex justify-center px-4">
          <div className="bg-[#230909]/95 border border-[#ef4444]/75 rounded-lg px-6 py-4 max-w-md w-full flex flex-col items-center gap-2 text-center shadow-[0_14px_40px_rgba(0,0,0,0.75)]">
            <div className="flex items-center gap-2 text-[#fca5a5] font-display text-xl font-bold">
              <AlertOctagon className="w-6 h-6 text-[#ef4444]" />
              <span>أنت مصاب! انتظر مساعدة أصدقائك</span>
            </div>
            <p className="text-xs text-[#fecaca]">
              يمكن لأحد زملائك إنعاشك باستخدام ضمادة قبل نفاد الوقت:
            </p>
            <div
              className="font-mono-tabular text-2xl font-bold text-[#ffffff]"
              dir="ltr"
            >
              {Math.max(0, Math.ceil(hud.downedSecondsLeft))}s
            </div>
          </div>
        </div>
      )}

      {/* Center Crosshair */}
      {!hud.jumpscareActive && !hud.isDowned && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-[#fff6d6]/75 shadow-[0_0_4px_rgba(0,0,0,0.8)]" />
        </div>
      )}

      {/* E-Key Interaction Prompt */}
      {!hud.jumpscareActive && hasInteractTarget && (
        <div className="absolute inset-x-0 top-[56%] flex justify-center px-4">
          {hud.nearbyDownedPlayerName ? (
            <div className="bg-[#240d0d]/95 border border-[#ef4444]/80 px-5 py-3 rounded-md flex flex-col items-center gap-2 min-w-[260px] shadow-[0_0_24px_rgba(239,68,68,0.38)]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#fee2e2]">
                <HeartPulse className="w-4 h-4 text-[#f87171]" />
                {hud.bandages > 0 ? (
                  <span>
                    اضغط باستمرار [E] لتضميد وإنقاذ {hud.nearbyDownedPlayerName}
                  </span>
                ) : (
                  <span>
                    {hud.nearbyDownedPlayerName} مصاب — ابحث عن ضمادة أولاً!
                  </span>
                )}
              </div>
              {hud.bandages > 0 && hud.reviveProgress > 0 && (
                <div className="w-full h-2 bg-[#3d1515] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-[#22c55e] transition-all duration-75"
                    style={{ width: `${Math.min(100, Math.round(hud.reviveProgress * 100))}%` }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div
              className={`bg-[#15120b]/94 px-4 py-2 rounded-md text-sm font-semibold border ${
                hud.nearbySpecialCollectible
                  ? 'border-[#c084fc]/75 text-[#f3e8ff] shadow-[0_0_18px_rgba(192,132,252,0.35)]'
                  : hud.nearbyCollectible
                  ? 'border-[#ff5a4a]/65 text-[#fff1e6] shadow-[0_0_16px_rgba(255,75,60,0.28)]'
                  : hud.nearbyBattery
                  ? 'border-[#22c55e]/75 text-[#dcfce7] shadow-[0_0_16px_rgba(34,197,94,0.28)]'
                  : hud.nearbyAmmo
                  ? 'border-[#38bdf8]/75 text-[#e0f2fe] shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                  : hud.nearbyBandage
                  ? 'border-[#ef4444]/75 text-[#fee2e2] shadow-[0_0_18px_rgba(239,68,68,0.3)]'
                  : hud.nearbyRedBull
                  ? 'border-[#3b82f6]/75 text-[#eff6ff] shadow-[0_0_18px_rgba(37,99,235,0.35)]'
                  : hud.nearbyAlmondCup
                  ? 'border-[#f3c677]/75 text-[#fff4db] shadow-[0_0_16px_rgba(243,198,119,0.28)]'
                  : hud.nearbyPuzzleIndex !== null
                  ? 'border-[#f59e0b]/75 text-[#fef3c7] shadow-[0_0_18px_rgba(245,158,11,0.35)]'
                  : hud.nearbyExitDoor
                  ? hud.exitUnlocked
                    ? 'border-[#22c55e]/75 text-[#dcfce7] shadow-[0_0_18px_rgba(34,197,94,0.35)]'
                    : 'border-[#ef4444]/75 text-[#fee2e2] shadow-[0_0_18px_rgba(239,68,68,0.3)]'
                  : 'border-[#e6c34c]/65 text-[#fde68a] shadow-[0_0_14px_rgba(230,195,76,0.22)]'
              }`}
            >
              {hud.nearbySpecialCollectible
                ? 'اضغط [E] لأخذ صورة وحش نادرة'
                : hud.nearbyCollectible
                ? `اضغط [E] لجمع ${hud.levelCollectibleTitle}`
                : hud.nearbyBattery
                ? 'اضغط [E] لأخذ بطارية الكشاف (+48%)'
                : hud.nearbyAmmo
                ? 'اضغط [E] لأخذ خلية نبض (+6)'
                : hud.nearbyBandage
                ? 'اضغط [E] لأخذ ضمادة إسعاف'
                : hud.nearbyRedBull
                ? 'اضغط [E] لأخذ ريد بول (500%)'
                : hud.nearbyAlmondCup
                ? 'اضغط [E] لشرب كأس اللوز (200%)'
                : hud.nearbyPuzzleIndex !== null
                ? `اضغط [E] لفتح محطة اللغز ${hud.nearbyPuzzleIndex + 1}`
                : hud.nearbyExitDoor
                ? hud.exitUnlocked
                  ? 'اضغط [E] للعبور عبر مخرج النجاة'
                  : `مخرج النجاة مقفل — حل الألغاز أولاً (${hud.puzzlesSolved}/${hud.totalPuzzles}) [E]`
                : `اضغط [E] لفحص اللوحة: ${hud.nearbyPosterTitle}`}
            </div>
          )}
        </div>
      )}

      {/* Pointer lock prompt if mouse isn't locked yet while playing */}
      {!hud.jumpscareActive && !hud.pointerLocked && !hud.pointerLockFallback && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-black/35">
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="bg-[#15130c]/95 hover:bg-[#1e1b11] border border-[#e6c34c]/50 text-[#f7f0d4] px-6 py-3.5 rounded-md font-medium text-base cursor-pointer transition-colors"
          >
            انقر لقفل الفأرة والتحكم بالكاميرا
          </button>
        </div>
      )}

      {/* Bottom Energy Bar (0-500%) + Pulse Emitter + Flashlight Battery [F] */}
      {!hud.jumpscareActive && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-full max-w-2xl px-4">
          <div className="w-full bg-[#12100a]/90 border border-[#e6c34c]/22 px-4 py-2.5 rounded-md flex flex-wrap sm:flex-nowrap items-center gap-3">
            <div className="flex-1 min-w-[160px] flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={`font-medium ${
                    isRedBullBoost
                      ? 'text-[#93c5fd]'
                      : isAlmondBoost
                      ? 'text-[#f3c677]'
                      : 'text-[#cfc5a5]'
                  }`}
                >
                  {hud.isExhausted
                    ? 'نفدت الطاقة'
                    : isRedBullBoost
                    ? 'طاقة ريد بول'
                    : isAlmondBoost
                    ? 'طاقة كأس اللوز'
                    : 'الطاقة'}
                </span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    isRedBullBoost
                      ? 'text-[#60a5fa]'
                      : isAlmondBoost
                      ? 'text-[#f3c677]'
                      : 'text-[#c4ba99]'
                  }`}
                  dir="ltr"
                >
                  {Math.round(hud.stamina)}%
                </span>
              </div>
              <div className="relative w-full h-2 bg-[#262216] rounded-sm overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${energyFillPct}%`,
                    background: isRedBullBoost
                      ? 'linear-gradient(90deg, #2563eb 0%, #ef4444 100%)'
                      : undefined,
                    backgroundColor: hud.isExhausted
                      ? '#d9483b'
                      : isRedBullBoost
                      ? undefined
                      : isAlmondBoost
                      ? '#f3c677'
                      : hud.stamina < 25
                      ? '#e09a38'
                      : '#e6c34c',
                  }}
                />
                {/* Threshold divider ticks at 100% and 200% */}
                <div
                  className="absolute top-0 bottom-0 left-[42%] w-[1px] bg-[#0e0c07]/90"
                  aria-hidden="true"
                />
                <div
                  className="absolute top-0 bottom-0 left-[66%] w-[1px] bg-[#0e0c07]/90"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Pulse Emitter Ammo / Reload Badge */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-semibold shrink-0 ${
                hud.isReloading
                  ? 'bg-[#172834] border-[#38bdf8]/65 text-[#bae6fd]'
                  : hud.ammoInMag === 0 && hud.ammoReserve === 0
                  ? 'bg-[#281313] border-[#ef4444]/45 text-[#fca5a5]'
                  : 'bg-[#0f1f2b] border-[#38bdf8]/45 text-[#e0f2fe]'
              }`}
              title="جهاز النبض الضوئي (LMB/V إطلاق · R شحن)"
            >
              <Zap className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>{hud.isReloading ? 'جاري الشحن...' : 'النبض'}</span>
              {!hud.isReloading && (
                <span className="font-mono-tabular font-bold text-[#7dd3fc]" dir="ltr">
                  {hud.ammoInMag}/{hud.ammoReserve}
                </span>
              )}
            </div>

            {/* Flashlight + Battery Percentage */}
            <div
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded border text-xs font-semibold shrink-0 ${
                hud.battery <= 0
                  ? 'bg-[#261110] border-[#ef4444]/50 text-[#fca5a5]'
                  : hud.flashlightOn
                  ? 'bg-[#28210f] border-[#e6c34c]/55 text-[#fde68a]'
                  : 'bg-[#17140d] border-[#e6c34c]/18 text-[#8f8566]'
              }`}
            >
              <Flashlight className="w-3.5 h-3.5" />
              <span>
                {hud.battery <= 0
                  ? 'فارغة [F]'
                  : hud.flashlightOn
                  ? 'مضاء [F]'
                  : 'مطفأ [F]'}
              </span>
              <span className="flex items-center gap-1 font-mono-tabular" dir="ltr">
                {hud.battery <= 18 ? (
                  <BatteryWarning className="w-3.5 h-3.5 text-[#ef4444]" />
                ) : (
                  <Battery className="w-3.5 h-3.5 text-[#22c55e]" />
                )}
                {Math.round(hud.battery)}%
              </span>
            </div>
          </div>

          <div className="text-xs text-[#bdb392]/85 text-center">
            {hud.pointerLockFallback
              ? 'WASD الحركة · اسحب الفأرة للنظر · LMB/V النبض · R شحن · Shift الجري · F المصباح · E تفاعل/إنقاذ · B كتاب الوحوش · ESC إيقاف'
              : 'WASD الحركة · LMB/V النبض · R شحن · Shift الجري · F المصباح · E تفاعل/إنقاذ · B كتاب الوحوش · ESC إيقاف'}
          </div>
        </div>
      )}
    </div>
  );
}


