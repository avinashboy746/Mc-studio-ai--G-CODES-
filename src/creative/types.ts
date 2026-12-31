export type CreativeModuleId =
  | 'dashboard'
  | 'graphic'
  | 'logo'
  | 'thumbnail'
  | 'discord'
  | 'animation'
  | 'video'
  | 'voice'
  | 'templates'
  | 'overlays'
  | 'projects';

export type BlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';

export type ShapeKind =
  | 'rect'
  | 'roundRect'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'diamond'
  | 'pill'
  | 'line'
  | 'arrow'
  | 'ring';

export interface LayerFilters {
  brightness: number; // 0-200 (%)
  contrast: number; // 0-200 (%)
  saturation: number; // 0-200 (%)
  hue: number; // -180 to 180 (deg)
  blur: number; // 0-24 (px)
  grayscale: number; // 0-100 (%)
  sepia: number; // 0-100 (%)
}

export const DEFAULT_FILTERS: LayerFilters = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
};

export interface LayerShadow {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export interface GraphicLayer {
  id: string;
  name: string;
  type: 'image' | 'text' | 'shape' | 'sticker';
  visible: boolean;
  locked: boolean;
  x: number; // center X in canvas pixels
  y: number; // center Y in canvas pixels
  width: number;
  height: number;
  rotation: number; // degrees
  opacity: number; // 0 to 1
  blendMode: BlendMode;
  filters: LayerFilters;
  shadow: LayerShadow;
  glowColor?: string;
  glowBlur?: number;

  // Text properties
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: '400' | '600' | '700' | '800' | '900';
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  letterSpacing?: number;
  fill?: string;
  strokeColor?: string;
  strokeWidth?: number;

  // Shape properties
  shapeKind?: ShapeKind;
  strokeDash?: boolean;
  cornerRadius?: number;
  gradientEnd?: string;

  // Image properties
  src?: string;
  originalSrc?: string;
  cropX?: number; // 0-1 normalized
  cropY?: number;
  cropW?: number;
  cropH?: number;
  flipX?: boolean;
  flipY?: boolean;

