import * as THREE from 'three';
import { MonsterFaceStyle } from '../types';

export interface LoadedMonsterPhoto {
  texture: THREE.Texture;
  aspect: number;
  fallbackPreviewUrl?: string;
}

export function createProceduralFaceTexture(
  style: MonsterFaceStyle,
  accentColor: string
): LoadedMonsterPhoto {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070708';
  ctx.fillRect(0, 0, 512, 512);

  if (style === 'smiler') {
    ctx.shadowColor = '#fff7c2';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#fff9d6';

    ctx.beginPath();
    ctx.ellipse(168, 184, 32, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(344, 184, 32, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#060607';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(168, 188, 10, 0, Math.PI * 2);
    ctx.arc(344, 188, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fff9d6';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(92, 292);
    ctx.quadraticCurveTo(256, 448, 420, 292);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(104, 298);
    ctx.quadraticCurveTo(256, 372, 408, 298);
    ctx.stroke();

    ctx.lineWidth = 6;
    for (let x = 140; x <= 372; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 308);
      ctx.lineTo(x, 372);
      ctx.stroke();
    }
  } else if (style === 'hound') {
    ctx.fillStyle = '#252124';
    ctx.beginPath();
    ctx.ellipse(256, 256, 172, 204, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#050506';
    ctx.beginPath();
    ctx.ellipse(180, 212, 48, 36, -0.18, 0, Math.PI * 2);
    ctx.ellipse(332, 212, 48, 36, 0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accentColor || '#ff3b30';
    ctx.beginPath();
    ctx.arc(184, 214, 13, 0, Math.PI * 2);
    ctx.arc(328, 214, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#070607';
    ctx.beginPath();
    ctx.ellipse(256, 356, 64, 84, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b9b2a4';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(256 + i * 22 - 8, 284);
      ctx.lineTo(256 + i * 22 + 8, 284);
      ctx.lineTo(256 + i * 22, 324);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    for (let y = 0; y < 512; y += 8) {
      const lum = Math.floor(Math.random() * 52);
      ctx.fillStyle = `rgb(${lum}, ${lum + 8}, ${lum + 6})`;
      ctx.fillRect(0, y, 512, 6);
    }
    ctx.fillStyle = '#080909';
    ctx.fillRect(116, 144, 96, 76);
    ctx.fillRect(300, 144, 96, 76);
    ctx.fillStyle = accentColor || '#76e8c6';
    ctx.fillRect(152, 172, 24, 24);
    ctx.fillRect(336, 172, 24, 24);

    ctx.fillStyle = '#080909';
    ctx.fillRect(144, 296, 224, 108);
    ctx.fillStyle = '#c8dbd4';
    for (let x = 156; x < 360; x += 28) {
      ctx.fillRect(x, 304, 16, 32);
      ctx.fillRect(x, 364, 16, 32);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  let fallbackPreviewUrl: string | undefined;
  try {
    if (typeof canvas.toDataURL === 'function') {
      fallbackPreviewUrl = canvas.toDataURL('image/png');
    }
  } catch {
    fallbackPreviewUrl = undefined;
  }

  return { texture, aspect: 1, fallbackPreviewUrl };
}

const sharedPosterCache = new Map<string, Promise<LoadedMonsterPhoto>>();
const failedImageUrls = new Set<string>();
let cachedMissingFallbackUrl: string | null = null;

export function getMissingImageFallbackUrl(): string {
  if (cachedMissingFallbackUrl) return cachedMissingFallbackUrl;
  const fallback = createProceduralFaceTexture('custom', '#a89660');
  fallback.texture.dispose();
  cachedMissingFallbackUrl = fallback.fallbackPreviewUrl || '';
  return cachedMissingFallbackUrl;
}

/**
 * Shared cached loader for wall posters across levels so dozens of posters
 * reuse the exact same uploaded GPU texture without duplicate network/GPU allocations.
 */
export function loadSharedPosterTexture(imageUrl: string): Promise<LoadedMonsterPhoto> {
  const existing = sharedPosterCache.get(imageUrl);
  if (existing) return existing;

  const promise = loadMonsterFaceTexture(imageUrl, 'custom', '#a89660');
  sharedPosterCache.set(imageUrl, promise);
  return promise;
}

/**
 * Loads the EXACT uploaded photograph without altering, distorting, or obscuring the person's face.
 * Preserves original aspect ratio so the floating 2D billboard displays the real photo cleanly.
 */
export function loadMonsterFaceTexture(
  faceImageUrl: string | undefined,
  fallbackStyle: MonsterFaceStyle,
  accentColor: string
): Promise<LoadedMonsterPhoto> {
  if (!faceImageUrl || failedImageUrls.has(faceImageUrl)) {
    return Promise.resolve(createProceduralFaceTexture(fallbackStyle, accentColor));
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(faceImageUrl)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      const iw = img.naturalWidth || img.width || 512;
      const ih = img.naturalHeight || img.height || 512;
      const aspect = Math.max(0.5, Math.min(2.0, iw / ih));

      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;

      resolve({
        texture: tex,
        aspect,
        fallbackPreviewUrl: faceImageUrl,
      });
    };
    img.onerror = () => {
      failedImageUrls.add(faceImageUrl);
      resolve(createProceduralFaceTexture(fallbackStyle, accentColor));
    };
    img.src = faceImageUrl;
  });
}

/**
 * Creates a soft radial eerie glow / dark drop-shadow aura texture placed behind the floating 2D photograph.
 */
export function createPhotoAuraTexture(accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  grad.addColorStop(0.55, hexToRgba(accentColor || '#e6c34c', 0.42));
  grad.addColorStop(0.82, hexToRgba(accentColor || '#e6c34c', 0.14));
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(230, 195, 76, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
