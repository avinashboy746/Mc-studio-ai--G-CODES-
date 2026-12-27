import { ArmModel, SampleSkin } from '../types/studio';

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/**
 * Paint a standard Minecraft box net in 64x64 space.
 * Face order colors: top, bottom, right(viewer left), front, left(viewer right), back
 */
function paintBox(
  ctx: Ctx,
  ox: number,
  oy: number,
  w: number,
  h: number,
  d: number,
  colors: {
    top: string;
    bottom: string;
    right: string;
    front: string;
    left: string;
    back: string;
  }
) {
  // Top
  px(ctx, ox + d, oy, w, d, colors.top);
  // Bottom
  px(ctx, ox + d + w, oy, w, d, colors.bottom);
  // Right (viewer left on front)
  px(ctx, ox, oy + d, d, h, colors.right);
  // Front
  px(ctx, ox + d, oy + d, w, h, colors.front);
  // Left (viewer right on front)
  px(ctx, ox + d + w, oy + d, d, h, colors.left);
  // Back
  px(ctx, ox + d + w + d, oy + d, w, h, colors.back);
}

function addNoise(ctx: Ctx, x: number, y: number, w: number, h: number, strength = 0.08) {
  const img = ctx.getImageData(x, y, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 10) continue;
    const n = (Math.sin((i * 12.9898) % 100) * 43758.5453) % 1;
    const delta = (Math.abs(n) - 0.5) * 2 * 255 * strength;
    d[i] = Math.max(0, Math.min(255, d[i] + delta));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta));
  }
  ctx.putImageData(img, x, y);
}

function createSkinCanvas(): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 64, 64);
  return [canvas, ctx];
}

/**
 * Generates the signature OG STUDIO MC Cyber Hero skin (classic 4px arms)
 */
