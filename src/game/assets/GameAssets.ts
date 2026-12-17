import type {
  LevelId,
  MonsterAIBehavior,
  MonsterConfig,
  MonsterVisualVariant,
  PuzzleClueImage,
  SpecialMonsterCollectible,
} from '../types.ts';

/**
 * Level 0 regular collectible item image (red-faced person wearing headphones).
 * Preserved untouched for Level 0. Levels 1-9 use distinct new collectibles defined in LEVEL_COLLECTIBLES.
 */
export const COLLECTIBLE_IMAGE_URL = '/assets/aistudio/Screenshot_2026-12-15_143801_dfe54bcc.png';

/**
 * Main Menu & Lobby ONLY music tracks.
 * Plays both the previous Lobby audio and the new song in rotation, and stops immediately upon entering any gameplay level.
 */
export const MENU_MUSIC_URL =
  '/assets/aistudio/WhatsApp_Video_2026-12-16_at_00.52.30_f4b4fc85.mp4';

export const MENU_MUSIC_SECOND_URL =
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.00.49_6f9f409c.mpeg';

export const MENU_MUSIC_PLAYLIST: string[] = [
  MENU_MUSIC_URL,
  MENU_MUSIC_SECOND_URL,
];

/**
 * Official In-Game Background Soundtrack.
 * Plays continuously across gameplay levels with dedicated volume control and fade-in/out.
 */
export const OFFICIAL_SOUNDTRACK_URL =
  '/assets/aistudio/WhatsApp_Audio_2026-12-16_at_01.04.19_6f9f409c.mpeg';

/**
 * Short audio clip played once whenever the player collects a classic item or special discovery.
 */
export const DEFAULT_COLLECT_AUDIO_URL =
  '/assets/aistudio/WhatsApp_Ptt_2026-12-08_at_20.34.21_ad827874.ogg';

/**
 * Preserved reference constant only. Red Bull pickup audio is disabled completely in-game per user request.
 */
export const REDBULL_AUDIO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-11-07_at_18.10.01_5e71c451.mp4';

/**
 * Distant voices audio track used for subtle muffled behind-wall corridor sounds.
 */
export const BEHIND_WALL_AUDIO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-12-03_at_15.18.17_f8ac8c4e.mp4';

/**
 * Special monster ability / cloak / ambush audio asset.
 */
export const MONSTER_ABILITY_AUDIO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-12-16_at_00.52.31_b1c5a2b8.mp4';

export type FeaturedImageSoundId =
  | 'chime_glass'
  | 'whisper_wind'
  | 'radio_static'
  | 'piano_key'
  | 'metallic_echo'
  | 'tape_click'
  | 'radar_ping'
  | 'clock_tick'
  | 'water_drip'
  | 'fluorescent_hum'
  | 'stone_scrape'
  | 'synth_pad'
  | 'hospital_monitor'
  | 'bell_toll'
  | 'paper_rustle'
  | 'crystal_tone';

export interface LevelCollectibleDef {
  levelId: LevelId;
  titleAr: string;
  imageUrl: string;
  soundId: string;
  accentColor: string;
}

/**
 * Distinct collectible item image, Arabic title, and pickup sound per level (Levels 0-9).
 * Level 0 preserves COLLECTIBLE_IMAGE_URL; Levels 1-9 integrate 9 unique newly provided images.
 */
export const LEVEL_COLLECTIBLES: Record<LevelId, LevelCollectibleDef> = {
  0: {
    levelId: 0,
    titleAr: 'الشاهد الصوتي',
    imageUrl: COLLECTIBLE_IMAGE_URL,
    soundId: 'collect_classic',
    accentColor: '#f59e0b',
  },
  1: {
    levelId: 1,
    titleAr: 'أثر المراقب',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143538_95430bde.png',
    soundId: 'collect_metallic',
    accentColor: '#38bdf8',
  },
  2: {
    levelId: 2,
    titleAr: 'علامة الصمام',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143613_691ecf52.png',
    soundId: 'collect_pipe_ping',
    accentColor: '#2dd4bf',
  },
  3: {
    levelId: 3,
    titleAr: 'بطاقة التيار',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143630_4c16003a.png',
    soundId: 'collect_spark_zap',
    accentColor: '#60a5fa',
  },
  4: {
    levelId: 4,
    titleAr: 'ملف الأرشيف',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143650_629c5bad.png',
    soundId: 'collect_paper_lock',
    accentColor: '#a78bfa',
  },
  5: {
    levelId: 5,
    titleAr: 'جوهرة الغمر',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143701_36a72c07.png',
    soundId: 'collect_water_drop',
    accentColor: '#22d3ee',
  },
  6: {
    levelId: 6,
    titleAr: 'ختم الرمال',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-15_143815_2df4cac0.png',
    soundId: 'collect_sand_bell',
    accentColor: '#fb923c',
  },
  7: {
    levelId: 7,
    titleAr: 'بطاقة العنبر',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-17_153112_cd2f99d1.png',
    soundId: 'collect_med_beep',
    accentColor: '#34d399',
  },
  8: {
    levelId: 8,
    titleAr: 'بلورة المنجم',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-17_153247_ba46bf34.png',
    soundId: 'collect_cave_echo',
    accentColor: '#fbbf24',
  },
  9: {
    levelId: 9,
    titleAr: 'نواة العتبة',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-06_at_21.42.19_bd5ccd08.jpeg',
    soundId: 'collect_void_pulse',
    accentColor: '#f43f5e',
  },
};

