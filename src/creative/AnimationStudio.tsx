import React, { useCallback, useEffect, useRef, useState } from 'react';
import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import {
  Box,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Plus,
  Repeat,
  Save,
  Shapes,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { drawShape, drawTextMultiline, selectSupportedVideoMime } from './renderUtils';
import { formatTimecode, newLayerId } from './storage';
import {
  AnimBgStyle,
  AnimationDocument,
  AnimationLayer,
  AnimKeyframe,
  EasingType,
  ParticleStyle,
  ShapeKind,
} from './types';

interface AnimationStudioProps {
  initialDoc: AnimationDocument;
  initialName: string;
  onSaveProject: (name: string, doc: AnimationDocument, thumb?: string) => void;
  onRequest3DRender?: () => string | null;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

function ease(t: number, type: EasingType): number {
  let x = Math.max(0, Math.min(1, t));
  if (type === 'easeInOut') return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  if (type === 'easeOut') return 1 - Math.pow(1 - x, 3);
  if (type === 'bounce') {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
    if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
  }
  return x;
}

function interpolateKeyframes(kfs: AnimKeyframe[], time: number): Omit<AnimKeyframe, 'id' | 'time' | 'easing'> {
  if (kfs.length === 0) return { x: 640, y: 360, scale: 1, rotation: 0, opacity: 1 };
  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) {
    const f = sorted[0];
    return { x: f.x, y: f.y, scale: f.scale, rotation: f.rotation, opacity: f.opacity };
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return { x: last.x, y: last.y, scale: last.scale, rotation: last.rotation, opacity: last.opacity };
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const u = ease((time - a.time) / span, a.easing);
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        scale: a.scale + (b.scale - a.scale) * u,
        rotation: a.rotation + (b.rotation - a.rotation) * u,
        opacity: a.opacity + (b.opacity - a.opacity) * u,
      };
    }
  }
  return { x: last.x, y: last.y, scale: last.scale, rotation: last.rotation, opacity: last.opacity };
}

