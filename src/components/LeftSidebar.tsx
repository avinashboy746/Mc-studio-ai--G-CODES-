import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  FileJson,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  PersonStanding,
  Plus,
  RotateCcw,
  Shirt,
  Shuffle,
  Sliders,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BUILTIN_POSES,
  CAMERA_PRESETS,
  LIGHTING_PRESETS,
} from '../engine/presets';
import { SAMPLE_SKINS, validateAndNormalizeSkin } from '../engine/minecraftSkins';
import {
  ArmModel,
  BackgroundMode,
  BackgroundSettings,
  CameraPresetId,
  CharacterSettings,
  EXPORT_RESOLUTIONS,
  ExportBackgroundOption,
  ExportResolutionId,
  ExportSettings,
  LightPresetId,
  LightingSettings,
  PosePreset,
  PropType,
  SidebarTab,
} from '../types/studio';

interface LeftSidebarProps {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  skinDataUrl: string;
  skinName: string;
  onSkinLoaded: (dataUrl: string, name: string, detectedModel?: ArmModel, note?: string) => void;
  onError: (msg: string) => void;
  poseName: string;
  customPoses: PosePreset[];
  onApplyPose: (preset: PosePreset) => void;
  onRandomPose: () => void;
  onOpenSavePoseModal: () => void;
  onDeleteCustomPose: (id: string) => void;
  character: CharacterSettings;
  onUpdateCharacter: (patch: Partial<CharacterSettings>) => void;
  background: BackgroundSettings;
  onUpdateBackground: (patch: Partial<BackgroundSettings>) => void;
  lighting: LightingSettings;
  onUpdateLighting: (patch: Partial<LightingSettings>) => void;
  onApplyLightPreset: (presetId: LightPresetId) => void;
  cameraPreset: CameraPresetId;
  onApplyCameraPreset: (presetId: CameraPresetId) => void;
  onResetCamera: () => void;
  exportSettings: ExportSettings;
  onUpdateExportSettings: (patch: Partial<ExportSettings>) => void;
  onExportPng: () => void;
  isExporting: boolean;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  hideRail?: boolean;
}

const RAIL_ITEMS: { id: SidebarTab; label: string; icon: React.ReactNode }[] = [
  { id: 'skin', label: 'Skin', icon: <Upload className="h-4 w-4" /> },
  { id: 'poses', label: 'Poses', icon: <PersonStanding className="h-4 w-4" /> },
  { id: 'character', label: 'Character', icon: <Shirt className="h-4 w-4" /> },
  { id: 'background', label: 'Backdrop', icon: <ImageIcon className="h-4 w-4" /> },
  { id: 'lighting', label: 'Lighting', icon: <Sun className="h-4 w-4" /> },
  { id: 'camera', label: 'Camera', icon: <Camera className="h-4 w-4" /> },
  { id: 'export', label: 'Export', icon: <Download className="h-4 w-4" /> },
];

const PROP_OPTIONS: { id: PropType; label: string }[] = [
  { id: 'none', label: 'Empty' },
  { id: 'diamondSword', label: 'Sword' },
  { id: 'pickaxe', label: 'Pickaxe' },
  { id: 'bow', label: 'Bow' },
  { id: 'shield', label: 'Shield' },
];