export function generateOgCyberSkin(): string {
  const [c, ctx] = createSkinCanvas();

  // Head base (0,0,8,8,8)
  paintBox(ctx, 0, 0, 8, 8, 8, {
    top: '#18142c',
    bottom: '#d7a98a',
    right: '#1e1938',
    front: '#e6b896',
    left: '#1e1938',
    back: '#141026',
  });
  // Hair & bangs on front
  px(ctx, 8, 8, 8, 2, '#1b1636');
  px(ctx, 8, 10, 1, 2, '#1b1636');
  px(ctx, 15, 10, 1, 2, '#1b1636');
  px(ctx, 9, 10, 2, 1, '#2d2359');
  px(ctx, 13, 10, 2, 1, '#2d2359');
  // Hair sides
  px(ctx, 0, 8, 8, 4, '#1c1738');
  px(ctx, 16, 8, 8, 4, '#1c1738');
  px(ctx, 24, 8, 8, 7, '#15112a');
  px(ctx, 2, 12, 2, 2, '#1c1738');
  px(ctx, 20, 12, 2, 2, '#1c1738');
  // Glowing electric blue & purple eyes
  px(ctx, 9, 12, 2, 1, '#f8fafc');
  px(ctx, 10, 12, 1, 1, '#38bdf8');
  px(ctx, 13, 12, 2, 1, '#f8fafc');
  px(ctx, 13, 12, 1, 1, '#a855f7');
  // Mouth subtle smile
  px(ctx, 11, 14, 2, 1, '#b68366');
  // Head accent stripe on back
  px(ctx, 25, 10, 6, 1, '#7c3aed');
  px(ctx, 26, 12, 4, 1, '#38bdf8');

  // Head Overlay / Headphones & Hair spikes (32,0,8,8,8)
  // Headset band across top
  px(ctx, 40, 2, 8, 2, '#272e47');
  px(ctx, 42, 2, 4, 2, '#7c3aed');
  // Left & Right earcups
  px(ctx, 34, 10, 4, 4, '#1f253a');
  px(ctx, 35, 11, 2, 2, '#38bdf8');
  px(ctx, 50, 10, 4, 4, '#1f253a');
  px(ctx, 51, 11, 2, 2, '#a855f7');
  // Hair overlay tufts on front
  px(ctx, 40, 8, 8, 1, '#312363');
  px(ctx, 41, 9, 2, 1, '#7c3aed');
  px(ctx, 45, 9, 2, 1, '#3b82f6');
  // Chin mic on right side
  px(ctx, 38, 14, 2, 1, '#64748b');
  px(ctx, 40, 14, 1, 1, '#38bdf8');

  // Body base (16,16,8,12,4) - Dark gaming hoodie
  paintBox(ctx, 16, 16, 8, 12, 4, {
    top: '#181c30',
    bottom: '#121526',
    right: '#171b2f',
    front: '#1b2036',
    left: '#171b2f',
    back: '#15192b',
  });
  // Hoodie chest stripe & OG emblem
  px(ctx, 20, 20, 8, 1, '#101424');
  px(ctx, 23, 20, 2, 12, '#2a3254'); // zipper
  px(ctx, 22, 22, 4, 1, '#8b5cf6');
  px(ctx, 21, 23, 2, 2, '#38bdf8');
  px(ctx, 25, 23, 2, 2, '#a855f7');
  px(ctx, 22, 25, 4, 1, '#3b82f6');
  // Hoodie drawstrings
  px(ctx, 21, 20, 1, 3, '#c4b5fd');
  px(ctx, 26, 20, 1, 3, '#7dd3fc');
  // Belt line
  px(ctx, 16, 30, 24, 1, '#0f1320');
  px(ctx, 23, 30, 2, 1, '#8b5cf6');
  // Back glowing diamond
  px(ctx, 34, 22, 4, 1, '#7c3aed');
  px(ctx, 33, 23, 6, 3, '#2563eb');
  px(ctx, 34, 24, 4, 1, '#38bdf8');
  px(ctx, 35, 26, 2, 1, '#a855f7');

  // Jacket overlay (16,32,8,12,4)
  px(ctx, 20, 36, 2, 11, '#262d4b');
  px(ctx, 26, 36, 2, 11, '#262d4b');
  px(ctx, 21, 36, 1, 1, '#a855f7');
  px(ctx, 26, 36, 1, 1, '#38bdf8');
  // Hood collar on back
  px(ctx, 32, 36, 8, 3, '#2b3252');
  px(ctx, 33, 36, 6, 1, '#7c3aed');

  // Right Arm base (40,16,4,12,4)
  paintBox(ctx, 40, 16, 4, 12, 4, {
    top: '#242945',
    bottom: '#e6b896',
    right: '#1c2038',
    front: '#1e243d',
    left: '#181c30',
    back: '#1a1f36',
  });
  // Arm purple stripe & hand
  px(ctx, 40, 22, 16, 1, '#8b5cf6');
  px(ctx, 40, 24, 16, 1, '#38bdf8');
  px(ctx, 40, 28, 16, 4, '#e6b896');
  // Glove band
  px(ctx, 40, 27, 16, 1, '#2f3758');
  // Right Sleeve overlay (40,32)
  px(ctx, 40, 38, 16, 2, '#272f50');
  px(ctx, 40, 42, 16, 1, '#a855f7');

  // Left Arm base (32,48,4,12,4)
  paintBox(ctx, 32, 48, 4, 12, 4, {
    top: '#242945',
    bottom: '#e6b896',
    right: '#181c30',
    front: '#1e243d',
    left: '#1c2038',
    back: '#1a1f36',
  });
  px(ctx, 32, 54, 16, 1, '#3b82f6');
  px(ctx, 32, 56, 16, 1, '#a855f7');
  px(ctx, 32, 60, 16, 4, '#e6b896');
  px(ctx, 32, 59, 16, 1, '#2f3758');
  // Left Sleeve overlay (48,48)
  px(ctx, 48, 54, 16, 2, '#272f50');
  px(ctx, 48, 58, 16, 1, '#38bdf8');

  // Right Leg base (0,16,4,12,4)
  paintBox(ctx, 0, 16, 4, 12, 4, {
    top: '#0f1320',
    bottom: '#0c0f1a',
    right: '#131829',
    front: '#151b2e',
    left: '#111626',
    back: '#101424',
  });
  // Neon trim on side + sneakers
  px(ctx, 1, 21, 1, 6, '#7c3aed');
  px(ctx, 0, 29, 16, 3, '#1e2438');
  px(ctx, 0, 31, 16, 1, '#38bdf8');
  px(ctx, 4, 29, 4, 1, '#a855f7');
  // Right Pant overlay (0,32)
  px(ctx, 0, 44, 16, 1, '#28304f');

  // Left Leg base (16,48,4,12,4)
  paintBox(ctx, 16, 48, 4, 12, 4, {
    top: '#0f1320',
    bottom: '#0c0f1a',
    right: '#111626',
    front: '#151b2e',
    left: '#131829',
    back: '#101424',
  });
  px(ctx, 26, 53, 1, 6, '#3b82f6');
  px(ctx, 16, 61, 16, 3, '#1e2438');
  px(ctx, 16, 63, 16, 1, '#a855f7');
  px(ctx, 20, 61, 4, 1, '#38bdf8');
  // Left Pant overlay (0,48)
  px(ctx, 0, 60, 16, 1, '#28304f');

  addNoise(ctx, 0, 0, 64, 64, 0.045);
  return c.toDataURL('image/png');
}

