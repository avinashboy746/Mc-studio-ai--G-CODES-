import {
  GraphicDocument,
  GraphicLayer,
  LayerFilters,
  ShapeKind,
} from './types';

export function buildFilterString(f: LayerFilters): string {
  const parts: string[] = [];
  if (f.brightness !== 100) parts.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== 100) parts.push(`contrast(${f.contrast}%)`);
  if (f.saturation !== 100) parts.push(`saturate(${f.saturation}%)`);
  if (f.hue !== 0) parts.push(`hue-rotate(${f.hue}deg)`);
  if (f.blur > 0) parts.push(`blur(${f.blur}px)`);
  if (f.grayscale > 0) parts.push(`grayscale(${f.grayscale}%)`);
  if (f.sepia > 0) parts.push(`sepia(${f.sepia}%)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function drawShape(
  ctx: CanvasRenderingContext2D,
  kind: ShapeKind,
  w: number,
  h: number,
  fill: string,
  strokeColor?: string,
  strokeWidth = 0,
  cornerRadius = 16
) {
  const hw = w / 2;
  const hh = h / 2;

  ctx.beginPath();
  if (kind === 'rect') {
    ctx.rect(-hw, -hh, w, h);
  } else if (kind === 'roundRect' || kind === 'pill') {
    const r = kind === 'pill' ? Math.min(hw, hh) : Math.min(cornerRadius, hw, hh);
    ctx.roundRect(-hw, -hh, w, h, Math.max(0, r));
  } else if (kind === 'circle') {
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
  } else if (kind === 'ring') {
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(6, Math.min(w, h) * 0.06);
    ctx.stroke();
    return;
  } else if (kind === 'triangle') {
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, hh);
    ctx.lineTo(-hw, hh);
    ctx.closePath();
  } else if (kind === 'diamond') {
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(-hw, 0);
    ctx.closePath();
  } else if (kind === 'star') {
    const spikes = 5;
    const outerR = Math.min(hw, hh);
    const innerR = outerR * 0.45;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (kind === 'line') {
    ctx.moveTo(-hw, 0);
    ctx.lineTo(hw, 0);
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(4, h * 0.3);
    ctx.lineCap = 'round';
    ctx.stroke();
    return;
  } else if (kind === 'arrow') {
    const bodyH = h * 0.42;
    const headX = hw * 0.35;
    ctx.moveTo(-hw, -bodyH / 2);
    ctx.lineTo(headX, -bodyH / 2);
    ctx.lineTo(headX, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(headX, hh);
    ctx.lineTo(headX, bodyH / 2);
    ctx.lineTo(-hw, bodyH / 2);
    ctx.closePath();
  }

  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (strokeWidth > 0 && strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }
}

export function drawTextMultiline(
  ctx: CanvasRenderingContext2D,
  layer: {
    text?: string;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: string;
    fontStyle?: string;
    textAlign?: CanvasTextAlign;
    letterSpacing?: number;
    fill?: string;
    strokeColor?: string;
    strokeWidth?: number;
  }
) {
  const text = layer.text || '';
  const size = layer.fontSize || 64;
  const family = layer.fontFamily || 'Outfit';
  const weight = layer.fontWeight || '800';
  const style = layer.fontStyle || 'normal';
  const lines = text.split('\n');
  const lineH = size * 1.12;
  const startY = -((lines.length - 1) * lineH) / 2;

  ctx.font = `${style} ${weight} ${size}px "${family}", "Outfit", sans-serif`;
  ctx.textAlign = layer.textAlign || 'center';
  ctx.textBaseline = 'middle';

  // Apply letterSpacing if supported
  const ctxAny = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in ctxAny) {
    ctxAny.letterSpacing = `${layer.letterSpacing || 0}px`;
  }

  lines.forEach((line, idx) => {
    const y = startY + idx * lineH;
    if (layer.strokeWidth && layer.strokeWidth > 0) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = layer.strokeWidth;
      ctx.strokeStyle = layer.strokeColor || '#000000';
      ctx.strokeText(line, 0, y);
    }
    ctx.fillStyle = layer.fill || '#ffffff';
    ctx.fillText(line, 0, y);
  });

  if ('letterSpacing' in ctxAny) {
    ctxAny.letterSpacing = '0px';
  }
}

export function renderGraphicToCanvas(
  doc: GraphicDocument,
  canvas: HTMLCanvasElement,
  imageCache: Map<string, HTMLImageElement>,
  selectedLayerId?: string | null
) {
  if (canvas.width !== doc.width || canvas.height !== doc.height) {
    canvas.width = doc.width;
    canvas.height = doc.height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, doc.width, doc.height);

  // Background
  if (doc.backgroundColor !== 'transparent') {
    if (doc.backgroundGradientEnd) {
      const rad = ((doc.backgroundAngle || 135) * Math.PI) / 180;
      const dx = Math.cos(rad) * doc.width;
      const dy = Math.sin(rad) * doc.height;
      const grad = ctx.createLinearGradient(
        doc.width / 2 - dx / 2,
        doc.height / 2 - dy / 2,
        doc.width / 2 + dx / 2,
        doc.height / 2 + dy / 2
      );
      grad.addColorStop(0, doc.backgroundColor);
      grad.addColorStop(1, doc.backgroundGradientEnd);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = doc.backgroundColor;
    }
    ctx.fillRect(0, 0, doc.width, doc.height);
  }

  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    drawGraphicLayer(ctx, layer, imageCache);
  }

  if (selectedLayerId) {
    const sel = doc.layers.find((l) => l.id === selectedLayerId);
    if (sel && sel.visible) {
      ctx.save();
      ctx.translate(sel.x, sel.y);
      ctx.rotate((sel.rotation * Math.PI) / 180);
      const pad = 10;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, doc.width / 420);
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(
        -sel.width / 2 - pad,
        -sel.height / 2 - pad,
        sel.width + pad * 2,
        sel.height + pad * 2
      );
      ctx.setLineDash([]);
      // Corner handles
      const hs = Math.max(7, doc.width / 130);
      const corners = [
        [-sel.width / 2 - pad, -sel.height / 2 - pad],
        [sel.width / 2 + pad, -sel.height / 2 - pad],
        [-sel.width / 2 - pad, sel.height / 2 + pad],
        [sel.width / 2 + pad, sel.height / 2 + pad],
      ];
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      corners.forEach(([cx, cy]) => {
        ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
        ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
      });
      ctx.restore();
    }
  }
}

function drawGraphicLayer(
  ctx: CanvasRenderingContext2D,
  layer: GraphicLayer,
  imageCache: Map<string, HTMLImageElement>
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
  ctx.globalCompositeOperation = layer.blendMode || 'source-over';
  ctx.filter = buildFilterString(layer.filters);
  ctx.translate(layer.x, layer.y);
  ctx.rotate((layer.rotation * Math.PI) / 180);

  if (layer.glowColor && layer.glowBlur && layer.glowBlur > 0) {
    ctx.shadowColor = layer.glowColor;
    ctx.shadowBlur = layer.glowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  } else if (layer.shadow.enabled) {
    ctx.shadowColor = layer.shadow.color;
    ctx.shadowBlur = layer.shadow.blur;
    ctx.shadowOffsetX = layer.shadow.offsetX;
    ctx.shadowOffsetY = layer.shadow.offsetY;
  }

  if (layer.type === 'shape') {
    drawShape(
      ctx,
      layer.shapeKind || 'roundRect',
      layer.width,
      layer.height,
      layer.fill || '#ffffff',
      layer.strokeColor,
      layer.strokeWidth || 0,
      layer.cornerRadius ?? 18
    );
  } else if (layer.type === 'text') {
    drawTextMultiline(ctx, layer);
  } else if (layer.type === 'sticker') {
    const glyph = layer.stickerGlyph || '★';
    const isBadgeWord = /^[A-Z]+$/.test(glyph);
    if (isBadgeWord) {
      drawShape(ctx, 'pill', layer.width, layer.height, layer.fill || '#ffffff', layer.strokeColor, layer.strokeWidth || 0);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#050507';
      ctx.font = `900 ${Math.round(layer.height * 0.5)}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, 0, 2);
    } else {
      ctx.font = `700 ${Math.round(Math.min(layer.width, layer.height) * 0.85)}px "Outfit", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = layer.fill || '#ffffff';
      ctx.fillText(glyph, 0, 2);
    }
  } else if (layer.type === 'image' && layer.src) {
    const img = imageCache.get(layer.src);
    if (img && img.complete && img.naturalWidth > 0) {
      const cx = (layer.cropX ?? 0) * img.naturalWidth;
      const cy = (layer.cropY ?? 0) * img.naturalHeight;
      const cw = Math.max(1, (layer.cropW ?? 1) * img.naturalWidth);
      const ch = Math.max(1, (layer.cropH ?? 1) * img.naturalHeight);
      ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
      ctx.drawImage(
        img,
        cx,
        cy,
        cw,
        ch,
        -layer.width / 2,
        -layer.height / 2,
        layer.width,
        layer.height
      );
    }
  }

  ctx.restore();
}

/**
 * Client-side background removal using corner color sampling + flood fill + tolerance feathering.
 */
export async function removeBackgroundFromImage(
  src: string,
  tolerance = 42,
  targetHex?: string
): Promise<string> {
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = src;
  });
  if (!img) throw new Error('Could not load image for background removal.');

  // Cap processing size for snappy Android performance
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample target color from explicit hex or average of 4 corners
  let tr = 0;
  let tg = 0;
  let tb = 0;
  if (targetHex && targetHex.startsWith('#') && targetHex.length === 7) {
    tr = parseInt(targetHex.slice(1, 3), 16);
    tg = parseInt(targetHex.slice(3, 5), 16);
    tb = parseInt(targetHex.slice(5, 7), 16);
  } else {
    const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
    corners.forEach((idx) => {
      tr += d[idx];
      tg += d[idx + 1];
      tb += d[idx + 2];
    });
    tr = Math.round(tr / 4);
    tg = Math.round(tg / 4);
    tb = Math.round(tb / 4);
  }

  const tolSq = tolerance * tolerance * 3;
  const featherSq = (tolerance + 18) * (tolerance + 18) * 3;

  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - tr;
    const dg = d[i + 1] - tg;
    const db = d[i + 2] - tb;
    const distSq = dr * dr + dg * dg + db * db;
    if (distSq <= tolSq) {
      d[i + 3] = 0;
    } else if (distSq <= featherSq) {
      const ratio = (distSq - tolSq) / Math.max(1, featherSq - tolSq);
      d[i + 3] = Math.round(d[i + 3] * ratio);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function decodeAudioPeaksFromUrl(
  url: string,
  barCount = 96
): Promise<{ duration: number; peaks: number[]; buffer: AudioBuffer }> {
  const res = await fetch(url);
  const arr = await res.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buffer = await ctx.decodeAudioData(arr);
    const channel = buffer.getChannelData(0);
    const block = Math.max(1, Math.floor(channel.length / barCount));
    const peaks: number[] = [];
    for (let i = 0; i < barCount; i++) {
      let max = 0;
      const start = i * block;
      const end = Math.min(channel.length, start + block);
      for (let j = start; j < end; j++) {
        const v = Math.abs(channel[j]);
        if (v > max) max = v;
      }
      peaks.push(max);
    }
    return { duration: buffer.duration, peaks, buffer };
  } finally {
    ctx.close().catch(() => {});
  }
}

export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([ab], { type: 'audio/wav' });
}

export function selectSupportedVideoMime(): { mime: string; ext: 'mp4' | 'webm' } {
  const candidates: { mime: string; ext: 'mp4' | 'webm' }[] = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  if (typeof MediaRecorder === 'undefined') return { mime: 'video/webm', ext: 'webm' };
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    } catch {
      // continue
    }
  }
  return { mime: 'video/webm', ext: 'webm' };
}
