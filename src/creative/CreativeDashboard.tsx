import React from 'react';
import {
  ArrowRight,
  Copy,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  MessageSquare,
  Mic,
  Palette,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CreativeModuleId, CreativeProject } from './types';
import { isFirebaseStorageAvailable } from './storage';

interface CreativeDashboardProps {
  projects: CreativeProject[];
  onOpenModule: (module: CreativeModuleId) => void;
  onOpenProject: (project: CreativeProject) => void;
  onDuplicateProject: (project: CreativeProject) => void;
  onDeleteProject: (id: string) => void;
  onExportProjectJson: (project: CreativeProject) => void;
}

const MODULES: {
  id: CreativeModuleId;
  title: string;
  description: string;
  meta: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'graphic',
    title: 'Graphic Design',
    description: 'Layered canvas editor with cropping, filters, shadows, glow, custom fonts, and background removal.',
    meta: 'PNG / JPG Export',
    icon: <Palette className="h-5 w-5" />,
  },
  {
    id: 'logo',
    title: 'Logo Maker',
    description: 'Geometric badges, monograms, strokes, glow effects, and transparent high-resolution exports.',
    meta: '1024 × 1024',
    icon: <Sparkles className="h-5 w-5" />,
  },
  {
    id: 'thumbnail',
    title: 'Thumbnail Maker',
    description: 'High-impact YouTube thumbnail layouts built to pair directly with your posed 3D Minecraft renders.',
    meta: '1280 × 720',
    icon: <ImageIcon className="h-5 w-5" />,
  },
  {
    id: 'discord',
    title: 'Discord Design Studio',
    description: 'Dedicated templates for server banners, logos, PFPs, bot cards, invites, events, and partnerships.',
    meta: '9 Discord Formats',
    icon: <MessageSquare className="h-5 w-5" />,
  },
  {
    id: 'animation',
    title: 'Animation Studio',
    description: 'Timeline-based keyframe motion graphics, particle effects, looping intros, and real GIF/video export.',
    meta: 'Keyframes · GIF / MP4',
    icon: <Play className="h-5 w-5" />,
  },
  {
    id: 'video',
    title: 'Video Editor',
    description: 'Lightweight multi-track timeline for trimming, splitting, overlays, speed, filters, and MP4/WebM export.',
    meta: 'Up to 15 min',
    icon: <Film className="h-5 w-5" />,
  },
  {
    id: 'voice',
    title: 'Voice-over Studio',
    description: 'Live microphone recording, waveform trimming, background music mixing, fades, and WAV export.',
    meta: 'Web Audio · WAV',
    icon: <Mic className="h-5 w-5" />,
  },
  {
    id: 'templates',
    title: 'Templates Library',
    description: 'Searchable intros, outros, lower thirds, subscribe animations, Minecraft hooks, and transitions.',
    meta: '12 Categories',
    icon: <LayoutGrid className="h-5 w-5" />,
  },
  {
    id: 'overlays',
    title: 'Overlay Library',
    description: 'Ready-to-use gaming overlays, stream frames, Discord banners, and transparent PNG packs.',
    meta: 'Transparent Packs',
    icon: <Layers className="h-5 w-5" />,
  },
];

export const CreativeDashboard: React.FC<CreativeDashboardProps> = ({
  projects,
  onOpenModule,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onExportProjectJson,
}) => {
  const cloudReady = isFirebaseStorageAvailable();

  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#050507] text-white">
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        {/* Hero */}
        <header className="flex flex-col justify-between gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-medium tracking-wider text-zinc-400">
              OA Creative Studio
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              One studio for graphics, motion, voice, and video.
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Create logos, YouTube thumbnails, Discord server packs, keyframe animations, voice-overs, and multi-track videos up to 15 minutes right in your browser.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenModule('thumbnail')}
              className="flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 whitespace-nowrap"
            >
              New Thumbnail
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onOpenModule('projects')}
              className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#0f1014] px-4 text-xs font-medium text-white transition-colors hover:border-white/35 whitespace-nowrap"
            >
              <FolderOpen className="h-3.5 w-3.5 text-zinc-300" />
              My Projects ({projects.length})
            </button>
          </div>
        </header>

        {/* Module Grid — Premium Black & White */}
        <section className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">Studio Modules</h3>
            <span className="text-xs text-zinc-500">9 tools · Browser-native</span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onOpenModule(mod.id)}
                className="group flex h-full flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0e12] p-5 text-left transition-all duration-150 hover:border-white/30 hover:bg-[#14151b]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white transition-colors group-hover:bg-white group-hover:text-black">
                      {mod.icon}
                    </div>
                    <span className="text-[11px] font-medium text-zinc-500">{mod.meta}</span>
                  </div>
                  <div>
                    <h4 className="font-display text-base font-semibold text-white">
                      {mod.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {mod.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors group-hover:text-white">
                  <span>Open studio</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* My Projects Preview */}
        <section className="mt-10 space-y-4 border-t border-white/10 pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-white">My Projects</h3>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5 text-zinc-300" />
              <span>
                {cloudReady
                  ? 'Connected to Firebase Storage'
                  : 'Saved locally via IndexedDB · Private to your browser'}
              </span>
            </div>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#0b0c10] px-6 py-10 text-center">
              <p className="text-sm font-medium text-white">No saved Creative Studio projects yet</p>
              <p className="mt-1 text-xs text-zinc-400">
                Open any module above to design, animate, record, or edit—your work auto-saves locally.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#0d0e12] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{p.name}</p>
                      <p className="mt-0.5 text-[11px] capitalize text-zinc-400">
                        {p.module} · {p.width}×{p.height} · {new Date(p.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  {p.thumbnailDataUrl && (
                    <div className="overflow-hidden rounded-lg border border-white/10 bg-black">
                      <img
                        src={p.thumbnailDataUrl}
                        alt={p.name}
                        className="h-28 w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenProject(p)}
                      className="flex-1 rounded-lg bg-white py-1.5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(p)}
                      title="Duplicate project"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 text-zinc-300 hover:border-white/40 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportProjectJson(p)}
                      title="Export JSON"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 text-zinc-300 hover:border-white/40 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(p.id)}
                      title="Delete project"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 text-zinc-400 hover:border-red-500/50 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