/**
 * Original non-face / scene / environmental images preserved untouched
 * (keeps WhatsApp_Image_2026-12-16_at_00.52.36_928508c5.jpeg untouched as requested).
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

const FEATURED_SOUND_IDS: FeaturedImageSoundId[] = [
  'chime_glass',
  'whisper_wind',
  'radio_static',
  'piano_key',
  'metallic_echo',
  'tape_click',
  'radar_ping',
  'clock_tick',
  'water_drip',
  'fluorescent_hum',
  'stone_scrape',
  'synth_pad',
  'hospital_monitor',
  'bell_toll',
  'paper_rustle',
  'crystal_tone',
];

export interface FeaturedNewImageEntry {
  id: string;
  titleAr: string;
  imageUrl: string;
  soundId: FeaturedImageSoundId;
  useAsPuzzleClue: boolean;
}

/**
 * All 40 remaining newly added unique images (in addition to the 9 collectibles in LEVEL_COLLECTIBLES = 49 total new images).
 * Used as wall posters, architectural art, puzzle clues (when not active chasing monsters), and select roster monsters.
 */
export const NEW_FEATURED_IMAGES: FeaturedNewImageEntry[] = [
  { id: 'new_01', titleAr: 'ذكرى الممر أ', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.27__2__b3e34114.jpeg', soundId: 'chime_glass', useAsPuzzleClue: true },
  { id: 'new_02', titleAr: 'سجل القطاع ب', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.27__4__ea5e076f.jpeg', soundId: 'whisper_wind', useAsPuzzleClue: true },
  { id: 'new_03', titleAr: 'لقطة الأرشيف ٣', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.27__5__eda851bd.jpeg', soundId: 'radio_static', useAsPuzzleClue: true },
  { id: 'new_04', titleAr: 'منظر الصالة ٤', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.27__6__198acc8e.jpeg', soundId: 'piano_key', useAsPuzzleClue: true },
  { id: 'new_05', titleAr: 'شاهد البوابة ٥', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.27__8__a54eb106.jpeg', soundId: 'metallic_echo', useAsPuzzleClue: true },
  { id: 'new_06', titleAr: 'شريط المراقبة ٦', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.28__12__5e0a54b4.jpeg', soundId: 'tape_click', useAsPuzzleClue: true },
  { id: 'new_07', titleAr: 'غرفة الفحص ٧', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.28__14__58929fca.jpeg', soundId: 'radar_ping', useAsPuzzleClue: true },
  { id: 'new_08', titleAr: 'صورة المدار ٨', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.28__18__57298b08.jpeg', soundId: 'clock_tick', useAsPuzzleClue: true },
  { id: 'new_09', titleAr: 'زاوية الخزان ٩', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.28__6__5e6f5284.jpeg', soundId: 'water_drip', useAsPuzzleClue: true },
  { id: 'new_10', titleAr: 'نافذة الممر ١٠', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.28__7__7377b274.jpeg', soundId: 'fluorescent_hum', useAsPuzzleClue: true },
  { id: 'new_11', titleAr: 'دليل الأثر ١١', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.28__9__a1907c62.jpeg', soundId: 'stone_scrape', useAsPuzzleClue: true },
  { id: 'new_12', titleAr: 'إشارة السرداب ١٢', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.28_e3bfe52d.jpeg', soundId: 'synth_pad', useAsPuzzleClue: true },
  { id: 'new_13', titleAr: 'ملصق العنبر ١٣', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__11__bd9827ca.jpeg', soundId: 'hospital_monitor', useAsPuzzleClue: false },
  { id: 'new_14', titleAr: 'لوحة الصدى ١٤', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__12__8b1108c3.jpeg', soundId: 'bell_toll', useAsPuzzleClue: true },
  { id: 'new_15', titleAr: 'وثيقة الظل ١٥', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__13__cb2328eb.jpeg', soundId: 'paper_rustle', useAsPuzzleClue: false },
  { id: 'new_16', titleAr: 'انطباع البلور ١٦', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__14__18fa3ca9.jpeg', soundId: 'crystal_tone', useAsPuzzleClue: true },
  { id: 'new_17', titleAr: 'لقطة المختبر ١٧', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__15__4a0d1ab6.jpeg', soundId: 'chime_glass', useAsPuzzleClue: false },
  { id: 'new_18', titleAr: 'تردد الغسق ١٨', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__16__b1836fb3.jpeg', soundId: 'whisper_wind', useAsPuzzleClue: true },
  { id: 'new_19', titleAr: 'بوابة المحطة ١٩', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__17__66104559.jpeg', soundId: 'radio_static', useAsPuzzleClue: false },
  { id: 'new_20', titleAr: 'رصد الزاوية ٢٠', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__18__9bebb8ce.jpeg', soundId: 'piano_key', useAsPuzzleClue: true },
  { id: 'new_21', titleAr: 'سجل الغرفة ٢١', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__19__cb679347.jpeg', soundId: 'metallic_echo', useAsPuzzleClue: true },
  { id: 'new_22', titleAr: 'لوحة العبور ٢٢', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__1__549859ca.jpeg', soundId: 'tape_click', useAsPuzzleClue: false },
  { id: 'new_23', titleAr: 'إحداثية النجاة ٢٣', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__20__ea2ca2e2.jpeg', soundId: 'radar_ping', useAsPuzzleClue: true },
  { id: 'new_24', titleAr: 'مرآة التوقيت ٢٤', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__21__6cfb2316.jpeg', soundId: 'clock_tick', useAsPuzzleClue: true },
  { id: 'new_25', titleAr: 'قطرة القبو ٢٥', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__22__59f7860d.jpeg', soundId: 'water_drip', useAsPuzzleClue: false },
  { id: 'new_26', titleAr: 'وميض السقف ٢٦', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__23__6bcd15ed.jpeg', soundId: 'fluorescent_hum', useAsPuzzleClue: true },
  { id: 'new_27', titleAr: 'أثر الجدار ٢٧', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__24__58ea09bf.jpeg', soundId: 'stone_scrape', useAsPuzzleClue: true },
  { id: 'new_28', titleAr: 'موجة الفراغ ٢٨', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__25__92358be8.jpeg', soundId: 'synth_pad', useAsPuzzleClue: false },
  { id: 'new_29', titleAr: 'نبض المستشفى ٢٩', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__26__f629d81c.jpeg', soundId: 'hospital_monitor', useAsPuzzleClue: true },
  { id: 'new_30', titleAr: 'جرس الردهة ٣٠', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__2__ae54b185.jpeg', soundId: 'bell_toll', useAsPuzzleClue: true },
  { id: 'new_31', titleAr: 'ورقة التحقيق ٣١', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__3__079ab2f3.jpeg', soundId: 'paper_rustle', useAsPuzzleClue: true },
  { id: 'new_32', titleAr: 'شعاع البلورة ٣٢', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__4__dc56814a.jpeg', soundId: 'crystal_tone', useAsPuzzleClue: true },
  { id: 'new_33', titleAr: 'لوحة المختبر ٣٣', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__6__dec8d6b5.jpeg', soundId: 'chime_glass', useAsPuzzleClue: true },
  { id: 'new_34', titleAr: 'نسمة المخرج ٣٤', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__7__b97f2623.jpeg', soundId: 'whisper_wind', useAsPuzzleClue: false },
  { id: 'new_35', titleAr: 'موجة الاستغاثة ٣٥', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__8__5de7314b.jpeg', soundId: 'radio_static', useAsPuzzleClue: true },
  { id: 'new_36', titleAr: 'وتر العتمة ٣٦', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__9__ab0db890.jpeg', soundId: 'piano_key', useAsPuzzleClue: true },
  { id: 'new_37', titleAr: 'صدى المعدن ٣٧', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31_e8b4c751.jpeg', soundId: 'metallic_echo', useAsPuzzleClue: true },
  { id: 'new_38', titleAr: 'معرض الجدار ٣٨', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.38_e1977efa.jpeg', soundId: 'tape_click', useAsPuzzleClue: false },
  { id: 'new_39', titleAr: 'إشارة المدار ٣٩', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.44_35d93e0d.jpeg', soundId: 'radar_ping', useAsPuzzleClue: true },
  { id: 'new_40', titleAr: 'ساعة الغرفة ٤٠', imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.54.44_52b44faf.jpeg', soundId: 'clock_tick', useAsPuzzleClue: true },
];

/**
 * Lookup from imageUrl to its distinct FeaturedImageSoundId (never bear/growl).
 */
export const IMAGE_SOUND_PROFILE_BY_URL: Record<string, FeaturedImageSoundId> = (() => {
  const map: Record<string, FeaturedImageSoundId> = {};
  NON_FACE_PUZZLE_IMAGES.forEach((img, idx) => {
    map[img.imageUrl] = FEATURED_SOUND_IDS[idx % FEATURED_SOUND_IDS.length];
  });
  NEW_FEATURED_IMAGES.forEach((entry) => {
    map[entry.imageUrl] = entry.soundId;
  });
  Object.values(LEVEL_COLLECTIBLES).forEach((c, idx) => {
    map[c.imageUrl] = FEATURED_SOUND_IDS[(idx + 4) % FEATURED_SOUND_IDS.length];
  });
  return map;
})();

/**
 * Pool of valid existing clue images used in the 30 puzzles (excludes the missing clue_hall_tv reference
 * so every clue board & modal option loads cleanly with zero 404 errors).
 */
export const VALID_PUZZLE_CLUE_IMAGES: PuzzleClueImage[] = [
  ...NON_FACE_PUZZLE_IMAGES.filter((i) => i.id !== 'clue_hall_tv'),
  ...NEW_FEATURED_IMAGES.filter((i) => i.useAsPuzzleClue).map((i) => ({
    id: i.id,
    titleAr: i.titleAr,
    imageUrl: i.imageUrl,
  })),
];

/**
 * Returns puzzle clue images prioritizing ones that are NOT active chasing monsters on the current level.
 */
export function getPuzzleCluePoolForLevel(activeChaserImageUrls: Set<string>): PuzzleClueImage[] {
  const clean = VALID_PUZZLE_CLUE_IMAGES.filter((img) => !activeChaserImageUrls.has(img.imageUrl));
  if (clean.length >= 6) return clean;
  return VALID_PUZZLE_CLUE_IMAGES;
}

/**
 * 3 special Monster Book collectible photographs (kept strictly separate from active chasing monsters).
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
  maxHp: number;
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

// Curated subset of 8 newly uploaded images used ONLY for select elite entities in m_29..m_50
const SELECT_NEW_MONSTER_FACES = [
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__11__bd9827ca.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__13__cb2328eb.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__15__4a0d1ab6.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__17__66104559.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__1__549859ca.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__22__59f7860d.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__25__92358be8.jpeg',
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_00.52.31__7__b97f2623.jpeg',
];

/**
 * 50 distinct chasing monster identities across 6 distinct AI behaviors:
 * fast, slow, disappearing, freezing, ambush, patrolling.
 */
export const MONSTER_ROSTER: MonsterRosterEntry[] = [
  { id: 'm_01', name: 'المبتسم الصامت', subtitle: 'يجوب التقاطعات بسرعة متزنة', behavior: 'patrolling', speedMod: 0.96, radiusMod: 0.96, imageUrl: FACE_POOL_28[0], audioUrl: ENEMY_AUDIO_POOL[0], accentColor: '#e6c34c', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_02', name: 'المتربص الضبابي', subtitle: 'خطوات ثقيلة ومطاردة صلبة لا تتراجع', behavior: 'slow', speedMod: 0.78, radiusMod: 1.0, imageUrl: FACE_POOL_28[1], audioUrl: ENEMY_AUDIO_POOL[1], accentColor: '#d97706', visualVariant: 'normal', pitchRate: 0.86, maxHp: 4 },
  { id: 'm_03', name: 'شبح الأعماق', subtitle: 'ينتظر في الغرف المظلمة ثم يندفع فجأة', behavior: 'ambush', speedMod: 1.04, radiusMod: 0.94, imageUrl: FACE_POOL_28[2], audioUrl: ENEMY_AUDIO_POOL[2], accentColor: '#38bdf8', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_04', name: 'ظل الباب المظلم', subtitle: 'سريع الحركة وينقض فور رصدك', behavior: 'fast', speedMod: 1.15, radiusMod: 1.05, imageUrl: FACE_POOL_28[3], audioUrl: ENEMY_AUDIO_POOL[3], accentColor: '#dc2626', visualVariant: 'normal', pitchRate: 1.06, maxHp: 3 },
  { id: 'm_05', name: 'المتلاشي بنصف عين', subtitle: 'يختفي في الظلال ويظهر على مسافة آمنة', behavior: 'disappearing', speedMod: 1.0, radiusMod: 1.06, imageUrl: FACE_POOL_28[4], audioUrl: MONSTER_ABILITY_AUDIO_URL, accentColor: '#c084fc', visualVariant: 'void', pitchRate: 1.02, maxHp: 3 },
  { id: 'm_06', name: 'صقيع الضباب', subtitle: 'يجمد خطواتك ٣ ثوانٍ عند الاقتراب الشديد', behavior: 'freezing', speedMod: 0.94, radiusMod: 1.02, imageUrl: FACE_POOL_28[5], audioUrl: ENEMY_AUDIO_POOL[5], accentColor: '#7dd3fc', visualVariant: 'frost', pitchRate: 0.94, maxHp: 3 },
  { id: 'm_07', name: 'المطارد الضاحك', subtitle: 'عدّاء سريع يطاردك بلا هوادة في الممرات', behavior: 'fast', speedMod: 1.16, radiusMod: 1.04, imageUrl: FACE_POOL_28[6], audioUrl: ENEMY_AUDIO_POOL[6], accentColor: '#ef4444', visualVariant: 'normal', pitchRate: 1.08, maxHp: 3 },
  { id: 'm_08', name: 'هزيل الجدران', subtitle: 'يتجول باستمرار عبر التقاطعات الرئيسية', behavior: 'patrolling', speedMod: 1.0, radiusMod: 0.98, imageUrl: FACE_POOL_28[7], audioUrl: ENEMY_AUDIO_POOL[7], accentColor: '#f59e0b', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_09', name: 'عملاق العتمة', subtitle: 'بطيء لكنه شديد التحمل وصعب الإيقاف', behavior: 'slow', speedMod: 0.76, radiusMod: 1.1, imageUrl: FACE_POOL_28[8], audioUrl: ENEMY_AUDIO_POOL[8], accentColor: '#f87171', visualVariant: 'normal', pitchRate: 0.84, maxHp: 4 },
  { id: 'm_10', name: 'النظّار المراقب', subtitle: 'يراقب الممرات المفتوحة بدوريات منظمة', behavior: 'patrolling', speedMod: 0.98, radiusMod: 1.14, imageUrl: FACE_POOL_28[9], audioUrl: ENEMY_AUDIO_POOL[9], accentColor: '#facc15', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_11', name: 'شبح المكاتب', subtitle: 'يتربص بصمت عند الزوايا ثم يندفع', behavior: 'ambush', speedMod: 1.02, radiusMod: 0.95, imageUrl: FACE_POOL_28[10], audioUrl: ENEMY_AUDIO_POOL[10], accentColor: '#94a3b8', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_12', name: 'الصدى المتلاشي', subtitle: 'يختفي عند التصويب أو القرب ويعيد التموضع', behavior: 'disappearing', speedMod: 1.02, radiusMod: 1.0, imageUrl: FACE_POOL_28[11], audioUrl: ENEMY_AUDIO_POOL[11], accentColor: '#a855f7', visualVariant: 'void', pitchRate: 1.04, maxHp: 3 },
  { id: 'm_13', name: 'المتلفّت السريع', subtitle: 'يظهر بسرعة عالية خلف المنعطفات', behavior: 'fast', speedMod: 1.14, radiusMod: 1.0, imageUrl: FACE_POOL_28[12], audioUrl: ENEMY_AUDIO_POOL[12], accentColor: '#fb923c', visualVariant: 'normal', pitchRate: 1.05, maxHp: 3 },
  { id: 'm_14', name: 'صاحب القبعة البرتقالية', subtitle: 'يجوب الغرف المتصلة بخطى ثابتة', behavior: 'patrolling', speedMod: 1.0, radiusMod: 1.02, imageUrl: FACE_POOL_28[13], audioUrl: ENEMY_AUDIO_POOL[13], accentColor: '#f97316', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_15', name: 'المجمّد الصامت', subtitle: 'يطلق موجة صقيع تشل الحركة لثلاث ثوانٍ', behavior: 'freezing', speedMod: 0.95, radiusMod: 1.1, imageUrl: FACE_POOL_28[14], audioUrl: ENEMY_AUDIO_POOL[14], accentColor: '#38bdf8', visualVariant: 'frost', pitchRate: 0.92, maxHp: 3 },
  { id: 'm_16', name: 'كامن السماعات', subtitle: 'يكمن قرب الممرات الضيقة وينقض فجأة', behavior: 'ambush', speedMod: 1.05, radiusMod: 0.96, imageUrl: FACE_POOL_28[15], audioUrl: ENEMY_AUDIO_POOL[15], accentColor: '#c084fc', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_17', name: 'المقتحم السريع', subtitle: 'سريع الاندفاع ولا يمنحك مهلة للهرب', behavior: 'fast', speedMod: 1.15, radiusMod: 1.05, imageUrl: FACE_POOL_28[16], audioUrl: ENEMY_AUDIO_POOL[16], accentColor: '#ef4444', visualVariant: 'normal', pitchRate: 1.07, maxHp: 3 },
  { id: 'm_18', name: 'الثقيل الضاحك', subtitle: 'مطارد بطيء ذو مقاومة عالية لنبضات الضوء', behavior: 'slow', speedMod: 0.8, radiusMod: 1.0, imageUrl: FACE_POOL_28[17], audioUrl: ENEMY_AUDIO_POOL[17], accentColor: '#60a5fa', visualVariant: 'normal', pitchRate: 0.85, maxHp: 4 },
  { id: 'm_19', name: 'الوجه المتواري', subtitle: 'يتبخر من الممر ويعود من خلفك بمسافة آمنة', behavior: 'disappearing', speedMod: 0.99, radiusMod: 0.98, imageUrl: FACE_POOL_28[18], audioUrl: MONSTER_ABILITY_AUDIO_URL, accentColor: '#2dd4bf', visualVariant: 'void', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_20', name: 'مراقب الردهة', subtitle: 'يتبع خطوط الدوريات بين الممرات الطويلة', behavior: 'patrolling', speedMod: 1.01, radiusMod: 1.08, imageUrl: FACE_POOL_28[19], audioUrl: ENEMY_AUDIO_POOL[19], accentColor: '#93c5fd', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_21', name: 'عدّاء الصحراء', subtitle: 'يقطع الساحات بسرعة خاطفة', behavior: 'fast', speedMod: 1.17, radiusMod: 1.1, imageUrl: FACE_POOL_28[20], audioUrl: ENEMY_AUDIO_POOL[20], accentColor: '#ea580c', visualVariant: 'normal', pitchRate: 1.06, maxHp: 3 },
  { id: 'm_22', name: 'توأم الصقيع', subtitle: 'يبث برودة قارسة تثبتك في مكانك ٣ ثوانٍ', behavior: 'freezing', speedMod: 0.93, radiusMod: 1.04, imageUrl: FACE_POOL_28[21], audioUrl: ENEMY_AUDIO_POOL[21], accentColor: '#67e8f9', visualVariant: 'frost', pitchRate: 0.91, maxHp: 3 },
  { id: 'm_23', name: 'الرامق الحاد', subtitle: 'ينصب كميناً صامتاً في الزوايا المظلمة', behavior: 'ambush', speedMod: 1.06, radiusMod: 1.0, imageUrl: FACE_POOL_28[22], audioUrl: ENEMY_AUDIO_POOL[22], accentColor: '#f43f5e', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_24', name: 'طيف الجليد', subtitle: 'يتسلل ثم يجمّد الناجي عند اقترابه', behavior: 'freezing', speedMod: 0.96, radiusMod: 1.08, imageUrl: FACE_POOL_28[23], audioUrl: ENEMY_AUDIO_POOL[23], accentColor: '#38bdf8', visualVariant: 'frost', pitchRate: 0.94, maxHp: 3 },
  { id: 'm_25', name: 'عميل المصفوفة', subtitle: 'يجوب القطاع بدوريات متقاطعة منظمة', behavior: 'patrolling', speedMod: 1.03, radiusMod: 1.12, imageUrl: FACE_POOL_28[24], audioUrl: ENEMY_AUDIO_POOL[24], accentColor: '#4ade80', visualVariant: 'normal', pitchRate: 1.0, maxHp: 3 },
  { id: 'm_26', name: 'شبح التسجيل', subtitle: 'يختفي في العدم ويعاود الظهور بعيداً', behavior: 'disappearing', speedMod: 1.0, radiusMod: 0.98, imageUrl: FACE_POOL_28[25], audioUrl: ENEMY_AUDIO_POOL[25], accentColor: '#cbd5e1', visualVariant: 'void', pitchRate: 0.96, maxHp: 3 },
  { id: 'm_27', name: 'الابتسامة الخاطفة', subtitle: 'سريع الانقضاض فور رصد الشعاع', behavior: 'fast', speedMod: 1.15, radiusMod: 1.04, imageUrl: FACE_POOL_28[26], audioUrl: ENEMY_AUDIO_POOL[26], accentColor: '#fb7185', visualVariant: 'normal', pitchRate: 1.05, maxHp: 3 },
  { id: 'm_28', name: 'المتحمل الثقيل', subtitle: 'خطاه البطيئة ترعب الممرات وتصمد طويلاً', behavior: 'slow', speedMod: 0.79, radiusMod: 1.1, imageUrl: FACE_POOL_28[27], audioUrl: ENEMY_AUDIO_POOL[27], accentColor: '#34d399', visualVariant: 'normal', pitchRate: 0.84, maxHp: 4 },
  { id: 'm_29', name: 'مريض الصقيع الرابع', subtitle: 'يجمّد المصابين بهالة جليدية ٣ ثوانٍ', behavior: 'freezing', speedMod: 0.95, radiusMod: 1.06, imageUrl: SELECT_NEW_MONSTER_FACES[0], audioUrl: ENEMY_AUDIO_POOL[28], accentColor: '#22d3ee', visualVariant: 'frost', pitchRate: 0.88, maxHp: 3 },
  { id: 'm_30', name: 'الزائر القرمزي', subtitle: 'يكمن عند تقاطعات الطوارئ المظلمة', behavior: 'ambush', speedMod: 1.05, radiusMod: 1.0, imageUrl: FACE_POOL_28[1], audioUrl: ENEMY_AUDIO_POOL[29], accentColor: '#e11d48', visualVariant: 'crimson', pitchRate: 0.86, maxHp: 3 },
  { id: 'm_31', name: 'صدى الأنفاق', subtitle: 'سريع الحركة داخل الممرات الضيقة', behavior: 'fast', speedMod: 1.16, radiusMod: 1.06, imageUrl: FACE_POOL_28[2], audioUrl: ENEMY_AUDIO_POOL[30], accentColor: '#a855f7', visualVariant: 'void', pitchRate: 1.12, maxHp: 3 },
  { id: 'm_32', name: 'سيد الاختفاء', subtitle: 'يذوب في الهواء ويظهر من جديد بأمان', behavior: 'disappearing', speedMod: 1.02, radiusMod: 1.09, imageUrl: SELECT_NEW_MONSTER_FACES[1], audioUrl: MONSTER_ABILITY_AUDIO_URL, accentColor: '#22c55e', visualVariant: 'toxic', pitchRate: 0.94, maxHp: 3 },
  { id: 'm_33', name: 'عملاق الحجر الرطب', subtitle: 'بطيء الخطى لكنه صلب كالصخر', behavior: 'slow', speedMod: 0.8, radiusMod: 1.12, imageUrl: FACE_POOL_28[4], audioUrl: ENEMY_AUDIO_POOL[32], accentColor: '#f59e0b', visualVariant: 'amber', pitchRate: 0.82, maxHp: 4 },
  { id: 'm_34', name: 'مفتّش المختبر', subtitle: 'يمسح الغرف بدوريات متصلة لا تتوقف', behavior: 'patrolling', speedMod: 1.03, radiusMod: 1.04, imageUrl: FACE_POOL_28[5], audioUrl: ENEMY_AUDIO_POOL[33], accentColor: '#06b6d4', visualVariant: 'frost', pitchRate: 1.08, maxHp: 3 },
  { id: 'm_35', name: 'الكامن تحت الظل', subtitle: 'ينقض من الظلال السفلية عند الاقتراب', behavior: 'ambush', speedMod: 1.06, radiusMod: 0.98, imageUrl: SELECT_NEW_MONSTER_FACES[2], audioUrl: ENEMY_AUDIO_POOL[34], accentColor: '#dc2626', visualVariant: 'crimson', pitchRate: 0.88, maxHp: 3 },
  { id: 'm_36', name: 'مندفع الممرات السفلية', subtitle: 'يطلق صيحة ويطارد بأقصى سرعة', behavior: 'fast', speedMod: 1.18, radiusMod: 1.07, imageUrl: FACE_POOL_28[7], audioUrl: ENEMY_AUDIO_POOL[35], accentColor: '#d946ef', visualVariant: 'void', pitchRate: 1.14, maxHp: 3 },
  { id: 'm_37', name: 'حفّار الأعماق', subtitle: 'حارس بطيء يتبع الناجين بإصرار ثقيل', behavior: 'slow', speedMod: 0.77, radiusMod: 1.06, imageUrl: FACE_POOL_28[8], audioUrl: ENEMY_AUDIO_POOL[36], accentColor: '#f97316', visualVariant: 'amber', pitchRate: 0.83, maxHp: 4 },
  { id: 'm_38', name: 'صائد الصقيع', subtitle: 'يجمد الهدف لثلاث ثوانٍ قبل المطاردة', behavior: 'freezing', speedMod: 0.96, radiusMod: 1.12, imageUrl: SELECT_NEW_MONSTER_FACES[3], audioUrl: ENEMY_AUDIO_POOL[37], accentColor: '#38bdf8', visualVariant: 'frost', pitchRate: 0.95, maxHp: 3 },
  { id: 'm_39', name: 'المشرف المنسي', subtitle: 'يقف قرب المولدات ثم يباغتك فجأة', behavior: 'ambush', speedMod: 1.04, radiusMod: 1.01, imageUrl: FACE_POOL_28[10], audioUrl: ENEMY_AUDIO_POOL[38], accentColor: '#38bdf8', visualVariant: 'frost', pitchRate: 0.89, maxHp: 3 },
  { id: 'm_40', name: 'عدّاء الغسق', subtitle: 'مطارد سريع لا يفلت منه المتأخرون', behavior: 'fast', speedMod: 1.16, radiusMod: 1.12, imageUrl: FACE_POOL_28[11], audioUrl: ENEMY_AUDIO_POOL[39], accentColor: '#ef4444', visualVariant: 'crimson', pitchRate: 1.15, maxHp: 3 },
  { id: 'm_41', name: 'الشبح المتبخر', subtitle: 'يختفي خلف الضباب ويعود من جهة أخرى', behavior: 'disappearing', speedMod: 1.01, radiusMod: 1.08, imageUrl: SELECT_NEW_MONSTER_FACES[4], audioUrl: MONSTER_ABILITY_AUDIO_URL, accentColor: '#8b5cf6', visualVariant: 'void', pitchRate: 0.9, maxHp: 3 },
  { id: 'm_42', name: 'ناجي الفراغ', subtitle: 'يتحرك بدوريات دائمة في الطوابق العميقة', behavior: 'patrolling', speedMod: 1.04, radiusMod: 1.05, imageUrl: FACE_POOL_28[13], audioUrl: ENEMY_AUDIO_POOL[41], accentColor: '#84cc16', visualVariant: 'toxic', pitchRate: 1.1, maxHp: 3 },
  { id: 'm_43', name: 'المراقب المزدوج', subtitle: 'ينتظر في الزوايا ثم يهاجم بسرعة', behavior: 'ambush', speedMod: 1.05, radiusMod: 1.04, imageUrl: FACE_POOL_28[14], audioUrl: ENEMY_AUDIO_POOL[0], accentColor: '#fbbf24', visualVariant: 'amber', pitchRate: 1.18, maxHp: 3 },
  { id: 'm_44', name: 'قناص الجليد', subtitle: 'يطلق نبضة جليدية تشل الحركة ٣ ثوانٍ', behavior: 'freezing', speedMod: 0.97, radiusMod: 1.14, imageUrl: SELECT_NEW_MONSTER_FACES[5], audioUrl: ENEMY_AUDIO_POOL[3], accentColor: '#7dd3fc', visualVariant: 'frost', pitchRate: 0.86, maxHp: 3 },
  { id: 'm_45', name: 'طيف السراب', subtitle: 'يختفي أثناء المطاردة ويعود في ممر مجاور', behavior: 'disappearing', speedMod: 1.04, radiusMod: 1.08, imageUrl: FACE_POOL_28[16], audioUrl: ENEMY_AUDIO_POOL[6], accentColor: '#6366f1', visualVariant: 'void', pitchRate: 1.12, maxHp: 3 },
  { id: 'm_46', name: 'حارس البهو الأخير', subtitle: 'يقوم بدوريات متصلة حول المسلّات القرمزية', behavior: 'patrolling', speedMod: 1.05, radiusMod: 1.1, imageUrl: FACE_POOL_28[17], audioUrl: ENEMY_AUDIO_POOL[9], accentColor: '#f43f5e', visualVariant: 'crimson', pitchRate: 0.82, maxHp: 3 },
  { id: 'm_47', name: 'كاسر الثلوج', subtitle: 'يثبت الناجي بالصقيع لثلاث ثوانٍ كاملة', behavior: 'freezing', speedMod: 0.98, radiusMod: 1.06, imageUrl: SELECT_NEW_MONSTER_FACES[6], audioUrl: ENEMY_AUDIO_POOL[12], accentColor: '#22d3ee', visualVariant: 'frost', pitchRate: 1.08, maxHp: 3 },
  { id: 'm_48', name: 'جبار العتبة', subtitle: 'ثقيل الحركة وعالي الصلابة أمام الطلقات', behavior: 'slow', speedMod: 0.81, radiusMod: 1.12, imageUrl: FACE_POOL_28[19], audioUrl: ENEMY_AUDIO_POOL[15], accentColor: '#f97316', visualVariant: 'amber', pitchRate: 0.84, maxHp: 4 },
  { id: 'm_49', name: 'المتتبع المتلاشي', subtitle: 'يتخفى بصمت ويعاود الظهور بعيداً عنك', behavior: 'disappearing', speedMod: 1.03, radiusMod: 1.14, imageUrl: FACE_POOL_28[20], audioUrl: MONSTER_ABILITY_AUDIO_URL, accentColor: '#4ade80', visualVariant: 'toxic', pitchRate: 1.06, maxHp: 3 },
  { id: 'm_50', name: 'سيد المتاهة الأخيرة', subtitle: 'أسرع مطاردي THE HUNT في العتبة الختامية', behavior: 'fast', speedMod: 1.2, radiusMod: 1.18, imageUrl: SELECT_NEW_MONSTER_FACES[7], audioUrl: ENEMY_AUDIO_POOL[21], accentColor: '#ff2e55', visualVariant: 'void', pitchRate: 0.88, maxHp: 4 },
];

/**
 * Pool of all 28 classic monster faces.
 */
export const CHASER_IMAGE_POOL: string[] = FACE_POOL_28;

/**
 * Wall posters & room decorations integrate all 40 featured new images alongside atmospheric wall art,
 * ensuring every uploaded new image appears visibly in the game world.
 */
export const WALL_POSTER_IMAGES: string[] = [
  ...NEW_FEATURED_IMAGES.map((entry) => entry.imageUrl),
  ...FACE_POOL_28,
];

export const ENEMY_IMAGE_POOL: string[] = [
  ...CHASER_IMAGE_POOL,
  ...SELECT_NEW_MONSTER_FACES,
  ...SPECIAL_MONSTER_COLLECTIBLES.map((s) => s.imageUrl),
];

const ROSTER_BY_ID = new Map(MONSTER_ROSTER.map((m) => [m.id, m]));

/**
 * Assigns all 50 distinct monsters (5 per level × 10 levels = 50) without duplicate face images per level.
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

  for (let attempt = 0; attempt < 30; attempt++) {
    const remaining = shuffle(MONSTER_ROSTER);
    const buckets: MonsterRosterEntry[][] = Array.from({ length: 10 }, () => []);
    const usedImages: Set<string>[] = Array.from({ length: 10 }, () => new Set<string>());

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
  MENU_MUSIC_URL,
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
      maxHp: entry.maxHp,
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