/**
 * Generates Classic Explorer skin (Steve-inspired teal tunic & denim)
 */
export function generateClassicExplorerSkin(): string {
  const [c, ctx] = createSkinCanvas();

  paintBox(ctx, 0, 0, 8, 8, 8, {
    top: '#3f2818',
    bottom: '#c6906d',
    right: '#4d321f',
    front: '#d9a480',
    left: '#4d321f',
    back: '#3a2415',
  });
  // Hair
  px(ctx, 8, 8, 8, 2, '#4a2f1c');
  px(ctx, 8, 10, 1, 1, '#4a2f1c');
  px(ctx, 15, 10, 1, 1, '#4a2f1c');
  px(ctx, 0, 8, 8, 4, '#4a2f1c');
  px(ctx, 16, 8, 8, 4, '#4a2f1c');
  px(ctx, 24, 8, 8, 6, '#3d2616');
  // Eyes
  px(ctx, 9, 12, 1, 1, '#ffffff');
  px(ctx, 10, 12, 1, 1, '#312e81');
  px(ctx, 13, 12, 1, 1, '#312e81');
  px(ctx, 14, 12, 1, 1, '#ffffff');
  // Nose & beard/smile
  px(ctx, 11, 13, 2, 1, '#b87d5b');
  px(ctx, 10, 14, 4, 1, '#5b3a24');
  px(ctx, 11, 15, 2, 1, '#5b3a24');

  // Body (teal shirt)
  paintBox(ctx, 16, 16, 8, 12, 4, {
    top: '#0ea5b7',
    bottom: '#0e7490',
    right: '#0891b2',
    front: '#06b6d4',
    left: '#0891b2',
    back: '#0891b2',
  });
  px(ctx, 22, 20, 4, 1, '#d9a480');
  px(ctx, 23, 21, 2, 1, '#d9a480');
  // Leather shoulder strap overlay
  px(ctx, 20, 36, 2, 4, '#78350f');
  px(ctx, 22, 39, 2, 4, '#78350f');
  px(ctx, 24, 42, 2, 4, '#78350f');
  px(ctx, 20, 46, 8, 1, '#78350f');
  px(ctx, 23, 46, 2, 1, '#f59e0b');

  // Right Arm
  paintBox(ctx, 40, 16, 4, 12, 4, {
    top: '#06b6d4',
    bottom: '#d9a480',
    right: '#0891b2',
    front: '#06b6d4',
    left: '#0891b2',
    back: '#0891b2',
  });
  px(ctx, 40, 24, 16, 8, '#d9a480');

  // Left Arm
  paintBox(ctx, 32, 48, 4, 12, 4, {
    top: '#06b6d4',
    bottom: '#d9a480',
    right: '#0891b2',
    front: '#06b6d4',
    left: '#0891b2',
    back: '#0891b2',
  });
  px(ctx, 32, 56, 16, 8, '#d9a480');

  // Right Leg
  paintBox(ctx, 0, 16, 4, 12, 4, {
    top: '#312e81',
    bottom: '#374151',
    right: '#3730a3',
    front: '#4338ca',
    left: '#3730a3',
    back: '#312e81',
  });
  px(ctx, 0, 30, 16, 2, '#57534e');

  // Left Leg
  paintBox(ctx, 16, 48, 4, 12, 4, {
    top: '#312e81',
    bottom: '#374151',
    right: '#3730a3',
    front: '#4338ca',
    left: '#3730a3',
    back: '#312e81',
  });
  px(ctx, 16, 62, 16, 2, '#57534e');

  addNoise(ctx, 0, 0, 64, 64, 0.05);
  return c.toDataURL('image/png');
}

/**
 * Generates Emerald Ranger skin (SLIM 3px arms)
 */
