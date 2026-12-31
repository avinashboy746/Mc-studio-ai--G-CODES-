import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { decodeAudioPeaksFromUrl, encodeAudioBufferToWav } from './renderUtils';
import { formatTimecode, newLayerId } from './storage';
import { VoiceTrack } from './types';

interface VoiceStudioProps {
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

export const VoiceStudio: React.FC<VoiceStudioProps> = ({ onNotify }) => {
  const [tracks, setTracks] = useState<VoiceTrack[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordLevel, setRecordLevel] = useState(0);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [isExporting, setIsExporting] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const audioBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);
  const meterRafRef = useRef<number>(0);
  const recTimerRef = useRef<number | null>(null);

  const selectedTrack = tracks.find((t) => t.id === selectedId) || null;

  const totalDuration = useMemo(
    () => tracks.reduce((max, t) => Math.max(max, t.startTime + (t.trimOut - t.trimIn)), 10),
    [tracks]
  );

  useEffect(() => {
    const els = audioElsRef.current;
    return () => {
      cancelAnimationFrame(meterRafRef.current);
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      recordStreamRef.current?.getTracks().forEach((t) => t.stop());
      els.forEach((a) => {
        a.pause();
        URL.revokeObjectURL(a.src);
      });
      els.clear();
    };
  }, []);

