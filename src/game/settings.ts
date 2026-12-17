import {
  assignMonstersAcrossLevels,
  SPECIAL_MONSTER_COLLECTIBLES,
} from './assets/GameAssets';
import { GameSettings, LevelId, SavedProgress } from './types';
import { COLLECTIBLES_PER_LEVEL, TOTAL_COLLECTIBLES_ALL_LEVELS } from './world/MazeGenerator';

const SETTINGS_STORAGE_KEY = 'the_hunt_settings_v4';
const PROGRESS_STORAGE_KEY = 'the_hunt_progress_v4';
const BEST_TIME_STORAGE_KEY = 'the_hunt_best_time_v3';
const MONSTER_ALBUM_STORAGE_KEY = 'the_hunt_monster_album_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.05,
  masterVolume: 0.78,
  musicVolume: 0.48,
  fov: 80,
  graphicsQuality: 'balanced',
  headBob: true,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      mouseSensitivity:
        typeof parsed.mouseSensitivity === 'number'
          ? Math.min(2.5, Math.max(0.3, parsed.mouseSensitivity))
          : DEFAULT_SETTINGS.mouseSensitivity,
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.masterVolume))
          : DEFAULT_SETTINGS.masterVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      fov:
        typeof parsed.fov === 'number'
          ? Math.min(100, Math.max(65, parsed.fov))
          : DEFAULT_SETTINGS.fov,
      graphicsQuality:
        parsed.graphicsQuality === 'performance' ||
        parsed.graphicsQuality === 'balanced' ||
        parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
      headBob:
        typeof parsed.headBob === 'boolean' ? parsed.headBob : DEFAULT_SETTINGS.headBob,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedProgress(): SavedProgress | null {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed.currentLevel !== 'number' ||
      parsed.currentLevel < 0 ||
      parsed.currentLevel > 9
    ) {
      return null;
    }
    const levelId = parsed.currentLevel as LevelId;
    const assignments =
      parsed.levelEnemyAssignments &&
      Array.isArray(parsed.levelEnemyAssignments[0]) &&
      Array.isArray(parsed.levelEnemyAssignments[9])
        ? parsed.levelEnemyAssignments
        : assignMonstersAcrossLevels();

    const solvedPuzzleIndices = Array.isArray(parsed.solvedPuzzleIndices)
      ? parsed.solvedPuzzleIndices.filter(
          (n: unknown): n is number => typeof n === 'number' && n >= 0 && n <= 2
        )
      : [];

    return {
      currentLevel: levelId,
      collectedCount:
        typeof parsed.collectedCount === 'number'
          ? Math.max(0, Math.min(COLLECTIBLES_PER_LEVEL, parsed.collectedCount))
          : 0,
      totalCollectedAllLevels:
        typeof parsed.totalCollectedAllLevels === 'number'
          ? Math.max(0, Math.min(TOTAL_COLLECTIBLES_ALL_LEVELS, parsed.totalCollectedAllLevels))
          : levelId * COLLECTIBLES_PER_LEVEL,
      solvedPuzzleIndices,
      bandages:
        typeof parsed.bandages === 'number' && Number.isFinite(parsed.bandages)
          ? Math.max(0, Math.min(20, Math.round(parsed.bandages)))
          : 0,
      battery:
        typeof parsed.battery === 'number' && Number.isFinite(parsed.battery)
          ? Math.max(0, Math.min(100, parsed.battery))
          : 100,
      ammoInMag:
        typeof parsed.ammoInMag === 'number' && Number.isFinite(parsed.ammoInMag)
          ? Math.max(0, Math.min(6, Math.round(parsed.ammoInMag)))
          : 6,
      ammoReserve:
        typeof parsed.ammoReserve === 'number' && Number.isFinite(parsed.ammoReserve)
          ? Math.max(0, Math.min(18, Math.round(parsed.ammoReserve)))
          : 6,
      elapsedSeconds:
        typeof parsed.elapsedSeconds === 'number' && parsed.elapsedSeconds >= 0
          ? parsed.elapsedSeconds
          : 0,
      energy:
        typeof parsed.energy === 'number' && Number.isFinite(parsed.energy)
          ? Math.max(0, Math.min(500, parsed.energy))
          : 100,
      flashlightOn: typeof parsed.flashlightOn === 'boolean' ? parsed.flashlightOn : true,
      levelEnemyAssignments: assignments,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadBestTime(): number | null {
  try {
    const raw = localStorage.getItem(BEST_TIME_STORAGE_KEY);
    if (!raw) return null;
    const val = Number(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

export function saveBestTimeIfFaster(seconds: number): { isNewBest: boolean; bestTime: number } {
  const existing = loadBestTime();
  if (existing === null || seconds < existing) {
    try {
      localStorage.setItem(BEST_TIME_STORAGE_KEY, seconds.toFixed(2));
    } catch {
      // Ignore storage quota errors
    }
    return { isNewBest: true, bestTime: seconds };
  }
  return { isNewBest: false, bestTime: existing };
}

const VALID_SPECIAL_IDS = new Set(SPECIAL_MONSTER_COLLECTIBLES.map((s) => s.id));

export function loadMonsterAlbum(): string[] {
  try {
    const raw = localStorage.getItem(MONSTER_ALBUM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique = new Set<string>();
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_SPECIAL_IDS.has(item)) {
        unique.add(item);
      }
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

export function saveMonsterAlbum(ids: string[]): string[] {
  const unique = Array.from(new Set(ids.filter((id) => VALID_SPECIAL_IDS.has(id))));
  try {
    localStorage.setItem(MONSTER_ALBUM_STORAGE_KEY, JSON.stringify(unique));
  } catch {
    // Ignore storage quota errors
  }
  return unique;
}

export function markSpecialMonsterCollected(id: string): string[] {
  const current = loadMonsterAlbum();
  if (!current.includes(id) && VALID_SPECIAL_IDS.has(id)) {
    current.push(id);
    return saveMonsterAlbum(current);
  }
  return current;
}

export function clearMonsterAlbum(): void {
  try {
    localStorage.removeItem(MONSTER_ALBUM_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
