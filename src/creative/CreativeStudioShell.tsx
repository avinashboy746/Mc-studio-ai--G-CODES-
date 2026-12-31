import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Film,
  LayoutGrid,
  MessageSquare,
  Mic,
  Palette,
  Play,
  Sparkles,
} from 'lucide-react';
import { AnimationStudio } from './AnimationStudio';
import { CreativeDashboard } from './CreativeDashboard';
import { DiscordStudio } from './DiscordStudio';
import { GraphicEditor } from './GraphicEditor';
import {
  deleteCreativeProject,
  duplicateCreativeProject,
  exportProjectJsonFile,
  listCreativeProjects,
  saveCreativeProject,
} from './storage';
import { TemplateLibrary } from './TemplateLibrary';
import {
  createBlankGraphic,
  createDefaultAnimation,
  createDiscordDesign,
  createLogoTemplate,
  createThumbnailTemplate,
} from './templates';
import {
  AnimationDocument,
  CreativeModuleId,
  CreativeProject,
  CreativeTemplate,
  GraphicDocument,
} from './types';
import { VideoStudio } from './VideoStudio';
import { VoiceStudio } from './VoiceStudio';

interface CreativeStudioShellProps {
  onBackTo3D: () => void;
  onCapture3DRender: () => string | null;
}

const NAV_TABS: { id: CreativeModuleId; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Studio', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
  { id: 'graphic', label: 'Design', icon: <Palette className="h-3.5 w-3.5" /> },
  { id: 'discord', label: 'Discord', icon: <MessageSquare className="h-3.5 w-3.5" /> },
  { id: 'animation', label: 'Animate', icon: <Play className="h-3.5 w-3.5" /> },
  { id: 'video', label: 'Video', icon: <Film className="h-3.5 w-3.5" /> },
  { id: 'voice', label: 'Voice', icon: <Mic className="h-3.5 w-3.5" /> },
  { id: 'templates', label: 'Templates', icon: <Sparkles className="h-3.5 w-3.5" /> },
];

