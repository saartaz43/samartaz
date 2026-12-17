import { X } from 'lucide-react';

interface CreditsModalProps {
  onClose: () => void;
}

export function CreditsModal({ onClose }: CreditsModalProps) {
  return (
    <div dir="rtl" className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0906]/88 p-4">
      <div className="w-full max-w-lg max-h-[88vh] bg-[#16140d] border border-[#e6c34c]/30 rounded-lg p-6 flex flex-col gap-5 overflow-y-auto custom-scroll">
        <div className="flex items-center justify-between border-b border-[#e6c34c]/18 pb-4">
          <h2 className="font-display text-2xl font-bold text-[#f7f0d4]">
            كيفية اللعب — THE HUNT
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 text-[#c4ba99] hover:text-[#fff5cc] rounded-md hover:bg-[#242015] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 text-sm text-[#cfc5a5] leading-relaxed">
          <div>
            <div className="text-xs font-semibold text-[#e6c34c] mb-1.5">أزرار التحكم</div>
            <ul className="list-disc pr-5 flex flex-col gap-1">
              <li>
                <span className="text-[#f7f0d4] font-semibold">WASD</span>: التحرك في الممرات والغرف.
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">الفأرة</span>: تحريك الكاميرا والنظر حولك.
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">النقر الأيسر / V</span>: إطلاق نبضة ضوئية من جهاز النبض لإبعاد المطاردين مؤقتاً.
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">R</span>: إعادة شحن جهاز النبض الضوئي بخلايا الطاقة الاحتياطية.
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">Shift</span>: الجري السريع مع استهلاك طاقة الجري.
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">F</span>: تشغيل أو إطفاء المصباح اليدوي مع مراقبة شحن البطارية.
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">E</span>: التفاعل مع محطات الألغاز، فحص اللوحات، فتح باب المخرج، جمع العناصر والبطاريات وخلايا النبض، أو الضغط مطولاً لإنقاذ زميل مصاب بالضمادة.
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">B</span>: فتح كتاب الوحوش لمشاهدة الصور المكتشفة وموسوعة المطاردين (٥٠ كياناً).
              </li>
              <li>
                <span className="text-[#f7f0d4] font-semibold">ESC</span>: إيقاف اللعبة مؤقتاً أو إغلاق نافذة اللغز.
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#e6c34c] mb-1.5">المستويات العشرة وخريطة النجاة</div>
            <p>
              تحتوي <span className="text-[#f7f0d4] font-semibold">THE HUNT</span> على عشرة مستويات مترابطة تشمل الردهة الصفراء، المنطقة الصالحة للسكن، أحلام الأنابيب، المحطة الكهربائية، المكتب المهجور، عالم المياه، الصحراء المهجورة، <span className="text-[#a5f3fc] font-semibold">المستشفى المهجور</span>، <span className="text-[#c4b5fd] font-semibold">الأعماق السفلية</span>، و<span className="text-[#fca5a5] font-semibold">المنطقة الأخيرة</span>. في كل مستوى حل <span className="text-[#f4c842] font-semibold">٣ ألغاز</span> متباعدة لفتح <span className="text-[#43d984] font-semibold">باب المخرج الأخضر</span> وتفعيل <span className="text-[#43d984] font-semibold">خريطة الهروب العلوية</span> التي ترشدك مباشرة نحو المخرج.
            </p>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#e6c34c] mb-1.5">اللعب الجماعي ونصائح البقاء</div>
            <ul className="list-disc pr-5 flex flex-col gap-1">
              <li>يجوب كل مستوى <span className="text-[#ff8a7a] font-semibold">٥ مطاردين</span> بأساليب ذكاء ستة: السريع، البطيء المدرّع، المتخفي، المجمّد (يجمد الحركة ٣ ثوانٍ)، الكمين، والدورية.</li>
              <li>استخدم <span className="text-[#38bdf8] font-semibold">جهاز النبض الضوئي</span> بحكمة واجمع <span className="text-[#7dd3fc] font-semibold">خلايا النبض</span> النادرة لإبعاد المطاردين لمدة ١٦ ثانية.</li>
              <li>احرص على إطفاء الكشاف عند عدم الحاجة واجمع <span className="text-[#fde68a] font-semibold">بطاريات الكشاف</span> في الممرات المظلمة.</li>
              <li>في <span className="text-[#43d984] font-semibold">اللعب مع الأصدقاء</span> يمكنك إنشاء غرفة خاصة حتى ٨ لاعبين ومشاركة رابط الدعوة، والعمل كفريق لحل الألغاز.</li>
              <li>اجمع <span className="text-[#fca5a5] font-semibold">ضمادات الإسعاف</span> داخل الخرائط؛ إذا سقط أحد أصدقائك مصاباً اقترب منه واضغط مطولاً على <span className="text-[#f7f0d4] font-semibold">E</span> لتضميده وإنقاذه قبل نفاد الوقت.</li>
              <li>ابحث عن <span className="text-[#e7c98f] font-semibold">كأس اللوز</span> لاسترجاع طاقتك إلى <span className="text-[#e7c98f] font-semibold">200%</span>، أو عبوة <span className="text-[#60a5fa] font-semibold">ريد بول</span> لرفع طاقتك فوراً إلى <span className="text-[#60a5fa] font-semibold">500%</span>.</li>
              <li>ابحث عن <span className="text-[#d8b4fe] font-semibold">٣ صور نادرة</span> مخبأة لفتح صفحات <span className="text-[#d8b4fe] font-semibold">كتاب الوحوش</span>.</li>
            </ul>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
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
