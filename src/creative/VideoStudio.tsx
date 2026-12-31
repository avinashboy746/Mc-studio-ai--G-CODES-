import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Scissors,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { selectSupportedVideoMime } from './renderUtils';
import { formatTimecode, newLayerId } from './storage';
import { VideoClip, VideoFilter, VideoTransition } from './types';

interface VideoStudioProps {
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
  onSyncAudioToVoice?: (url: string, name: string) => void;
}

const MAX_PROJECT_SECONDS = 900; // 15 minutes

const DEFAULT_FILTER: VideoFilter = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
  blur: 0,
};

function clipVisibleDuration(c: VideoClip): number {
  return Math.max(0.2, (c.trimOut - c.trimIn) / Math.max(0.25, c.speed));
}

function buildVideoFilter(f: VideoFilter): string {
  const p: string[] = [];
  if (f.brightness !== 100) p.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== 100) p.push(`contrast(${f.contrast}%)`);
  if (f.saturation !== 100) p.push(`saturate(${f.saturation}%)`);
  if (f.grayscale > 0) p.push(`grayscale(${f.grayscale}%)`);
  if (f.sepia > 0) p.push(`sepia(${f.sepia}%)`);
  if (f.blur > 0) p.push(`blur(${f.blur}px)`);
  return p.length > 0 ? p.join(' ') : 'none';
}

