import type {
  LevelId,
  MonsterAIBehavior,
  MonsterConfig,
  MonsterVisualVariant,
  PuzzleClueImage,
  SpecialMonsterCollectible,
} from '../types.ts';

/**
 * Collectible item image: the red-faced person wearing headphones.
 * Reserved exclusively for the 200 regular collectible items (20 per level across 10 levels).
 * Never used as an enemy.
 */
export const COLLECTIBLE_IMAGE_URL = '/assets/aistudio/Screenshot_2026-12-15_143801_dfe54bcc.png';

/**
 * Official Background Soundtrack (strictly the final attached audio file).
 * Plays continuously across levels with dedicated volume control and fade-in/out.
 * NEVER used as monster, jumpscare, puzzle, or collectible audio.
 */
export const OFFICIAL_SOUNDTRACK_URL =
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.04.19_6f9f409c.mpeg';

/**
 * Short audio clip played once whenever the player collects an item or special discovery.
 */
export const DEFAULT_COLLECT_AUDIO_URL =
  '/assets/aistudio/WhatsApp_Ptt_2026-12-08_at_20.34.21_ad827874.ogg';

/**
 * Attached Red Bull video audio track played ONLY when collecting a Red Bull can (500% energy).
 * Strictly isolated from monsters, jumpscares, and Almond Drink Cups.
 */
export const REDBULL_AUDIO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-11-07_at_18.10.01_5e71c451.mp4';

/**
 * Attached distant voices audio track used for unexpected muffled behind-wall corridor sounds.
 */
export const BEHIND_WALL_AUDIO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-12-03_at_15.18.17_f8ac8c4e.mp4';

/**
 * Non-face / scene / environmental images classified cleanly:
 * NEVER turned into chasing monsters. Used exclusively inside the 30 image-based puzzles
 * across the 10 maps and as room clue evidence boards.
 */
export const NON_FACE_PUZZLE_IMAGES: PuzzleClueImage[] = [
  {
    id: 'clue_hall_tv',
    titleAr: 'قاعة الانتظار',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.36_928508c5.jpeg',
  },
  {
    id: 'clue_yard_kick',
    titleAr: 'الساحة المكشوفة',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.41_f171729b.jpeg',
  },
  {
    id: 'clue_macro_fragment',
    titleAr: 'الأثر المقرب',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.25_cfff4f05.jpeg',
  },
  {
    id: 'clue_night_trunk',
    titleAr: 'جذع الحديقة الليلي',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.35_56248c46.jpeg',
  },
  {
    id: 'clue_fresco_hall',
    titleAr: 'اللوحة الأثرية',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.56_59cbd0d5.jpeg',
  },
  {
    id: 'clue_mountain_ridge',
    titleAr: 'المرتفع البعيد',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.55.11_5f3b1a6d.jpeg',
  },
];

/**
 * 3 special Monster Book collectible photographs (kept strictly separate from active chasing monsters
 * and separate from the 20 regular red-headphone collectibles per level).
 */
export const SPECIAL_MONSTER_COLLECTIBLES: SpecialMonsterCollectible[] = [
  {
    id: 'special_1',
    titleAr: 'الصورة المفقودة ١ — القط الصامت',
    descriptionAr: 'تم العثور عليها مخفية في ممرات الغرف الخلفية الأولى.',
    preferredLevels: [0, 1, 2],
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143815_c0923736.png',
  },
  {
    id: 'special_2',
    titleAr: 'الصورة المفقودة ٢ — شاهد الأعماق',
    descriptionAr: 'التُقطت في الممرات الصناعية والمناطق المظلمة العميقة.',
    preferredLevels: [3, 4, 5, 6],
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143613_d025ac65.png',
  },
  {
    id: 'special_3',
    titleAr: 'الصورة المفقودة ٣ — طيف النهاية',
    descriptionAr: 'صورة نادرة تركت بين المستشفى والأعماق السفلية والمنطقة الأخيرة.',
    preferredLevels: [7, 8, 9],
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-28_at_14.21.18_5890b389.jpeg',
  },
];

/**
 * All 42 unique-content monster vocal & horror sound clips (deduplicated by file hash).
 * Strictly excludes OFFICIAL_SOUNDTRACK_URL, REDBULL_AUDIO_URL, DEFAULT_COLLECT_AUDIO_URL, and BEHIND_WALL_AUDIO_URL.
 */