export function generateEmeraldRangerSkin(): string {
  const [c, ctx] = createSkinCanvas();

  paintBox(ctx, 0, 0, 8, 8, 8, {
    top: '#d97706',
    bottom: '#eab996',
    right: '#b45309',
    front: '#f1c7a8',
    left: '#b45309',
    back: '#92400e',
  });
  // Ginger bangs & long hair sides
  px(ctx, 8, 8, 8, 2, '#c2410c');
  px(ctx, 8, 10, 2, 1, '#c2410c');
  px(ctx, 14, 10, 2, 1, '#c2410c');
  px(ctx, 0, 8, 8, 6, '#c2410c');
  px(ctx, 16, 8, 8, 6, '#c2410c');
  px(ctx, 24, 8, 8, 8, '#9a3412');
  // Green eyes
  px(ctx, 9, 12, 1, 1, '#ffffff');
  px(ctx, 10, 12, 1, 1, '#10b981');
  px(ctx, 13, 12, 1, 1, '#10b981');
  px(ctx, 14, 12, 1, 1, '#ffffff');
  px(ctx, 11, 14, 2, 1, '#d98a7c');

  // Hood overlay
  px(ctx, 32, 8, 32, 2, '#065f46');
  px(ctx, 40, 0, 8, 8, '#047857');
  px(ctx, 40, 8, 8, 1, '#f59e0b');

  // Body (emerald tunic)
  paintBox(ctx, 16, 16, 8, 12, 4, {
    top: '#047857',
    bottom: '#064e3b',
    right: '#065f46',
    front: '#059669',
    left: '#065f46',
    back: '#065f46',
  });
  // Gold belt & lacing
  px(ctx, 23, 20, 2, 4, '#fcd34d');
  px(ctx, 16, 28, 24, 2, '#78350f');
  px(ctx, 23, 28, 2, 2, '#fbbf24');
  // Scarf overlay
  px(ctx, 20, 36, 8, 2, '#047857');
  px(ctx, 24, 38, 2, 5, '#10b981');

  // Right Arm SLIM (40,16,3,12,4)
  paintBox(ctx, 40, 16, 3, 12, 4, {
    top: '#047857',
    bottom: '#f1c7a8',
    right: '#065f46',
    front: '#059669',
    left: '#065f46',
    back: '#065f46',
  });
  px(ctx, 40, 26, 14, 6, '#f1c7a8');
  px(ctx, 40, 25, 14, 1, '#fbbf24');

  // Left Arm SLIM (32,48,3,12,4)
  paintBox(ctx, 32, 48, 3, 12, 4, {
    top: '#047857',
    bottom: '#f1c7a8',
    right: '#065f46',
    front: '#059669',
    left: '#065f46',
    back: '#065f46',
  });
  px(ctx, 32, 58, 14, 6, '#f1c7a8');
  px(ctx, 32, 57, 14, 1, '#fbbf24');

  // Right Leg
  paintBox(ctx, 0, 16, 4, 12, 4, {
    top: '#292524',
    bottom: '#44403c',
    right: '#44403c',
    front: '#57534e',
    left: '#44403c',
    back: '#292524',
  });
  px(ctx, 0, 26, 16, 6, '#78350f');
  px(ctx, 0, 26, 16, 1, '#f59e0b');

  // Left Leg
  paintBox(ctx, 16, 48, 4, 12, 4, {
    top: '#292524',
    bottom: '#44403c',
    right: '#44403c',
    front: '#57534e',
    left: '#44403c',
    back: '#292524',
  });
  px(ctx, 16, 58, 16, 6, '#78350f');
  px(ctx, 16, 58, 16, 1, '#f59e0b');

  addNoise(ctx, 0, 0, 64, 64, 0.045);
  return c.toDataURL('image/png');
}

/**
 * Generates Obsidian Knight skin (classic 4px arms)
 */
