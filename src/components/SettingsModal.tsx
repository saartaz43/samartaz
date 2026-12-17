import { RotateCcw, Trash2, Upload, Volume2, X } from 'lucide-react';
import {
  CustomAudioUrls,
  DEFAULT_COLLECT_AUDIO_URL,
  ENEMY_AUDIO_POOL,
} from '../game/assets/GameAssets';
import { DEFAULT_SETTINGS } from '../game/settings';
import { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  customAudio: CustomAudioUrls;
  onChangeSettings: (next: GameSettings) => void;
  onUploadAudio: (kind: 'enemy' | 'collect', file: File) => void;
  onClearAudio: (kind: 'enemy' | 'collect') => void;
  onTestAudio: (url?: string) => void;
  onClose: () => void;
}

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  performance: 'أداء عالٍ',
  balanced: 'متوازن',
  high: 'دقة عالية',
};

export function SettingsModal({
  settings,
  customAudio,
  onChangeSettings,
  onUploadAudio,
  onClearAudio,
  onTestAudio,
  onClose,
}: SettingsModalProps) {
  return (
    <div dir="rtl" className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0906]/88 p-4">
      <div className="w-full max-w-xl max-h-[88vh] bg-[#16140d] border border-[#e6c34c]/30 rounded-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e6c34c]/18">
          <h2 className="font-display text-2xl font-bold text-[#f7f0d4]">الإعدادات</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="p-2 text-[#c4ba99] hover:text-[#fff5cc] rounded-md hover:bg-[#242015] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto custom-scroll flex-1 flex flex-col gap-5">
          {/* Mouse Sensitivity */}
          <label className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#ebe5ce] font-medium">حساسية الفأرة</span>
              <span className="font-mono-tabular text-[#e6c34c]" dir="ltr">
                {settings.mouseSensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={settings.mouseSensitivity}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  mouseSensitivity: parseFloat(e.target.value),
                })
              }
              className="accent-[#e6c34c] cursor-pointer"
            />
          </label>

          {/* Master Volume */}
          <label className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#ebe5ce] font-medium">مستوى الصوت العام</span>
              <span className="font-mono-tabular text-[#e6c34c]" dir="ltr">
                {Math.round(settings.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  masterVolume: parseFloat(e.target.value),
                })
              }
              className="accent-[#e6c34c] cursor-pointer"
            />
          </label>

          {/* Background Music Volume */}
          <label className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#ebe5ce] font-medium">مستوى موسيقى الخلفية</span>
              <span className="font-mono-tabular text-[#e6c34c]" dir="ltr">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  musicVolume: parseFloat(e.target.value),
                })
              }
              className="accent-[#e6c34c] cursor-pointer"
            />
          </label>

          {/* Field of View */}
          <label className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#ebe5ce] font-medium">مجال الرؤية</span>
              <span className="font-mono-tabular text-[#e6c34c]" dir="ltr">
                {settings.fov}°
              </span>
            </div>
            <input
              type="range"
              min={65}
              max={100}
              step={1}
              value={settings.fov}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  fov: parseInt(e.target.value, 10),
                })
              }
              className="accent-[#e6c34c] cursor-pointer"
            />
          </label>

          {/* Graphics Quality */}
          <div className="flex flex-col gap-2">
            <span className="text-sm text-[#ebe5ce] font-medium">جودة الرسوميات</span>
            <div className="grid grid-cols-3 gap-2">
              {(['performance', 'balanced', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, graphicsQuality: q })}
                  className={`py-2.5 px-3 text-sm font-medium rounded-md border transition-colors cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#e6c34c] text-[#14120b] border-[#e6c34c]'
                      : 'bg-[#1f1c12] text-[#cfc5a5] border-[#e6c34c]/20 hover:bg-[#2a2518]'
                  }`}
                >
                  {QUALITY_LABELS[q]}
                </button>
              ))}
            </div>
          </div>

          {/* Head Bob */}
          <div className="flex items-center justify-between pt-2 border-t border-[#e6c34c]/12">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-[#ebe5ce]">اهتزاز الكاميرا أثناء المشي</span>
              <span className="text-xs text-[#9c9272]">
                عطّل هذا الخيار إذا كنت تفضل ثبات الكاميرا
              </span>
            </div>
            <button
              type="button"
              onClick={() => onChangeSettings({ ...settings, headBob: !settings.headBob })}
              className={`px-4 py-2 text-sm font-medium rounded-md border transition-colors cursor-pointer ${
                settings.headBob
                  ? 'bg-[#e6c34c] text-[#14120b] border-[#e6c34c]'
                  : 'bg-[#1f1c12] text-[#cfc5a5] border-[#e6c34c]/25'
              }`}
            >
              {settings.headBob ? 'مفعّل' : 'معطّل'}
            </button>
          </div>

          {/* Local OGG/MP3 Audio Attachment Section */}
          <div className="flex flex-col gap-3 pt-3 border-t border-[#e6c34c]/15">
            <div>
              <div className="text-sm font-semibold text-[#f7f0d4]">الأصوات المدمجة والمخصصة</div>
              <div className="text-xs text-[#9c9272] mt-0.5">
                الأصوات المرفقة مفعّلة تلقائياً في اللعبة، ويمكنك تجربة الصوت أو تغييره من جهازك.
              </div>
            </div>

            {/* Enemy proximity audio */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-md bg-[#110f0a] border border-[#e6c34c]/15">
              <div className="flex flex-col">
                <span className="text-xs font-medium text-[#ebe5ce]">أصوات الوحوش والمطاردين</span>
                <span className="text-[11px] text-[#a59b7d]">
                  {customAudio.enemyAudioName || 'موزعة تلقائياً بين الوحوش (٤٢ مقطعاً صوتياً مدمجاً)'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#221e14] hover:bg-[#2d281a] text-[#f5eccf] border border-[#e6c34c]/30 rounded cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#e6c34c]" />
                  <span>تغيير</span>
                  <input
                    type="file"
                    accept="audio/*,.ogg,.mp3"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onUploadAudio('enemy', f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onTestAudio(customAudio.enemyAudioUrl || ENEMY_AUDIO_POOL[0])}
                  className="p-1.5 text-[#e6c34c] hover:bg-[#2a2518] rounded cursor-pointer"
                  aria-label="تجربة صوت المطاردين"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                {customAudio.enemyAudioUrl && (
                  <button
                    type="button"
                    onClick={() => onClearAudio('enemy')}
                    className="p-1.5 text-[#d96256] hover:bg-[#2a1a18] rounded cursor-pointer"
                    aria-label="استعادة الصوت الافتراضي"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Collectible pickup audio */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-md bg-[#110f0a] border border-[#e6c34c]/15">
              <div className="flex flex-col">
                <span className="text-xs font-medium text-[#ebe5ce]">صوت جمع العنصر</span>
                <span className="text-[11px] text-[#a59b7d]">
                  {customAudio.collectAudioName || 'الصوت القصير المرفق'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#221e14] hover:bg-[#2d281a] text-[#f5eccf] border border-[#e6c34c]/30 rounded cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#e6c34c]" />
                  <span>تغيير</span>
                  <input
                    type="file"
                    accept="audio/*,.ogg,.mp3"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onUploadAudio('collect', f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onTestAudio(customAudio.collectAudioUrl || DEFAULT_COLLECT_AUDIO_URL)}
                  className="p-1.5 text-[#e6c34c] hover:bg-[#2a2518] rounded cursor-pointer"
                  aria-label="تجربة صوت الجمع"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                {customAudio.collectAudioUrl && (
                  <button
                    type="button"
                    onClick={() => onClearAudio('collect')}
                    className="p-1.5 text-[#d96256] hover:bg-[#2a1a18] rounded cursor-pointer"
                    aria-label="استعادة الصوت الافتراضي"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => onChangeSettings({ ...DEFAULT_SETTINGS })}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#cfc5a5] hover:text-[#fff5cc] bg-[#1f1c12] hover:bg-[#2a2518] border border-[#e6c34c]/20 rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الإعدادات الافتراضية</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#e6c34c]/15 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 min-h-[40px] bg-[#e6c34c] hover:bg-[#f0cf5e] text-[#14120b] font-bold text-sm rounded-md transition-colors cursor-pointer"
          >
            تم
          </button>
        </div>
      </div>
    </div>
  );
}
