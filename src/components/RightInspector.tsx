import React from 'react';
import {
  FlipHorizontal2,
  Plus,
  RotateCcw,
  Shuffle,
  Sun,
} from 'lucide-react';
import {
  BODY_PART_LABELS,
  BODY_PART_ORDER,
  BodyPartId,
  LightingSettings,
  PoseData,
  RotationXYZ,
} from '../types/studio';

interface RightInspectorProps {
  selectedPart: BodyPartId;
  onSelectPart: (part: BodyPartId) => void;
  pose: PoseData;
  poseName: string;
  onChangeRotation: (part: BodyPartId, axis: keyof RotationXYZ, value: number) => void;
  onResetPart: (part: BodyPartId) => void;
  onResetPose: () => void;
  onMirrorPose: () => void;
  onRandomPose: () => void;
  onOpenSavePoseModal: () => void;
  lighting: LightingSettings;
  onUpdateLighting: (patch: Partial<LightingSettings>) => void;
}

const AXIS_META: { axis: keyof RotationXYZ; label: string; colorClass: string; min: number; max: number }[] = [
  { axis: 'x', label: 'X', colorClass: 'text-rose-400', min: -180, max: 180 },
  { axis: 'y', label: 'Y', colorClass: 'text-emerald-400', min: -180, max: 180 },
  { axis: 'z', label: 'Z', colorClass: 'text-sky-400', min: -180, max: 180 },
];

