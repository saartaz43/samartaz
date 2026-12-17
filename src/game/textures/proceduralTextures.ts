import * as THREE from 'three';
import { LevelId } from '../types';

export interface LevelTextureSet {
  wall: THREE.CanvasTexture;
  floor: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  pipe: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function addCracksAndGrime(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  count = 6
): void {
  ctx.strokeStyle = 'rgba(20, 16, 12, 0.38)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < count; i++) {
    let x = rand() * 512;
    let y = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 38;
      y += 12 + rand() * 28;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function createWallCanvas(levelId: LevelId, rand: () => number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (levelId === 0) {
    ctx.fillStyle = '#c8b45a';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? 'rgba(155, 134, 52, 0.28)' : 'rgba(220, 202, 108, 0.16)';
      ctx.fillRect(x, 0, 14, 512);
    }
    ctx.strokeStyle = 'rgba(138, 118, 42, 0.24)';
    ctx.lineWidth = 2;
    for (let y = 24; y < 480; y += 64) {
      for (let x = 16; x < 512; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x + 12, y);
        ctx.lineTo(x, y + 14);
        ctx.lineTo(x - 12, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(70, 56, 18, 0.05)' : 'rgba(245, 232, 160, 0.04)';
      ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
    addCracksAndGrime(ctx, rand, 4);
    const damp = ctx.createLinearGradient(0, 385, 0, 512);
    damp.addColorStop(0, 'rgba(65, 52, 20, 0)');
    damp.addColorStop(1, 'rgba(42, 34, 14, 0.72)');
    ctx.fillStyle = damp;
    ctx.fillRect(0, 385, 512, 127);
    ctx.fillStyle = '#4e4226';
    ctx.fillRect(0, 488, 512, 24);
  } else if (levelId === 1) {
    ctx.fillStyle = '#6f7378';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2400; i++) {
      const shade = rand() > 0.5 ? 'rgba(30,32,36,0.12)' : 'rgba(180,186,194,0.08)';
      ctx.fillStyle = shade;
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 4, 2 + rand() * 4);
    }
    ctx.strokeStyle = 'rgba(32,35,40,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeRect(256, 0, 256, 256);
    ctx.strokeRect(0, 256, 256, 256);
    ctx.strokeRect(256, 256, 256, 256);
    addCracksAndGrime(ctx, rand, 6);
    ctx.fillStyle = 'rgba(196, 154, 42, 0.55)';
    ctx.fillRect(0, 310, 512, 22);
    ctx.fillStyle = '#383b40';
    ctx.fillRect(0, 476, 512, 36);
  } else if (levelId === 2) {
    ctx.fillStyle = '#424846';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) {
      const y = row * 32;
      const offset = (row % 2) * 32;
      for (let x = -32; x < 512; x += 64) {
        const tone = 52 + Math.floor(rand() * 20);
        ctx.fillStyle = `rgb(${tone}, ${tone + 5}, ${tone + 2})`;
        ctx.fillRect(x + offset + 2, y + 2, 60, 28);
      }
    }
    for (let s = 0; s < 14; s++) {
      const sx = rand() * 512;
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, 'rgba(18, 28, 24, 0.55)');
      grad.addColorStop(1, 'rgba(14, 22, 18, 0.15)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx, 0, 6 + rand() * 14, 512);
    }
  } else if (levelId === 3) {
    ctx.fillStyle = '#39404a';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = x % 128 === 0 ? 'rgba(24, 28, 34, 0.45)' : 'rgba(84, 96, 112, 0.18)';
      ctx.fillRect(x, 0, 8, 512);
    }
    for (let i = 0; i < 1000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(190,210,235,0.05)';
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
    ctx.fillStyle = '#c49622';
    ctx.fillRect(0, 356, 512, 34);
    ctx.fillStyle = '#181a1f';
    for (let x = -64; x < 576; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 356);
      ctx.lineTo(x + 24, 356);
      ctx.lineTo(x + 8, 390);
      ctx.lineTo(x - 16, 390);
      ctx.closePath();
      ctx.fill();
    }
  } else if (levelId === 4) {
    ctx.fillStyle = '#8b8f8c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(40,44,48,0.06)' : 'rgba(220,224,220,0.05)';
      ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
    addCracksAndGrime(ctx, rand, 5);
    ctx.fillStyle = '#6f7473';
    ctx.fillRect(0, 328, 512, 184);
    ctx.fillStyle = '#474b4d';
    ctx.fillRect(0, 316, 512, 16);
    ctx.fillRect(0, 486, 512, 26);
  } else if (levelId === 5) {
    ctx.fillStyle = '#3b4f5e';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 128) {
        const shade = 52 + Math.floor(rand() * 20);
        ctx.fillStyle = `rgba(${shade - 6}, ${shade + 12}, ${shade + 26}, 0.55)`;
        ctx.fillRect(x + 2, y + 2, 124, 60);
      }
    }
    for (let s = 0; s < 18; s++) {
      const sx = rand() * 512;
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, 'rgba(18, 36, 48, 0.25)');
      g.addColorStop(0.65, 'rgba(20, 56, 58, 0.58)');
      g.addColorStop(1, 'rgba(10, 24, 34, 0.88)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, 0, 8 + rand() * 16, 512);
    }
    const waterLine = ctx.createLinearGradient(0, 320, 0, 512);
    waterLine.addColorStop(0, 'rgba(16, 48, 52, 0)');
    waterLine.addColorStop(0.25, 'rgba(18, 64, 58, 0.65)');
    waterLine.addColorStop(1, 'rgba(8, 22, 32, 0.92)');
    ctx.fillStyle = waterLine;
    ctx.fillRect(0, 320, 512, 192);
  } else if (levelId === 6) {
    ctx.fillStyle = '#8f6944';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      const off = (row % 2) * 64;
      for (let x = -64; x < 512; x += 128) {
        const r = 128 + Math.floor(rand() * 28);
        const g = 92 + Math.floor(rand() * 22);
        const b = 56 + Math.floor(rand() * 16);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x + off + 3, y + 3, 122, 58);
      }
    }
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(48, 30, 14, 0.14)' : 'rgba(218, 178, 124, 0.1)';
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2 + rand() * 3);
    }
    addCracksAndGrime(ctx, rand, 8);
    const sandDrift = ctx.createLinearGradient(0, 380, 0, 512);
    sandDrift.addColorStop(0, 'rgba(168, 124, 72, 0)');
    sandDrift.addColorStop(1, 'rgba(148, 106, 62, 0.85)');
    ctx.fillStyle = sandDrift;
    ctx.fillRect(0, 380, 512, 132);
  } else if (levelId === 7) {
    // Level 7: The Hospital — sterile faded cream upper wall + mint-teal hospital tiled lower dado + rust stains
    ctx.fillStyle = '#9ca8a4';
    ctx.fillRect(0, 0, 512, 290);
    ctx.fillStyle = '#476863';
    ctx.fillRect(0, 290, 512, 222);
    // Ceramic tiles in lower half
    ctx.strokeStyle = 'rgba(22, 36, 34, 0.42)';
    ctx.lineWidth = 2;
    for (let y = 290; y < 512; y += 36) {
      for (let x = 0; x < 512; x += 48) {
        ctx.strokeRect(x, y, 48, 36);
      }
    }
    // Red/teal emergency stripe
    ctx.fillStyle = '#732626';
    ctx.fillRect(0, 276, 512, 14);
    // Grime & dried stain spots
    for (let i = 0; i < 12; i++) {
      const sx = rand() * 512;
      const sy = 140 + rand() * 340;
      const r = 10 + rand() * 26;
      const gr = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
      gr.addColorStop(0, 'rgba(64, 18, 18, 0.36)');
      gr.addColorStop(1, 'rgba(64, 18, 18, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    addCracksAndGrime(ctx, rand, 6);
  } else if (levelId === 8) {
    // Level 8: The Underground — carved dark basalt cave rock & timber/iron mine ribs
    ctx.fillStyle = '#2d2621';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 12; row++) {
      const y = row * 43;
      const off = (row % 2) * 44;
      for (let x = -44; x < 512; x += 88) {
        const v = 34 + Math.floor(rand() * 22);
        ctx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 3})`;
        ctx.fillRect(x + off + 3, y + 3, 82, 37);
      }
    }
    // Deep damp earth seams and grit
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(10, 8, 6, 0.28)' : 'rgba(115, 86, 60, 0.1)';
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 4, 2 + rand() * 4);
    }
    // Iron vertical bracing seam
    ctx.fillStyle = '#3b2c20';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);
    addCracksAndGrime(ctx, rand, 10);
  } else {
    // Level 9: The Final Zone — obsidian void slabs with crimson & gilded fracture veins
    ctx.fillStyle = '#181016';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const shade = 18 + Math.floor(rand() * 14);
        ctx.fillStyle = `rgb(${shade + 8}, ${shade - 2}, ${shade + 6})`;
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
    // Crimson fracture veins across dark obsidian
    ctx.strokeStyle = 'rgba(210, 42, 78, 0.48)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 9; i++) {
      let x = rand() * 512;
      let y = rand() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 60;
        y += (rand() - 0.5) * 60;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(195, 42, 74, 0.55)';
    ctx.fillRect(0, 464, 512, 10);
    ctx.fillStyle = '#0d060b';
    ctx.fillRect(0, 474, 512, 38);
  }

  return c;
}

function createFloorCanvas(levelId: LevelId, rand: () => number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (levelId === 0) {
    ctx.fillStyle = '#7d6c3d';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 4) {
      for (let x = 0; x < 512; x += 4) {
        const n = rand();
        ctx.fillStyle =
          n < 0.35
            ? 'rgba(48, 40, 18, 0.3)'
            : n < 0.7
            ? 'rgba(160, 142, 84, 0.22)'
            : 'rgba(102, 88, 45, 0.2)';
        ctx.fillRect(x, y, 3, 3);
      }
    }
  } else if (levelId === 1) {
    ctx.fillStyle = '#53565b';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(25,27,30,0.18)' : 'rgba(135,140,148,0.12)';
      ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
    ctx.strokeStyle = 'rgba(26, 28, 32, 0.6)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeRect(256, 0, 256, 256);
    ctx.strokeRect(0, 256, 256, 256);
    ctx.strokeRect(256, 256, 256, 256);
  } else if (levelId === 2) {
    ctx.fillStyle = '#2c3331';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) {
      const gx = rand() * 512;
      const gy = rand() * 512;
      const r = 30 + rand() * 75;
      const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, r);
      grad.addColorStop(0, 'rgba(14, 22, 20, 0.55)');
      grad.addColorStop(1, 'rgba(14, 22, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(80,100,95,0.12)' : 'rgba(12,16,15,0.2)';
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
  } else if (levelId === 3) {
    ctx.fillStyle = '#252930';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#181b20';
    ctx.lineWidth = 6;
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        ctx.strokeRect(x, y, 128, 128);
      }
    }
    for (let y = 16; y < 512; y += 32) {
      for (let x = 16; x < 512; x += 32) {
        ctx.fillStyle = 'rgba(95, 110, 128, 0.14)';
        ctx.fillRect(x, y, 4, 4);
      }
    }
  } else if (levelId === 4) {
    ctx.fillStyle = '#474c54';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        const alt = ((x + y) / 128) % 2 === 0;
        ctx.fillStyle = alt ? 'rgba(30,34,40,0.18)' : 'rgba(120,128,140,0.08)';
        ctx.fillRect(x + 2, y + 2, 124, 124);
      }
    }
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = 'rgba(20,24,28,0.14)';
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
  } else if (levelId === 5) {
    ctx.fillStyle = '#182b38';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const tone = 24 + Math.floor(rand() * 14);
        ctx.fillStyle = `rgb(${tone}, ${tone + 18}, ${tone + 30})`;
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(95, 165, 200, 0.1)' : 'rgba(8, 16, 22, 0.24)';
      ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
  } else if (levelId === 6) {
    ctx.fillStyle = '#997044';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 14) {
      ctx.fillStyle = y % 28 === 0 ? 'rgba(125, 88, 52, 0.28)' : 'rgba(186, 144, 96, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.03 + y * 0.1) * 4);
      }
      ctx.lineTo(512, y + 8);
      ctx.lineTo(0, y + 8);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rand() > 0.45 ? 'rgba(56, 36, 18, 0.16)' : 'rgba(218, 176, 120, 0.12)';
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
  } else if (levelId === 7) {
    // Level 7: Checkerboard faded hospital linoleum tiles
    ctx.fillStyle = '#5c6b69';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const alt = ((x + y) / 64) % 2 === 0;
        ctx.fillStyle = alt ? '#6b7a77' : '#4a5755';
        ctx.fillRect(x + 1, y + 1, 62, 62);
      }
    }
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = rand() > 0.7 ? 'rgba(92, 24, 24, 0.12)' : 'rgba(18, 26, 24, 0.14)';
      ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
  } else if (levelId === 8) {
    // Level 8: Gravel & damp subterranean earth with rail/plank grooves
    ctx.fillStyle = '#251e19';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(10,8,6,0.34)' : 'rgba(88,68,50,0.18)';
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 4, 2 + rand() * 4);
    }
    ctx.fillStyle = 'rgba(54, 40, 28, 0.36)';
    for (let x = 64; x < 512; x += 128) {
      ctx.fillRect(x, 0, 12, 512);
    }
  } else {
    // Level 9: Dark obsidian geometric grid floor with glowing crimson veins
    ctx.fillStyle = '#120a0f';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(165, 32, 62, 0.35)';
    ctx.lineWidth = 3;
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        ctx.strokeRect(x, y, 128, 128);
      }
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rand() > 0.85 ? 'rgba(235, 58, 92, 0.12)' : 'rgba(6, 3, 6, 0.32)';
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
  }

  return c;
}

function createCeilingCanvas(levelId: LevelId, rand: () => number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (levelId === 0 || levelId === 4 || levelId === 7) {
    ctx.fillStyle = levelId === 0 ? '#b2aa8e' : levelId === 7 ? '#83918e' : '#7b8085';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = rand() > 0.3 ? 'rgba(50,52,48,0.3)' : 'rgba(225,222,205,0.2)';
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
    ctx.strokeStyle = levelId === 0 ? '#6e6856' : levelId === 7 ? '#4a5755' : '#4a4e52';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeRect(256, 0, 256, 256);
    ctx.strokeRect(0, 256, 256, 256);
    ctx.strokeRect(256, 256, 256, 256);
  } else if (levelId === 5) {
    ctx.fillStyle = '#1b2833';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(10, 18, 26, 0.72)';
    for (let x = 0; x < 512; x += 128) {
      ctx.fillRect(x, 0, 24, 512);
    }
  } else if (levelId === 8) {
    ctx.fillStyle = '#1d1814';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#33251b';
    for (let x = 0; x < 512; x += 128) {
      ctx.fillRect(x, 0, 26, 512);
    }
  } else if (levelId === 9) {
    ctx.fillStyle = '#11060b';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(180, 36, 70, 0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 480, 480);
  } else {
    ctx.fillStyle = levelId === 2 ? '#232826' : '#2d3138';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(14, 16, 20, 0.65)';
    for (let x = 0; x < 512; x += 128) {
      ctx.fillRect(x, 0, 22, 512);
    }
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = 'rgba(200,210,220,0.04)';
      ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
  }
  return c;
}

export function createLevelTextures(
  levelId: LevelId,
  width: number,
  height: number,
  maxAnisotropy: number
): LevelTextureSet {
  const rand = seededRand(42077 + levelId * 997);

  const wallCanvas = createWallCanvas(levelId, rand);
  const floorCanvas = createFloorCanvas(levelId, rand);
  const ceilingCanvas = createCeilingCanvas(levelId, rand);

  const pilCanvas = document.createElement('canvas');
  pilCanvas.width = 256;
  pilCanvas.height = 256;
  const pCtx = pilCanvas.getContext('2d')!;
  const pillarColors: Record<LevelId, string> = {
    0: '#b49f4f',
    1: '#64686e',
    2: '#3d4542',
    3: '#353c45',
    4: '#75797d',
    5: '#324857',
    6: '#855f3d',
    7: '#6e7e7b',
    8: '#362a21',
    9: '#211018',
  };
  pCtx.fillStyle = pillarColors[levelId];
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i++) {
    pCtx.fillStyle = rand() > 0.5 ? 'rgba(20,20,20,0.14)' : 'rgba(255,255,255,0.06)';
    pCtx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  pCtx.fillStyle =
    levelId === 1 || levelId === 3
      ? '#b58b24'
      : levelId === 5
      ? '#163038'
      : levelId === 6
      ? '#5e4024'
      : levelId === 7
      ? '#732626'
      : levelId === 9
      ? '#b8284e'
      : '#3a3525';
  pCtx.fillRect(0, 224, 256, 32);

  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wdCtx = woodCanvas.getContext('2d')!;
  wdCtx.fillStyle = levelId === 4 ? '#5c4b3b' : levelId === 8 ? '#473322' : '#6b5034';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    wdCtx.fillStyle = rand() > 0.5 ? 'rgba(35,22,12,0.2)' : 'rgba(130,96,60,0.12)';
    wdCtx.fillRect(0, y, 256, 2);
  }

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mCtx = metalCanvas.getContext('2d')!;
  mCtx.fillStyle =
    levelId === 3
      ? '#464d57'
      : levelId === 5
      ? '#3a4b57'
      : levelId === 7
      ? '#768482'
      : levelId === 9
      ? '#2b1922'
      : '#575c58';
  mCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    mCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    mCtx.fillRect(0, y, 256, 1);
  }

  const pipeCanvas = document.createElement('canvas');
  pipeCanvas.width = 256;
  pipeCanvas.height = 256;
  const ppCtx = pipeCanvas.getContext('2d')!;
  ppCtx.fillStyle = levelId === 5 ? '#3e5661' : levelId === 9 ? '#3d1c28' : '#4e5954';
  ppCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    ppCtx.fillStyle = 'rgba(122, 68, 36, 0.28)';
    ppCtx.beginPath();
    ppCtx.arc(rand() * 256, rand() * 256, 6 + rand() * 18, 0, Math.PI * 2);
    ppCtx.fill();
  }

  const wall = configureColorTexture(wallCanvas, 1, 1, maxAnisotropy);
  const floor = configureColorTexture(floorCanvas, width, height, maxAnisotropy);
  const ceiling = configureColorTexture(ceilingCanvas, width, height, maxAnisotropy);
  const pillar = configureColorTexture(pilCanvas, 1, 1, maxAnisotropy);
  const wood = configureColorTexture(woodCanvas, 1, 1, maxAnisotropy);
  const metal = configureColorTexture(metalCanvas, 1, 1, maxAnisotropy);
  const pipe = configureColorTexture(pipeCanvas, 2, 1, maxAnisotropy);

  return {
    wall,
    floor,
    ceiling,
    pillar,
    wood,
    metal,
    pipe,
    dispose: () => {
      wall.dispose();
      floor.dispose();
      ceiling.dispose();
      pillar.dispose();
      wood.dispose();
      metal.dispose();
      pipe.dispose();
    },
  };
}
