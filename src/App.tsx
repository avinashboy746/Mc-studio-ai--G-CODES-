import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FilePlus2,
  Info,
  Keyboard,
  Redo2,
  Save,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Wrench,
  X,
} from 'lucide-react';
import { CreativeStudioShell } from './creative/CreativeStudioShell';
import { LoadingScreen } from './components/LoadingScreen';
import { LeftSidebar } from './components/LeftSidebar';
import {
  AboutModal,
  ProjectsModal,
  SavePoseModal,
  ShortcutsModal,
} from './components/Modals';
import { OgLogoMark } from './components/OgLogo';
import { RightInspector } from './components/RightInspector';
import { Viewport3D } from './components/Viewport3D';
import { SAMPLE_SKINS } from './engine/minecraftSkins';
import {
  BUILTIN_POSES,
  clonePose,
  generateRandomPose,
  LIGHTING_PRESETS,
  mirrorPose,
  ZERO_POSE,
} from './engine/presets';
import {
  deleteProjectById,
  downloadProjectJson,
  loadAutosave,
  loadCustomPoses,
  loadSavedProjects,
  parseProjectJson,
  saveAutosave,
  saveCustomPoses,
  upsertProject,
} from './engine/storage';
import {
  ArmModel,
  BackgroundSettings,
  BODY_PART_LABELS,
  BODY_PART_ORDER,
  BodyPartId,
  CameraPresetId,
  CharacterSettings,
  ExportSettings,
  LightPresetId,
  LightingSettings,
  PosePreset,
  RotationXYZ,
  SavedProject,
  SidebarTab,
  StudioState,
  ViewportHandle,
} from './types/studio';

function buildInitialState(): StudioState {
  const saved = loadAutosave();
  if (saved && saved.skinDataUrl && saved.pose && saved.character && saved.lighting) {
    return saved;
  }

  const defaultSkin = SAMPLE_SKINS[0];
  const defaultPose = BUILTIN_POSES.find((p) => p.id === 'sword-attack') || BUILTIN_POSES[0];

  return {
    skinDataUrl: defaultSkin.generator(),
    skinName: defaultSkin.name,
    poseName: defaultPose.name,
    pose: clonePose(defaultPose.pose),
    character: {
      armModel: defaultSkin.armModel,
      showOuterLayer: true,
      showGrid: true,
      showGround: true,
      yOffset: 0,
      bodyYaw: -12,
      rightHandProp: 'diamondSword',
      leftHandProp: 'none',
    },
    background: {
      mode: 'black',
      solidColor: '#1e1b4b',
      imageDataUrl: null,
      blur: 0,
      brightness: 100,
    },
    lighting: { ...LIGHTING_PRESETS.cyber.settings },
    cameraPreset: 'isometric',
  };
}

function buildFreshProjectState(): StudioState {
  const defaultSkin = SAMPLE_SKINS[0];
  const idlePose = BUILTIN_POSES[0];
  return {
    skinDataUrl: defaultSkin.generator(),
    skinName: defaultSkin.name,
    poseName: idlePose.name,
    pose: clonePose(idlePose.pose),
    character: {
      armModel: defaultSkin.armModel,
      showOuterLayer: true,
      showGrid: true,
      showGround: true,
      yOffset: 0,
      bodyYaw: 0,
      rightHandProp: 'none',
      leftHandProp: 'none',
    },
    background: {
      mode: 'black',
      solidColor: '#1e1b4b',
      imageDataUrl: null,
      blur: 0,
      brightness: 100,
    },
    lighting: { ...LIGHTING_PRESETS.studio.settings },
    cameraPreset: 'isometric',
  };
}