export const ENEMY_AUDIO_POOL: string[] = [
  '/assets/aistudio/WhatsApp_Audio_2026-12-08_at_21.57.49_e8ad158b.ogg',
  '/assets/aistudio/ssstik.io_1797347094045_1dbba3dd.mp3',
  '/assets/aistudio/ssstik.io_1797353914140_953e815e.mp3',
  '/assets/aistudio/ssstik.io_1797354008896_f59bc10a.mp3',
  '/assets/aistudio/ssstik.io_1797354143222_59240207.mp3',
  '/assets/aistudio/ssstik.io_1797354269981_24b2e5b3.mp3',
  '/assets/aistudio/ssstik.io_1797354345081_578e21d9.mp3',
  '/assets/aistudio/ssstik.io_1797354414897_d13a85f6.mp3',
  '/assets/aistudio/ssstik.io_1797354492924_f4201ea2.mp3',
  '/assets/aistudio/ssstik.io_1797354562626_c7a1cbad.mp3',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.56.33_bac9cca8.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.56.47_445dc6b0.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.56.50_b786d820.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.56.56_f840e945.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.57.15_ab7a0d6c.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.57.21_2245d1bf.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.57.37_0c028595.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.57.45_546cd9ba.mpeg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.57.51_6ddeb7a9.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.58.47_02286a7e.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.58.57_fbcc9ce6.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.59.02_f8593e5a.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.59.08_e1ebdfe8.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.59.25_e5cf4f39.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.59.31_3dee11a7.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_00.59.57_bb3e9fa5.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.00.00_b9e4765f.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.00.04_863e8677.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.00.06_162c9ec3.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.00.32_dab3d968.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.01.04_c3a1d9f8.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.01.10_11d73979.mpeg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.01.28_5534b04a.mpeg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.01.34_86e1879b.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.02.13_757561c5.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.02.26_3aa3b479.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.02.29_d64beb4c.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.02.43_e57f1e66.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.02.55_62f5a078.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.02.57_a5eb335e.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.03.04_028ed8e3.ogg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.03.21_c7b79056.ogg',
];

export interface MonsterRosterEntry {
  id: string;
  name: string;
  subtitle: string;
  behavior: MonsterAIBehavior;
  speedMod: number; // relative multiplier
  radiusMod: number; // relative detection multiplier
  imageUrl: string;
  audioUrl: string;
  accentColor: string;
  visualVariant: MonsterVisualVariant;
  pitchRate: number;
}

const FACE_POOL_28 = [
  '/assets/aistudio/Screenshot_2026-12-15_143630_d85f9e9d.png',
  '/assets/aistudio/Screenshot_2026-12-15_143701_07bfacdb.png',
  '/assets/aistudio/Screenshot_2026-12-15_143715_d4a6913b.png',
  '/assets/aistudio/Screenshot_2026-12-15_143728_d95bb2e1.png',
  '/assets/aistudio/Screenshot_2026-12-15_143650_f712fd1b.png',
  '/assets/aistudio/Screenshot_2026-12-15_143748_8b976492.png',
  '/assets/aistudio/Screenshot_2026-12-15_143538_35b558d2.png',
  '/assets/aistudio/Screenshot_2026-12-16_104215_26ced352.png',
  '/assets/aistudio/Screenshot_2026-12-16_104250_1e1e04ce.png',
  '/assets/aistudio/Screenshot_2026-12-16_104334_790f6091.png',
  '/assets/aistudio/Screenshot_2026-12-16_104420_352113de.png',
  '/assets/aistudio/Screenshot_2026-12-16_104442_9a1ba368.png',
  '/assets/aistudio/Screenshot_2026-12-16_104513_5217857e.png',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.34_203e5aa4.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.35_50361d37.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.44_f59b8543.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.47_29a06e41.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.53.17_634e85b2.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.53.30_7fb0c4a4.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.01_549a3b00.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.13_754e84f5.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.22_ac050659.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.32_c6b73a64.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.38_dcb386e9.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.44_658c6e7f.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.48_221d2dc9.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.55.03_594ed64d.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.55.08_c8fb1adb.jpeg',
];

/**
 * 50 distinct chasing monster identities (5 distinct monsters per level × 10 levels = 50).
 * Every monster has a unique ID (m_01..m_50), unique Arabic name & description, distinct AI behavior,
 * distinct speed/detection tuning, visual variant, and paired audio clip from ENEMY_AUDIO_POOL.
 */