  const ingestAudioUrl = async (url: string, name: string, role: VoiceTrack['role']) => {
    try {
      const { duration, peaks, buffer } = await decodeAudioPeaksFromUrl(url, 84);
      const id = newLayerId('vo');
      audioBuffersRef.current.set(id, buffer);
      const audioEl = new Audio(url);
      audioElsRef.current.set(id, audioEl);

      const track: VoiceTrack = {
        id,
        name,
        role,
        src: url,
        duration,
        startTime: 0,
        trimIn: 0,
        trimOut: duration,
        volume: role === 'music' ? 0.35 : 1,
        muted: false,
        solo: false,
        fadeIn: role === 'music' ? 1.0 : 0.05,
        fadeOut: role === 'music' ? 1.5 : 0.05,
        peaks,
      };
      setTracks((prev) => [...prev, track]);
      setSelectedId(id);
      onNotify(`Added ${role}: ${name} (${duration.toFixed(1)}s)`);
    } catch {
      onNotify('Failed to decode audio file.', 'error');
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onNotify('Microphone recording is not supported in this browser.', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const updateMeter = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((s, v) => s + v, 0) / data.length;
        setRecordLevel(Math.min(100, Math.round((avg / 140) * 100)));
        meterRafRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        cancelAnimationFrame(meterRafRef.current);
        ctx.close().catch(() => {});
        stream.getTracks().forEach((t) => t.stop());
        setRecordLevel(0);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        await ingestAudioUrl(url, `Voice-over ${tracks.filter((t) => t.role === 'voice').length + 1}`, 'voice');
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recTimerRef.current = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
      onNotify('Recording microphone...');
    } catch {
      onNotify('Microphone permission denied or unavailable.', 'error');
    }
  };

  const stopRecording = () => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleUpload = (file: File, role: VoiceTrack['role']) => {
    const url = URL.createObjectURL(file);
    ingestAudioUrl(url, file.name.replace(/\.[^.]+$/, ''), role);
  };

  const updateTrack = (id: string, patch: Partial<VoiceTrack>) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const deleteTrack = (id: string) => {
    const el = audioElsRef.current.get(id);
    if (el) {
      el.pause();
      URL.revokeObjectURL(el.src);
    }
    audioElsRef.current.delete(id);
    audioBuffersRef.current.delete(id);
    setTracks((prev) => prev.filter((t) => t.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  // Synced preview playback
  useEffect(() => {
    if (!isPlaying) {
      audioElsRef.current.forEach((a) => a.pause());
      return;
    }
    const anySolo = tracks.some((t) => t.solo);
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      setPlayhead((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        tracks.forEach((t) => {
          const el = audioElsRef.current.get(t.id);
          if (!el) return;
          const audible = !t.muted && (!anySolo || t.solo);
          const end = t.startTime + (t.trimOut - t.trimIn);
          if (audible && next >= t.startTime && next < end) {
            const localT = next - t.startTime;
            const remain = end - next;
            let env = 1;
            if (t.fadeIn > 0 && localT < t.fadeIn) env = Math.min(env, localT / t.fadeIn);
            if (t.fadeOut > 0 && remain < t.fadeOut) env = Math.min(env, remain / t.fadeOut);
            el.volume = Math.max(0, Math.min(1, t.volume * env));
            const target = t.trimIn + localT;
            if (Math.abs(el.currentTime - target) > 0.2) el.currentTime = target;
            if (el.paused) el.play().catch(() => {});
          } else if (!el.paused) {
            el.pause();
          }
        });
        return next;
      });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, tracks, totalDuration]);

  // Real multi-track WAV mix export using OfflineAudioContext
  const handleExportWav = async () => {
    if (tracks.length === 0) {
      onNotify('Add or record at least one audio track first.', 'error');
      return;
    }
    setIsExporting(true);
    try {
      const sampleRate = 44100;
      const length = Math.max(1, Math.ceil(totalDuration * sampleRate));
      const offline = new OfflineAudioContext(2, length, sampleRate);
      const anySolo = tracks.some((t) => t.solo);

      for (const t of tracks) {
        if (t.muted || (anySolo && !t.solo)) continue;
        const buf = audioBuffersRef.current.get(t.id);
        if (!buf) continue;
        const src = offline.createBufferSource();
        src.buffer = buf;
        const gain = offline.createGain();
        const dur = Math.max(0.05, t.trimOut - t.trimIn);
        const start = t.startTime;

        gain.gain.setValueAtTime(t.fadeIn > 0 ? 0.001 : t.volume, start);
        if (t.fadeIn > 0) gain.gain.linearRampToValueAtTime(t.volume, start + Math.min(t.fadeIn, dur));
        if (t.fadeOut > 0) {
          gain.gain.setValueAtTime(t.volume, Math.max(start, start + dur - t.fadeOut));
          gain.gain.linearRampToValueAtTime(0.001, start + dur);
        }

        src.connect(gain);
        gain.connect(offline.destination);
        src.start(start, t.trimIn, dur);
      }

      const rendered = await offline.startRendering();
      const wavBlob = encodeAudioBufferToWav(rendered);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `oa-voiceover-mix.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('Exported mixed WAV audio');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'WAV export failed', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#050507] text-white">
      {/* Top Toolbar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b0c10] px-4">
        <h2 className="font-display text-sm font-bold text-white">Voice-over Studio</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:border-white/40 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" /> Voice File
          </button>
          <button
            type="button"
            onClick={() => musicInputRef.current?.click()}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:border-white/40 whitespace-nowrap"
          >
            <Music className="h-3.5 w-3.5" /> Add Music
          </button>
          <button
            type="button"
            disabled={isExporting || tracks.length === 0}
            onClick={handleExportWav}
            className="flex h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50 whitespace-nowrap"
          >
            {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Export WAV
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Recorder & Tracks */}
        <div className="studio-scroll min-w-0 flex-1 space-y-5 overflow-y-auto p-5">
          {/* Mic Recorder Box */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0e12] p-5 sm:flex-row">
            <div className="space-y-1 text-center sm:text-left">
              <p className="font-display text-base font-semibold text-white">
                {isRecording ? `Recording · ${formatTimecode(recordSeconds)}` : 'Microphone Recorder'}
              </p>
              <p className="text-xs text-zinc-400">
                Capture voice-over straight into your timeline with real-time level monitoring.
              </p>
              {isRecording && (
                <div className="mt-2 h-2 w-56 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full bg-white transition-all duration-75" style={{ width: `${recordLevel}%` }} />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-lg px-5 text-xs font-semibold transition-colors ${
                isRecording
                  ? 'bg-red-500 text-white hover:bg-red-400'
                  : 'bg-white text-black hover:bg-zinc-200'
              }`}
            >
              {isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {isRecording ? 'Stop Recording' : 'Record Voice'}
            </button>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => setIsPlaying((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-black disabled:opacity-40"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <span className="font-mono-num text-xs text-zinc-300">
              {formatTimecode(playhead)} / {formatTimecode(totalDuration)}
            </span>
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.05}
              value={playhead}
              onChange={(e) => setPlayhead(parseFloat(e.target.value))}
              className="studio-slider flex-1"
            />
          </div>

          {/* Audio Track Waveforms */}
          <div className="space-y-2.5">
            {tracks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#0b0c10] py-12 text-center text-xs text-zinc-400">
                Record from your microphone or upload audio/music files to begin mixing.
              </div>
            ) : (
              tracks.map((t) => {
                const active = t.id === selectedId;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedId(t.id)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                      active ? 'border-white/50 bg-[#14151b]' : 'border-white/10 bg-[#0d0e12]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{t.name}</p>
                        <p className="text-[10px] capitalize text-zinc-400">
                          {t.role} · {(t.trimOut - t.trimIn).toFixed(1)}s · Offset {t.startTime.toFixed(1)}s
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); updateTrack(t.id, { muted: !t.muted }); }}
                          className="rounded p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                          title="Mute"
                        >
                          {t.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); updateTrack(t.id, { solo: !t.solo }); }}
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            t.solo ? 'bg-white text-black' : 'bg-white/10 text-zinc-300'
                          }`}
                        >
                          S
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); deleteTrack(t.id); }}
                          className="rounded p-1.5 text-zinc-500 hover:text-red-400"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Waveform Bars */}
                    <div className="mt-3 flex h-12 items-center gap-[2px] overflow-hidden rounded-md bg-black/50 px-2">
                      {t.peaks.map((pk, idx) => (
                        <span
                          key={idx}
                          className={`flex-1 rounded-sm ${t.muted ? 'bg-zinc-700' : 'bg-white/80'}`}
                          style={{ height: `${Math.max(8, Math.round(pk * 100))}%` }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Track Properties */}
        <aside className="studio-scroll w-full shrink-0 space-y-3 border-t border-white/10 bg-[#0b0c10] p-4 lg:w-72 lg:border-l lg:border-t-0">
          {selectedTrack ? (
            <>
              <h3 className="truncate border-b border-white/10 pb-2 text-xs font-semibold text-white">
                {selectedTrack.name}
              </h3>
              <VoiceSlider label="Volume" value={Math.round(selectedTrack.volume * 100)} min={0} max={150} step={5} unit="%" onChange={(v) => updateTrack(selectedTrack.id, { volume: v / 100 })} />
              <VoiceSlider label="Start Offset" value={Number(selectedTrack.startTime.toFixed(1))} min={0} max={60} step={0.1} unit="s" onChange={(v) => updateTrack(selectedTrack.id, { startTime: v })} />
              <VoiceSlider label="Trim In" value={Number(selectedTrack.trimIn.toFixed(1))} min={0} max={Math.max(0.1, selectedTrack.trimOut - 0.2)} step={0.1} unit="s" onChange={(v) => updateTrack(selectedTrack.id, { trimIn: v })} />
              <VoiceSlider label="Trim Out" value={Number(selectedTrack.trimOut.toFixed(1))} min={selectedTrack.trimIn + 0.2} max={selectedTrack.duration} step={0.1} unit="s" onChange={(v) => updateTrack(selectedTrack.id, { trimOut: v })} />
              <VoiceSlider label="Fade In" value={Number(selectedTrack.fadeIn.toFixed(1))} min={0} max={5} step={0.1} unit="s" onChange={(v) => updateTrack(selectedTrack.id, { fadeIn: v })} />
              <VoiceSlider label="Fade Out" value={Number(selectedTrack.fadeOut.toFixed(1))} min={0} max={5} step={0.1} unit="s" onChange={(v) => updateTrack(selectedTrack.id, { fadeOut: v })} />
            </>
          ) : (
            <p className="text-center text-xs text-zinc-500">Select an audio track to adjust volume, trimming, offset, and fades.</p>
          )}
        </aside>
      </div>

      <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f, 'voice'); e.target.value = ''; }} />
      <input ref={musicInputRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f, 'music'); e.target.value = ''; }} />
    </div>
  );
};

const VoiceSlider: React.FC<{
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
