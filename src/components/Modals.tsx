import React, { useRef, useState } from 'react';
import {
  FileJson,
  FolderOpen,
  Keyboard,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { OgLogoMark } from './OgLogo';
import { SavedProject } from '../types/studio';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, subtitle, onClose, children, icon }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#111522] shadow-2xl">
      <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-3">
          {icon}
          <div>
            <h2 className="font-display text-lg font-bold text-white">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="px-5 py-4">{children}</div>
    </div>
  </div>
);

export const AboutModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell
    title="OG STUDIO MC"
    subtitle="Your Minecraft Skin. Your Pose. Your Thumbnail."
    onClose={onClose}
    icon={<OgLogoMark size={38} />}
  >
    <div className="space-y-4 text-sm text-slate-300">
      <p className="leading-relaxed">
        A browser-based 3D Minecraft character posing, lighting, and high-resolution PNG rendering studio. Pose custom Classic or Slim skins, attach voxel props, tweak studio lighting, and export crisp 4K renders right from your browser—no Blender or Unity required.
      </p>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-slate-800 bg-[#0b0e17] p-3">
          <p className="font-semibold text-white">Local Storage</p>
          <p className="mt-1 text-slate-400">Projects and custom poses stay private in your browser.</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0b0e17] p-3">
          <p className="font-semibold text-white">4K PNG Export</p>
          <p className="mt-1 text-slate-400">Transparent, chroma key, or custom blurred backdrops.</p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
        <span>Developed by <strong className="text-white">OG CODES</strong></span>
        <span>Zero login required</span>
      </div>
    </div>
  </ModalShell>
);

const SHORTCUTS = [
  { keys: 'Ctrl + Z', action: 'Undo last change' },
  { keys: 'Ctrl + Y', action: 'Redo change' },
  { keys: 'Ctrl + S', action: 'Save project locally' },
  { keys: 'Ctrl + E', action: 'Export PNG render' },
  { keys: '1 – 6', action: 'Select body part (Head to Leg)' },
  { keys: 'R', action: 'Reset pose to zero' },
  { keys: 'C', action: 'Reset camera angle' },
  { keys: 'G', action: 'Toggle floor grid' },
  { keys: 'F', action: 'Toggle fullscreen studio' },
];

export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell
    title="Keyboard Shortcuts"
    subtitle="Speed up your posing workflow"
    onClose={onClose}
    icon={
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600/20 text-violet-300">
        <Keyboard className="h-5 w-5" />
      </div>
    }
  >
    <div className="divide-y divide-slate-800/80">
      {SHORTCUTS.map((s) => (
        <div key={s.keys} className="flex items-center justify-between py-2.5 text-xs">
          <span className="text-slate-300">{s.action}</span>
          <kbd className="font-mono-num rounded-md border border-slate-700 bg-[#0b0e17] px-2 py-1 text-[11px] font-medium text-violet-200">
            {s.keys}
          </kbd>
        </div>
      ))}
    </div>
  </ModalShell>
);

export const SavePoseModal: React.FC<{
  onClose: () => void;
  onSave: (name: string) => void;
}> = ({ onClose, onSave }) => {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    onClose();
  };

  return (
    <ModalShell
      title="Save Custom Pose"
      subtitle="Stored locally in your Pose Library"
      onClose={onClose}
      icon={
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600/20 text-violet-300">
          <Save className="h-5 w-5" />
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="custom-pose-name" className="text-xs font-medium text-slate-300">
            Pose Name
          </label>
          <input
            id="custom-pose-name"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Thumbnail Slash"
            className="h-10 w-full rounded-lg border border-slate-700 bg-[#0b0e17] px-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="h-9 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white disabled:opacity-50"
          >
            Save Pose
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface ProjectsModalProps {
  projectName: string;
  projects: SavedProject[];
  onClose: () => void;
  onSaveProject: (name: string) => void;
  onLoadProject: (project: SavedProject) => void;
  onDeleteProject: (id: string) => void;
  onExportJson: (name: string) => void;
  onImportJson: (file: File) => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  projectName,
  projects,
  onClose,
  onSaveProject,
  onLoadProject,
  onDeleteProject,
  onExportJson,
  onImportJson,
}) => {
  const [name, setName] = useState(projectName);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <ModalShell
      title="Projects"
      subtitle="Save, load, or export JSON files"
      onClose={onClose}
      icon={
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600/20 text-sky-300">
          <FolderOpen className="h-5 w-5" />
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name"
            className="h-9 flex-1 rounded-lg border border-slate-700 bg-[#0b0e17] px-3 text-xs text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onSaveProject(name.trim() || 'Untitled Render')}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onExportJson(name.trim() || 'og-studio-mc-project')}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d111d] text-xs font-medium text-slate-200 hover:border-violet-500/50"
          >
            <FileJson className="h-3.5 w-3.5 text-violet-400" />
            Download JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d111d] text-xs font-medium text-slate-200 hover:border-sky-500/50"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJson(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="space-y-2 border-t border-slate-800 pt-3">
          <span className="text-xs font-semibold text-slate-300">
            Saved Locally ({projects.length})
          </span>
          {projects.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-[#0b0e17] p-4 text-center text-xs text-slate-400">
              No saved projects yet. Click Save above to store your current scene.
            </p>
          ) : (
            <div className="studio-scroll max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0d111d] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{p.name}</p>
                    <p className="text-[10px] text-slate-400">
                      {p.state.poseName} · {new Date(p.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadProject(p);
                        onClose();
                      }}
                      className="rounded-md bg-violet-600/20 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-600/35"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(p.id)}
                      title="Delete project"
                      className="rounded-md p-1 text-slate-500 hover:bg-red-500/20 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