export const MONSTER_ROSTER: MonsterRosterEntry[] = [
  {
    id: 'm_01',
    name: 'المبتسم الصامت',
    subtitle: 'يتبع الخطوات من الخلف بهدوء',
    behavior: 'stalker',
    speedMod: 0.94,
    radiusMod: 0.96,
    imageUrl: FACE_POOL_28[0],
    audioUrl: ENEMY_AUDIO_POOL[0],
    accentColor: '#e6c34c',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_02',
    name: 'المتربص الضبابي',
    subtitle: 'يجوب التقاطعات بسرعة متزنة',
    behavior: 'patroller',
    speedMod: 0.98,
    radiusMod: 1.0,
    imageUrl: FACE_POOL_28[1],
    audioUrl: ENEMY_AUDIO_POOL[1],
    accentColor: '#d97706',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_03',
    name: 'شبح الأعماق',
    subtitle: 'ينتظر في الغرف المظلمة ثم يندفع',
    behavior: 'ambusher',
    speedMod: 1.02,
    radiusMod: 0.92,
    imageUrl: FACE_POOL_28[2],
    audioUrl: ENEMY_AUDIO_POOL[2],
    accentColor: '#38bdf8',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_04',
    name: 'ظل الباب المظلم',
    subtitle: 'يندفع فور سماعه صوت الجري',
    behavior: 'rusher',
    speedMod: 1.08,
    radiusMod: 1.05,
    imageUrl: FACE_POOL_28[3],
    audioUrl: ENEMY_AUDIO_POOL[3],
    accentColor: '#dc2626',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_05',
    name: 'المتخفي بنصف عين',
    subtitle: 'يرصدك من الزوايا الضيقة',
    behavior: 'stalker',
    speedMod: 0.96,
    radiusMod: 1.08,
    imageUrl: FACE_POOL_28[4],
    audioUrl: ENEMY_AUDIO_POOL[4],
    accentColor: '#9ca3af',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_06',
    name: 'طيف الضباب',
    subtitle: 'يقترب بصمت في الممرات المعتمة',
    behavior: 'ambusher',
    speedMod: 0.95,
    radiusMod: 1.02,
    imageUrl: FACE_POOL_28[5],
    audioUrl: ENEMY_AUDIO_POOL[5],
    accentColor: '#e2e8f0',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_07',
    name: 'المطارد الضاحك',
    subtitle: 'سريع الحركة ولا يتوقف بسهولة',
    behavior: 'rusher',
    speedMod: 1.1,
    radiusMod: 1.04,
    imageUrl: FACE_POOL_28[6],
    audioUrl: ENEMY_AUDIO_POOL[6],
    accentColor: '#ef4444',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_08',
    name: 'هزيل الجدران',
    subtitle: 'يتحرك بمحاذات الغرف المهجورة',
    behavior: 'patroller',
    speedMod: 1.01,
    radiusMod: 0.98,
    imageUrl: FACE_POOL_28[7],
    audioUrl: ENEMY_AUDIO_POOL[7],
    accentColor: '#f59e0b',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_09',
    name: 'عين العتمة',
    subtitle: 'يبحث عن الضوء ويطارد شعاع المصباح',
    behavior: 'stalker',
    speedMod: 1.0,
    radiusMod: 1.12,
    imageUrl: FACE_POOL_28[8],
    audioUrl: ENEMY_AUDIO_POOL[8],
    accentColor: '#f87171',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_10',
    name: 'النظّار المراقب',
    subtitle: 'يراقب الممرات المفتوحة لمسافات أبعد',
    behavior: 'patroller',
    speedMod: 0.96,
    radiusMod: 1.15,
    imageUrl: FACE_POOL_28[9],
    audioUrl: ENEMY_AUDIO_POOL[9],
    accentColor: '#facc15',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_11',
    name: 'شبح المكاتب',
    subtitle: 'يتربص قرب المكاتب والغرف الجانبية',
    behavior: 'ambusher',
    speedMod: 0.98,
    radiusMod: 0.95,
    imageUrl: FACE_POOL_28[10],
    audioUrl: ENEMY_AUDIO_POOL[10],
    accentColor: '#94a3b8',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_12',
    name: 'الصدى الصغير',
    subtitle: 'سريع الالتفاف في الممرات المتصلة',
    behavior: 'rusher',
    speedMod: 1.07,
    radiusMod: 0.94,
    imageUrl: FACE_POOL_28[11],
    audioUrl: ENEMY_AUDIO_POOL[11],
    accentColor: '#fb7185',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_13',
    name: 'المتلفّت السريع',
    subtitle: 'يظهر فجأة خلف الأبواب والزوايا',
    behavior: 'rusher',
    speedMod: 1.09,
    radiusMod: 0.98,
    imageUrl: FACE_POOL_28[12],
    audioUrl: ENEMY_AUDIO_POOL[12],
    accentColor: '#fb923c',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_14',
    name: 'صاحب القبعة البرتقالية',
    subtitle: 'يجوب المساحات بثبات ومكر',
    behavior: 'patroller',
    speedMod: 1.0,
    radiusMod: 1.02,
    imageUrl: FACE_POOL_28[13],
    audioUrl: ENEMY_AUDIO_POOL[13],
    accentColor: '#f97316',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_15',
    name: 'المتنصّت',
    subtitle: 'يلتقط صوت الجري من مسافة بعيدة',
    behavior: 'stalker',
    speedMod: 0.97,
    radiusMod: 1.14,
    imageUrl: FACE_POOL_28[14],
    audioUrl: ENEMY_AUDIO_POOL[14],
    accentColor: '#eab308',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_16',
    name: 'صامت السماعات',
    subtitle: 'يكمن عند الممرات الضيقة وينقض',
    behavior: 'ambusher',
    speedMod: 1.03,
    radiusMod: 0.96,
    imageUrl: FACE_POOL_28[15],
    audioUrl: ENEMY_AUDIO_POOL[15],
    accentColor: '#c084fc',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_17',
    name: 'المقتحم القريب',
    subtitle: 'لا يترك المطاردة إلا بعد مسافة طويلة',
    behavior: 'rusher',
    speedMod: 1.08,
    radiusMod: 1.05,
    imageUrl: FACE_POOL_28[16],
    audioUrl: ENEMY_AUDIO_POOL[16],
    accentColor: '#ef4444',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_18',
    name: 'الضاحك الساخر',
    subtitle: 'يغيّر مساره باستمرار حول الغرف',
    behavior: 'patroller',
    speedMod: 1.02,
    radiusMod: 1.0,
    imageUrl: FACE_POOL_28[17],
    audioUrl: ENEMY_AUDIO_POOL[17],
    accentColor: '#60a5fa',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_19',
    name: 'الوجه المشوّش',
    subtitle: 'يتخفى في الغرف المظلمة دون ضجيج',
    behavior: 'ambusher',
    speedMod: 0.99,
    radiusMod: 0.94,
    imageUrl: FACE_POOL_28[18],
    audioUrl: ENEMY_AUDIO_POOL[18],
    accentColor: '#2dd4bf',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_20',
    name: 'مراقب الردهة',
    subtitle: 'يتبعك بصمت عندما تنظر بعيداً',
    behavior: 'stalker',
    speedMod: 1.01,
    radiusMod: 1.08,
    imageUrl: FACE_POOL_28[19],
    audioUrl: ENEMY_AUDIO_POOL[19],
    accentColor: '#93c5fd',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_21',
    name: 'تائه الصحراء',
    subtitle: 'يقطع الساحات بسرعة عالية',
    behavior: 'rusher',
    speedMod: 1.1,
    radiusMod: 1.1,
    imageUrl: FACE_POOL_28[20],
    audioUrl: ENEMY_AUDIO_POOL[20],
    accentColor: '#ea580c',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_22',
    name: 'توأم العتمة',
    subtitle: 'يمسح الغرف المجاورة بخطى ثقيلة',
    behavior: 'patroller',
    speedMod: 0.98,
    radiusMod: 1.04,
    imageUrl: FACE_POOL_28[21],
    audioUrl: ENEMY_AUDIO_POOL[21],
    accentColor: '#a78bfa',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_23',
    name: 'الرامق الحاد',
    subtitle: 'يهاجم من الممرات الجانبية',
    behavior: 'ambusher',
    speedMod: 1.04,
    radiusMod: 1.02,
    imageUrl: FACE_POOL_28[22],
    audioUrl: ENEMY_AUDIO_POOL[22],
    accentColor: '#f43f5e',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_24',
    name: 'طيف الانعكاس',
    subtitle: 'يتبع أثر الضوضاء والمصباح',
    behavior: 'stalker',
    speedMod: 1.0,
    radiusMod: 1.1,
    imageUrl: FACE_POOL_28[23],
    audioUrl: ENEMY_AUDIO_POOL[23],
    accentColor: '#38bdf8',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_25',
    name: 'عميل المصفوفة',
    subtitle: 'مطارد منظم سريع الاستجابة',
    behavior: 'patroller',
    speedMod: 1.03,
    radiusMod: 1.12,
    imageUrl: FACE_POOL_28[24],
    audioUrl: ENEMY_AUDIO_POOL[24],
    accentColor: '#4ade80',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_26',
    name: 'شبح التسجيل',
    subtitle: 'يختبئ في الظل وينتظر اقترابك',
    behavior: 'ambusher',
    speedMod: 0.98,
    radiusMod: 0.96,
    imageUrl: FACE_POOL_28[25],
    audioUrl: ENEMY_AUDIO_POOL[25],
    accentColor: '#cbd5e1',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_27',
    name: 'الابتسامة القريبة',
    subtitle: 'يندفع فجأة عند انعطاف الممرات',
    behavior: 'rusher',
    speedMod: 1.08,
    radiusMod: 1.04,
    imageUrl: FACE_POOL_28[26],
    audioUrl: ENEMY_AUDIO_POOL[26],
    accentColor: '#fb7185',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_28',
    name: 'صائد الأضواء',
    subtitle: 'يتحرك نحو أقرب مصدر ضوء',
    behavior: 'stalker',
    speedMod: 1.02,
    radiusMod: 1.12,
    imageUrl: FACE_POOL_28[27],
    audioUrl: ENEMY_AUDIO_POOL[27],
    accentColor: '#34d399',
    visualVariant: 'normal',
    pitchRate: 1.0,
  },
  {
    id: 'm_29',
    name: 'مريض العنبر الرابع',
    subtitle: 'يجوب أجنحة المستشفى بخطوات مترددة',
    behavior: 'stalker',
    speedMod: 1.01,
    radiusMod: 1.07,
    imageUrl: FACE_POOL_28[0],
    audioUrl: ENEMY_AUDIO_POOL[28],
    accentColor: '#14b8a6',
    visualVariant: 'frost',
    pitchRate: 0.88,
  },
  {
    id: 'm_30',
    name: 'الزائر القرمزي',
    subtitle: 'يتربص عند تقاطعات الطوارئ المظلمة',
    behavior: 'ambusher',
    speedMod: 1.04,
    radiusMod: 1.0,
    imageUrl: FACE_POOL_28[1],
    audioUrl: ENEMY_AUDIO_POOL[29],
    accentColor: '#e11d48',
    visualVariant: 'crimson',
    pitchRate: 0.86,
  },
  {
    id: 'm_31',
    name: 'صدى الأنفاق',
    subtitle: 'يتنقل بسرعة داخل الممرات الضيقة',
    behavior: 'rusher',
    speedMod: 1.09,
    radiusMod: 1.06,
    imageUrl: FACE_POOL_28[2],
    audioUrl: ENEMY_AUDIO_POOL[30],
    accentColor: '#a855f7',
    visualVariant: 'void',
    pitchRate: 1.12,
  },
  {
    id: 'm_32',
    name: 'حارس البئر',
    subtitle: 'يحرس الغرف العميقة ولا يتراجع',
    behavior: 'patroller',
    speedMod: 1.02,
    radiusMod: 1.09,
    imageUrl: FACE_POOL_28[3],
    audioUrl: ENEMY_AUDIO_POOL[31],
    accentColor: '#22c55e',
    visualVariant: 'toxic',
    pitchRate: 0.84,
  },
  {
    id: 'm_33',
    name: 'ظل الحجر الرطب',
    subtitle: 'يسمع ركضك من خلف الجدران السميكة',
    behavior: 'stalker',
    speedMod: 1.0,
    radiusMod: 1.15,
    imageUrl: FACE_POOL_28[4],
    audioUrl: ENEMY_AUDIO_POOL[32],
    accentColor: '#f59e0b',
    visualVariant: 'amber',
    pitchRate: 0.9,
  },
  {
    id: 'm_34',
    name: 'مفتّش المختبر',
    subtitle: 'يبحث عن الأحياء بين الأجهزة المعطلة',
    behavior: 'patroller',
    speedMod: 1.03,
    radiusMod: 1.04,
    imageUrl: FACE_POOL_28[5],
    audioUrl: ENEMY_AUDIO_POOL[33],
    accentColor: '#06b6d4',
    visualVariant: 'frost',
    pitchRate: 1.08,
  },
  {
    id: 'm_35',
    name: 'الكامن تحت السرير',
    subtitle: 'ينقض من الظلال السفلية بلا تحذير',
    behavior: 'ambusher',
    speedMod: 1.05,
    radiusMod: 0.98,
    imageUrl: FACE_POOL_28[6],
    audioUrl: ENEMY_AUDIO_POOL[34],
    accentColor: '#dc2626',
    visualVariant: 'crimson',
    pitchRate: 0.85,
  },
  {
    id: 'm_36',
    name: 'مندفع الممرات السفلية',
    subtitle: 'يطلق صيحة ثم يطارد بأقصى سرعة',
    behavior: 'rusher',
    speedMod: 1.11,
    radiusMod: 1.07,
    imageUrl: FACE_POOL_28[7],
    audioUrl: ENEMY_AUDIO_POOL[35],
    accentColor: '#d946ef',
    visualVariant: 'void',
    pitchRate: 1.14,
  },
  {
    id: 'm_37',
    name: 'حفّار الأعماق',
    subtitle: 'يتحرك في الأنفاق الصخرية بصبر طويل',
    behavior: 'patroller',
    speedMod: 1.01,
    radiusMod: 1.06,
    imageUrl: FACE_POOL_28[8],
    audioUrl: ENEMY_AUDIO_POOL[36],
    accentColor: '#f97316',
    visualVariant: 'amber',
    pitchRate: 0.83,
  },
  {
    id: 'm_38',
    name: 'مقتفي الأنفاس',
    subtitle: 'يتبع اللاعبين المصابين والمجهدين',
    behavior: 'stalker',
    speedMod: 1.03,
    radiusMod: 1.16,
    imageUrl: FACE_POOL_28[9],
    audioUrl: ENEMY_AUDIO_POOL[37],
    accentColor: '#10b981',
    visualVariant: 'toxic',
    pitchRate: 1.11,
  },
  {
    id: 'm_39',
    name: 'المشرف المنسي',
    subtitle: 'يقف قرب المولدات الصامتة ثم يطارد',
    behavior: 'ambusher',
    speedMod: 1.02,
    radiusMod: 1.01,
    imageUrl: FACE_POOL_28[10],
    audioUrl: ENEMY_AUDIO_POOL[38],
    accentColor: '#38bdf8',
    visualVariant: 'frost',
    pitchRate: 0.89,
  },
  {
    id: 'm_40',
    name: 'عدّاء الغسق',
    subtitle: 'لا يضيع أثر الضحية في الساحات المفتوحة',
    behavior: 'rusher',
    speedMod: 1.1,
    radiusMod: 1.12,
    imageUrl: FACE_POOL_28[11],
    audioUrl: ENEMY_AUDIO_POOL[39],
    accentColor: '#ef4444',
    visualVariant: 'crimson',
    pitchRate: 1.15,
  },
  {
    id: 'm_41',
    name: 'شاهد الغرفة السادسة',
    subtitle: 'يتحرك بصمت غريب خلف الأبواب المعدنية',
    behavior: 'stalker',
    speedMod: 1.02,
    radiusMod: 1.1,
    imageUrl: FACE_POOL_28[12],
    audioUrl: ENEMY_AUDIO_POOL[40],
    accentColor: '#8b5cf6',
    visualVariant: 'void',
    pitchRate: 0.87,
  },
  {
    id: 'm_42',
    name: 'ناجي الفراغ',
    subtitle: 'مشوّه من طول البقاء في الطوابق السفلية',
    behavior: 'patroller',
    speedMod: 1.04,
    radiusMod: 1.05,
    imageUrl: FACE_POOL_28[13],
    audioUrl: ENEMY_AUDIO_POOL[41],
    accentColor: '#84cc16',
    visualVariant: 'toxic',
    pitchRate: 1.1,
  },
  {
    id: 'm_43',
    name: 'المراقب المزدوج',
    subtitle: 'يتبدل مساره عند كل تقاطع جديد',
    behavior: 'ambusher',
    speedMod: 1.05,
    radiusMod: 1.04,
    imageUrl: FACE_POOL_28[14],
    audioUrl: ENEMY_AUDIO_POOL[0],
    accentColor: '#fbbf24',
    visualVariant: 'amber',
    pitchRate: 1.18,
  },
  {
    id: 'm_44',
    name: 'قناص الممرات',
    subtitle: 'يكتشف الأضواء من أبعد نقطة ممكنة',
    behavior: 'stalker',
    speedMod: 1.03,
    radiusMod: 1.18,
    imageUrl: FACE_POOL_28[15],
    audioUrl: ENEMY_AUDIO_POOL[3],
    accentColor: '#ec4899',
    visualVariant: 'crimson',
    pitchRate: 0.84,
  },
  {
    id: 'm_45',
    name: 'ذئب السرداب',
    subtitle: 'ينطلق بسرعة مفاجئة في الهجمات القصيرة',
    behavior: 'rusher',
    speedMod: 1.12,
    radiusMod: 1.08,
    imageUrl: FACE_POOL_28[16],
    audioUrl: ENEMY_AUDIO_POOL[6],
    accentColor: '#6366f1',
    visualVariant: 'void',
    pitchRate: 1.16,
  },
  {
    id: 'm_46',
    name: 'شبح البهو الأخير',
    subtitle: 'يحرس المسلّات القرمزية في المستوى التاسع',
    behavior: 'patroller',
    speedMod: 1.05,
    radiusMod: 1.1,
    imageUrl: FACE_POOL_28[17],
    audioUrl: ENEMY_AUDIO_POOL[9],
    accentColor: '#f43f5e',
    visualVariant: 'crimson',
    pitchRate: 0.82,
  },
  {
    id: 'm_47',
    name: 'حاجب النجاة',
    subtitle: 'يقترب من أبواب الألغاز عندما تُضاء',
    behavior: 'ambusher',
    speedMod: 1.06,
    radiusMod: 1.06,
    imageUrl: FACE_POOL_28[18],
    audioUrl: ENEMY_AUDIO_POOL[12],
    accentColor: '#22d3ee',
    visualVariant: 'frost',
    pitchRate: 1.15,
  },
  {
    id: 'm_48',
    name: 'كاسر الصمت',
    subtitle: 'مطاردة عنيفة لا تتوقف عند سماع الركض',
    behavior: 'rusher',
    speedMod: 1.13,
    radiusMod: 1.12,
    imageUrl: FACE_POOL_28[19],
    audioUrl: ENEMY_AUDIO_POOL[15],
    accentColor: '#f97316',
    visualVariant: 'amber',
    pitchRate: 0.86,
  },
  {
    id: 'm_49',
    name: 'المتتبع الأعمى',
    subtitle: 'يعتمد على الصوت والترددات القريبة',
    behavior: 'stalker',
    speedMod: 1.04,
    radiusMod: 1.16,
    imageUrl: FACE_POOL_28[20],
    audioUrl: ENEMY_AUDIO_POOL[18],
    accentColor: '#4ade80',
    visualVariant: 'toxic',
    pitchRate: 1.14,
  },
  {
    id: 'm_50',
    name: 'سيد المتاهة الأخيرة',
    subtitle: 'أخطر مطاردي THE HUNT في العتبة الختامية',
    behavior: 'rusher',
    speedMod: 1.14,
    radiusMod: 1.18,
    imageUrl: FACE_POOL_28[21],
    audioUrl: ENEMY_AUDIO_POOL[21],
    accentColor: '#ff2e55',
    visualVariant: 'void',
    pitchRate: 0.82,
  },
];