  // Sticker properties
  stickerGlyph?: string;
}

export interface GraphicDocument {
  width: number;
  height: number;
  backgroundColor: string; // hex or 'transparent'
  backgroundGradientEnd?: string;
  backgroundAngle?: number;
  layers: GraphicLayer[];
}

export type EasingType = 'linear' | 'easeInOut' | 'bounce' | 'easeOut';

export interface AnimKeyframe {
  id: string;
  time: number; // seconds
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  easing: EasingType;
}

export type AnimPreset =
  | 'none'
  | 'fadeIn'
  | 'popIn'
  | 'slideUp'
  | 'float'
  | 'spin'
  | 'pulse'
  | 'shake';

export type AnimBgStyle = 'solid' | 'gradientWave' | 'starfield' | 'gridPulse' | 'cyberBeams';

export type ParticleStyle = 'none' | 'sparks' | 'snow' | 'confetti' | 'embers';

export interface AnimationLayer {
  id: string;
  name: string;
  type: 'text' | 'image' | 'shape';
  visible: boolean;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fill?: string;
  strokeColor?: string;
  strokeWidth?: number;
  src?: string;
  shapeKind?: ShapeKind;
  width: number;
  height: number;
  preset: AnimPreset;
  keyframes: AnimKeyframe[];
}

export interface AnimationDocument {
  width: number;
  height: number;
  duration: number; // seconds (1 - 30)
  fps: number;
  speed: number; // 0.25 - 3
  loop: boolean;
  bgColor: string;
  bgAccent: string;
  bgStyle: AnimBgStyle;
  particles: ParticleStyle;
  transition: 'none' | 'fade' | 'zoom';
  layers: AnimationLayer[];
}

export interface VideoFilter {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
  blur: number;
}

export type VideoTransition = 'none' | 'fade' | 'slide' | 'zoom';

export interface VideoClip {
  id: string;
  name: string;
  track: 'video1' | 'overlay' | 'audio1' | 'voice';
  type: 'video' | 'image' | 'text' | 'audio';
  src?: string; // ObjectURL or dataUrl
  fileKey?: string;
  duration: number; // natural media duration in seconds
  startTime: number; // timeline placement (s)
  trimIn: number; // media start trim (s)
  trimOut: number; // media end trim (s)
  speed: number; // 0.25 - 4
  volume: number; // 0 - 1.5
  muted?: boolean;
  opacity: number; // 0 - 1
  x: number; // normalized 0-1 for overlays/text
  y: number;
  scale: number;
  rotation: number;
  text?: string;
  fontSize?: number;
  fill?: string;
  strokeColor?: string;
  strokeWidth?: number;
  textAnimation?: 'none' | 'fade' | 'pop' | 'slideUp';
  transition: VideoTransition;
  filter: VideoFilter;
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  waveformPeaks?: number[];
}

export interface VoiceTrack {
  id: string;
  name: string;
  role: 'voice' | 'music' | 'sfx';
  src: string;
  duration: number;
  startTime: number;
  trimIn: number;
  trimOut: number;
  volume: number; // 0 - 1.5
  muted: boolean;
  solo: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  peaks: number[];
}

export interface CreativeProject {
  id: string;
  name: string;
  module: 'graphic' | 'logo' | 'thumbnail' | 'discord' | 'animation' | 'video' | 'voice';
  updatedAt: number;
  thumbnailDataUrl?: string;
  width: number;
  height: number;
  data: GraphicDocument | AnimationDocument | Record<string, unknown>;
}

export interface CreativeTemplate {
  id: string;
  name: string;
  category:
    | 'Animation Templates'
    | 'Gaming Overlays'
    | 'YouTube Overlays'
    | 'Discord Overlays'
    | 'Subscribe Animations'
    | 'Intro Templates'
    | 'Outro Templates'
    | 'Lower Thirds'
    | 'Transition Effects'
    | 'Motion Graphics'
    | 'Gaming Backgrounds'
    | 'Minecraft Templates'
    | 'Discord Studio';
  target: 'graphic' | 'animation' | 'discord';
  width: number;
  height: number;
  accentA: string;
  accentB: string;
  bgHex: string;
  tag?: string;
  discordType?: string;
  buildGraphic?: () => GraphicDocument;
  buildAnimation?: () => AnimationDocument;
}

export const DISCORD_PRESETS = [
  { id: 'server-banner', label: 'Discord Server Banner', width: 960, height: 540, ratio: '16:9' },
  { id: 'server-logo', label: 'Discord Server Logo', width: 512, height: 512, ratio: '1:1' },
  { id: 'pfp', label: 'Discord Profile Picture', width: 512, height: 512, ratio: '1:1' },
  { id: 'invite-bg', label: 'Discord Invite Background', width: 1920, height: 1080, ratio: '16:9' },
  { id: 'bot-logo', label: 'Discord Bot Logo', width: 512, height: 512, ratio: '1:1' },
  { id: 'bot-banner', label: 'Discord Bot Banner', width: 680, height: 240, ratio: '17:6' },
  { id: 'announcement', label: 'Announcement Banner', width: 1200, height: 480, ratio: '5:2' },
  { id: 'event-poster', label: 'Event Poster', width: 1080, height: 1350, ratio: '4:5' },
  { id: 'partnership', label: 'Partnership Design', width: 1200, height: 675, ratio: '16:9' },
] as const;

export const STICKER_LIBRARY = [
  { id: 'crown', label: 'Crown', glyph: '👑' },
  { id: 'fire', label: 'Fire', glyph: '🔥' },
  { id: 'lightning', label: 'Bolt', glyph: '⚡' },
  { id: 'star', label: 'Star', glyph: '★' },
  { id: 'sword', label: 'Sword', glyph: '⚔' },
  { id: 'shield', label: 'Shield', glyph: '🛡' },
  { id: 'gamepad', label: 'Gaming', glyph: '🎮' },
  { id: 'trophy', label: 'Trophy', glyph: '🏆' },
  { id: 'live', label: 'LIVE', glyph: 'LIVE' },
  { id: 'new', label: 'NEW', glyph: 'NEW' },
  { id: 'sub', label: 'SUB', glyph: 'SUB' },
  { id: 'pro', label: 'PRO', glyph: 'PRO' },
  { id: 'check', label: 'Check', glyph: '✓' },
  { id: 'arrow-r', label: 'Arrow', glyph: '➜' },
  { id: 'heart', label: 'Heart', glyph: '❤' },
  { id: 'diamond', label: 'Gem', glyph: '◆' },
];
