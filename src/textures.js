import * as THREE from 'three';

function makeSeededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Weathered wooden planks (used for window sill, porch beams, and pale picket fences)
 */
export function createWoodTextures({
  baseColor = '#6a4b32',
  grainColor = '#3f2918',
  highlightColor = '#8a6849',
  planks = 5,
  vertical = false,
  mossBottom = false,
  seed = 101,
  repeatX = 1,
  repeatY = 1,
} = {}) {
  const rand = makeSeededRandom(seed);
  const w = 512;
  const h = 512;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  const plankSize = (vertical ? w : h) / planks;

  for (let p = 0; p < planks; p++) {
    const offset = p * plankSize;
    const toneShift = (rand() - 0.5) * 26;
    ctx.fillStyle = toneShift > 0
      ? `rgba(255,245,230,${Math.abs(toneShift) / 220})`
      : `rgba(15,10,5,${Math.abs(toneShift) / 180})`;
    if (vertical) ctx.fillRect(offset, 0, plankSize, h);
    else ctx.fillRect(0, offset, w, plankSize);

    // Wood grain streaks
    for (let i = 0; i < 65; i++) {
      const across = offset + rand() * plankSize;
      const lineW = 1 + rand() * 3;
      const alpha = 0.08 + rand() * 0.22;
      ctx.strokeStyle = rand() > 0.25 ? grainColor : highlightColor;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lineW;

      bctx.strokeStyle = rand() > 0.4 ? '#555555' : '#aaaaaa';
      bctx.globalAlpha = alpha * 0.9;
      bctx.lineWidth = lineW;

      ctx.beginPath();
      bctx.beginPath();
      const waveAmp = 1.5 + rand() * 4;
      const waveFreq = 0.008 + rand() * 0.02;
      const phase = rand() * Math.PI * 2;
      for (let t = 0; t <= 512; t += 16) {
        const wob = Math.sin(t * waveFreq + phase) * waveAmp;
        const x = vertical ? across + wob : t;
        const y = vertical ? t : across + wob;
        if (t === 0) {
          ctx.moveTo(x, y);
          bctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
          bctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      bctx.stroke();
    }

    // Occasional wood knot
    if (rand() > 0.45) {
      const kx = vertical ? offset + plankSize * (0.25 + rand() * 0.5) : 60 + rand() * 390;
      const ky = vertical ? 60 + rand() * 390 : offset + plankSize * (0.25 + rand() * 0.5);
      const kr = 6 + rand() * 10;
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = grainColor;
      ctx.beginPath();
      ctx.ellipse(kx, ky, vertical ? kr * 0.6 : kr * 1.5, vertical ? kr * 1.5 : kr * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      bctx.globalAlpha = 0.5;
      bctx.fillStyle = '#333333';
      bctx.beginPath();
      bctx.ellipse(kx, ky, vertical ? kr * 0.6 : kr * 1.5, vertical ? kr * 1.5 : kr * 0.6, 0, 0, Math.PI * 2);
      bctx.fill();
    }

    // Plank seam
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#140e09';
    bctx.globalAlpha = 1;
    bctx.fillStyle = '#181818';
    if (vertical) {
      ctx.fillRect(offset - 1.5, 0, 3, h);
      bctx.fillRect(offset - 2, 0, 4, h);
    } else {
      ctx.fillRect(0, offset - 1.5, w, 3);
      bctx.fillRect(0, offset - 2, w, 4);
    }
  }

  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  if (mossBottom) {
    const grad = ctx.createLinearGradient(0, h * 0.62, 0, h);
    grad.addColorStop(0, 'rgba(34, 52, 26, 0)');
    grad.addColorStop(1, 'rgba(26, 40, 20, 0.75)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
  }

  return {
    map: toTexture(col, { srgb: true, repeatX, repeatY }),
    bumpMap: toTexture(bump, { srgb: false, repeatX, repeatY }),
  };
}

/**
 * Patchy night front yard dirt & mossy grass (matches the muddy-dirt-with-grass-patches yard in video)
 */
export function createYardGroundTextures() {
  const rand = makeSeededRandom(2024);
  const w = 1024;
  const h = 1024;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  // Rich nocturnal muddy brown soil base
  ctx.fillStyle = '#433524';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, w, h);

  // Broad dirt moisture & tonal patches
  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 24 + rand() * 110;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const dark = rand() > 0.45;
    g.addColorStop(0, dark ? 'rgba(38, 28, 17, 0.34)' : 'rgba(98, 78, 52, 0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mossy grass patches (denser along sides and upper yard, dirt trail near house sill)
  for (let i = 0; i < 360; i++) {
    const x = rand() * w;
    const y = rand() * h;
    // Leave muddier dirt track near foreground-center (high y) just like the video
    const centerDist = Math.abs(x - w * 0.5) / (w * 0.5);
    const nearHouse = y > h * 0.62;
    if (nearHouse && centerDist < 0.48 && rand() > 0.25) continue;

    const r = 18 + rand() * 78;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const tint = rand();
    if (tint < 0.4) {
      g.addColorStop(0, 'rgba(54, 78, 36, 0.72)');
      g.addColorStop(0.65, 'rgba(38, 58, 26, 0.45)');
    } else if (tint < 0.78) {
      g.addColorStop(0, 'rgba(42, 65, 30, 0.68)');
      g.addColorStop(0.65, 'rgba(28, 45, 20, 0.38)');
    } else {
      g.addColorStop(0, 'rgba(72, 92, 42, 0.55)');
      g.addColorStop(0.65, 'rgba(44, 62, 28, 0.25)');
    }
    g.addColorStop(1, 'rgba(30, 44, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Grass height bump
    const bg = bctx.createRadialGradient(x, y, 2, x, y, r * 0.9);
    bg.addColorStop(0, 'rgba(205,205,205,0.4)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bctx.fill();
  }

  // Fine blades, soil grit & pebbles
  for (let i = 0; i < 6500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    if (rand() > 0.42) {
      // Grass blade speck
      ctx.fillStyle = rand() > 0.5 ? 'rgba(76, 102, 46, 0.5)' : 'rgba(32, 48, 22, 0.55)';
      ctx.fillRect(x, y, 2, 4 + rand() * 5);
    } else {
      // Pebble / soil lump
      const pr = 1 + rand() * 2.8;
      ctx.fillStyle = rand() > 0.6 ? 'rgba(115, 98, 76, 0.42)' : 'rgba(30, 22, 14, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y, pr, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = rand() > 0.5 ? '#b5b5b5' : '#424242';
      bctx.fillRect(x, y, pr * 1.4, pr * 1.4);
    }
  }

  return {
    map: toTexture(col, { srgb: true }),
    bumpMap: toTexture(bump, { srgb: false }),
  };
}

/**
 * Wet moonlit asphalt street with painted white dashed center line
 */
export function createAsphaltTextures() {
  const rand = makeSeededRandom(777);
  const w = 512;
  const h = 512;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Subtle wet sheen variation
  for (let i = 0; i < 80; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 30 + rand() * 90;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(16, 19, 25, 0.35)' : 'rgba(58, 65, 80, 0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine asphalt gravel grain
  for (let i = 0; i < 9000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 25 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 90 + Math.floor(rand() * 75);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Painted center dashed white-gray line (horizontal across road)
  ctx.fillStyle = 'rgba(218, 224, 232, 0.72)';
  ctx.fillRect(42, h * 0.48, 175, 18);
  ctx.fillRect(298, h * 0.48, 175, 18);

  // Subtle shoulder curb edges
  ctx.fillStyle = 'rgba(180, 186, 198, 0.22)';
  ctx.fillRect(0, 10, w, 8);
  ctx.fillRect(0, h - 18, w, 8);

  return {
    map: toTexture(col, { srgb: true, repeatX: 5, repeatY: 1 }),
    bumpMap: toTexture(bump, { srgb: false, repeatX: 5, repeatY: 1 }),
  };
}

/**
 * Weathered concrete sidewalk & stone curb slabs
 */
export function createSidewalkTextures() {
  const rand = makeSeededRandom(303);
  const w = 512;
  const h = 256;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  ctx.fillStyle = '#737985';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, w, h);

  // Grime patches
  for (let i = 0; i < 120; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 15 + rand() * 55;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(42,48,54,0.28)' : 'rgba(155,162,172,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expansion seams
  ctx.fillStyle = 'rgba(30, 34, 40, 0.72)';
  bctx.fillStyle = '#222222';
  for (let sx = 0; sx < w; sx += 128) {
    ctx.fillRect(sx, 0, 4, h);
    bctx.fillRect(sx, 0, 4, h);
  }
  ctx.fillRect(0, h - 8, w, 8);

  // Specks
  for (let i = 0; i < 3500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 80 + Math.floor(rand() * 75);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: toTexture(col, { srgb: true, repeatX: 7, repeatY: 1 }),
    bumpMap: toTexture(bump, { srgb: false, repeatX: 7, repeatY: 1 }),
  };
}

/**
 * Baked terracotta clay pot texture
 */
export function createTerracottaTextures() {
  const rand = makeSeededRandom(409);
  const w = 256;
  const h = 256;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#964728');
  grad.addColorStop(0.3, '#ad5431');
  grad.addColorStop(1, '#7c381e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 3200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65,24,10,0.22)' : 'rgba(218,124,78,0.18)';
    ctx.fillRect(x, y, 2, 2);
    const bv = 100 + Math.floor(rand() * 55);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  return {
    map: toTexture(col, { srgb: true }),
    bumpMap: toTexture(bump, { srgb: false }),
  };
}

/**
 * Matte olive-drab military helmet texture with subtle scratches & edge wear
 */
export function createHelmetTextures() {
  const rand = makeSeededRandom(555);
  const w = 512;
  const h = 512;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#495628');
  grad.addColorStop(0.6, '#3b461f');
  grad.addColorStop(1, '#2b3416');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Subtle matte camo/painted mottling
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 12 + rand() * 48;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(84,98,46,0.22)' : 'rgba(28,34,14,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine metallic battle scuffs & scratches
  for (let i = 0; i < 60; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 8 + rand() * 34;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(155, 162, 130, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    bctx.strokeStyle = '#555555';
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bctx.stroke();
  }

  // Grain
  for (let i = 0; i < 3000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 112 + Math.floor(rand() * 32);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
  }

  return {
    map: toTexture(col, { srgb: true }),
    bumpMap: toTexture(bump, { srgb: false }),
  };
}

/**
 * Peashooter organic green skin & leaf vein texture
 */
export function createPlantSkinTextures() {
  const rand = makeSeededRandom(888);
  const w = 256;
  const h = 256;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#8dd448');
  grad.addColorStop(0.55, '#6cb830');
  grad.addColorStop(1, '#4d9220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Subtle organic pores & cellular mottle
  for (let i = 0; i < 120; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 8 + rand() * 26;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(170,235,96,0.18)' : 'rgba(48,96,18,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center leaf midrib line
  ctx.strokeStyle = 'rgba(182, 240, 108, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.lineTo(w * 0.5, h);
  ctx.stroke();

  bctx.strokeStyle = '#b8b8b8';
  bctx.lineWidth = 4;
  bctx.beginPath();
  bctx.moveTo(w * 0.5, 0);
  bctx.lineTo(w * 0.5, h);
  bctx.stroke();

  return {
    map: toTexture(col, { srgb: true }),
    bumpMap: toTexture(bump, { srgb: false }),
  };
}

/**
 * Weathered stone brick texture for cemetery fence pillars
 */
export function createStonePillarTextures() {
  const rand = makeSeededRandom(909);
  const w = 256;
  const h = 512;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');

  ctx.fillStyle = '#474c57';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, w, h);

  const rows = 10;
  const rowH = h / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 64;
    for (let c = -1; c < 3; c++) {
      const x = c * 128 + offset + 3;
      const y = r * rowH + 3;
      const shade = 78 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
      ctx.fillRect(x, y, 122, rowH - 6);
      bctx.fillStyle = '#b4b4b4';
      bctx.fillRect(x, y, 122, rowH - 6);
    }
  }

  for (let i = 0; i < 2000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(20,24,28,0.28)' : 'rgba(160,170,180,0.18)';
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: toTexture(col, { srgb: true }),
    bumpMap: toTexture(bump, { srgb: false }),
  };
}

/**
 * Soft multi-lobe billowing volumetric smoke/steam puff sprite texture
 * Crucial for the thick white-gray barrel smoke seen in the Bilibili video!
 */
export function createSmokePuffTexture() {
  const rand = makeSeededRandom(1200);
  const s = 256;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, s, s);

  // Layer 18 overlapping soft radial puffs for an organic wispy cloud silhouette
  for (let i = 0; i < 18; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = rand() * 44;
    const cx = s * 0.5 + Math.cos(ang) * dist;
    const cy = s * 0.5 + Math.sin(ang) * dist;
    const rad = 42 + rand() * 54;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    const alpha = 0.14 + rand() * 0.12;
    g.addColorStop(0, `rgba(235, 240, 246, ${alpha})`);
    g.addColorStop(0.55, `rgba(210, 218, 228, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(190, 200, 215, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft center core
  const cg = ctx.createRadialGradient(s * 0.5, s * 0.5, 4, s * 0.5, s * 0.5, 86);
  cg.addColorStop(0, 'rgba(245, 248, 252, 0.45)');
  cg.addColorStop(0.55, 'rgba(220, 228, 236, 0.22)');
  cg.addColorStop(1, 'rgba(200, 210, 222, 0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.5, 86, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Smooth radial glow sprite texture for muzzle flash, pea halos, fireballs & sparks
 */
export function createGlowTexture() {
  const s = 128;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.52, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Starburst muzzle flash texture
 */
export function createMuzzleFlashTexture() {
  const s = 256;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;

  // Radial bright core
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, s * 0.46);
  g.addColorStop(0, 'rgba(255,255,235,1)');
  g.addColorStop(0.25, 'rgba(210,255,140,0.85)');
  g.addColorStop(0.6, 'rgba(130,220,60,0.22)');
  g.addColorStop(1, 'rgba(80,180,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Star spikes
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    const sg = ctx.createLinearGradient(0, -10, 0, -s * 0.46);
    sg.addColorStop(0, 'rgba(255,255,220,0.9)');
    sg.addColorStop(1, 'rgba(200,255,110,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(0, -s * 0.45);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