export const VideoStudio: React.FC<VideoStudioProps> = ({ onNotify }) => {
  const [clips, setClips] = useState<VideoClip[]>([
    {
      id: newLayerId('txt'),
      name: 'Intro Title',
      track: 'overlay',
      type: 'text',
      duration: 4,
      startTime: 0,
      trimIn: 0,
      trimOut: 4,
      speed: 1,
      volume: 1,
      opacity: 1,
      x: 0.5,
      y: 0.5,
      scale: 1,
      rotation: 0,
      text: 'OA VIDEO STUDIO',
      fontSize: 78,
      fill: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 4,
      textAnimation: 'pop',
      transition: 'fade',
      filter: { ...DEFAULT_FILTER },
    },
  ]);

  const [projectName, setProjectName] = useState('OA Video Edit');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoom, setZoom] = useState(2); // px multiplier
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportLabel, setExportLabel] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaElsRef = useRef<Map<string, HTMLVideoElement | HTMLAudioElement | HTMLImageElement>>(new Map());
  const objectUrlsRef = useRef<string[]>([]);
  const cancelExportRef = useRef(false);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const totalDuration = useMemo(() => {
    const maxEnd = clips.reduce((acc, c) => Math.max(acc, c.startTime + clipVisibleDuration(c)), 10);
    return Math.min(MAX_PROJECT_SECONDS, Math.max(5, maxEnd));
  }, [clips]);

  const selectedClip = clips.find((c) => c.id === selectedId) || null;

  // Cleanup all ObjectURLs on unmount (critical for Android RAM!)
  useEffect(() => {
    const urls = objectUrlsRef.current;
    const els = mediaElsRef.current;
    return () => {
      els.forEach((el) => {
        if (el instanceof HTMLMediaElement) {
          el.pause();
          el.src = '';
        }
      });
      els.clear();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const drawComposite = useCallback(
    (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const W = canvas.width;
      const H = canvas.height;

      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, W, H);

      const activeClips = clips.filter((c) => {
        const end = c.startTime + clipVisibleDuration(c);
        return time >= c.startTime && time <= end;
      });

      // Draw video1 first, then overlays
      const ordered = [...activeClips].sort((a, b) => {
        if (a.track === b.track) return 0;
        return a.track === 'video1' ? -1 : 1;
      });

      for (const c of ordered) {
        if (c.type === 'audio') continue;
        const localT = time - c.startTime;
        const dur = clipVisibleDuration(c);

        // Transition alpha & transform
        let alpha = c.opacity;
        let offsetY = 0;
        let scaleMul = 1;
        const transDur = Math.min(0.45, dur * 0.25);

        if (c.transition === 'fade') {
          if (localT < transDur) alpha *= localT / transDur;
          else if (localT > dur - transDur) alpha *= Math.max(0, (dur - localT) / transDur);
        } else if (c.transition === 'slide' && localT < transDur) {
          offsetY = (1 - localT / transDur) * H * 0.14;
        } else if (c.transition === 'zoom' && localT < transDur) {
          scaleMul = 0.85 + 0.15 * (localT / transDur);
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.filter = buildVideoFilter(c.filter);

        if (c.type === 'video' && c.src) {
          const vid = mediaElsRef.current.get(c.id) as HTMLVideoElement | undefined;
          if (vid && vid.readyState >= 2) {
            const mediaRatio = vid.videoWidth / Math.max(1, vid.videoHeight);
            const canvasRatio = W / H;
            let dw = W;
            let dh = H;
            if (mediaRatio > canvasRatio) dh = W / mediaRatio;
            else dw = H * mediaRatio;
            ctx.translate(W / 2, H / 2 + offsetY);
            ctx.scale(scaleMul, scaleMul);
            ctx.drawImage(vid, -dw / 2, -dh / 2, dw, dh);
          }
        } else if (c.type === 'image' && c.src) {
          const img = mediaElsRef.current.get(c.id) as HTMLImageElement | undefined;
          if (img && img.complete && img.naturalWidth > 0) {
            const iw = Math.min(W * 0.55, img.naturalWidth) * c.scale * scaleMul;
            const ih = (img.naturalHeight / Math.max(1, img.naturalWidth)) * iw;
            ctx.translate(c.x * W, c.y * H + offsetY);
            ctx.rotate((c.rotation * Math.PI) / 180);
            ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
          }
        } else if (c.type === 'text') {
          let tScale = c.scale * scaleMul;
          let tOffY = offsetY;
          if (c.textAnimation === 'pop' && localT < 0.35) {
            const p = localT / 0.35;
            tScale *= 0.4 + 0.65 * Math.sin((p * Math.PI) / 2);
          } else if (c.textAnimation === 'slideUp' && localT < 0.4) {
            tOffY += (1 - localT / 0.4) * 70;
          } else if (c.textAnimation === 'fade' && localT < 0.4) {
            ctx.globalAlpha *= localT / 0.4;
          }
          ctx.translate(c.x * W, c.y * H + tOffY);
          ctx.rotate((c.rotation * Math.PI) / 180);
          ctx.scale(tScale, tScale);
          ctx.font = `900 ${c.fontSize || 64}px "Outfit", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (c.strokeWidth && c.strokeWidth > 0) {
            ctx.lineWidth = c.strokeWidth;
            ctx.strokeStyle = c.strokeColor || '#000000';
            ctx.lineJoin = 'round';
            ctx.strokeText(c.text || '', 0, 0);
          }
          ctx.fillStyle = c.fill || '#ffffff';
          ctx.fillText(c.text || '', 0, 0);
        }

        ctx.restore();
      }
    },
    [clips]
  );

  // Sync HTML media elements when scrubbing or playing
  const syncMediaToTime = useCallback(
    (time: number, playing: boolean) => {
      for (const c of clips) {
        if (c.type !== 'video' && c.type !== 'audio') continue;
        const el = mediaElsRef.current.get(c.id);
        if (!(el instanceof HTMLMediaElement)) continue;

        const end = c.startTime + clipVisibleDuration(c);
        const inside = time >= c.startTime && time < end;

        el.volume = c.muted ? 0 : Math.min(1, Math.max(0, c.volume));
        el.playbackRate = Math.max(0.25, Math.min(4, c.speed));

        if (inside) {
          const target = Math.min(c.trimOut, c.trimIn + (time - c.startTime) * c.speed);
          if (Math.abs(el.currentTime - target) > 0.25) {
            try {
              el.currentTime = target;
            } catch {
              // ignore seek errors before metadata
            }
          }
          if (playing && el.paused) el.play().catch(() => {});
          else if (!playing && !el.paused) el.pause();
        } else if (!el.paused) {
          el.pause();
        }
      }
    },
    [clips]
  );

  // Animation loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (isPlaying && !isExporting) {
        setCurrentTime((prev) => {
          const next = prev + dt;
          if (next >= totalDuration) {
            setIsPlaying(false);
            syncMediaToTime(0, false);
            return 0;
          }
          syncMediaToTime(next, true);
          drawComposite(next);
          return next;
        });
      } else if (!isExporting) {
        drawComposite(currentTime);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, isExporting, currentTime, totalDuration, drawComposite, syncMediaToTime]);

  const handleUploadVideo = (file: File) => {
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    vid.src = url;
    vid.playsInline = true;
    vid.muted = false;
    vid.onloadedmetadata = () => {
      const dur = Math.min(MAX_PROJECT_SECONDS, Math.max(0.5, vid.duration || 5));
      const videoTrackEnd = clips
        .filter((c) => c.track === 'video1')
        .reduce((acc, c) => Math.max(acc, c.startTime + clipVisibleDuration(c)), 0);

      if (videoTrackEnd >= MAX_PROJECT_SECONDS) {
        onNotify('Project has reached the 15-minute maximum duration.', 'error');
        return;
      }

      const id = newLayerId('vid');
      mediaElsRef.current.set(id, vid);
      const clip: VideoClip = {
        id,
        name: file.name.replace(/\.[^.]+$/, ''),
        track: 'video1',
        type: 'video',
        src: url,
        duration: dur,
        startTime: videoTrackEnd,
        trimIn: 0,
        trimOut: Math.min(dur, MAX_PROJECT_SECONDS - videoTrackEnd),
        speed: 1,
        volume: 1,
        opacity: 1,
        x: 0.5,
        y: 0.5,
        scale: 1,
        rotation: 0,
        transition: 'fade',
        filter: { ...DEFAULT_FILTER },
      };
      setClips((prev) => [...prev, clip]);
      setSelectedId(id);
      onNotify(`Added video (${dur.toFixed(1)}s)`);
    };
    vid.onerror = () => onNotify('Could not decode video file. Try MP4 or WebM.', 'error');
  };

  const handleUploadImage = (file: File) => {
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    const img = new Image();
    img.src = url;
    img.onload = () => {
      const id = newLayerId('ovl');
      mediaElsRef.current.set(id, img);
      const clip: VideoClip = {
        id,
        name: file.name.replace(/\.[^.]+$/, ''),
        track: 'overlay',
        type: 'image',
        src: url,
        duration: 5,
        startTime: currentTime,
        trimIn: 0,
        trimOut: 5,
        speed: 1,
        volume: 1,
        opacity: 1,
        x: 0.5,
        y: 0.5,
        scale: 0.8,
        rotation: 0,
        transition: 'fade',
        filter: { ...DEFAULT_FILTER },
      };
      setClips((prev) => [...prev, clip]);
      setSelectedId(id);
      onNotify(`Added overlay: ${clip.name}`);
    };
  };

  const handleUploadAudio = (file: File, role: 'audio1' | 'voice' = 'audio1') => {
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    audio.src = url;
    audio.onloadedmetadata = () => {
      const dur = Math.min(MAX_PROJECT_SECONDS, Math.max(0.5, audio.duration || 5));
      const id = newLayerId('aud');
      mediaElsRef.current.set(id, audio);
      const clip: VideoClip = {
        id,
        name: file.name.replace(/\.[^.]+$/, ''),
        track: role,
        type: 'audio',
        src: url,
        duration: dur,
        startTime: currentTime,
        trimIn: 0,
        trimOut: dur,
        speed: 1,
        volume: 0.85,
        opacity: 1,
        x: 0.5,
        y: 0.5,
        scale: 1,
        rotation: 0,
        transition: 'none',
        filter: { ...DEFAULT_FILTER },
      };
      setClips((prev) => [...prev, clip]);
      setSelectedId(id);
      onNotify(`Added audio track (${dur.toFixed(1)}s)`);
    };
    audio.onerror = () => onNotify('Unsupported audio file format.', 'error');
  };

  const addTextOverlay = () => {
    const id = newLayerId('txt');
    const clip: VideoClip = {
      id,
      name: 'Text Overlay',
      track: 'overlay',
      type: 'text',
      duration: 4,
      startTime: currentTime,
      trimIn: 0,
      trimOut: 4,
      speed: 1,
      volume: 1,
      opacity: 1,
      x: 0.5,
      y: 0.82,
      scale: 1,
      rotation: 0,
      text: 'SUBTITLE OR TITLE',
      fontSize: 56,
      fill: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 4,
      textAnimation: 'slideUp',
      transition: 'fade',
      filter: { ...DEFAULT_FILTER },
    };
    setClips((prev) => [...prev, clip]);
    setSelectedId(id);
  };

  const updateClip = (id: string, patch: Partial<VideoClip>) => {
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const splitAtPlayhead = () => {
    if (!selectedClip) return;
    const end = selectedClip.startTime + clipVisibleDuration(selectedClip);
    if (currentTime <= selectedClip.startTime + 0.1 || currentTime >= end - 0.1) {
      onNotify('Move playhead inside the selected clip to split.', 'error');
      return;
    }
    const splitMediaTime = selectedClip.trimIn + (currentTime - selectedClip.startTime) * selectedClip.speed;
    const firstPart: VideoClip = { ...selectedClip, trimOut: splitMediaTime };
    const secondId = newLayerId(selectedClip.type);
    const secondPart: VideoClip = {
      ...selectedClip,
      id: secondId,
      name: `${selectedClip.name} (2)`,
      startTime: currentTime,
      trimIn: splitMediaTime,
    };

    // Clone media element if video/audio
    const origEl = mediaElsRef.current.get(selectedClip.id);
    if (origEl instanceof HTMLVideoElement) {
      const clone = document.createElement('video');
      clone.src = origEl.src;
      clone.preload = 'auto';
      mediaElsRef.current.set(secondId, clone);
    } else if (origEl instanceof HTMLAudioElement) {
      const clone = document.createElement('audio');
      clone.src = origEl.src;
      clone.preload = 'auto';
      mediaElsRef.current.set(secondId, clone);
    } else if (origEl instanceof HTMLImageElement) {
      mediaElsRef.current.set(secondId, origEl);
    }

    setClips((prev) => prev.flatMap((c) => (c.id === selectedClip.id ? [firstPart, secondPart] : [c])));
    setSelectedId(secondId);
    onNotify('Split clip at playhead');
  };

  const deleteSelected = () => {
    if (!selectedClip) return;
    const el = mediaElsRef.current.get(selectedClip.id);
    if (el instanceof HTMLMediaElement) {
      el.pause();
      el.src = '';
    }
    mediaElsRef.current.delete(selectedClip.id);
    setClips((prev) => prev.filter((c) => c.id !== selectedClip.id));
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    if (!selectedClip) return;
    const copyId = newLayerId(selectedClip.type);
    const origEl = mediaElsRef.current.get(selectedClip.id);
    if (origEl instanceof HTMLVideoElement) {
      const c = document.createElement('video');
      c.src = origEl.src;
      mediaElsRef.current.set(copyId, c);
    } else if (origEl instanceof HTMLAudioElement) {
      const c = document.createElement('audio');
      c.src = origEl.src;
      mediaElsRef.current.set(copyId, c);
    } else if (origEl instanceof HTMLImageElement) {
      mediaElsRef.current.set(copyId, origEl);
    }
    const copy: VideoClip = {
      ...selectedClip,
      id: copyId,
      name: `${selectedClip.name} copy`,
      startTime: selectedClip.startTime + clipVisibleDuration(selectedClip) + 0.1,
    };
    setClips((prev) => [...prev, copy]);
    setSelectedId(copyId);
  };

  // Real MP4/WebM export
  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      onNotify('Video export is not supported on this browser.', 'error');
      return;
    }
    setIsPlaying(false);
    setIsExporting(true);
    setExportProgress(0);
    setExportLabel('Preparing render...');
    cancelExportRef.current = false;

    try {
      const { mime, ext } = selectSupportedVideoMime();
      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      const recorder = new MediaRecorder(new MediaStream(tracks), {
        mimeType: mime,
        videoBitsPerSecond: 4_000_000,
      });

      const chunks: BlobPart[] = [];
      const done = new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
        recorder.onerror = () => reject(new Error('Video encoder failed.'));
      });

      syncMediaToTime(0, false);
      recorder.start();
      const exportStart = performance.now();
      const exportDurMs = Math.max(500, totalDuration * 1000);
      setExportLabel(`Rendering ${ext.toUpperCase()}...`);

      while (true) {
        if (cancelExportRef.current) {
          recorder.stop();
          setIsExporting(false);
          onNotify('Export cancelled');
          return;
        }
        const elapsed = performance.now() - exportStart;
        const simT = Math.min(totalDuration, elapsed / 1000);
        syncMediaToTime(simT, true);
        drawComposite(simT);
        setCurrentTime(simT);
        setExportProgress(Math.min(100, Math.round((elapsed / exportDurMs) * 100)));
        if (elapsed >= exportDurMs) break;
        await new Promise((r) => requestAnimationFrame(r));
      }

      syncMediaToTime(0, false);
      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'oa-video'}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      onNotify(`Exported ${ext.toUpperCase()} video`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setIsExporting(false);
      setExportProgress(0);
      setExportLabel('');
    }
  };

  const trackDefs: { id: VideoClip['track']; label: string; icon: React.ReactNode }[] = [
    { id: 'overlay', label: 'Overlay / Text', icon: <Type className="h-3.5 w-3.5" /> },
    { id: 'video1', label: 'Video Track 1', icon: <Film className="h-3.5 w-3.5" /> },
    { id: 'audio1', label: 'Audio Track', icon: <Music className="h-3.5 w-3.5" /> },
    { id: 'voice', label: 'Voice-over', icon: <Mic className="h-3.5 w-3.5" /> },
  ];

  const pxPerSec = 18 * zoom;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#050507] text-white">
      {/* Top Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b0c10] px-3">
        <div className="flex min-w-0 items-center gap-2">
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="h-8 w-36 rounded-md border border-white/10 bg-black/50 px-2.5 text-xs font-semibold text-white sm:w-48"
          />
          <span className="hidden text-[11px] text-zinc-500 md:inline">Max 15:00</span>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => videoInputRef.current?.click()} className="flex h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:border-white/40 whitespace-nowrap">
            <Film className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Video</span>
          </button>
          <button type="button" onClick={() => imgInputRef.current?.click()} className="flex h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:border-white/40 whitespace-nowrap">
            <ImageIcon className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Image</span>
          </button>
          <button type="button" onClick={addTextOverlay} className="flex h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:border-white/40 whitespace-nowrap">
            <Type className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Text</span>
          </button>
          <button type="button" onClick={() => audioInputRef.current?.click()} className="flex h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:border-white/40 whitespace-nowrap">
            <Music className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Audio</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportVideo}
            className="ml-1 flex h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50 whitespace-nowrap"
          >
            {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {isExporting ? `${exportProgress}%` : 'Export MP4'}
          </button>
        </div>
      </div>

      {/* Center Preview + Right Clip Inspector */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <main className="relative flex min-w-0 flex-1 items-center justify-center bg-[#020203] p-4">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            className="max-h-full max-w-full rounded-sm shadow-2xl ring-1 ring-white/15"
            style={{ aspectRatio: '16 / 9' }}
          />
          {isExporting && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80">
              <div className="w-72 space-y-3 rounded-xl border border-white/15 bg-[#0f1014] p-5 text-center">
                <p className="text-sm font-semibold text-white">{exportLabel}</p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full bg-white transition-all" style={{ width: `${exportProgress}%` }} />
                </div>
                <p className="font-mono-num text-xs text-zinc-400">{exportProgress}%</p>
                <button
                  type="button"
                  onClick={() => { cancelExportRef.current = true; }}
                  className="rounded-md border border-white/20 px-3 py-1 text-xs text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Clip Properties */}
        <aside className="studio-scroll hidden w-68 shrink-0 space-y-3 overflow-y-auto border-l border-white/10 bg-[#0b0c10] p-3.5 lg:block">
          {selectedClip ? (
            <>
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="truncate text-xs font-semibold text-white">{selectedClip.name}</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={duplicateSelected} title="Duplicate" className="p-1 text-zinc-400 hover:text-white">
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={deleteSelected} title="Delete" className="p-1 text-zinc-400 hover:text-red-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {selectedClip.type === 'text' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={selectedClip.text || ''}
                    onChange={(e) => updateClip(selectedClip.id, { text: e.target.value, name: e.target.value.slice(0, 18) || 'Text' })}
                    className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
                  />
                  <select
                    value={selectedClip.textAnimation || 'none'}
                    onChange={(e) => updateClip(selectedClip.id, { textAnimation: e.target.value as VideoClip['textAnimation'] })}
                    className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
                  >
                    <option value="none">Static Text</option>
                    <option value="fade">Fade In</option>
                    <option value="pop">Pop Bounce</option>
                    <option value="slideUp">Slide Up</option>
                  </select>
                </div>
              )}

              <Slider label="Start Time" value={Number(selectedClip.startTime.toFixed(1))} min={0} max={Math.max(30, totalDuration)} step={0.1} unit="s" onChange={(v) => updateClip(selectedClip.id, { startTime: v })} />
              <Slider label="Trim In" value={Number(selectedClip.trimIn.toFixed(1))} min={0} max={Math.max(0.2, selectedClip.trimOut - 0.2)} step={0.1} unit="s" onChange={(v) => updateClip(selectedClip.id, { trimIn: v })} />
              <Slider label="Trim Out" value={Number(selectedClip.trimOut.toFixed(1))} min={selectedClip.trimIn + 0.2} max={Math.max(selectedClip.duration, selectedClip.trimOut)} step={0.1} unit="s" onChange={(v) => updateClip(selectedClip.id, { trimOut: v })} />
              <Slider label="Speed" value={selectedClip.speed} min={0.25} max={4} step={0.25} unit="×" onChange={(v) => updateClip(selectedClip.id, { speed: v })} />
              <Slider label="Volume" value={Math.round(selectedClip.volume * 100)} min={0} max={150} step={5} unit="%" onChange={(v) => updateClip(selectedClip.id, { volume: v / 100 })} />
              <button
                type="button"
                onClick={() => updateClip(selectedClip.id, { muted: !selectedClip.muted })}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-white/15 text-xs text-zinc-200 hover:border-white/40"
              >
                {selectedClip.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {selectedClip.muted ? 'Unmute Clip' : 'Mute Clip'}
              </button>

              <label className="block space-y-1 text-[11px] text-zinc-400">
                Transition
                <select
                  value={selectedClip.transition}
                  onChange={(e) => updateClip(selectedClip.id, { transition: e.target.value as VideoTransition })}
                  className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
                >
                  <option value="none">None</option>
                  <option value="fade">Fade</option>
                  <option value="slide">Slide Up</option>
                  <option value="zoom">Zoom</option>
                </select>
              </label>

              {selectedClip.type !== 'audio' && (
                <div className="space-y-2 border-t border-white/10 pt-2">
                  <span className="text-[11px] font-semibold text-zinc-300">Video Filters</span>
                  <Slider label="Brightness" value={selectedClip.filter.brightness} min={30} max={180} step={2} unit="%" onChange={(v) => updateClip(selectedClip.id, { filter: { ...selectedClip.filter, brightness: v } })} />
                  <Slider label="Contrast" value={selectedClip.filter.contrast} min={30} max={180} step={2} unit="%" onChange={(v) => updateClip(selectedClip.id, { filter: { ...selectedClip.filter, contrast: v } })} />
                  <Slider label="Saturation" value={selectedClip.filter.saturation} min={0} max={200} step={2} unit="%" onChange={(v) => updateClip(selectedClip.id, { filter: { ...selectedClip.filter, saturation: v } })} />
                  <Slider label="Grayscale" value={selectedClip.filter.grayscale} min={0} max={100} step={5} unit="%" onChange={(v) => updateClip(selectedClip.id, { filter: { ...selectedClip.filter, grayscale: v } })} />
                </div>
              )}
            </>
          ) : (
            <p className="text-center text-xs text-zinc-500">
              Select a clip on the timeline to trim, adjust speed, volume, filters, or transitions.
            </p>
          )}
        </aside>
      </div>

      {/* Multi-Track Timeline */}
      <div className="flex h-56 shrink-0 flex-col border-t border-white/10 bg-[#0b0c10]">
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !isPlaying;
                setIsPlaying(next);
                syncMediaToTime(currentTime, next);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-black hover:bg-zinc-200"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={splitAtPlayhead}
              disabled={!selectedClip}
              className="flex h-7 items-center gap-1 rounded-md border border-white/15 px-2 text-[11px] text-zinc-200 hover:border-white/40 disabled:opacity-40"
            >
              <Scissors className="h-3 w-3" /> Split
            </button>
            <span className="font-mono-num ml-1 text-xs text-zinc-300">
              {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.5))} className="p-1 text-zinc-400 hover:text-white"><ZoomOut className="h-3.5 w-3.5" /></button>
            <span className="font-mono-num text-[10px] text-zinc-400">{zoom.toFixed(1)}×</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(10, z + 0.5))} className="p-1 text-zinc-400 hover:text-white"><ZoomIn className="h-3.5 w-3.5" /></button>
          </div>
        </div>

        <div className="studio-scroll relative min-h-0 flex-1 overflow-auto">
          <div className="min-w-full" style={{ width: `${Math.max(760, totalDuration * pxPerSec + 140)}px` }}>
            {/* Scrubber Ruler */}
            <div
              className="flex h-6 cursor-pointer items-center border-b border-white/10 bg-black/40 pl-32"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left - 128;
                const t = Math.max(0, Math.min(totalDuration, x / pxPerSec));
                setCurrentTime(t);
                syncMediaToTime(t, isPlaying);
                drawComposite(t);
              }}
            >
              <span className="font-mono-num text-[10px] text-zinc-500">Click ruler to scrub playhead</span>
            </div>

            {trackDefs.map((tr) => {
              const trackClips = clips.filter((c) => c.track === tr.id);
              return (
                <div key={tr.id} className="flex h-10 items-center border-b border-white/5">
                  <div className="sticky left-0 z-10 flex h-full w-32 shrink-0 items-center gap-1.5 border-r border-white/10 bg-[#0e0f14] px-2.5 text-[11px] font-medium text-zinc-300">
                    {tr.icon}
                    <span className="truncate">{tr.label}</span>
                  </div>
                  <div className="relative h-full flex-1 bg-black/25">
                    {trackClips.map((c) => {
                      const active = c.id === selectedId;
                      const wPx = Math.max(44, clipVisibleDuration(c) * pxPerSec);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedId(c.id)}
                          style={{ left: `${c.startTime * pxPerSec}px`, width: `${wPx}px` }}
                          className={`absolute bottom-1 top-1 flex items-center overflow-hidden rounded-md border px-2 text-left text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-white bg-white text-black'
                              : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                        </button>
                      );
                    })}
                    {/* Playhead */}
                    <div
                      className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-white"
                      style={{ left: `${currentTime * pxPerSec}px` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input ref={videoInputRef} type="file" accept="video/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadVideo(f); e.target.value = ''; }} />
      <input ref={imgInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadImage(f); e.target.value = ''; }} />
      <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadAudio(f, 'audio1'); e.target.value = ''; }} />
    </div>
  );
};

const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-[11px]">
      <span className="text-zinc-400">{label}</span>
      <span className="font-mono-num text-white">{value}{unit}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="studio-slider" />
  </div>
);
