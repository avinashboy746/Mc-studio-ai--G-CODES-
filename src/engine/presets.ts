import {
  CameraPresetId,
  LightPresetId,
  LightingSettings,
  PoseData,
  PosePreset,
} from '../types/studio';

export const ZERO_POSE: PoseData = {
  head: { x: 0, y: 0, z: 0 },
  body: { x: 0, y: 0, z: 0 },
  leftArm: { x: 0, y: 0, z: 0 },
  rightArm: { x: 0, y: 0, z: 0 },
  leftLeg: { x: 0, y: 0, z: 0 },
  rightLeg: { x: 0, y: 0, z: 0 },
};

export function clonePose(pose: PoseData): PoseData {
  return {
    head: { ...pose.head },
    body: { ...pose.body },
    leftArm: { ...pose.leftArm },
    rightArm: { ...pose.rightArm },
    leftLeg: { ...pose.leftLeg },
    rightLeg: { ...pose.rightLeg },
  };
}

export const BUILTIN_POSES: PosePreset[] = [
  {
    id: 'idle',
    name: 'Idle',
    category: 'Basic',
    yOffset: 0,
    pose: {
      head: { x: -3, y: 6, z: 0 },
      body: { x: 0, y: 2, z: 0 },
      rightArm: { x: -5, y: 0, z: 6 },
      leftArm: { x: 4, y: 0, z: -6 },
      rightLeg: { x: -3, y: -4, z: 2 },
      leftLeg: { x: 3, y: 4, z: -2 },
    },
  },
  {
    id: 'walking',
    name: 'Walking',
    category: 'Basic',
    yOffset: 0,
    pose: {
      head: { x: 2, y: 4, z: 0 },
      body: { x: 4, y: 4, z: 0 },
      rightArm: { x: -32, y: 0, z: 5 },
      leftArm: { x: 28, y: 0, z: -5 },
      rightLeg: { x: 30, y: 0, z: 2 },
      leftLeg: { x: -28, y: 0, z: -2 },
    },
  },
  {
    id: 'running',
    name: 'Running',
    category: 'Action',
    yOffset: 0.14,
    pose: {
      head: { x: -12, y: 5, z: 0 },
      body: { x: 22, y: -6, z: 0 },
      rightArm: { x: -64, y: 8, z: 14 },
      leftArm: { x: 56, y: -6, z: -12 },
      rightLeg: { x: 48, y: 0, z: 3 },
      leftLeg: { x: -52, y: 0, z: -3 },
    },
  },
  {
    id: 'jumping',
    name: 'Jumping',
    category: 'Action',
    yOffset: 0.42,
    pose: {
      head: { x: -14, y: 10, z: 0 },
      body: { x: -6, y: -8, z: 0 },
      rightArm: { x: -135, y: 18, z: 24 },
      leftArm: { x: -95, y: -12, z: -28 },
      rightLeg: { x: -38, y: -8, z: 8 },
      leftLeg: { x: 26, y: 8, z: -10 },
    },
  },
  {
    id: 'flying',
    name: 'Flying',
    category: 'Action',
    yOffset: 0.55,
    pose: {
      head: { x: -38, y: 0, z: 0 },
      body: { x: 52, y: 0, z: 0 },
      rightArm: { x: -155, y: -10, z: 18 },
      leftArm: { x: 18, y: 0, z: -28 },
      rightLeg: { x: 16, y: 0, z: 5 },
      leftLeg: { x: 28, y: 0, z: -5 },
    },
  },
  {
    id: 'fighting',
    name: 'Fighting',
    category: 'Action',
    yOffset: -0.02,
    pose: {
      head: { x: -6, y: -26, z: 0 },
      body: { x: 12, y: 28, z: -2 },
      rightArm: { x: -72, y: -28, z: 18 },
      leftArm: { x: -84, y: 24, z: -22 },
      rightLeg: { x: -24, y: 14, z: 10 },
      leftLeg: { x: 24, y: -12, z: -12 },
    },
  },
  {
    id: 'sword-attack',
    name: 'Sword Attack',
    category: 'Action',
    yOffset: 0,
    suggestedRightProp: 'diamondSword',
    suggestedLeftProp: 'shield',
    pose: {
      head: { x: -4, y: -24, z: 4 },
      body: { x: 16, y: 26, z: -4 },
      rightArm: { x: -112, y: -22, z: 36 },
      leftArm: { x: -48, y: 28, z: -24 },
      rightLeg: { x: -34, y: 12, z: 8 },
      leftLeg: { x: 30, y: -10, z: -10 },
    },
  },
  {
    id: 'bow-holding',
    name: 'Bow Holding',
    category: 'Action',
    yOffset: 0,
    suggestedLeftProp: 'bow',
    suggestedRightProp: 'none',
    pose: {
      head: { x: -2, y: 52, z: 0 },
      body: { x: 0, y: -48, z: 0 },
      leftArm: { x: -90, y: 42, z: -6 },
      rightArm: { x: -94, y: -16, z: 12 },
      rightLeg: { x: -14, y: -18, z: 6 },
      leftLeg: { x: 14, y: 16, z: -6 },
    },
  },
  {
    id: 'sitting',
    name: 'Sitting',
    category: 'Basic',
    yOffset: -0.36,
    pose: {
      head: { x: 8, y: 8, z: -2 },
      body: { x: -6, y: 0, z: 0 },
      rightArm: { x: -24, y: -8, z: 14 },
      leftArm: { x: -18, y: 12, z: -16 },
      rightLeg: { x: -88, y: -10, z: 8 },
      leftLeg: { x: -88, y: 12, z: -8 },
    },
  },
  {
    id: 'dancing',
    name: 'Dancing',
    category: 'Fun',
    yOffset: 0.04,
    pose: {
      head: { x: -8, y: -18, z: 12 },
      body: { x: -4, y: 14, z: -8 },
      rightArm: { x: -135, y: 16, z: 42 },
      leftArm: { x: -58, y: -22, z: -48 },
      rightLeg: { x: -26, y: 16, z: 18 },
      leftLeg: { x: 18, y: -10, z: -8 },
    },
  },
  {
    id: 'victory',
    name: 'Victory',
    category: 'Fun',
    yOffset: 0.06,
    pose: {
      head: { x: -16, y: 0, z: 0 },
      body: { x: -8, y: 0, z: 0 },
      rightArm: { x: -158, y: 10, z: 26 },
      leftArm: { x: -158, y: -10, z: -26 },
      rightLeg: { x: -10, y: -6, z: 10 },
      leftLeg: { x: -10, y: 6, z: -10 },
    },
  },
  {
    id: 'surprised',
    name: 'Surprised',
    category: 'Fun',
    yOffset: 0.08,
    pose: {
      head: { x: -12, y: 12, z: 6 },
      body: { x: -14, y: -8, z: 0 },
      rightArm: { x: -104, y: 24, z: 38 },
      leftArm: { x: -112, y: -22, z: -42 },
      rightLeg: { x: 18, y: 6, z: 10 },
      leftLeg: { x: -16, y: -6, z: -8 },
    },
  },
  {
    id: 'custom',
    name: 'Custom Pose',
    category: 'Custom',
    yOffset: 0,
    pose: {
      head: { x: 0, y: 0, z: 0 },
      body: { x: 0, y: 0, z: 0 },
      rightArm: { x: -18, y: 0, z: 8 },
      leftArm: { x: -18, y: 0, z: -8 },
      rightLeg: { x: 0, y: 0, z: 4 },
      leftLeg: { x: 0, y: 0, z: -4 },
    },
  },
];