function renderAnimFrame(
  doc: AnimationDocument,
  ctx: CanvasRenderingContext2D,
  time: number,
  imageCache: Map<string, HTMLImageElement>
) {
  const { width: W, height: H } = doc;
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // Background
  ctx.fillStyle = doc.bgColor;
  ctx.fillRect(0, 0, W, H);

  if (doc.bgStyle === 'gradientWave') {
    const waveX = Math.sin(time * 0.9) * W * 0.25;
    const g = ctx.createRadialGradient(W / 2 + waveX, H / 2, W * 0.05, W / 2, H / 2, W * 0.72);
    g.addColorStop(0, doc.bgAccent);
    g.addColorStop(1, doc.bgColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (doc.bgStyle === 'gridPulse') {
    const step = Math.max(48, Math.round(W / 20));
    const offset = (time * 24) % step;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = -step; x < W + step; x += step) {
      ctx.moveTo(x + offset, 0);
      ctx.lineTo(x + offset, H);
    }
    for (let y = -step; y < H + step; y += step) {
      ctx.moveTo(0, y + offset * 0.5);
      ctx.lineTo(W, y + offset * 0.5);
    }
    ctx.stroke();
  } else if (doc.bgStyle === 'starfield') {
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 197.3) % W);
      const sy = ((i * 91.7 + time * (22 + (i % 5) * 14)) % H);
      const sr = 1 + (i % 3);
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 2 + i));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, sr, sr);
    }
    ctx.globalAlpha = 1;
  } else if (doc.bgStyle === 'cyberBeams') {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 310 + time * 180) % (W + 400)) - 200;
      const g = ctx.createLinearGradient(bx, 0, bx + 120, H);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(bx, 0, 120, H);
    }
    ctx.restore();
  }

  // Layers
  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    const tr = interpolateKeyframes(layer.keyframes, time);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, tr.opacity));
    ctx.translate(tr.x, tr.y);
    ctx.rotate((tr.rotation * Math.PI) / 180);
    ctx.scale(tr.scale, tr.scale);

    if (layer.type === 'shape') {
      drawShape(ctx, layer.shapeKind || 'roundRect', layer.width, layer.height, layer.fill || '#ffffff');
    } else if (layer.type === 'text') {
      drawTextMultiline(ctx, {
        text: layer.text,
        fontFamily: layer.fontFamily,
        fontSize: layer.fontSize,
        fontWeight: '900',
        fill: layer.fill || '#ffffff',
        strokeColor: layer.strokeColor,
        strokeWidth: layer.strokeWidth,
      });
    } else if (layer.type === 'image' && layer.src) {
      const img = imageCache.get(layer.src);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
      }
    }
    ctx.restore();
  }

  // Particle Effects
  if (doc.particles !== 'none') {
    const count = 40;
    for (let i = 0; i < count; i++) {
      const seed = i * 37.9;
      let px = (seed * 29.1) % W;
      let py = 0;
      let r = 2 + (i % 4);
      let alpha = 0.65;
      if (doc.particles === 'snow') {
        px = (px + Math.sin(time * 1.4 + i) * 35 + W) % W;
        py = (seed * 13 + time * (45 + (i % 4) * 18)) % H;
        ctx.fillStyle = '#ffffff';
        alpha = 0.55;
      } else if (doc.particles === 'sparks') {
        px = (px + Math.cos(time * 2 + i) * 40 + W) % W;
        py = (H - ((seed * 19 + time * (85 + (i % 5) * 28)) % H)) % H;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#a1a1aa';
        r = 1.5 + (i % 3);
      } else if (doc.particles === 'embers') {
        px = (px + Math.sin(time * 1.8 + i) * 28 + W) % W;
        py = (H - ((seed * 17 + time * (60 + (i % 4) * 22)) % H)) % H;
        ctx.fillStyle = i % 3 === 0 ? '#fb923c' : '#fde68a';
        r = 2 + (i % 4);
      } else {
        px = (px + Math.sin(time * 2.2 + i) * 55 + W) % W;
        py = (seed * 23 + time * (75 + (i % 5) * 20)) % H;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#71717a';
      }
      ctx.globalAlpha = alpha;
      ctx.fillRect(px, py, r, r);
    }
    ctx.globalAlpha = 1;
  }

  // Global intro/outro fade transition
  if (doc.transition === 'fade') {
    const fadeDur = Math.min(0.6, doc.duration * 0.2);
    if (time < fadeDur) {
      ctx.fillStyle = `rgba(0,0,0,${1 - time / fadeDur})`;
      ctx.fillRect(0, 0, W, H);
    } else if (time > doc.duration - fadeDur) {
      ctx.fillStyle = `rgba(0,0,0,${(time - (doc.duration - fadeDur)) / fadeDur})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  ctx.restore();
}

export const AnimationStudio: React.FC<AnimationStudioProps> = ({
  initialDoc,
  initialName,
  onSaveProject,
  onRequest3DRender,
  onNotify,
}) => {
  const [doc, setDoc] = useState<AnimationDocument>(initialDoc);
  const [projectName, setProjectName] = useState(initialName);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(initialDoc.layers[0]?.id ?? null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const imgInputRef = useRef<HTMLInputElement>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const timeRef = useRef(currentTime);
  timeRef.current = currentTime;

  useEffect(() => {
    setDoc(initialDoc);
    setProjectName(initialName);
    setSelectedId(initialDoc.layers[0]?.id ?? null);
    setCurrentTime(0);
  }, [initialDoc, initialName]);

  // Preload images
  useEffect(() => {
    doc.layers.forEach((l) => {
      if (l.type === 'image' && l.src && !imageCacheRef.current.has(l.src)) {
        const img = new Image();
        img.onload = () => imageCacheRef.current.set(l.src!, img);
        img.src = l.src;
      }
    });
  }, [doc.layers]);

  // Playback loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const draw = (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const d = docRef.current;
      if (canvas.width !== d.width || canvas.height !== d.height) {
        canvas.width = d.width;
        canvas.height = d.height;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) renderAnimFrame(d, ctx, t, imageCacheRef.current);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const d = docRef.current;
      if (isPlaying && !exportStatus) {
        let next = timeRef.current + dt * d.speed;
        if (next >= d.duration) {
          if (d.loop) next = next % d.duration;
          else {
            next = d.duration;
            setIsPlaying(false);
          }
        }
        timeRef.current = next;
        setCurrentTime(next);
        draw(next);
      } else {
        draw(timeRef.current);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, exportStatus]);

  const selectedLayer = doc.layers.find((l) => l.id === selectedId) || null;
  const currentTransform = selectedLayer
    ? interpolateKeyframes(selectedLayer.keyframes, currentTime)
    : null;

  const updateLayer = useCallback((id: string, patch: Partial<AnimationLayer>) => {
    setDoc((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  }, []);

  const addKeyframeAtCurrent = (patch: Partial<AnimKeyframe> = {}) => {
    if (!selectedLayer || !currentTransform) return;
    const t = Number(currentTime.toFixed(2));
    const existingIdx = selectedLayer.keyframes.findIndex((k) => Math.abs(k.time - t) < 0.08);
    let nextKfs: AnimKeyframe[];
    if (existingIdx >= 0) {
      nextKfs = selectedLayer.keyframes.map((k, i) =>
        i === existingIdx ? { ...k, ...patch } : k
      );
    } else {
      nextKfs = [
        ...selectedLayer.keyframes,
        {
          id: newLayerId('kf'),
          time: t,
          x: patch.x ?? Math.round(currentTransform.x),
          y: patch.y ?? Math.round(currentTransform.y),
          scale: patch.scale ?? Number(currentTransform.scale.toFixed(2)),
          rotation: patch.rotation ?? Math.round(currentTransform.rotation),
          opacity: patch.opacity ?? Number(currentTransform.opacity.toFixed(2)),
          easing: patch.easing ?? 'easeInOut',
        },
      ].sort((a, b) => a.time - b.time);
    }
    updateLayer(selectedLayer.id, { keyframes: nextKfs });
  };

  const deleteKeyframe = (kfId: string) => {
    if (!selectedLayer) return;
    updateLayer(selectedLayer.id, {
      keyframes: selectedLayer.keyframes.filter((k) => k.id !== kfId),
    });
  };

  const addTextLayer = () => {
    const layer: AnimationLayer = {
      id: newLayerId('anim'),
      name: 'Animated Text',
      type: 'text',
      visible: true,
      text: 'MOTION TEXT',
      fontFamily: 'Outfit',
      fontSize: 72,
      fill: '#ffffff',
      width: 680,
      height: 110,
      preset: 'slideUp',
      keyframes: [
        { id: newLayerId('kf'), time: 0, x: doc.width / 2, y: doc.height / 2 + 90, scale: 0.85, rotation: 0, opacity: 0, easing: 'easeOut' },
        { id: newLayerId('kf'), time: Math.min(1, doc.duration * 0.4), x: doc.width / 2, y: doc.height / 2, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        { id: newLayerId('kf'), time: doc.duration, x: doc.width / 2, y: doc.height / 2, scale: 1.05, rotation: 0, opacity: 1, easing: 'linear' },
      ],
    };
    setDoc((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedId(layer.id);
  };

  const addShapeLayer = (kind: ShapeKind = 'diamond') => {
    const layer: AnimationLayer = {
      id: newLayerId('anim'),
      name: `Logo ${kind}`,
      type: 'shape',
      visible: true,
      shapeKind: kind,
      width: 180,
      height: 180,
      fill: '#ffffff',
      preset: 'spin',
      keyframes: [
        { id: newLayerId('kf'), time: 0, x: doc.width / 2, y: doc.height / 2, scale: 0.6, rotation: 0, opacity: 0.4, easing: 'easeInOut' },
        { id: newLayerId('kf'), time: doc.duration / 2, x: doc.width / 2, y: doc.height / 2, scale: 1.1, rotation: 180, opacity: 1, easing: 'easeInOut' },
        { id: newLayerId('kf'), time: doc.duration, x: doc.width / 2, y: doc.height / 2, scale: 0.6, rotation: 360, opacity: 0.4, easing: 'linear' },
      ],
    };
    setDoc((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedId(layer.id);
  };

  const addImageSrc = (src: string, name: string) => {
    const img = new Image();
    img.onload = () => {
      imageCacheRef.current.set(src, img);
      const scale = Math.min((doc.width * 0.45) / img.naturalWidth, (doc.height * 0.65) / img.naturalHeight, 1);
      const layer: AnimationLayer = {
        id: newLayerId('anim'),
        name,
        type: 'image',
        visible: true,
        src,
        width: Math.round(img.naturalWidth * scale),
        height: Math.round(img.naturalHeight * scale),
        preset: 'float',
        keyframes: [
          { id: newLayerId('kf'), time: 0, x: doc.width / 2, y: doc.height / 2 + 24, scale: 0.9, rotation: -3, opacity: 0.2, easing: 'easeOut' },
          { id: newLayerId('kf'), time: 0.8, x: doc.width / 2, y: doc.height / 2, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { id: newLayerId('kf'), time: doc.duration * 0.6, x: doc.width / 2, y: doc.height / 2 - 20, scale: 1.04, rotation: 3, opacity: 1, easing: 'easeInOut' },
          { id: newLayerId('kf'), time: doc.duration, x: doc.width / 2, y: doc.height / 2, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
      };
      setDoc((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedId(layer.id);
      onNotify(`Added animated layer: ${name}`);
    };
    img.src = src;
  };

  // Real animated GIF export via gifenc (pure JS, zero COOP/WASM crashes)
  const handleExportGif = async () => {
    if (exportStatus) return;
    setIsPlaying(false);
    setExportStatus('Encoding GIF...');
    setExportProgress(0);
    try {
      const gifW = Math.min(640, doc.width);
      const gifH = Math.round((doc.height / doc.width) * gifW);
      const gifFps = 12;
      const totalFrames = Math.max(2, Math.floor(doc.duration * gifFps));
      const delayMs = Math.round(1000 / gifFps);

      const off = document.createElement('canvas');
      off.width = doc.width;
      off.height = doc.height;
      const octx = off.getContext('2d')!;

      const small = document.createElement('canvas');
      small.width = gifW;
      small.height = gifH;
      const sctx = small.getContext('2d', { willReadFrequently: true })!;

      const gif = GIFEncoder();

      for (let i = 0; i < totalFrames; i++) {
        const t = (i / totalFrames) * doc.duration;
        renderAnimFrame(doc, octx, t, imageCacheRef.current);
        sctx.clearRect(0, 0, gifW, gifH);
        sctx.drawImage(off, 0, 0, gifW, gifH);
        const rgba = sctx.getImageData(0, 0, gifW, gifH).data;
        const palette = quantize(rgba, 128);
        const index = applyPalette(rgba, palette);
        gif.writeFrame(index, gifW, gifH, { palette, delay: delayMs, repeat: doc.loop ? 0 : -1 });

        setExportProgress(Math.round(((i + 1) / totalFrames) * 100));
        if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
      }

      gif.finish();
      const bytes = gif.bytes();
      const safeBytes = new Uint8Array(bytes.byteLength);
      safeBytes.set(bytes);
      const blob = new Blob([safeBytes.buffer], { type: 'image/gif' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'oa-anim'}.gif`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('Exported animated GIF');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'GIF export failed', 'error');
    } finally {
      setExportStatus(null);
      setExportProgress(0);
    }
  };

  // Real MP4/WebM export via captureStream + MediaRecorder
  const handleExportVideo = async () => {
    if (exportStatus) return;
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      onNotify('Video recording is not supported in this browser.', 'error');
      return;
    }
    setIsPlaying(false);
    setExportStatus('Recording video...');
    setExportProgress(0);

    try {
      const { mime, ext } = selectSupportedVideoMime();
      const stream = canvas.captureStream(doc.fps);
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
      const chunks: BlobPart[] = [];

      const done = new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
        recorder.onerror = () => reject(new Error('MediaRecorder error.'));
      });

      recorder.start();
      const startPerf = performance.now();
      const durMs = (doc.duration / doc.speed) * 1000;
      const ctx = canvas.getContext('2d')!;

      while (true) {
        const elapsed = performance.now() - startPerf;
        const simTime = Math.min(doc.duration, (elapsed / 1000) * doc.speed);
        renderAnimFrame(doc, ctx, simTime, imageCacheRef.current);
        setExportProgress(Math.min(100, Math.round((elapsed / durMs) * 100)));
        if (elapsed >= durMs) break;
        await new Promise((r) => requestAnimationFrame(r));
      }

      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'oa-anim'}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify(`Exported ${ext.toUpperCase()} animation`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video export failed', 'error');
    } finally {
      setExportStatus(null);
      setExportProgress(0);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#050507] text-white">
      {/* Top Toolbar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b0c10] px-3">
        <input
          type="text"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          className="h-8 w-36 rounded-md border border-white/10 bg-black/50 px-2.5 text-xs font-semibold text-white sm:w-52"
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const thumb = canvasRef.current?.toDataURL('image/jpeg', 0.55);
              onSaveProject(projectName, doc, thumb);
              onNotify(`Saved: ${projectName}`);
            }}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:bg-white/10"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            disabled={Boolean(exportStatus)}
            onClick={handleExportGif}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/20 px-2.5 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            GIF
          </button>
          <button
            type="button"
            disabled={Boolean(exportStatus)}
            onClick={handleExportVideo}
            className="flex h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50"
          >
            {exportStatus ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />}
            {exportStatus ? `${exportProgress}%` : 'Export MP4'}
          </button>
        </div>
      </div>

      {/* Middle Split */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Add Panel */}
        <aside className="studio-scroll hidden w-64 shrink-0 space-y-4 overflow-y-auto border-r border-white/10 bg-[#0b0c10] p-3.5 lg:block">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-white">Add Elements</h3>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={addTextLayer} className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-white text-xs font-semibold text-black hover:bg-zinc-200">
                <Type className="h-3.5 w-3.5" /> Text
              </button>
              <button type="button" onClick={() => addShapeLayer('diamond')} className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-white/40">
                <Shapes className="h-3.5 w-3.5" /> Logo
              </button>
              <button type="button" onClick={() => imgInputRef.current?.click()} className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-white/40">
                <Upload className="h-3.5 w-3.5" /> Image
              </button>
              {onRequest3DRender && (
                <button
                  type="button"
                  onClick={() => {
                    const url = onRequest3DRender();
                    if (url) addImageSrc(url, '3D Character');
                    else onNotify('Capture from 3D Studio first.', 'error');
                  }}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-white/40"
                >
                  <Box className="h-3.5 w-3.5" /> 3D Pose
                </button>
              )}
            </div>
            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const r = new FileReader();
                  r.onload = () => addImageSrc(String(r.result), f.name.replace(/\.[^.]+$/, ''));
                  r.readAsDataURL(f);
                }
                e.target.value = '';
              }}
            />
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <h3 className="text-xs font-semibold text-white">Scene & Motion</h3>
            <label className="block space-y-1 text-[11px] text-zinc-400">
              Animated Background
              <select
                value={doc.bgStyle}
                onChange={(e) => setDoc((p) => ({ ...p, bgStyle: e.target.value as AnimBgStyle }))}
                className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
              >
                <option value="solid">Solid Color</option>
                <option value="gradientWave">Gradient Wave</option>
                <option value="gridPulse">Grid Pulse</option>
                <option value="starfield">Starfield</option>
                <option value="cyberBeams">Light Beams</option>
              </select>
            </label>
            <label className="block space-y-1 text-[11px] text-zinc-400">
              Particles
              <select
                value={doc.particles}
                onChange={(e) => setDoc((p) => ({ ...p, particles: e.target.value as ParticleStyle }))}
                className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
              >
                <option value="none">None</option>
                <option value="sparks">Sparks</option>
                <option value="embers">Embers</option>
                <option value="snow">Snow</option>
                <option value="confetti">Confetti</option>
              </select>
            </label>
            <label className="block space-y-1 text-[11px] text-zinc-400">
              Transition
              <select
                value={doc.transition}
                onChange={(e) => setDoc((p) => ({ ...p, transition: e.target.value as 'none' | 'fade' | 'zoom' }))}
                className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
              >
                <option value="none">None</option>
                <option value="fade">Fade In/Out</option>
              </select>
            </label>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Duration</span>
                <span className="font-mono-num text-white">{doc.duration}s</span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                step={1}
                value={doc.duration}
                onChange={(e) => setDoc((p) => ({ ...p, duration: parseInt(e.target.value, 10) }))}
                className="studio-slider"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Playback Speed</span>
                <span className="font-mono-num text-white">{doc.speed}×</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={3}
                step={0.25}
                value={doc.speed}
                onChange={(e) => setDoc((p) => ({ ...p, speed: parseFloat(e.target.value) }))}
                className="studio-slider"
              />
            </div>
          </div>
        </aside>

        {/* Center Preview Canvas */}
        <main className="relative flex min-w-0 flex-1 items-center justify-center bg-[#020203] p-4">
          <canvas
            ref={canvasRef}
            className="max-h-full max-w-full rounded-sm shadow-2xl ring-1 ring-white/15"
            style={{ aspectRatio: `${doc.width} / ${doc.height}` }}
          />
          {exportStatus && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/75">
              <div className="w-64 space-y-2 rounded-xl border border-white/15 bg-[#0f1014] p-4 text-center">
                <p className="text-xs font-semibold text-white">{exportStatus}</p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full bg-white transition-all" style={{ width: `${exportProgress}%` }} />
                </div>
                <p className="font-mono-num text-[11px] text-zinc-400">{exportProgress}%</p>
              </div>
            </div>
          )}
        </main>

        {/* Right Keyframe Inspector */}
        <aside className="studio-scroll hidden w-64 shrink-0 space-y-3 overflow-y-auto border-l border-white/10 bg-[#0b0c10] p-3.5 lg:block">
          {selectedLayer && currentTransform ? (
            <>
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="truncate text-xs font-semibold text-white">{selectedLayer.name}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setDoc((p) => ({ ...p, layers: p.layers.filter((l) => l.id !== selectedLayer.id) }));
                    setSelectedId(null);
                  }}
                  className="p-1 text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {selectedLayer.type === 'text' && (
                <input
                  type="text"
                  value={selectedLayer.text || ''}
                  onChange={(e) => updateLayer(selectedLayer.id, { text: e.target.value, name: e.target.value.slice(0, 18) })}
                  className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
                />
              )}

              <button
                type="button"
                onClick={() => addKeyframeAtCurrent()}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-white text-xs font-semibold text-black hover:bg-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" /> Add Keyframe at {currentTime.toFixed(1)}s
              </button>

              <KfSlider label="X Position" value={Math.round(currentTransform.x)} min={-200} max={doc.width + 200} step={2} onChange={(v) => addKeyframeAtCurrent({ x: v })} />
              <KfSlider label="Y Position" value={Math.round(currentTransform.y)} min={-200} max={doc.height + 200} step={2} onChange={(v) => addKeyframeAtCurrent({ y: v })} />
              <KfSlider label="Scale" value={Number(currentTransform.scale.toFixed(2))} min={0.1} max={3} step={0.05} onChange={(v) => addKeyframeAtCurrent({ scale: v })} />
              <KfSlider label="Rotation °" value={Math.round(currentTransform.rotation)} min={-360} max={360} step={5} onChange={(v) => addKeyframeAtCurrent({ rotation: v })} />
              <KfSlider label="Opacity" value={Number(currentTransform.opacity.toFixed(2))} min={0} max={1} step={0.05} onChange={(v) => addKeyframeAtCurrent({ opacity: v })} />

              <div className="space-y-1.5 border-t border-white/10 pt-2">
                <span className="text-[11px] font-semibold text-zinc-300">
                  Keyframes ({selectedLayer.keyframes.length})
                </span>
                <div className="space-y-1">
                  {selectedLayer.keyframes.map((kf) => (
                    <div key={kf.id} className="flex items-center justify-between rounded-md border border-white/10 bg-black/40 px-2 py-1 text-[11px]">
                      <button type="button" onClick={() => setCurrentTime(kf.time)} className="font-mono-num text-zinc-200 hover:text-white">
                        {kf.time.toFixed(2)}s · {kf.easing}
                      </button>
                      <button type="button" onClick={() => deleteKeyframe(kf.id)} className="text-zinc-500 hover:text-red-400">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="text-center text-xs text-zinc-500">Select a layer on the timeline to edit keyframes.</p>
          )}
        </aside>
      </div>

      {/* Bottom Keyframe Timeline */}
      <div className="flex h-44 shrink-0 flex-col border-t border-white/10 bg-[#0b0c10]">
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-black hover:bg-zinc-200"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setDoc((p) => ({ ...p, loop: !p.loop }))}
              className={`flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium ${
                doc.loop ? 'bg-white/15 text-white' : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Repeat className="h-3 w-3" /> Loop
            </button>
            <span className="font-mono-num text-xs text-zinc-300">
              {formatTimecode(currentTime)} / {formatTimecode(doc.duration)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={doc.duration}
            step={0.05}
            value={currentTime}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTime(parseFloat(e.target.value));
            }}
            className="studio-slider max-w-xs"
          />
        </div>

        <div className="studio-scroll min-h-0 flex-1 overflow-y-auto px-3 py-2">
          <div className="space-y-1.5">
            {doc.layers.map((layer) => {
              const active = layer.id === selectedId;
              return (
                <div
                  key={layer.id}
                  onClick={() => setSelectedId(layer.id)}
                  className={`flex h-8 cursor-pointer items-center gap-2 rounded-md border px-2 ${
                    active ? 'border-white/40 bg-white/10' : 'border-white/10 bg-black/40'
                  }`}
                >
                  <span className="w-28 shrink-0 truncate text-[11px] font-medium text-white">
                    {layer.name}
                  </span>
                  <div className="relative h-4 flex-1 rounded bg-white/5">
                    {/* Playhead line */}
                    <div
                      className="pointer-events-none absolute bottom-0 top-0 w-px bg-white"
                      style={{ left: `${(currentTime / doc.duration) * 100}%` }}
                    />
                    {layer.keyframes.map((kf) => (
                      <button
                        key={kf.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsPlaying(false);
                          setCurrentTime(kf.time);
                        }}
                        title={`Keyframe at ${kf.time}s`}
                        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-white shadow"
                        style={{ left: `${Math.min(100, (kf.time / doc.duration) * 100)}%` }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const KfSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, onChange }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-[11px]">
      <span className="text-zinc-400">{label}</span>
      <span className="font-mono-num text-white">{value}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="studio-slider"
    />
  </div>
);