const BG_MODES: { id: BackgroundMode; label: string; swatchClass: string; swatchColor?: string }[] = [
  { id: 'transparent', label: 'Transparent', swatchClass: 'bg-checkerboard' },
  { id: 'black', label: 'Studio Dark', swatchClass: '', swatchColor: '#080a10' },
  { id: 'greenscreen', label: 'Green Screen', swatchClass: '', swatchColor: '#00b140' },
  { id: 'bluescreen', label: 'Blue Screen', swatchClass: '', swatchColor: '#0047bb' },
  { id: 'white', label: 'White', swatchClass: '', swatchColor: '#ffffff' },
  { id: 'solid', label: 'Custom Color', swatchClass: '' },
  { id: 'image', label: 'Image', swatchClass: '' },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = (props) => {
  const { activeTab, onTabChange, hideRail = false } = props;
  const skinInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const [dragActive, setDragActive] = useState(false);
  const [poseFilter, setPoseFilter] = useState<'All' | 'Basic' | 'Action' | 'Fun' | 'Custom'>('All');
  const [skinFeedback, setSkinFeedback] = useState<string | null>(null);

  const handleSkinFile = async (file: File) => {
    setSkinFeedback(null);
    const result = await validateAndNormalizeSkin(file);
    if (!result.valid || !result.dataUrl) {
      props.onError(result.error || 'Invalid skin file.');
      return;
    }
    const cleanName = file.name.replace(/\.png$/i, '');
    const note = result.convertedLegacy
      ? `Upgraded legacy ${result.originalWidth}×${result.originalHeight} skin to 64×64`
      : `Loaded ${result.originalWidth}×${result.originalHeight} (${result.detectedModel === 'slim' ? 'Slim' : 'Classic'} arms)`;
    setSkinFeedback(note);
    props.onSkinLoaded(result.dataUrl, cleanName, result.detectedModel, note);
  };

  const handleBgFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      props.onError('Please upload a valid image file (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      props.onUpdateBackground({
        mode: 'image',
        imageDataUrl: String(reader.result),
      });
    };
    reader.readAsDataURL(file);
  };

  const allPoses = [...BUILTIN_POSES, ...props.customPoses];
  const filteredPoses =
    poseFilter === 'All'
      ? allPoses
      : allPoses.filter((p) => p.category === poseFilter);

  return (
    <div className="flex h-full min-h-0 bg-[#111522]">
      {/* Narrow vertical tool rail */}
      {!hideRail && (
        <nav
          aria-label="Studio tools"
          className="flex w-[64px] shrink-0 flex-col items-center gap-1 border-r border-slate-800/80 bg-[#0c0f19] py-2.5"
        >
          {RAIL_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`group flex w-12 flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-br from-violet-600/30 to-sky-600/20 text-white ring-1 ring-violet-500/45'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <span className={active ? 'text-violet-300' : 'text-slate-400 group-hover:text-slate-200'}>
                  {item.icon}
                </span>
                <span className="leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Drawer Content */}
      <div className="studio-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4">
        {/* SKIN TAB */}
        {activeTab === 'skin' && (
          <div className="space-y-5">
            <SectionHeader title="Minecraft Skin" subtitle="Upload PNG (64×64, 64×32, or HD)" />

            {/* Drop zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleSkinFile(file);
              }}
              onClick={() => skinInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') skinInputRef.current?.click();
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                dragActive
                  ? 'border-violet-400 bg-violet-500/15'
                  : 'border-slate-700 bg-[#0c101b] hover:border-violet-500/60 hover:bg-[#14192a]'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <Upload className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-white">Drop PNG skin or click</p>
                <p className="text-[11px] text-slate-400">Replaces character live</p>
              </div>
              <input
                ref={skinInputRef}
                type="file"
                accept="image/png,.png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleSkinFile(file);
                  e.target.value = '';
                }}
              />
            </div>

            {skinFeedback && (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-300">
                {skinFeedback}
              </p>
            )}

            {/* Current skin preview + arm model */}
            <div className="space-y-3 border-t border-slate-800/80 pt-4">
              <div className="flex items-center gap-3">
                <div className="bg-checkerboard h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-700 p-1">
                  <img
                    src={props.skinDataUrl}
                    alt={props.skinName}
                    className="h-full w-full object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{props.skinName}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Active · {props.character.armModel === 'slim' ? 'Slim (3px)' : 'Classic (4px)'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-400">Arm Model</span>
                <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0b0e17] p-1">
                  {(['classic', 'slim'] as ArmModel[]).map((model) => {
                    const active = props.character.armModel === model;
                    return (
                      <button
                        key={model}
                        type="button"
                        onClick={() => props.onUpdateCharacter({ armModel: model })}
                        className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {model === 'classic' ? 'Classic (4px)' : 'Slim (3px)'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sample Skins */}
            <div className="space-y-2.5 border-t border-slate-800/80 pt-4">
              <span className="text-xs font-semibold text-slate-200">Sample Skins</span>
              <div className="grid grid-cols-1 gap-2">
                {SAMPLE_SKINS.map((sample) => {
                  const isActive = props.skinName === sample.name;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        setSkinFeedback(null);
                        props.onSkinLoaded(
                          sample.generator(),
                          sample.name,
                          sample.armModel,
                          `Switched to ${sample.name}`
                        );
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-violet-500/60 bg-violet-500/12 text-white'
                          : 'border-slate-800 bg-[#0d111d] text-slate-300 hover:border-slate-700 hover:bg-[#141a2b]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm"
                          style={{ backgroundColor: sample.accent }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">{sample.name}</p>
                          <p className="truncate text-[11px] text-slate-400">{sample.subtitle}</p>
                        </div>
                      </div>
                      {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-violet-300" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* POSES TAB */}
        {activeTab === 'poses' && (
          <div className="space-y-4">
            <SectionHeader title="Pose Library" subtitle="13 built-in presets + custom saves" />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={props.onRandomPose}
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0e1320] text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-white whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5 text-sky-400" />
                Random Pose
              </button>
              <button
                type="button"
                onClick={props.onOpenSavePoseModal}
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-violet-600/20 text-xs font-medium text-violet-200 ring-1 ring-violet-500/40 transition-colors hover:bg-violet-600/30 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Pose
              </button>
            </div>

            {/* Category Filter */}
            <div className="flex flex-wrap gap-1 rounded-lg bg-[#0b0e17] p-1">
              {(['All', 'Basic', 'Action', 'Fun', 'Custom'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPoseFilter(cat)}
                  className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    poseFilter === cat
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Pose Grid */}
            <div className="grid grid-cols-2 gap-2">
              {filteredPoses.map((preset) => {
                const active = props.poseName === preset.name;
                return (
                  <div key={preset.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => props.onApplyPose(preset)}
                      className={`flex h-full w-full flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-violet-500/60 bg-violet-600/20 text-white'
                          : 'border-slate-800 bg-[#0d111d] text-slate-300 hover:border-slate-700 hover:bg-[#151b2d]'
                      }`}
                    >
                      <span className="w-full truncate text-xs font-semibold">{preset.name}</span>
                      <span className="text-[10px] text-slate-400">{preset.category}</span>
                    </button>
                    {preset.isCustom && (
                      <button
                        type="button"
                        onClick={() => props.onDeleteCustomPose(preset.id)}
                        title="Delete custom pose"
                        className="absolute right-1.5 top-1.5 rounded-md p-1 text-slate-500 opacity-0 transition-opacity hover:bg-red-500/20 hover:text-red-300 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {poseFilter === 'Custom' && props.customPoses.length === 0 && (
              <p className="rounded-lg border border-slate-800 bg-[#0b0e17] p-3 text-center text-[11px] text-slate-400">
                No saved custom poses yet. Pose your character and click Save Pose.
              </p>
            )}
          </div>
        )}

        {/* CHARACTER TAB */}
        {activeTab === 'character' && (
          <div className="space-y-5">
            <SectionHeader title="Character Setup" subtitle="Model layers, elevation & props" />

            <div className="space-y-2.5">
              <span className="text-xs font-medium text-slate-300">Arm Width</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0b0e17] p-1">
                {(['classic', 'slim'] as ArmModel[]).map((model) => (
                  <button
                    key={model}
                    type="button"
                    onClick={() => props.onUpdateCharacter({ armModel: model })}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      props.character.armModel === model
                        ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {model === 'classic' ? 'Classic (4px)' : 'Slim (3px)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-800/80 pt-4">
              <ToggleRow
                label="Outer Skin Layer"
                description="Hat, jacket, sleeves & pants"
                checked={props.character.showOuterLayer}
                onChange={(v) => props.onUpdateCharacter({ showOuterLayer: v })}
              />
              <ToggleRow
                label="Show Floor Grid"
                description="Alignment helper lines"
                checked={props.character.showGrid}
                onChange={(v) => props.onUpdateCharacter({ showGrid: v })}
              />
              <ToggleRow
                label="Show Ground Plane"
                description="Studio plinth & shadow catcher"
                checked={props.character.showGround}
                onChange={(v) => props.onUpdateCharacter({ showGround: v })}
              />
            </div>

            <div className="space-y-4 border-t border-slate-800/80 pt-4">
              <SliderField
                label="Body Rotation (Yaw)"
                value={props.character.bodyYaw}
                min={-180}
                max={180}
                step={1}
                unit="°"
                onChange={(v) => props.onUpdateCharacter({ bodyYaw: v })}
                onReset={() => props.onUpdateCharacter({ bodyYaw: 0 })}
              />
              <SliderField
                label="Vertical Height (Y)"
                value={Number(props.character.yOffset.toFixed(2))}
                min={-0.6}
                max={1.6}
                step={0.02}
                unit="m"
                onChange={(v) => props.onUpdateCharacter({ yOffset: v })}
                onReset={() => props.onUpdateCharacter({ yOffset: 0 })}
              />
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-4">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Layers className="h-3.5 w-3.5 text-violet-400" />
                Right Hand Prop
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {PROP_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => props.onUpdateCharacter({ rightHandProp: opt.id })}
                    className={`rounded-lg border py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      props.character.rightHandProp === opt.id
                        ? 'border-violet-500/60 bg-violet-500/20 text-white'
                        : 'border-slate-800 bg-[#0d111d] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Layers className="h-3.5 w-3.5 text-sky-400" />
                Left Hand Prop
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {PROP_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => props.onUpdateCharacter({ leftHandProp: opt.id })}
                    className={`rounded-lg border py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      props.character.leftHandProp === opt.id
                        ? 'border-sky-500/60 bg-sky-500/20 text-white'
                        : 'border-slate-800 bg-[#0d111d] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* BACKGROUND TAB */}
        {activeTab === 'background' && (
          <div className="space-y-5">
            <SectionHeader title="Background" subtitle="Transparent, chroma key, or custom image" />

            <div className="grid grid-cols-2 gap-2">
              {BG_MODES.map((mode) => {
                const active = props.background.mode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      if (mode.id === 'image' && !props.background.imageDataUrl) {
                        bgInputRef.current?.click();
                        return;
                      }
                      props.onUpdateBackground({ mode: mode.id });
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'border-violet-500/60 bg-violet-500/15 text-white'
                        : 'border-slate-800 bg-[#0d111d] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/20 ${mode.swatchClass}`}
                      style={
                        mode.id === 'solid'
                          ? { backgroundColor: props.background.solidColor }
                          : mode.swatchColor
                          ? { backgroundColor: mode.swatchColor }
                          : undefined
                      }
                    >
                      {mode.id === 'solid' && <Palette className="h-3 w-3 text-white drop-shadow" />}
                      {mode.id === 'image' && <ImageIcon className="h-3 w-3 text-slate-300" />}
                    </span>
                    <span className="truncate">{mode.label}</span>
                  </button>
                );
              })}
            </div>

            {props.background.mode === 'solid' && (
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0d111d] p-3">
                <span className="text-xs font-medium text-slate-300">Solid Color</span>
                <label className="flex cursor-pointer items-center gap-2">
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {props.background.solidColor.toUpperCase()}
                  </span>
                  <input
                    type="color"
                    value={props.background.solidColor}
                    onChange={(e) => props.onUpdateBackground({ solidColor: e.target.value })}
                    className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
                  />
                </label>
              </div>
            )}

            <div className="space-y-3 border-t border-slate-800/80 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">Custom Image</span>
                {props.background.imageDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      props.onUpdateBackground({ mode: 'black', imageDataUrl: null })
                    }
                    className="text-[11px] font-medium text-red-400 hover:text-red-300"
                  >
                    Remove
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => bgInputRef.current?.click()}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-[#0c101b] text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/60 hover:text-white"
              >
                <Upload className="h-3.5 w-3.5 text-violet-400" />
                {props.background.imageDataUrl ? 'Replace Backdrop Image' : 'Upload Backdrop Image'}
              </button>
              <input
                ref={bgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleBgFile(file);
                  e.target.value = '';
                }}
              />

              {props.background.imageDataUrl && (
                <div className="space-y-3 pt-1">
                  <div className="overflow-hidden rounded-lg border border-slate-800">
                    <img
                      src={props.background.imageDataUrl}
                      alt="Uploaded backdrop preview"
                      className="h-24 w-full object-cover"
                      style={{
                        filter: `blur(${Math.min(props.background.blur, 8)}px) brightness(${props.background.brightness}%)`,
                      }}
                    />
                  </div>
                  <SliderField
                    label="Backdrop Blur"
                    value={props.background.blur}
                    min={0}
                    max={24}
                    step={1}
                    unit="px"
                    onChange={(v) => props.onUpdateBackground({ blur: v })}
                    onReset={() => props.onUpdateBackground({ blur: 0 })}
                  />
                  <SliderField
                    label="Backdrop Brightness"
                    value={props.background.brightness}
                    min={20}
                    max={180}
                    step={2}
                    unit="%"
                    onChange={(v) => props.onUpdateBackground({ brightness: v })}
                    onReset={() => props.onUpdateBackground({ brightness: 100 })}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* LIGHTING TAB */}
        {activeTab === 'lighting' && (
          <div className="space-y-5">
            <SectionHeader title="Lighting Studio" subtitle="3-point rig & shadow controls" />

            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(LIGHTING_PRESETS) as LightPresetId[]).map((presetId) => {
                const preset = LIGHTING_PRESETS[presetId];
                const active = props.lighting.preset === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() => props.onApplyLightPreset(presetId)}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-violet-500/60 bg-violet-500/15 text-white'
                        : 'border-slate-800 bg-[#0d111d] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold">{preset.name}</p>
                    <div className="mt-1 flex items-center gap-1">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: preset.settings.keyColor }}
                      />
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: preset.settings.fillColor }}
                      />
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: preset.settings.rimColor }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3.5 border-t border-slate-800/80 pt-4">
              <ColorSlider
                label="Ambient Light"
                value={props.lighting.ambientIntensity}
                min={0}
                max={2}
                step={0.05}
                color={props.lighting.ambientColor}
                onChange={(v) => props.onUpdateLighting({ ambientIntensity: v })}
                onColorChange={(c) => props.onUpdateLighting({ ambientColor: c })}
              />
              <ColorSlider
                label="Key Light"
                value={props.lighting.keyIntensity}
                min={0}
                max={4}
                step={0.05}
                color={props.lighting.keyColor}
                onChange={(v) => props.onUpdateLighting({ keyIntensity: v })}
                onColorChange={(c) => props.onUpdateLighting({ keyColor: c })}
              />
              <SliderField
                label="Key Angle (Azimuth)"
                value={props.lighting.keyAzimuth}
                min={-180}
                max={180}
                step={1}
                unit="°"
                onChange={(v) => props.onUpdateLighting({ keyAzimuth: v })}
                onReset={() => props.onUpdateLighting({ keyAzimuth: 36 })}
              />
              <SliderField
                label="Key Height (Elevation)"
                value={props.lighting.keyElevation}
                min={5}
                max={85}
                step={1}
                unit="°"
                onChange={(v) => props.onUpdateLighting({ keyElevation: v })}
                onReset={() => props.onUpdateLighting({ keyElevation: 48 })}
              />
              <ColorSlider
                label="Fill Light"
                value={props.lighting.fillIntensity}
                min={0}
                max={2.5}
                step={0.05}
                color={props.lighting.fillColor}
                onChange={(v) => props.onUpdateLighting({ fillIntensity: v })}
                onColorChange={(c) => props.onUpdateLighting({ fillColor: c })}
              />
              <ColorSlider
                label="Rim Backlight"
                value={props.lighting.rimIntensity}
                min={0}
                max={3}
                step={0.05}
                color={props.lighting.rimColor}
                onChange={(v) => props.onUpdateLighting({ rimIntensity: v })}
                onColorChange={(c) => props.onUpdateLighting({ rimColor: c })}
              />
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-4">
              <ToggleRow
                label="Cast Shadows"
                description="Soft ground contact shadow"
                checked={props.lighting.shadowsEnabled}
                onChange={(v) => props.onUpdateLighting({ shadowsEnabled: v })}
              />
              <SliderField
                label="Shadow Strength"
                value={Math.round(props.lighting.shadowOpacity * 100)}
                min={0}
                max={90}
                step={2}
                unit="%"
                onChange={(v) => props.onUpdateLighting({ shadowOpacity: v / 100 })}
                onReset={() => props.onUpdateLighting({ shadowOpacity: 0.45 })}
              />
            </div>
          </div>
        )}

        {/* CAMERA TAB */}
        {activeTab === 'camera' && (
          <div className="space-y-5">
            <SectionHeader title="Camera Angles" subtitle="Smooth animated viewpoints" />

            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => {
                const active = props.cameraPreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => props.onApplyCameraPreset(id)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'border-sky-500/60 bg-sky-500/15 text-white'
                        : 'border-slate-800 bg-[#0d111d] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {CAMERA_PRESETS[id].label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={props.onResetCamera}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0d111d] text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Camera View
            </button>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0b0e17] p-3.5 text-[11px] leading-relaxed text-slate-400">
              <p className="font-semibold text-slate-200">Viewport Navigation</p>
              <p>Left-drag (or 1-finger drag) to orbit 360° around your character.</p>
              <p>Scroll wheel (or pinch) to zoom in for portrait shots.</p>
              <p>Right-drag (or 2-finger drag) to pan the framing left or right.</p>
            </div>
          </div>
        )}

        {/* EXPORT TAB */}
        {activeTab === 'export' && (
          <div className="space-y-5">
            <SectionHeader title="Export Render" subtitle="High-resolution PNG thumbnail output" />

            <div className="space-y-1.5">
              <label htmlFor="export-filename" className="text-xs font-medium text-slate-300">
                File Name
              </label>
              <input
                id="export-filename"
                type="text"
                value={props.exportSettings.filename}
                onChange={(e) => props.onUpdateExportSettings({ filename: e.target.value })}
                placeholder="og-studio-mc-render"
                className="h-9 w-full rounded-lg border border-slate-700/80 bg-[#0b0e17] px-3 text-xs text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-300">Resolution</span>
              <div className="grid grid-cols-1 gap-1.5">
                {(Object.keys(EXPORT_RESOLUTIONS) as ExportResolutionId[]).map((resId) => {
                  const res = EXPORT_RESOLUTIONS[resId];
                  const active = props.exportSettings.resolution === resId;
                  return (
                    <button
                      key={resId}
                      type="button"
                      onClick={() => props.onUpdateExportSettings({ resolution: resId })}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors ${
                        active
                          ? 'border-violet-500/60 bg-violet-500/15 text-white'
                          : 'border-slate-800 bg-[#0d111d] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="font-mono-num font-semibold">{res.label}</span>
                      <span className="text-[11px] text-slate-400">{res.tag}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-300">Export Background</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'current', label: 'Current View' },
                    { id: 'transparent', label: 'Transparent PNG' },
                    { id: 'greenscreen', label: 'Green Screen' },
                    { id: 'bluescreen', label: 'Blue Screen' },
                  ] as { id: ExportBackgroundOption; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => props.onUpdateExportSettings({ backgroundOption: opt.id })}
                    className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      props.exportSettings.backgroundOption === opt.id
                        ? 'border-sky-500/60 bg-sky-500/15 text-white'
                        : 'border-slate-800 bg-[#0d111d] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <ToggleRow
              label="Include Ground Shadow"
              description="Shadow catcher on transparent export"
              checked={props.exportSettings.includeGround}
              onChange={(v) => props.onUpdateExportSettings({ includeGround: v })}
            />

            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Sliders className="h-3.5 w-3.5 text-slate-400" />
                Anti-Aliasing
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0b0e17] p-1">
                {(['standard', 'ultra'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => props.onUpdateExportSettings({ antialiasQuality: q })}
                    className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                      props.exportSettings.antialiasQuality === q
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={props.isExporting}
              onClick={props.onExportPng}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-sm font-semibold text-white shadow-lg shadow-violet-900/35 transition-all hover:from-violet-500 hover:to-blue-500 disabled:opacity-60"
            >
              {props.isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Rendering PNG...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Export PNG
                </>
              )}
            </button>

            <div className="space-y-2 border-t border-slate-800/80 pt-4">
              <span className="text-xs font-semibold text-slate-300">Project JSON</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={props.onExportJson}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d111d] text-[11px] font-medium text-slate-200 transition-colors hover:border-violet-500/50"
                >
                  <FileJson className="h-3.5 w-3.5 text-violet-400" />
                  Save JSON
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d111d] text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500/50"
                >
                  <Upload className="h-3.5 w-3.5 text-sky-400" />
                  Load JSON
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) props.onImportJson(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const SectionHeader: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => (
  <div>
    <h2 className="font-display text-base font-bold text-white">{title}</h2>
    <p className="text-[11px] text-slate-400">{subtitle}</p>
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0d111d] px-3 py-2.5 text-left transition-colors hover:border-slate-700"
  >
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-100">{label}</p>
      <p className="truncate text-[10px] text-slate-400">{description}</p>
    </div>
    <span
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-violet-600' : 'bg-slate-700'
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </span>
  </button>
);

const SliderField: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
  onReset?: () => void;
}> = ({ label, value, min, max, step, unit = '', onChange, onReset }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="text-[11px] font-medium text-slate-300">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className="font-mono-num text-[11px] font-medium text-slate-200">
          {value}
          {unit}
        </span>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            title={`Reset ${label}`}
            className="text-slate-500 hover:text-violet-300"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
      </div>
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

const ColorSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  color: string;
  onChange: (v: number) => void;
  onColorChange: (c: string) => void;
}> = ({ label, value, min, max, step, color, onChange, onColorChange }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="text-[11px] font-medium text-slate-300">{label}</span>
      <div className="flex items-center gap-2">
        <span className="font-mono-num text-[11px] text-slate-200">{value.toFixed(2)}</span>
        <input
          type="color"
          value={color}
          onChange={(e) => onColorChange(e.target.value)}
          aria-label={`${label} color`}
          className="h-5 w-6 cursor-pointer rounded border border-slate-700 bg-transparent"
        />
      </div>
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