export function generateRandomPose(): PoseData {
  const rand = (min: number, max: number) =>
    Math.round(min + Math.random() * (max - min));

  return {
    head: { x: rand(-30, 22), y: rand(-42, 42), z: rand(-18, 18) },
    body: { x: rand(-18, 24), y: rand(-32, 32), z: rand(-12, 12) },
    rightArm: { x: rand(-165, 45), y: rand(-38, 38), z: rand(0, 58) },
    leftArm: { x: rand(-165, 45), y: rand(-38, 38), z: rand(-58, 0) },
    rightLeg: { x: rand(-62, 48), y: rand(-20, 20), z: rand(0, 22) },
    leftLeg: { x: rand(-62, 48), y: rand(-20, 20), z: rand(-22, 0) },
  };
}

export function mirrorPose(pose: PoseData): PoseData {
  return {
    head: { x: pose.head.x, y: -pose.head.y, z: -pose.head.z },
    body: { x: pose.body.x, y: -pose.body.y, z: -pose.body.z },
    rightArm: { x: pose.leftArm.x, y: -pose.leftArm.y, z: -pose.leftArm.z },
    leftArm: { x: pose.rightArm.x, y: -pose.rightArm.y, z: -pose.rightArm.z },
    rightLeg: { x: pose.leftLeg.x, y: -pose.leftLeg.y, z: -pose.leftLeg.z },
    leftLeg: { x: pose.rightLeg.x, y: -pose.rightLeg.y, z: -pose.rightLeg.z },
  };
}

