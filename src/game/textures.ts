import * as THREE from 'three';

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  asphaltX: THREE.CanvasTexture;
  asphaltZ: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  facadeWarm: THREE.CanvasTexture;
  facadeConcrete: THREE.CanvasTexture;
  facadeGlass: THREE.CanvasTexture;
  facadeBazaar: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(
  maxAnisotropy: number
): ProceduralTextureSet {
  // Asphalt (Z-aligned road)
  const makeAsphalt = (horizontal: boolean) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#2c2f36';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const v = 34 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    ctx.fillStyle = '#d4d4d8';
    if (horizontal) {
      ctx.fillRect(0, 12, 256, 4);
      ctx.fillRect(0, 240, 256, 4);
      ctx.fillStyle = '#f59e0b';
      for (let x = 10; x < 256; x += 64) {
        ctx.fillRect(x, 124, 34, 8);
      }
    } else {
      ctx.fillRect(12, 0, 4, 256);
      ctx.fillRect(240, 0, 4, 256);
      ctx.fillStyle = '#f59e0b';
      for (let y = 10; y < 256; y += 64) {
        ctx.fillRect(124, y, 8, 34);
      }
    }
    return finalizeColorTex(c, maxAnisotropy, 1, 1);
  };

  // Sidewalk tiles
  const swC = document.createElement('canvas');
  swC.width = 128;
  swC.height = 128;
  const swCtx = swC.getContext('2d')!;
  swCtx.fillStyle = '#a3a098';
  swCtx.fillRect(0, 0, 128, 128);
  swCtx.strokeStyle = '#78746c';
  swCtx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    swCtx.beginPath();
    swCtx.moveTo(i, 0);
    swCtx.lineTo(i, 128);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, i);
    swCtx.lineTo(128, i);
    swCtx.stroke();
  }
  for (let i = 0; i < 900; i++) {
    const v = 135 + Math.floor(Math.random() * 40);
    swCtx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.4)`;
    swCtx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const sidewalk = finalizeColorTex(swC, maxAnisotropy, 12, 12);

  // Grass
  const grC = document.createElement('canvas');
  grC.width = 256;
  grC.height = 256;
  const grCtx = grC.getContext('2d')!;
  grCtx.fillStyle = '#426b39';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const g = 88 + Math.floor(Math.random() * 42);
    const r = Math.floor(g * 0.58);
    const b = Math.floor(g * 0.44);
    grCtx.fillStyle = `rgb(${r},${g},${b})`;
    grCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const grass = finalizeColorTex(grC, maxAnisotropy, 24, 24);

  // Sand
  const snC = document.createElement('canvas');
  snC.width = 256;
  snC.height = 256;
  const snCtx = snC.getContext('2d')!;
  snCtx.fillStyle = '#d6ba8a';
  snCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    const v = 195 + Math.floor(Math.random() * 38);
    snCtx.fillStyle = `rgba(${v},${v - 22},${v - 62},0.5)`;
    snCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sand = finalizeColorTex(snC, maxAnisotropy, 18, 5);

  // Water ripples
  const wtC = document.createElement('canvas');
  wtC.width = 256;
  wtC.height = 256;
  const wtCtx = wtC.getContext('2d')!;
  wtCtx.fillStyle = '#0e5b78';
  wtCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    wtCtx.fillStyle = y % 16 === 0 ? 'rgba(56,189,248,0.22)' : 'rgba(12,74,110,0.35)';
    wtCtx.fillRect(0, y, 256, 4);
    for (let x = 0; x < 256; x += 28) {
      wtCtx.fillStyle = 'rgba(224,242,254,0.18)';
      wtCtx.fillRect((x + y * 3) % 256, y, 16, 2);
    }
  }
  const water = finalizeColorTex(wtC, maxAnisotropy, 20, 12);

  // Building facade generator
  const makeFacade = (
    base: string,
    trim: string,
    winDark: string,
    winLit: string,
    cols: number,
    rows: number,
    litChance: number
  ) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    // Subtle plaster variation
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
    }
    const cw = 256 / cols;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      // floor ledge
      ctx.fillStyle = trim;
      ctx.fillRect(0, r * rh, 256, 3);
      for (let col = 0; col < cols; col++) {
        const px = col * cw + cw * 0.2;
        const py = r * rh + rh * 0.22;
        const pw = cw * 0.6;
        const ph = rh * 0.56;
        ctx.fillStyle = Math.random() < litChance ? winLit : winDark;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px, py, pw, ph);
      }
    }
    return finalizeColorTex(c, maxAnisotropy, 1, 1);
  };

  const facadeWarm = makeFacade(
    '#c7a882',
    '#8c7256',
    '#27313d',
    '#f5cf78',
    4,
    5,
    0.26
  );
  const facadeConcrete = makeFacade(
    '#9aa0a6',
    '#666c73',
    '#1f2937',
    '#fde68a',
    4,
    6,
    0.28
  );
  const facadeGlass = makeFacade(
    '#1e3a4c',
    '#33546b',
    '#0f2433',
    '#7dd3fc',
    5,
    7,
    0.34
  );
  const facadeBazaar = makeFacade(
    '#b86d52',
    '#7d4736',
    '#2a221d',
    '#fbbf24',
    3,
    4,
    0.38
  );

  // Soft radial contact shadow
  const csC = document.createElement('canvas');
  csC.width = 64;
  csC.height = 64;
  const csCtx = csC.getContext('2d')!;
  const grad = csCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 64, 64);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  const asphaltX = makeAsphalt(true);
  const asphaltZ = makeAsphalt(false);

  return {
    asphaltX,
    asphaltZ,
    sidewalk,
    grass,
    sand,
    water,
    facadeWarm,
    facadeConcrete,
    facadeGlass,
    facadeBazaar,
    contactShadow,
    dispose: () => {
      [
        asphaltX,
        asphaltZ,
        sidewalk,
        grass,
        sand,
        water,
        facadeWarm,
        facadeConcrete,
        facadeGlass,
        facadeBazaar,
        contactShadow,
      ].forEach((t) => t.dispose());
    },
  };
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 50);
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(subtitle, 256, 94);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