/**
 * Pool of all 28 unique visible-face images used for wall posters and Monster Roster.
 */
export const CHASER_IMAGE_POOL: string[] = FACE_POOL_28;

export const ENEMY_IMAGE_POOL: string[] = [
  ...CHASER_IMAGE_POOL,
  ...SPECIAL_MONSTER_COLLECTIBLES.map((s) => s.imageUrl),
];

const ROSTER_BY_ID = new Map(MONSTER_ROSTER.map((m) => [m.id, m]));

/**
 * Deterministic-compatible assignment of all 50 distinct monsters (5 per level × 10 levels = 50),
 * guaranteeing ZERO duplicate face images within any single level and using all 50 unique identities m_01..m_50.
 */
export function assignMonstersAcrossLevels(
  rng: () => number = Math.random
): Record<LevelId, string[]> {
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  // Two distinct passes ensure guaranteed unique face images within every level:
  // Pool A: m_01..m_28 (28 distinct faces); Pool B: m_29..m_50 (22 distinct faces).
  // Any level draws <= 3 from Pool A + <= 2 from Pool B OR checks imageUrl set strictly.
  for (let attempt = 0; attempt < 25; attempt++) {
    const remaining = shuffle(MONSTER_ROSTER);
    const buckets: MonsterRosterEntry[][] = Array.from({ length: 10 }, () => []);
    const usedImages: Set<string>[] = Array.from({ length: 10 }, () => new Set<string>());

    // Round-robin fill across 5 slots x 10 levels while forbidding duplicate imageUrl in a level
    let ok = true;
    for (let slot = 0; slot < 5 && ok; slot++) {
      for (let lvl = 0; lvl < 10; lvl++) {
        const idx = remaining.findIndex((m) => !usedImages[lvl].has(m.imageUrl));
        if (idx === -1) {
          ok = false;
          break;
        }
        const [picked] = remaining.splice(idx, 1);
        buckets[lvl].push(picked);
        usedImages[lvl].add(picked.imageUrl);
      }
    }

    if (ok && remaining.length === 0) {
      const result = {} as Record<LevelId, string[]>;
      for (let lvl = 0; lvl < 10; lvl++) {
        result[lvl as LevelId] = buckets[lvl].map((m) => m.id);
      }
      return result;
    }
  }

  // Deterministic guaranteed non-overlapping fallback partitioning m_01..m_50 cleanly
  const result = {} as Record<LevelId, string[]>;
  for (let lvl = 0; lvl < 10; lvl++) {
    const start = lvl * 5;
    result[lvl as LevelId] = MONSTER_ROSTER.slice(start, start + 5).map((m) => m.id);
  }
  return result;
}