export const RightInspector: React.FC<RightInspectorProps> = ({
  selectedPart,
  onSelectPart,
  pose,
  poseName,
  onChangeRotation,
  onResetPart,
  onResetPose,
  onMirrorPose,
  onRandomPose,
  onOpenSavePoseModal,
  lighting,
  onUpdateLighting,
}) => {
  const currentRot = pose[selectedPart];

  return (
    <aside className="studio-scroll flex h-full min-h-0 flex-col gap-5 overflow-y-auto bg-[#111522] px-4 py-4">
      {/* Selected Body Part Diagram */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-white">Pose Inspector</h2>
            <p className="text-[11px] text-slate-400">Active: {poseName}</p>
          </div>
          <button
            type="button"
            onClick={() => onResetPart(selectedPart)}
            title="Reset selected limb"
            className="flex h-7 items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0c101b] px-2 text-[11px] font-medium text-slate-300 transition-colors hover:border-violet-500/50 hover:text-white whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" />
            Zero
          </button>
        </div>

        {/* Interactive Clickable Minecraft Figure SVG */}
        <div className="flex items-center justify-center rounded-xl border border-slate-800 bg-[#0b0e17] py-3">
          <svg
            viewBox="0 0 120 156"
            className="h-36 w-auto select-none"
            role="img"
            aria-label="Select Minecraft body part"
          >
            {/* Head */}
            <PartRect
              x={44}
              y={8}
              w={32}
              h={32}
              active={selectedPart === 'head'}
              label="Head"
              onClick={() => onSelectPart('head')}
            />
            {/* Body */}
            <PartRect
              x={44}
              y={44}
              w={32}
              h={48}
              active={selectedPart === 'body'}
              label="Body"
              onClick={() => onSelectPart('body')}
            />
            {/* Right Arm (viewer left) */}
            <PartRect
              x={22}
              y={44}
              w={18}
              h={48}
              active={selectedPart === 'rightArm'}
              label="R Arm"
              onClick={() => onSelectPart('rightArm')}
            />
            {/* Left Arm (viewer right) */}
            <PartRect
              x={80}
              y={44}
              w={18}
              h={48}
              active={selectedPart === 'leftArm'}
              label="L Arm"
              onClick={() => onSelectPart('leftArm')}
            />
            {/* Right Leg (viewer left) */}
            <PartRect
              x={44}
              y={96}
              w={15}
              h={50}
              active={selectedPart === 'rightLeg'}
              label="R Leg"
              onClick={() => onSelectPart('rightLeg')}
            />
            {/* Left Leg (viewer right) */}
            <PartRect
              x={61}
              y={96}
              w={15}
              h={50}
              active={selectedPart === 'leftLeg'}
              label="L Leg"
              onClick={() => onSelectPart('leftLeg')}
            />
          </svg>
        </div>

        {/* Limb Selector Buttons */}
        <div className="grid grid-cols-3 gap-1.5">
          {BODY_PART_ORDER.map((part) => {
            const active = selectedPart === part;
            return (
              <button
                key={part}
                type="button"
                onClick={() => onSelectPart(part)}
                className={`rounded-lg border py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-violet-500/70 bg-violet-600/25 text-white'
                    : 'border-slate-800 bg-[#0d111d] text-slate-400 hover:border-slate-700 hover:text-slate-100'
                }`}
              >
                {BODY_PART_LABELS[part].replace('Right ', 'R ').replace('Left ', 'L ')}
              </button>
            );
          })}
        </div>
      </section>

      {/* X / Y / Z Rotation Sliders */}
      <section className="space-y-3 border-t border-slate-800/80 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">
            {BODY_PART_LABELS[selectedPart]} Rotation
          </h3>
          <span className="text-[10px] text-slate-400">Degrees</span>
        </div>

        <div className="space-y-3.5">
          {AXIS_META.map(({ axis, label, colorClass, min, max }) => {
            const val = currentRot[axis];
            return (
              <div key={axis} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-mono-num text-xs font-bold ${colorClass}`}>
                      {label}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {axis === 'x' ? 'Pitch' : axis === 'y' ? 'Yaw' : 'Roll'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={min}
                      max={max}
                      step={1}
                      value={val}
                      aria-label={`${BODY_PART_LABELS[selectedPart]} ${label} angle`}
                      onChange={(e) => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) {
                          const clamped = Math.max(min, Math.min(max, Math.round(parsed)));
                          onChangeRotation(selectedPart, axis, clamped);
                        }
                      }}
                      className="font-mono-num h-7 w-16 rounded-md border border-slate-700/80 bg-[#0b0e17] px-2 text-right text-xs text-white focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onChangeRotation(selectedPart, axis, 0)}
                      title={`Reset ${label} to 0°`}
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={1}
                  value={val}
                  aria-label={`${BODY_PART_LABELS[selectedPart]} ${label} slider`}
                  onChange={(e) =>
                    onChangeRotation(selectedPart, axis, Math.round(parseFloat(e.target.value)))
                  }
                  className="studio-slider"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Pose Settings */}
      <section className="space-y-2.5 border-t border-slate-800/80 pt-4">
        <h3 className="text-xs font-semibold text-white">Pose Actions</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onResetPose}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0d111d] text-[11px] font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-white whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Pose
          </button>
          <button
            type="button"
            onClick={onMirrorPose}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0d111d] text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-white whitespace-nowrap"
          >
            <FlipHorizontal2 className="h-3 w-3" />
            Mirror L / R
          </button>
          <button
            type="button"
            onClick={onRandomPose}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0d111d] text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-white whitespace-nowrap"
          >
            <Shuffle className="h-3 w-3 text-sky-400" />
            Randomize
          </button>
          <button
            type="button"
            onClick={onOpenSavePoseModal}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-violet-600/20 text-[11px] font-medium text-violet-200 ring-1 ring-violet-500/40 transition-colors hover:bg-violet-600/30 whitespace-nowrap"
          >
            <Plus className="h-3 w-3" />
            Save Preset
          </button>
        </div>
      </section>

      {/* Quick Lighting Settings */}
      <section className="space-y-3 border-t border-slate-800/80 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Sun className="h-3.5 w-3.5 text-amber-300" />
            Quick Lighting
          </h3>
          <button
            type="button"
            onClick={() => onUpdateLighting({ shadowsEnabled: !lighting.shadowsEnabled })}
            className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
              lighting.shadowsEnabled
                ? 'bg-violet-600/25 text-violet-200'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {lighting.shadowsEnabled ? 'Shadows On' : 'Shadows Off'}
          </button>
        </div>

        <QuickSlider
          label="Key Light"
          value={lighting.keyIntensity}
          min={0}
          max={4}
          step={0.05}
          format={(v) => v.toFixed(2)}
          onChange={(v) => onUpdateLighting({ keyIntensity: v })}
        />
        <QuickSlider
          label="Key Angle"
          value={lighting.keyAzimuth}
          min={-180}
          max={180}
          step={1}
          format={(v) => `${Math.round(v)}°`}
          onChange={(v) => onUpdateLighting({ keyAzimuth: v })}
        />
        <QuickSlider
          label="Rim Glow"
          value={lighting.rimIntensity}
          min={0}
          max={3}
          step={0.05}
          format={(v) => v.toFixed(2)}
          onChange={(v) => onUpdateLighting({ rimIntensity: v })}
        />
      </section>
    </aside>
  );
};

const PartRect: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  active: boolean;
  label: string;
  onClick: () => void;
}> = ({ x, y, w, h, active, label, onClick }) => (
  <g
    onClick={onClick}
    className="cursor-pointer transition-opacity hover:opacity-95"
    role="button"
    tabIndex={0}
    aria-label={`Select ${label}`}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') onClick();
    }}
  >
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={3}
      fill={active ? 'rgba(139, 92, 246, 0.35)' : '#171d2f'}
      stroke={active ? '#a855f7' : 'rgba(148,163,184,0.3)'}
      strokeWidth={active ? 2 : 1.2}
    />
    <title>{label}</title>
  </g>
);

const QuickSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, format, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono-num text-slate-200">{format(value)}</span>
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
