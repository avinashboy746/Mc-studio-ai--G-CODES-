export type BodyPartId =
  | 'head'
  | 'body'
  | 'leftArm'
  | 'rightArm'
  | 'leftLeg'
  | 'rightLeg';

export interface RotationXYZ {
  x: number; // degrees
  y: number; // degrees
  z: number; // degrees
}

export type PoseData = Record<BodyPartId, RotationXYZ>;

export type ArmModel = 'classic' | 'slim';

export type PropType = 'none' | 'diamondSword' | 'pickaxe' | 'bow' | 'shield';

export type PropHand = 'right' | 'left';

export type SidebarTab =
  | 'skin'
  | 'poses'
  | 'character'
  | 'background'
  | 'lighting'
  | 'camera'
  | 'export';

export type BackgroundMode =
  | 'transparent'
  | 'greenscreen'
  | 'bluescreen'
  | 'white'
  | 'black'
  | 'solid'
  | 'image';

export interface BackgroundSettings {
  mode: BackgroundMode;
  solidColor: string;
  imageDataUrl: string | null;
  blur: number; // 0 to 24 px
  brightness: number; // 20 to 180 %
}

export type LightPresetId =
  | 'studio'
  | 'dramatic'
  | 'cyber'
  | 'golden'
  | 'softbox'
  | 'moonlight';

export interface LightingSettings {
  preset: LightPresetId;
  ambientIntensity: number; // 0 to 2
  ambientColor: string;
  keyIntensity: number; // 0 to 4
  keyColor: string;
  keyAzimuth: number; // -180 to 180 deg
  keyElevation: number; // 5 to 85 deg
  fillIntensity: number; // 0 to 2.5
  fillColor: string;
  rimIntensity: number; // 0 to 3
  rimColor: string;
  shadowsEnabled: boolean;
  shadowOpacity: number; // 0 to 1
}

export type CameraPresetId =
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'isometric'
  | 'hero'
  | 'portrait';

export type ExportResolutionId = '1080x1080' | '1920x1080' | '1280x720' | '3840x2160';

export type ExportBackgroundOption =
  | 'current'
  | 'transparent'
  | 'greenscreen'
  | 'bluescreen'
  | 'custom';

export interface ExportSettings {
  resolution: ExportResolutionId;
  backgroundOption: ExportBackgroundOption;
  includeGround: boolean;
  antialiasQuality: 'standard' | 'ultra';
  filename: string;
}

export interface CharacterSettings {
  armModel: ArmModel;
  showOuterLayer: boolean;
  showGrid: boolean;
  showGround: boolean;
  yOffset: number; // -1 to 2.5 for flying/jumping poses
  bodyYaw: number; // -180 to 180 global rotation
  rightHandProp: PropType;
  leftHandProp: PropType;
}

export interface PosePreset {
  id: string;
  name: string;
  category: 'Basic' | 'Action' | 'Fun' | 'Custom';
  pose: PoseData;
  yOffset?: number;
  suggestedRightProp?: PropType;
  suggestedLeftProp?: PropType;
  isCustom?: boolean;
}

export interface StudioState {
  skinDataUrl: string;
  skinName: string;
  poseName: string;
  pose: PoseData;
  character: CharacterSettings;
  background: BackgroundSettings;
  lighting: LightingSettings;
  cameraPreset: CameraPresetId;
}

export interface SavedProject {
  id: string;
  name: string;
  updatedAt: number;
  state: StudioState;
}

export interface SampleSkin {
  id: string;
  name: string;
  subtitle: string;
  armModel: ArmModel;
  accent: string;
  generator: () => string;
}

export interface ViewportHandle {
  applyCameraPreset: (preset: CameraPresetId) => void;
  resetCamera: () => void;
  exportPng: (settings: ExportSettings) => Promise<void>;
  captureThumbnail: () => string | null;
}

export const BODY_PART_LABELS: Record<BodyPartId, string> = {
  head: 'Head',
  body: 'Body',
  leftArm: 'Left Arm',
  rightArm: 'Right Arm',
  leftLeg: 'Left Leg',
  rightLeg: 'Right Leg',
};

export const BODY_PART_ORDER: BodyPartId[] = [
  'head',
  'body',
  'rightArm',
  'leftArm',
  'rightLeg',
  'leftLeg',
];

export const EXPORT_RESOLUTIONS: Record<
  ExportResolutionId,
  { width: number; height: number; label: string; tag: string }
> = {
  '1080x1080': { width: 1080, height: 1080, label: '1080 × 1080', tag: 'Square' },
  '1280x720': { width: 1280, height: 720, label: '1280 × 720', tag: 'Thumbnail' },
  '1920x1080': { width: 1920, height: 1080, label: '1920 × 1080', tag: 'Full HD' },
  '3840x2160': { width: 3840, height: 2160, label: '3840 × 2160', tag: '4K Ultra' },
};