const LEVEL_SPEEDS: Record<LevelId, { patrol: number; chase: number; radius: number }> = {
  0: { patrol: 2.35, chase: 4.95, radius: 13.0 },
  1: { patrol: 2.5, chase: 5.2, radius: 13.8 },
  2: { patrol: 2.5, chase: 5.35, radius: 13.2 },
  3: { patrol: 2.7, chase: 5.6, radius: 14.5 },
  4: { patrol: 2.8, chase: 5.75, radius: 15.0 },
  5: { patrol: 2.7, chase: 5.55, radius: 15.0 },
  6: { patrol: 3.0, chase: 5.95, radius: 16.5 },
  7: { patrol: 3.05, chase: 6.05, radius: 16.5 },
  8: { patrol: 3.1, chase: 6.15, radius: 17.0 },
  9: { patrol: 3.25, chase: 6.35, radius: 18.0 },
};

const FORBIDDEN_MONSTER_URLS = new Set([
  REDBULL_AUDIO_URL,
  OFFICIAL_SOUNDTRACK_URL,
  DEFAULT_COLLECT_AUDIO_URL,
]);

export function createLevelEnemyConfigs(
  levelId: LevelId,
  assignedIds: string[],
  overrideEnemyAudioUrl?: string
): MonsterConfig[] {
  const tuning = LEVEL_SPEEDS[levelId];
  const safeOverride =
    overrideEnemyAudioUrl && !FORBIDDEN_MONSTER_URLS.has(overrideEnemyAudioUrl)
      ? overrideEnemyAudioUrl
      : undefined;

  const fallbackIds = MONSTER_ROSTER.slice(levelId * 5, levelId * 5 + 5).map((m) => m.id);
  const ids = assignedIds.length >= 5 ? assignedIds.slice(0, 5) : fallbackIds;

  return ids.map((id, idx) => {
    const entry = ROSTER_BY_ID.get(id) ?? MONSTER_ROSTER[(levelId * 5 + idx) % MONSTER_ROSTER.length];
    const audioCandidate = safeOverride || entry.audioUrl;
    const safeAudio = !FORBIDDEN_MONSTER_URLS.has(audioCandidate)
      ? audioCandidate
      : ENEMY_AUDIO_POOL[(levelId * 5 + idx) % ENEMY_AUDIO_POOL.length];

    const detRadius = Number((tuning.radius * entry.radiusMod).toFixed(2));
    return {
      id: `lvl${levelId}_${entry.id}`,
      name: entry.name,
      subtitle: entry.subtitle,
      enabled: true,
      patrolSpeed: Number((tuning.patrol * entry.speedMod).toFixed(2)),
      chaseSpeed: Number((tuning.chase * entry.speedMod).toFixed(2)),
      detectionRadius: detRadius,
      loseSightRadius: detRadius + 6.5,
      catchRadius: 1.02,
      aiBehavior: entry.behavior,
      faceStyle: 'custom',
      photoScale: 1.12 + (idx % 2) * 0.04,
      visualVariant: entry.visualVariant,
      pitchRate: entry.pitchRate,
      faceImageUrl: entry.imageUrl,
      audioUrl: safeAudio,
      accentColor: entry.accentColor,
    };
  });
}