export function generateObsidianKnightSkin(): string {
  const [c, ctx] = createSkinCanvas();

  paintBox(ctx, 0, 0, 8, 8, 8, {
    top: '#1e1b2e',
    bottom: '#0f0d1a',
    right: '#171525',
    front: '#1b182a',
    left: '#171525',
    back: '#12101d',
  });
  // Gold crown/helmet visor
  px(ctx, 8, 8, 8, 2, '#d97706');
  px(ctx, 9, 12, 6, 1, '#09090b');
  px(ctx, 9, 12, 2, 1, '#ef4444');
  px(ctx, 13, 12, 2, 1, '#ef4444');
  px(ctx, 10, 14, 4, 2, '#4c1d95');

  // Helmet crest overlay
  px(ctx, 43, 1, 2, 6, '#dc2626');
  px(ctx, 40, 8, 8, 1, '#f59e0b');
  px(ctx, 32, 8, 8, 1, '#f59e0b');
  px(ctx, 48, 8, 8, 1, '#f59e0b');

  // Body armor
  paintBox(ctx, 16, 16, 8, 12, 4, {
    top: '#312e81',
    bottom: '#1e1b4b',
    right: '#1f2937',
    front: '#27273a',
    left: '#1f2937',
    back: '#181826',
  });
  // Crimson cape core & gold chest emblem
  px(ctx, 21, 21, 6, 4, '#3b3355');
  px(ctx, 23, 22, 2, 3, '#f59e0b');
  px(ctx, 22, 23, 4, 1, '#dc2626');
  px(ctx, 33, 20, 6, 12, '#991b1b');
  px(ctx, 34, 20, 4, 12, '#b91c1c');
  // Pauldron trim overlay
  px(ctx, 20, 36, 8, 2, '#f59e0b');
  px(ctx, 20, 45, 8, 1, '#d97706');

  // Right Arm
  paintBox(ctx, 40, 16, 4, 12, 4, {
    top: '#d97706',
    bottom: '#181826',
    right: '#27273a',
    front: '#312e47',
    left: '#27273a',
    back: '#1f1d2e',
  });
  px(ctx, 40, 26, 16, 2, '#dc2626');
  px(ctx, 40, 20, 16, 1, '#f59e0b');

  // Left Arm
  paintBox(ctx, 32, 48, 4, 12, 4, {
    top: '#d97706',
    bottom: '#181826',
    right: '#27273a',
    front: '#312e47',
    left: '#27273a',
    back: '#1f1d2e',
  });
  px(ctx, 32, 58, 16, 2, '#dc2626');
  px(ctx, 32, 52, 16, 1, '#f59e0b');

  // Right Leg
  paintBox(ctx, 0, 16, 4, 12, 4, {
    top: '#181826',
    bottom: '#09090b',
    right: '#27273a',
    front: '#312e47',
    left: '#27273a',
    back: '#1f1d2e',
  });
  px(ctx, 0, 26, 16, 1, '#f59e0b');
  px(ctx, 0, 29, 16, 3, '#1f1d2e');

  // Left Leg
  paintBox(ctx, 16, 48, 4, 12, 4, {
    top: '#181826',
    bottom: '#09090b',
    right: '#27273a',
    front: '#312e47',
    left: '#27273a',
    back: '#1f1d2e',
  });
  px(ctx, 16, 58, 16, 1, '#f59e0b');
  px(ctx, 16, 61, 16, 3, '#1f1d2e');

  addNoise(ctx, 0, 0, 64, 64, 0.055);
  return c.toDataURL('image/png');
}

export const SAMPLE_SKINS: SampleSkin[] = [
  {
    id: 'og-cyber',
    name: 'OG Cyber',
    subtitle: 'Classic · Signature Skin',
    armModel: 'classic',
    accent: '#8b5cf6',
    generator: generateOgCyberSkin,
  },
  {
    id: 'classic-explorer',
    name: 'Sky Explorer',
    subtitle: 'Classic · Adventurer',
    armModel: 'classic',
    accent: '#06b6d4',
    generator: generateClassicExplorerSkin,
  },
  {
    id: 'emerald-ranger',
    name: 'Emerald Ranger',
    subtitle: 'Slim · Archer Model',
    armModel: 'slim',
    accent: '#10b981',
    generator: generateEmeraldRangerSkin,
  },
  {
    id: 'obsidian-knight',
    name: 'Obsidian Knight',
    subtitle: 'Classic · Crimson Armor',
    armModel: 'classic',
    accent: '#ef4444',
    generator: generateObsidianKnightSkin,
  },
];

export interface SkinValidationResult {
  valid: boolean;
  error?: string;
  dataUrl?: string;
  detectedModel?: ArmModel;
  originalWidth?: number;
  originalHeight?: number;
  convertedLegacy?: boolean;
}

function mirrorRegion(
  src: HTMLCanvasElement,
  dst: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number
) {
  dst.save();
  dst.translate(dx + sw, dy);
  dst.scale(-1, 1);
  dst.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  dst.restore();
}

/**
 * Validates and normalizes an uploaded Minecraft skin PNG.
 * Supports 64x64 (modern), 64x32 (legacy auto-upgraded), and HD multiples (128x128, 256x256, etc.).
 */