export default function App() {
  const initial = useMemo(() => buildInitialState(), []);
  const [state, setState] = useState<StudioState>(initial);
  const [past, setPast] = useState<StudioState[]>([]);
  const [future, setFuture] = useState<StudioState[]>([]);

  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<SidebarTab>('skin');
  const [selectedPart, setSelectedPart] = useState<BodyPartId>('rightArm');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showCreative, setShowCreative] = useState(false);
  const [projectName, setProjectName] = useState('OG Render');
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => loadSavedProjects());
  const [customPoses, setCustomPoses] = useState<PosePreset[]>(() => loadCustomPoses());

  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    resolution: '1920x1080',
    backgroundOption: 'current',
    includeGround: true,
    antialiasQuality: 'ultra',
    filename: 'og-studio-mc-render',
  });

  // Modals
  const [modal, setModal] = useState<'none' | 'about' | 'shortcuts' | 'projects' | 'savePose'>('none');

  // Mobile drawers
  const [mobileSheet, setMobileSheet] = useState<'none' | 'left' | 'right'>('none');

  // Subtle toast notification
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const viewportRef = useRef<ViewportHandle>(null);
  const historyDebounceRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const notify = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Dismiss branded loading screen smoothly after initial boot
  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 750);
    return () => window.clearTimeout(t);
  }, []);

  // Autosave to localStorage
  useEffect(() => {
    const t = window.setTimeout(() => saveAutosave(state), 400);
    return () => window.clearTimeout(t);
  }, [state]);

  // Listen to native fullscreen exit
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const commitChange = useCallback(
    (updater: (prev: StudioState) => StudioState, coalesce = false) => {
      setState((prev) => {
        const next = updater(prev);
        if (coalesce) {
          if (!historyDebounceRef.current) {
            setPast((p) => [...p.slice(-39), prev]);
          } else {
            window.clearTimeout(historyDebounceRef.current);
          }
          historyDebounceRef.current = window.setTimeout(() => {
            historyDebounceRef.current = null;
          }, 350);
        } else {
          if (historyDebounceRef.current) {
            window.clearTimeout(historyDebounceRef.current);
            historyDebounceRef.current = null;
          }
          setPast((p) => [...p.slice(-39), prev]);
        }
        setFuture([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [stateRef.current, ...f.slice(0, 39)]);
      setState(previous);
      notify('Undid last change');
      return prevPast.slice(0, -1);
    });
  }, [notify]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p.slice(-39), stateRef.current]);
      setState(next);
      notify('Redid change');
      return prevFuture.slice(1);
    });
  }, [notify]);

  const handleSkinLoaded = useCallback(
    (dataUrl: string, name: string, detectedModel?: ArmModel, note?: string) => {
      commitChange((prev) => ({
        ...prev,
        skinDataUrl: dataUrl,
        skinName: name,
        character: detectedModel
          ? { ...prev.character, armModel: detectedModel }
          : prev.character,
      }));
      if (note) notify(note);
    },
    [commitChange, notify]
  );

  const handleApplyPose = useCallback(
    (preset: PosePreset) => {
      commitChange((prev) => ({
        ...prev,
        poseName: preset.name,
        pose: clonePose(preset.pose),
        character: {
          ...prev.character,
          yOffset: preset.yOffset ?? 0,
          rightHandProp:
            preset.suggestedRightProp !== undefined
              ? preset.suggestedRightProp
              : prev.character.rightHandProp,
          leftHandProp:
            preset.suggestedLeftProp !== undefined
              ? preset.suggestedLeftProp
              : prev.character.leftHandProp,
        },
      }));
      notify(`Applied pose: ${preset.name}`);
    },
    [commitChange, notify]
  );

  const handleRandomPose = useCallback(() => {
    commitChange((prev) => ({
      ...prev,
      poseName: 'Random Pose',
      pose: generateRandomPose(),
    }));
    notify('Generated random pose');
  }, [commitChange, notify]);

  const handleResetPose = useCallback(() => {
    commitChange((prev) => ({
      ...prev,
      poseName: 'T-Reset',
      pose: clonePose(ZERO_POSE),
      character: { ...prev.character, yOffset: 0 },
    }));
    notify('Pose reset to neutral');
  }, [commitChange, notify]);

  const handleMirrorPose = useCallback(() => {
    commitChange((prev) => ({
      ...prev,
      poseName: `${prev.poseName} (Mirrored)`,
      pose: mirrorPose(prev.pose),
    }));
    notify('Mirrored left and right limbs');
  }, [commitChange, notify]);

  const handleChangeRotation = useCallback(
    (part: BodyPartId, axis: keyof RotationXYZ, value: number) => {
      commitChange(
        (prev) => ({
          ...prev,
          poseName: 'Custom Pose',
          pose: {
            ...prev.pose,
            [part]: {
              ...prev.pose[part],
              [axis]: value,
            },
          },
        }),
        true
      );
    },
    [commitChange]
  );

  const handleResetPart = useCallback(
    (part: BodyPartId) => {
      commitChange((prev) => ({
        ...prev,
        poseName: 'Custom Pose',
        pose: {
          ...prev.pose,
          [part]: { x: 0, y: 0, z: 0 },
        },
      }));
      notify(`Reset ${BODY_PART_LABELS[part]}`);
    },
    [commitChange, notify]
  );

  const handleSaveCustomPose = useCallback(
    (name: string) => {
      const entry: PosePreset = {
        id: `custom_${Date.now()}`,
        name,
        category: 'Custom',
        pose: clonePose(stateRef.current.pose),
        yOffset: stateRef.current.character.yOffset,
        isCustom: true,
      };
      const next = [entry, ...customPoses];
      setCustomPoses(next);
      saveCustomPoses(next);
      setState((prev) => ({ ...prev, poseName: name }));
      notify(`Saved custom pose: ${name}`);
    },
    [customPoses, notify]
  );

  const handleDeleteCustomPose = useCallback(
    (id: string) => {
      const next = customPoses.filter((p) => p.id !== id);
      setCustomPoses(next);
      saveCustomPoses(next);
      notify('Deleted custom pose');
    },
    [customPoses, notify]
  );

  const handleUpdateCharacter = useCallback(
    (patch: Partial<CharacterSettings>) => {
      commitChange((prev) => ({
        ...prev,
        character: { ...prev.character, ...patch },
      }), 'yOffset' in patch || 'bodyYaw' in patch);
    },
    [commitChange]
  );

  const handleUpdateBackground = useCallback(
    (patch: Partial<BackgroundSettings>) => {
      commitChange((prev) => ({
        ...prev,
        background: { ...prev.background, ...patch },
      }), 'blur' in patch || 'brightness' in patch || 'solidColor' in patch);
    },
    [commitChange]
  );

  const handleUpdateLighting = useCallback(
    (patch: Partial<LightingSettings>) => {
      commitChange((prev) => ({
        ...prev,
        lighting: { ...prev.lighting, ...patch },
      }), true);
    },
    [commitChange]
  );

  const handleApplyLightPreset = useCallback(
    (presetId: LightPresetId) => {
      const preset = LIGHTING_PRESETS[presetId];
      commitChange((prev) => ({
        ...prev,
        lighting: { ...preset.settings },
      }));
      notify(`Lighting: ${preset.name}`);
    },
    [commitChange, notify]
  );

  const handleApplyCameraPreset = useCallback(
    (presetId: CameraPresetId) => {
      setState((prev) => ({ ...prev, cameraPreset: presetId }));
      viewportRef.current?.applyCameraPreset(presetId);
    },
    []
  );

  const handleResetCamera = useCallback(() => {
    setState((prev) => ({ ...prev, cameraPreset: 'isometric' }));
    viewportRef.current?.resetCamera();
    notify('Camera reset');
  }, [notify]);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen?.();
        setIsFullscreen(false);
      }
    } catch {
      // Fallback UI-only zen mode inside sandboxed iframes
      setIsFullscreen((v) => !v);
    }
  }, []);

  const handleExportPng = useCallback(async () => {
    if (!viewportRef.current || isExporting) return;
    setIsExporting(true);
    try {
      await viewportRef.current.exportPng(exportSettings);
      notify(`Exported ${exportSettings.resolution} PNG`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'PNG export failed', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [exportSettings, isExporting, notify]);

  const handleNewProject = useCallback(() => {
    commitChange(() => buildFreshProjectState());
    setProjectName('New Render');
    viewportRef.current?.resetCamera();
    notify('Started new project');
  }, [commitChange, notify]);

  const handleSaveProject = useCallback(
    (name: string) => {
      const next = upsertProject(name, stateRef.current);
      setSavedProjects(next);
      setProjectName(name);
      notify(`Saved project: ${name}`);
    },
    [notify]
  );

  const handleLoadProject = useCallback(
    (proj: SavedProject) => {
      commitChange(() => proj.state);
      setProjectName(proj.name);
      notify(`Loaded project: ${proj.name}`);
    },
    [commitChange, notify]
  );

  const handleDeleteProject = useCallback(
    (id: string) => {
      const next = deleteProjectById(id);
      setSavedProjects(next);
      notify('Deleted saved project');
    },
    [notify]
  );

  const handleExportJson = useCallback(
    (name?: string) => {
      downloadProjectJson(name || projectName, stateRef.current);
      notify('Downloaded project JSON');
    },
    [projectName, notify]
  );

  const handleImportJson = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = parseProjectJson(text);
      if (!parsed) {
        notify('Invalid OG STUDIO MC project JSON file.', 'error');
        return;
      }
      commitChange(() => parsed.state);
      setProjectName(parsed.name);
      notify(`Imported: ${parsed.name}`);
    },
    [commitChange, notify]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (isTyping) return;

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveProject(projectName);
      } else if (mod && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        handleExportPng();
      } else if (e.key === 'Escape') {
        setModal('none');
        setMobileSheet('none');
      } else if (!mod && e.key.toLowerCase() === 'r') {
        handleResetPose();
      } else if (!mod && e.key.toLowerCase() === 'c') {
        handleResetCamera();
      } else if (!mod && e.key.toLowerCase() === 'g') {
        handleUpdateCharacter({ showGrid: !stateRef.current.character.showGrid });
      } else if (!mod && e.key.toLowerCase() === 'f') {
        handleToggleFullscreen();
      } else if (!mod && e.key >= '1' && e.key <= '6') {
        const idx = parseInt(e.key, 10) - 1;
        const part = BODY_PART_ORDER[idx];
        if (part) {
          setSelectedPart(part);
          notify(`Selected ${BODY_PART_LABELS[part]}`);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleSaveProject,
    handleExportPng,
    handleResetPose,
    handleResetCamera,
    handleUpdateCharacter,
    handleToggleFullscreen,
    projectName,
    notify,
  ]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#080a10] text-slate-100">
      <LoadingScreen visible={showSplash} />

      {/* TOP BAR */}
      {!isFullscreen && (
        <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-800/90 bg-[#0d101b] px-3 sm:px-4">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-2.5 shrink-0">
            <OgLogoMark size={32} />
            <div className="min-w-0 leading-none">
              <h1 className="font-display text-sm font-extrabold tracking-tight text-white whitespace-nowrap sm:text-base">
                OG STUDIO <span className="bg-gradient-to-r from-violet-400 to-sky-400 bg-clip-text text-transparent">MC</span>
              </h1>
              <p className="mt-0.5 hidden truncate text-[10px] text-slate-400 md:block">
                Your Minecraft Skin. Your Pose. Your Thumbnail.
              </p>
            </div>
          </div>

          {/* Center Toolbar Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <TopButton
              onClick={handleNewProject}
              title="New Project"
              icon={<FilePlus2 className="h-3.5 w-3.5" />}
              label="New"
              hideLabelMobile
            />
            <span className="mx-0.5 hidden h-5 w-px bg-slate-800 sm:inline-block" aria-hidden="true" />
            <TopButton
              onClick={handleUndo}
              disabled={past.length === 0}
              title="Undo (Ctrl+Z)"
              icon={<Undo2 className="h-3.5 w-3.5" />}
              label="Undo"
              hideLabelMobile
            />
            <TopButton
              onClick={handleRedo}
              disabled={future.length === 0}
              title="Redo (Ctrl+Y)"
              icon={<Redo2 className="h-3.5 w-3.5" />}
              label="Redo"
              hideLabelMobile
            />
            <span className="mx-0.5 hidden h-5 w-px bg-slate-800 sm:inline-block" aria-hidden="true" />
            <TopButton
              onClick={() => setModal('projects')}
              title="Save / Load Projects (Ctrl+S)"
              icon={<Save className="h-3.5 w-3.5" />}
              label="Save"
              hideLabelMobile
            />
            <TopButton
              onClick={() => setModal('shortcuts')}
              title="Keyboard Shortcuts"
              icon={<Keyboard className="h-3.5 w-3.5" />}
              label="Keys"
              className="hidden lg:flex"
            />
            <TopButton
              onClick={() => setModal('about')}
              title="About OG STUDIO MC"
              icon={<Info className="h-3.5 w-3.5" />}
              label="About"
              className="hidden md:flex"
            />
            <button
              type="button"
              onClick={() => setShowCreative(true)}
              title="Open OA Creative Studio"
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-white hover:text-black whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Creative Studio</span>
            </button>
          </div>

          {/* Right Primary CTA */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('export');
              handleExportPng();
            }}
            disabled={isExporting}
            className="flex h-9 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 text-xs font-semibold text-white shadow-md shadow-violet-950/50 transition-all hover:from-violet-500 hover:to-blue-500 disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isExporting ? 'Rendering...' : 'Export PNG'}</span>
          </button>
        </header>
      )}

      {/* MAIN WORKSPACE */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Sidebar */}
        {!isFullscreen && (
          <div className="hidden h-full w-[328px] shrink-0 border-r border-slate-800/90 lg:block xl:w-[348px]">
            <LeftSidebar
              activeTab={activeTab}
              onTabChange={setActiveTab}
              skinDataUrl={state.skinDataUrl}
              skinName={state.skinName}
              onSkinLoaded={handleSkinLoaded}
              onError={(msg) => notify(msg, 'error')}
              poseName={state.poseName}
              customPoses={customPoses}
              onApplyPose={handleApplyPose}
              onRandomPose={handleRandomPose}
              onOpenSavePoseModal={() => setModal('savePose')}
              onDeleteCustomPose={handleDeleteCustomPose}
              character={state.character}
              onUpdateCharacter={handleUpdateCharacter}
              background={state.background}
              onUpdateBackground={handleUpdateBackground}
              lighting={state.lighting}
              onUpdateLighting={handleUpdateLighting}
              onApplyLightPreset={handleApplyLightPreset}
              cameraPreset={state.cameraPreset}
              onApplyCameraPreset={handleApplyCameraPreset}
              onResetCamera={handleResetCamera}
              exportSettings={exportSettings}
              onUpdateExportSettings={(patch) =>
                setExportSettings((prev) => ({ ...prev, ...patch }))
              }
              onExportPng={handleExportPng}
              isExporting={isExporting}
              onExportJson={() => handleExportJson()}
              onImportJson={handleImportJson}
            />
          </div>
        )}

        {/* Center 3D Viewport */}
        <section className="relative min-w-0 flex-1" aria-label="3D character viewport">
          <Viewport3D
            ref={viewportRef}
            skinDataUrl={state.skinDataUrl}
            pose={state.pose}
            character={state.character}
            background={state.background}
            lighting={state.lighting}
            selectedPart={selectedPart}
            onSelectPart={(part) => {
              setSelectedPart(part);
              notify(`Selected ${BODY_PART_LABELS[part]}`);
            }}
            onToggleGrid={() => handleUpdateCharacter({ showGrid: !state.character.showGrid })}
            onToggleGround={() => handleUpdateCharacter({ showGround: !state.character.showGround })}
            onToggleShadows={() =>
              handleUpdateLighting({ shadowsEnabled: !state.lighting.shadowsEnabled })
            }
            onToggleFullscreen={handleToggleFullscreen}
            isFullscreen={isFullscreen}
          />

          {/* Subtle Toast */}
          {toast && (
            <div
              role="status"
              className={`pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-lg px-3.5 py-2 text-xs font-medium shadow-lg ring-1 ${
                toast.tone === 'error'
                  ? 'bg-red-950/95 text-red-200 ring-red-500/40'
                  : 'bg-[#111522]/95 text-slate-100 ring-violet-500/35'
              }`}
            >
              {toast.text}
            </div>
          )}
        </section>

        {/* Desktop Right Inspector */}
        {!isFullscreen && (
          <div className="hidden h-full w-[280px] shrink-0 border-l border-slate-800/90 lg:block xl:w-[300px]">
            <RightInspector
              selectedPart={selectedPart}
              onSelectPart={setSelectedPart}
              pose={state.pose}
              poseName={state.poseName}
              onChangeRotation={handleChangeRotation}
              onResetPart={handleResetPart}
              onResetPose={handleResetPose}
              onMirrorPose={handleMirrorPose}
              onRandomPose={handleRandomPose}
              onOpenSavePoseModal={() => setModal('savePose')}
              lighting={state.lighting}
              onUpdateLighting={handleUpdateLighting}
            />
          </div>
        )}

        {/* Mobile / Tablet Slide-Up Drawer */}
        {!isFullscreen && mobileSheet !== 'none' && (
          <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 lg:hidden">
            <div
              className="flex-1"
              onClick={() => setMobileSheet('none')}
              aria-hidden="true"
            />
            <div className="flex max-h-[68vh] flex-col overflow-hidden rounded-t-2xl border-t border-slate-700 bg-[#111522] shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
                <span className="font-display text-sm font-bold text-white">
                  {mobileSheet === 'left' ? 'Studio Tools' : 'Pose Inspector'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheet('none')}
                  aria-label="Close panel"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {mobileSheet === 'left' ? (
                  <LeftSidebar
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    skinDataUrl={state.skinDataUrl}
                    skinName={state.skinName}
                    onSkinLoaded={handleSkinLoaded}
                    onError={(msg) => notify(msg, 'error')}
                    poseName={state.poseName}
                    customPoses={customPoses}
                    onApplyPose={handleApplyPose}
                    onRandomPose={handleRandomPose}
                    onOpenSavePoseModal={() => setModal('savePose')}
                    onDeleteCustomPose={handleDeleteCustomPose}
                    character={state.character}
                    onUpdateCharacter={handleUpdateCharacter}
                    background={state.background}
                    onUpdateBackground={handleUpdateBackground}
                    lighting={state.lighting}
                    onUpdateLighting={handleUpdateLighting}
                    onApplyLightPreset={handleApplyLightPreset}
                    cameraPreset={state.cameraPreset}
                    onApplyCameraPreset={handleApplyCameraPreset}
                    onResetCamera={handleResetCamera}
                    exportSettings={exportSettings}
                    onUpdateExportSettings={(patch) =>
                      setExportSettings((prev) => ({ ...prev, ...patch }))
                    }
                    onExportPng={handleExportPng}
                    isExporting={isExporting}
                    onExportJson={() => handleExportJson()}
                    onImportJson={handleImportJson}
                  />
                ) : (
                  <RightInspector
                    selectedPart={selectedPart}
                    onSelectPart={setSelectedPart}
                    pose={state.pose}
                    poseName={state.poseName}
                    onChangeRotation={handleChangeRotation}
                    onResetPart={handleResetPart}
                    onResetPose={handleResetPose}
                    onMirrorPose={handleMirrorPose}
                    onRandomPose={handleRandomPose}
                    onOpenSavePoseModal={() => setModal('savePose')}
                    lighting={state.lighting}
                    onUpdateLighting={handleUpdateLighting}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      {!isFullscreen && (
        <div className="flex h-12 shrink-0 items-center justify-around border-t border-slate-800 bg-[#0d101b] px-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSheet(mobileSheet === 'left' ? 'none' : 'left')}
            className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
              mobileSheet === 'left' ? 'bg-violet-600/25 text-violet-200' : 'text-slate-300'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Tools
          </button>
          <button
            type="button"
            onClick={() => setMobileSheet(mobileSheet === 'right' ? 'none' : 'right')}
            className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
              mobileSheet === 'right' ? 'bg-violet-600/25 text-violet-200' : 'text-slate-300'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Pose
          </button>
          <button
            type="button"
            onClick={() => setModal('about')}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-slate-300"
          >
            <Info className="h-3.5 w-3.5" />
            About
          </button>
        </div>
      )}

      {/* FOOTER */}
      {!isFullscreen && (
        <footer className="hidden h-7 shrink-0 items-center justify-between border-t border-slate-800/80 bg-[#090c14] px-4 text-[11px] text-slate-400 sm:flex">
          <span>
            Made with <span aria-label="love">❤️</span> by{' '}
            <strong className="font-semibold text-slate-200">OG CODES</strong>
          </span>
          <div className="flex items-center gap-3">
            <span>{projectName}</span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span>{state.skinName}</span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span>{state.poseName}</span>
          </div>
        </footer>
      )}

      {/* Modals */}
      {modal === 'about' && <AboutModal onClose={() => setModal('none')} />}
      {modal === 'shortcuts' && <ShortcutsModal onClose={() => setModal('none')} />}
      {modal === 'savePose' && (
        <SavePoseModal
          onClose={() => setModal('none')}
          onSave={handleSaveCustomPose}
        />
      )}
      {modal === 'projects' && (
        <ProjectsModal
          projectName={projectName}
          projects={savedProjects}
          onClose={() => setModal('none')}
          onSaveProject={handleSaveProject}
          onLoadProject={handleLoadProject}
          onDeleteProject={handleDeleteProject}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
        />
      )}

      {showCreative && (
        <CreativeStudioShell
          onBackTo3D={() => setShowCreative(false)}
          onCapture3DRender={() => viewportRef.current?.captureThumbnail() ?? null}
        />
      )}
    </div>
  );
}

const TopButton: React.FC<{
  onClick: () => void;
  title: string;
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
  hideLabelMobile?: boolean;
  className?: string;
}> = ({ onClick, title, icon, label, disabled = false, hideLabelMobile = false, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/80 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 ${className}`}
  >
    {icon}
    <span className={hideLabelMobile ? 'hidden sm:inline' : ''}>{label}</span>
  </button>
);
