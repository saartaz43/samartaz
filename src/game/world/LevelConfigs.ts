import type { LevelId } from '../types.ts';

export type AmbientMode =
  | 'lobby'
  | 'warehouse'
  | 'pipes'
  | 'electrical'
  | 'office'
  | 'waterworld'
  | 'desert'
  | 'hospital'
  | 'underground'
  | 'finalzone';

export interface LevelConfig {
  id: LevelId;
  titleAr: string;
  subtitleAr: string;
  descriptionAr: string;
  width: number;
  height: number;
  cellSize: number;
  wallHeight: number;
  fogColor: number;
  fogDensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  dirIntensity: number;
  fixtureColor: number;
  lightColor: number;
  lightIntensity: number;
  lightRange: number;
  flickerChance: number;
  hasSteam: boolean;
  hasElectricalFlashes: boolean;
  isOutdoor?: boolean;
  ambientMode: AmbientMode;
}

export const ALL_LEVEL_IDS: LevelId[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const TOTAL_LEVELS = ALL_LEVEL_IDS.length;

export const LEVEL_CONFIGS: Record<LevelId, LevelConfig> = {
  0: {
    id: 0,
    titleAr: 'المستوى ٠ — الردهة الصفراء',
    subtitleAr: 'متاهة الجدران الصفراء والسجاد الرطب',
    descriptionAr:
      'قاعات واسعة متشابكة بجدران صفراء رطبة وأضواء فلورسنت متقطعة تخفي الألغاز والظلال.',
    width: 29,
    height: 29,
    cellSize: 3.7,
    wallHeight: 3.35,
    fogColor: 0x0f0c05,
    fogDensity: 0.072,
    hemiSkyColor: 0x8a773c,
    hemiGroundColor: 0x171207,
    hemiIntensity: 0.25,
    dirIntensity: 0.14,
    fixtureColor: 0xffe89e,
    lightColor: 0xffd97d,
    lightIntensity: 3.25,
    lightRange: 16.5,
    flickerChance: 0.62,
    hasSteam: false,
    hasElectricalFlashes: false,
    ambientMode: 'lobby',
  },
  1: {
    id: 1,
    titleAr: 'المستوى ١ — المنطقة الصالحة للسكن',
    subtitleAr: 'مستودعات خرسانية مظلمة وممرات صناعية',
    descriptionAr:
      'مجمع مستودعات خرساني ضخم تتقاطع ممراته مع غرف الشحن والأعمدة الثقيلة.',
    width: 31,
    height: 31,
    cellSize: 4.1,
    wallHeight: 4.3,
    fogColor: 0x090b0f,
    fogDensity: 0.066,
    hemiSkyColor: 0x5c6875,
    hemiGroundColor: 0x111317,
    hemiIntensity: 0.23,
    dirIntensity: 0.14,
    fixtureColor: 0xc2d0de,
    lightColor: 0xb8c8d8,
    lightIntensity: 3.2,
    lightRange: 17.5,
    flickerChance: 0.55,
    hasSteam: false,
    hasElectricalFlashes: false,
    ambientMode: 'warehouse',
  },
  2: {
    id: 2,
    titleAr: 'المستوى ٢ — أحلام الأنابيب',
    subtitleAr: 'أنفاق تحت الأرض وأبخرة خانقة',
    descriptionAr:
      'شبكة صيانة متشعبة تغطيها أنابيب صدئة وغرف ضخ وأبخرة متقطعة ومسارات هروب بديلة.',
    width: 29,
    height: 29,
    cellSize: 3.45,
    wallHeight: 3.1,
    fogColor: 0x060a09,
    fogDensity: 0.084,
    hemiSkyColor: 0x3b524b,
    hemiGroundColor: 0x090f0d,
    hemiIntensity: 0.2,
    dirIntensity: 0.12,
    fixtureColor: 0x89aba1,
    lightColor: 0x87b3a7,
    lightIntensity: 2.8,
    lightRange: 15.0,
    flickerChance: 0.72,
    hasSteam: true,
    hasElectricalFlashes: false,
    ambientMode: 'pipes',
  },
  3: {
    id: 3,
    titleAr: 'المستوى ٣ — المحطة الكهربائية',
    subtitleAr: 'مولدات صاخبة وشرارات وانقطاع مفاجئ للضوء',
    descriptionAr:
      'محطة طاقة شاسعة تضم قاعات توربينات وممرات صيانة وسط وميض الشرارات الكهربائية.',
    width: 31,
    height: 31,
    cellSize: 3.95,
    wallHeight: 3.9,
    fogColor: 0x06090f,
    fogDensity: 0.078,
    hemiSkyColor: 0x445a78,
    hemiGroundColor: 0x0b0d14,
    hemiIntensity: 0.21,
    dirIntensity: 0.13,
    fixtureColor: 0x99bef5,
    lightColor: 0x8cb3f5,
    lightIntensity: 2.9,
    lightRange: 16.0,
    flickerChance: 0.84,
    hasSteam: false,
    hasElectricalFlashes: true,
    ambientMode: 'electrical',
  },
  4: {
    id: 4,
    titleAr: 'المستوى ٤ — المكتب المهجور',
    subtitleAr: 'مكاتب باردة وصمت ثقيل وأجهزة محطمة',
    descriptionAr:
      'طابق مكاتب إداري فسيح بقاعات اجتماعات وأجنحة مقسمة تخيم عليها الكآبة.',
    width: 31,
    height: 31,
    cellSize: 3.9,
    wallHeight: 3.25,
    fogColor: 0x090b10,
    fogDensity: 0.074,
    hemiSkyColor: 0x5c6b7a,
    hemiGroundColor: 0x0e1217,
    hemiIntensity: 0.23,
    dirIntensity: 0.14,
    fixtureColor: 0xc2d4e3,
    lightColor: 0xb0c6d9,
    lightIntensity: 3.1,
    lightRange: 16.5,
    flickerChance: 0.62,
    hasSteam: false,
    hasElectricalFlashes: false,
    ambientMode: 'office',
  },
  5: {
    id: 5,
    titleAr: 'المستوى ٥ — عالم المياه',
    subtitleAr: 'ممرات مغمورة بالمياه وأنابيب متساقطة في الظلام',
    descriptionAr:
      'خزانات وأحواض تحت الأرض متصلة بممرات غارقة بأعماق متفاوتة تخفي الخطر تحت السطح.',
    width: 31,
    height: 31,
    cellSize: 4.0,
    wallHeight: 3.85,
    fogColor: 0x050e17,
    fogDensity: 0.076,
    hemiSkyColor: 0x3b6787,
    hemiGroundColor: 0x06131f,
    hemiIntensity: 0.25,
    dirIntensity: 0.15,
    fixtureColor: 0x87d0f5,
    lightColor: 0x6ec3f0,
    lightIntensity: 3.2,
    lightRange: 17.0,
    flickerChance: 0.58,
    hasSteam: false,
    hasElectricalFlashes: false,
    ambientMode: 'waterworld',
  },
  6: {
    id: 6,
    titleAr: 'المستوى ٦ — الصحراء المهجورة',
    subtitleAr: 'كثبان رملية معزولة ومبانٍ مدمرة تحت الغسق',
    descriptionAr:
      'مجمع أطلال صحراوي واسع تحيط به الرمال وأبراج المراقبة المتهالكة تحت سماء الغسق.',
    width: 33,
    height: 33,
    cellSize: 4.15,
    wallHeight: 3.5,
    fogColor: 0x1b1209,
    fogDensity: 0.052,
    hemiSkyColor: 0x82562d,
    hemiGroundColor: 0x1f140a,
    hemiIntensity: 0.31,
    dirIntensity: 0.24,
    fixtureColor: 0xffbd73,
    lightColor: 0xf2a65a,
    lightIntensity: 3.45,
    lightRange: 19.0,
    flickerChance: 0.48,
    hasSteam: false,
    hasElectricalFlashes: false,
    isOutdoor: true,
    ambientMode: 'desert',
  },
  7: {
    id: 7,
    titleAr: 'المستوى ٧ — المستشفى المهجور',
    subtitleAr: 'عنابر معقمة مهجورة وأجهزة مراقبة تنبض في الظلام',
    descriptionAr:
      'مستشفى مترامي الأطراف يضم أجنحة مرضى وغرف عمليات مهجورة تفوح منها رائحة الصدأ والرهبة.',
    width: 31,
    height: 31,
    cellSize: 3.85,
    wallHeight: 3.35,
    fogColor: 0x071010,
    fogDensity: 0.075,
    hemiSkyColor: 0x5c847f,
    hemiGroundColor: 0x0c1414,
    hemiIntensity: 0.24,
    dirIntensity: 0.14,
    fixtureColor: 0xc2fff6,
    lightColor: 0x9ef5e8,
    lightIntensity: 3.15,
    lightRange: 17.0,
    flickerChance: 0.7,
    hasSteam: false,
    hasElectricalFlashes: false,
    ambientMode: 'hospital',
  },
  8: {
    id: 8,
    titleAr: 'المستوى ٨ — الأعماق السفلية',
    subtitleAr: 'كهوف محفورة وأقواس حديدية تحت أعماق السحيق',
    descriptionAr:
      'ممرات منجمية وأنفاق صخرية عميقة تتشعب بين كهوف صامتة ومصابيح كهرمانية باهتة.',
    width: 33,
    height: 33,
    cellSize: 3.8,
    wallHeight: 3.6,
    fogColor: 0x0b0806,
    fogDensity: 0.082,
    hemiSkyColor: 0x5a4533,
    hemiGroundColor: 0x0d0907,
    hemiIntensity: 0.19,
    dirIntensity: 0.11,
    fixtureColor: 0xffb36b,
    lightColor: 0xf59947,
    lightIntensity: 2.85,
    lightRange: 15.5,
    flickerChance: 0.66,
    hasSteam: true,
    hasElectricalFlashes: false,
    ambientMode: 'underground',
  },
  9: {
    id: 9,
    titleAr: 'المستوى ٩ — المنطقة الأخيرة',
    subtitleAr: 'عتبة الفراغ القرمزي والمسلّات المعلقة',
    descriptionAr:
      'المتاهة الختامية حيث ينهار الواقع وسط جدران الأوبسيديان الداكنة ومطاردة لا ترحم.',
    width: 33,
    height: 33,
    cellSize: 4.05,
    wallHeight: 4.2,
    fogColor: 0x110509,
    fogDensity: 0.068,
    hemiSkyColor: 0x6b283a,
    hemiGroundColor: 0x12060a,
    hemiIntensity: 0.24,
    dirIntensity: 0.15,
    fixtureColor: 0xff8da6,
    lightColor: 0xff5e7e,
    lightIntensity: 3.25,
    lightRange: 18.0,
    flickerChance: 0.78,
    hasSteam: false,
    hasElectricalFlashes: true,
    ambientMode: 'finalzone',
  },
};