export const LIGHTING_PRESETS: Record<
  LightPresetId,
  { name: string; description: string; settings: LightingSettings }
> = {
  studio: {
    name: 'Studio',
    description: 'Balanced 3-point key, fill & cool rim',
    settings: {
      preset: 'studio',
      ambientIntensity: 0.55,
      ambientColor: '#9fb4e8',
      keyIntensity: 2.1,
      keyColor: '#fff4e0',
      keyAzimuth: 36,
      keyElevation: 48,
      fillIntensity: 0.9,
      fillColor: '#a5b4fc',
      rimIntensity: 1.5,
      rimColor: '#60a5fa',
      shadowsEnabled: true,
      shadowOpacity: 0.45,
    },
  },
  dramatic: {
    name: 'Dramatic',
    description: 'High-contrast thumbnail rim light',
    settings: {
      preset: 'dramatic',
      ambientIntensity: 0.28,
      ambientColor: '#6366f1',
      keyIntensity: 2.8,
      keyColor: '#ffdca8',
      keyAzimuth: 64,
      keyElevation: 38,
      fillIntensity: 0.35,
      fillColor: '#3b82f6',
      rimIntensity: 2.6,
      rimColor: '#a855f7',
      shadowsEnabled: true,
      shadowOpacity: 0.62,
    },
  },
  cyber: {
    name: 'Neon Duel',
    description: 'Purple key & electric blue rim glow',
    settings: {
      preset: 'cyber',
      ambientIntensity: 0.42,
      ambientColor: '#312e81',
      keyIntensity: 2.4,
      keyColor: '#d8b4fe',
      keyAzimuth: -48,
      keyElevation: 32,
      fillIntensity: 1.2,
      fillColor: '#38bdf8',
      rimIntensity: 2.7,
      rimColor: '#22d3ee',
      shadowsEnabled: true,
      shadowOpacity: 0.55,
    },
  },
  golden: {
    name: 'Golden Hour',
    description: 'Warm sunset hero lighting',
    settings: {
      preset: 'golden',
      ambientIntensity: 0.52,
      ambientColor: '#fde68a',
      keyIntensity: 2.5,
      keyColor: '#ffbe76',
      keyAzimuth: 52,
      keyElevation: 24,
      fillIntensity: 0.75,
      fillColor: '#93c5fd',
      rimIntensity: 1.7,
      rimColor: '#fb923c',
      shadowsEnabled: true,
      shadowOpacity: 0.5,
    },
  },
  softbox: {
    name: 'Softbox',
    description: 'Even, clean daylight wrap',
    settings: {
      preset: 'softbox',
      ambientIntensity: 0.95,
      ambientColor: '#f8fafc',
      keyIntensity: 1.55,
      keyColor: '#ffffff',
      keyAzimuth: 20,
      keyElevation: 56,
      fillIntensity: 1.15,
      fillColor: '#e2e8f0',
      rimIntensity: 0.85,
      rimColor: '#e0e7ff',
      shadowsEnabled: true,
      shadowOpacity: 0.3,
    },
  },
  moonlight: {
    name: 'Moonlight',
    description: 'Cool nocturnal silhouette mood',
    settings: {
      preset: 'moonlight',
      ambientIntensity: 0.34,
      ambientColor: '#64748b',
      keyIntensity: 1.85,
      keyColor: '#bae6fd',
      keyAzimuth: -38,
      keyElevation: 58,
      fillIntensity: 0.5,
      fillColor: '#4f46e5',
      rimIntensity: 2.2,
      rimColor: '#818cf8',
      shadowsEnabled: true,
      shadowOpacity: 0.58,
    },
  },
};

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; position: [number, number, number]; target: [number, number, number] }
> = {
  front: {
    label: 'Front',
    position: [0, 1.35, 3.85],
    target: [0, 1.0, 0],
  },
  back: {
    label: 'Back',
    position: [0, 1.35, -3.85],
    target: [0, 1.0, 0],
  },
  left: {
    label: 'Left',
    position: [3.85, 1.35, 0],
    target: [0, 1.0, 0],
  },
  right: {
    label: 'Right',
    position: [-3.85, 1.35, 0],
    target: [0, 1.0, 0],
  },
  isometric: {
    label: 'Isometric',
    position: [3.0, 2.55, 3.0],
    target: [0, 0.95, 0],
  },
  hero: {
    label: 'Hero Low',
    position: [2.1, 0.72, 2.95],
    target: [0, 1.08, 0],
  },
  portrait: {
    label: 'Portrait',
    position: [0.65, 1.62, 2.05],
    target: [0, 1.48, 0],
  },
};