export async function validateAndNormalizeSkin(file: File): Promise<SkinValidationResult> {
  if (!file.type.includes('png') && !file.name.toLowerCase().endsWith('.png')) {
    return { valid: false, error: 'Please upload a PNG image file (.png).' };
  }

  if (file.size > 8 * 1024 * 1024) {
    return { valid: false, error: 'Skin file is too large. Keep it under 8 MB.' };
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  }).catch(() => '');

  if (!rawDataUrl) {
    return { valid: false, error: 'Failed to read the uploaded PNG file.' };
  }

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = rawDataUrl;
  });

  if (!img) {
    return { valid: false, error: 'Corrupted or unreadable PNG image.' };
  }

  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const isSquareModern = w === h && w >= 64 && w % 64 === 0;
  const isLegacy = w === h * 2 && w >= 64 && w % 64 === 0;

  if (!isSquareModern && !isLegacy) {
    return {
      valid: false,
      error: `Invalid skin dimensions (${w}×${h}). Minecraft skins must be 64×64 (or 64×32 legacy, or HD multiples like 128×128).`,
    };
  }

  // Upgrade legacy 64x32 to 64x64 by mirroring right arm/leg to left arm/leg
  if (isLegacy) {
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sctx = srcCanvas.getContext('2d')!;
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(img, 0, 0);

    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = w;
    dstCanvas.height = w;
    const dctx = dstCanvas.getContext('2d')!;
    dctx.imageSmoothingEnabled = false;
    dctx.drawImage(img, 0, 0);

    const s = w / 64;
    // Mirror right leg (0,16) -> left leg (16,48)
    mirrorRegion(srcCanvas, dctx, 4 * s, 16 * s, 4 * s, 4 * s, 20 * s, 48 * s);
    mirrorRegion(srcCanvas, dctx, 8 * s, 16 * s, 4 * s, 4 * s, 24 * s, 48 * s);
    mirrorRegion(srcCanvas, dctx, 0 * s, 20 * s, 4 * s, 12 * s, 24 * s, 52 * s);
    mirrorRegion(srcCanvas, dctx, 4 * s, 20 * s, 4 * s, 12 * s, 20 * s, 52 * s);
    mirrorRegion(srcCanvas, dctx, 8 * s, 20 * s, 4 * s, 12 * s, 16 * s, 52 * s);
    mirrorRegion(srcCanvas, dctx, 12 * s, 20 * s, 4 * s, 12 * s, 28 * s, 52 * s);

    // Mirror right arm (40,16) -> left arm (32,48)
    mirrorRegion(srcCanvas, dctx, 44 * s, 16 * s, 4 * s, 4 * s, 36 * s, 48 * s);
    mirrorRegion(srcCanvas, dctx, 48 * s, 16 * s, 4 * s, 4 * s, 40 * s, 48 * s);
    mirrorRegion(srcCanvas, dctx, 40 * s, 20 * s, 4 * s, 12 * s, 40 * s, 52 * s);
    mirrorRegion(srcCanvas, dctx, 44 * s, 20 * s, 4 * s, 12 * s, 36 * s, 52 * s);
    mirrorRegion(srcCanvas, dctx, 48 * s, 20 * s, 4 * s, 12 * s, 32 * s, 52 * s);
    mirrorRegion(srcCanvas, dctx, 52 * s, 20 * s, 4 * s, 12 * s, 44 * s, 52 * s);

    return {
      valid: true,
      dataUrl: dstCanvas.toDataURL('image/png'),
      detectedModel: 'classic',
      originalWidth: w,
      originalHeight: h,
      convertedLegacy: true,
    };
  }

  // Detect classic vs slim arm model on modern 64x64+ skins
  const probe = document.createElement('canvas');
  probe.width = 64;
  probe.height = 64;
  const pctx = probe.getContext('2d')!;
  pctx.imageSmoothingEnabled = false;
  pctx.drawImage(img, 0, 0, 64, 64);

  const checkPx = [
    pctx.getImageData(54, 20, 1, 1).data[3],
    pctx.getImageData(55, 20, 1, 1).data[3],
    pctx.getImageData(54, 31, 1, 1).data[3],
    pctx.getImageData(46, 52, 1, 1).data[3],
  ];
  const isSlim = checkPx.every((a) => a < 10);

  return {
    valid: true,
    dataUrl: rawDataUrl,
    detectedModel: isSlim ? 'slim' : 'classic',
    originalWidth: w,
    originalHeight: h,
    convertedLegacy: false,
  };
}