// IndexedDB persistence for user-selected WhatsApp .ogg audio files
const AUDIO_DB_NAME = 'the_hunt_audio_db';
const AUDIO_STORE = 'audio_files';

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(AUDIO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(AUDIO_STORE)) {
        req.result.createObjectStore(AUDIO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export interface CustomAudioUrls {
  enemyAudioUrl?: string;
  enemyAudioName?: string;
  collectAudioUrl?: string;
  collectAudioName?: string;
}

export async function loadSavedCustomAudio(): Promise<CustomAudioUrls> {
  try {
    const db = await openAudioDb();
    const tx = db.transaction(AUDIO_STORE, 'readonly');
    const store = tx.objectStore(AUDIO_STORE);

    const readKey = (k: string) =>
      new Promise<{ blob?: Blob; name?: string } | undefined>((res) => {
        const r = store.get(k);
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(undefined);
      });

    const [enemyRec, collectRec] = await Promise.all([
      readKey('enemy_audio'),
      readKey('collect_audio'),
    ]);
    db.close();

    return {
      enemyAudioUrl:
        enemyRec?.blob instanceof Blob ? URL.createObjectURL(enemyRec.blob) : undefined,
      enemyAudioName: enemyRec?.name,
      collectAudioUrl:
        collectRec?.blob instanceof Blob ? URL.createObjectURL(collectRec.blob) : undefined,
      collectAudioName: collectRec?.name,
    };
  } catch {
    return {};
  }
}

export async function saveCustomAudioFile(
  kind: 'enemy' | 'collect',
  file: File
): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const db = await openAudioDb();
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).put(
      { blob: file, name: file.name },
      kind === 'enemy' ? 'enemy_audio' : 'collect_audio'
    );
    await new Promise<void>((res) => {
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    });
    db.close();
  } catch {
    // fallback session-only object URL
  }
  return url;
}

export async function clearCustomAudioFile(kind: 'enemy' | 'collect'): Promise<void> {
  try {
    const db = await openAudioDb();
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).delete(kind === 'enemy' ? 'enemy_audio' : 'collect_audio');
    await new Promise<void>((res) => {
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    });
    db.close();
  } catch {
    // ignore
  }
}