export const CreativeStudioShell: React.FC<CreativeStudioShellProps> = ({
  onBackTo3D,
  onCapture3DRender,
}) => {
  const [moduleId, setModuleId] = useState<CreativeModuleId>('dashboard');
  const [projects, setProjects] = useState<CreativeProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [graphicDoc, setGraphicDoc] = useState<GraphicDocument>(() => createBlankGraphic());
  const [graphicName, setGraphicName] = useState('Untitled Design');
  const [graphicTag, setGraphicTag] = useState<'graphic' | 'logo' | 'thumbnail' | 'discord'>('graphic');
  const [animDoc, setAnimDoc] = useState<AnimationDocument>(() => createDefaultAnimation());
  const [animName, setAnimName] = useState('OA Motion Intro');
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const notify = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2600);
  }, []);

  const refreshProjects = useCallback(async () => {
    const list = await listCreativeProjects();
    setProjects(list);
  }, []);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const handleOpenModule = (target: CreativeModuleId) => {
    setActiveProjectId(null);
    if (target === 'logo') {
      setGraphicDoc(createLogoTemplate());
      setGraphicName('OA Brand Logo');
      setGraphicTag('logo');
      setModuleId('graphic');
      return;
    }
    if (target === 'thumbnail') {
      setGraphicDoc(createThumbnailTemplate());
      setGraphicName('YouTube Thumbnail');
      setGraphicTag('thumbnail');
      setModuleId('graphic');
      return;
    }
    if (target === 'graphic') {
      setGraphicDoc(createBlankGraphic(1280, 720));
      setGraphicName('Graphic Design');
      setGraphicTag('graphic');
      setModuleId('graphic');
      return;
    }
    if (target === 'animation') {
      setAnimDoc(createDefaultAnimation());
      setAnimName('Motion Project');
      setModuleId('animation');
      return;
    }
    setModuleId(target);
  };

  const handleSaveGraphic = async (name: string, doc: GraphicDocument, thumb?: string) => {
    const id = activeProjectId || `oa_${Date.now()}`;
    await saveCreativeProject({
      id,
      name,
      module: graphicTag,
      updatedAt: Date.now(),
      thumbnailDataUrl: thumb,
      width: doc.width,
      height: doc.height,
      data: doc,
    });
    setActiveProjectId(id);
    refreshProjects();
  };

  const handleSaveAnim = async (name: string, doc: AnimationDocument, thumb?: string) => {
    const id = activeProjectId || `oa_${Date.now()}`;
    await saveCreativeProject({
      id,
      name,
      module: 'animation',
      updatedAt: Date.now(),
      thumbnailDataUrl: thumb,
      width: doc.width,
      height: doc.height,
      data: doc,
    });
    setActiveProjectId(id);
    refreshProjects();
  };

  const handleOpenProject = (p: CreativeProject) => {
    setActiveProjectId(p.id);
    if (p.module === 'animation') {
      setAnimDoc(p.data as AnimationDocument);
      setAnimName(p.name);
      setModuleId('animation');
    } else if (p.module === 'video') {
      setModuleId('video');
    } else if (p.module === 'voice') {
      setModuleId('voice');
    } else {
      setGraphicDoc(p.data as GraphicDocument);
      setGraphicName(p.name);
      setGraphicTag(p.module);
      setModuleId('graphic');
    }
  };

  const handleUseTemplate = (tpl: CreativeTemplate) => {
    setActiveProjectId(null);
    if (tpl.target === 'animation' && tpl.buildAnimation) {
      setAnimDoc(tpl.buildAnimation());
      setAnimName(tpl.name);
      setModuleId('animation');
    } else if (tpl.buildGraphic) {
      setGraphicDoc(tpl.buildGraphic());
      setGraphicName(tpl.name);
      setGraphicTag(tpl.target === 'discord' ? 'discord' : 'graphic');
      setModuleId('graphic');
    }
    notify(`Loaded template: ${tpl.name}`);
  };

  const handleSelectDiscord = (presetId: string, label: string) => {
    setActiveProjectId(null);
    setGraphicDoc(createDiscordDesign(presetId));
    setGraphicName(label);
    setGraphicTag('discord');
    setModuleId('graphic');
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#050507] text-white">
      {/* Unified Monochrome Top Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#050507] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBackTo3D}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/40 hover:text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">3D Studio</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white font-display text-xs font-black text-black">
              OA
            </span>
            <span className="font-display text-sm font-bold tracking-tight text-white whitespace-nowrap">
              OA Creative Studio
            </span>
          </div>
        </div>

        <nav aria-label="Creative modules" className="studio-scroll flex items-center gap-1 overflow-x-auto">
          {NAV_TABS.map((t) => {
            const active =
              moduleId === t.id ||
              (t.id === 'templates' && moduleId === 'overlays') ||
              (t.id === 'dashboard' && moduleId === 'projects');
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleOpenModule(t.id)}
                className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.icon}
                <span className="hidden md:inline">{t.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Active Studio Module */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {(moduleId === 'dashboard' || moduleId === 'projects') && (
          <CreativeDashboard
            projects={projects}
            onOpenModule={handleOpenModule}
            onOpenProject={handleOpenProject}
            onDuplicateProject={async (p) => {
              await duplicateCreativeProject(p);
              refreshProjects();
              notify(`Duplicated: ${p.name}`);
            }}
            onDeleteProject={async (id) => {
              await deleteCreativeProject(id);
              refreshProjects();
              notify('Deleted project');
            }}
            onExportProjectJson={(p) => {
              exportProjectJsonFile(p);
              notify('Downloaded project JSON');
            }}
          />
        )}

        {moduleId === 'graphic' && (
          <GraphicEditor
            initialDoc={graphicDoc}
            initialName={graphicName}
            moduleTag={graphicTag}
            onSaveProject={handleSaveGraphic}
            onRequest3DRender={onCapture3DRender}
            onNotify={notify}
          />
        )}

        {moduleId === 'discord' && (
          <DiscordStudio onSelectPreset={handleSelectDiscord} />
        )}

        {moduleId === 'animation' && (
          <AnimationStudio
            initialDoc={animDoc}
            initialName={animName}
            onSaveProject={handleSaveAnim}
            onRequest3DRender={onCapture3DRender}
            onNotify={notify}
          />
        )}

        {moduleId === 'video' && <VideoStudio onNotify={notify} />}

        {moduleId === 'voice' && <VoiceStudio onNotify={notify} />}

        {(moduleId === 'templates' || moduleId === 'overlays') && (
          <TemplateLibrary
            initialFilter={moduleId === 'overlays' ? 'Gaming Overlays' : 'All'}
            onUseTemplate={handleUseTemplate}
          />
        )}

        {toast && (
          <div
            role="status"
            className={`pointer-events-none absolute bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2 text-xs font-medium shadow-2xl ring-1 ${
              toast.tone === 'error'
                ? 'bg-red-950 text-red-100 ring-red-500/50'
                : 'bg-zinc-900 text-white ring-white/20'
            }`}
          >
            {toast.text}
          </div>
        )}
      </div>
    </div>
  );
};
