export interface DeckForceTuning {
  gravity: number;
  pushImpulse: number;
  maxSpeed: number;
  rollingFriction: number;
  powerslideFriction: number;
  turnRate: number;
  bodySpinRate: number;
  ollieBaseVelocity: number;
  grindSnapRadiusX: number;
  grindSnapRadiusY: number;
  grindSpeed: number;
}

export const SK8_PHYSICS_TUNING: DeckForceTuning = {
  gravity: -19.2,
  pushImpulse: 4.6,
  maxSpeed: 18.0,
  rollingFriction: 0.18,
  powerslideFriction: 1.85,
  turnRate: 2.35,
  bodySpinRate: 5.6,
  ollieBaseVelocity: 7.7,
  grindSnapRadiusX: 0.52,
  grindSnapRadiusY: 0.34,
  grindSpeed: 8.6
};

export interface TrickDefinition {
  id: string;
  name: string;
  points: number;
  popForce: number;
  flipX: number;
  spinY: number;
  isNollie?: boolean;
}

export const TRICK_CATALOG: Record<string, TrickDefinition> = {
  OLLIE: { id: 'SK8_TRICK_OLLIE', name: 'Ollie', points: 100, popForce: 1.0, flipX: 0, spinY: 0 },
  KICKFLIP: { id: 'SK8_TRICK_FLIP_KICKFLIP', name: 'Kickflip', points: 250, popForce: 1.02, flipX: Math.PI * 2, spinY: 0 },
  DOUBLE_KICKFLIP: { id: 'SK8_TRICK_FLIP_DOUBLE_KICKFLIP', name: 'Double Kickflip', points: 500, popForce: 1.07, flipX: Math.PI * 4, spinY: 0 },
  TRIPLE_KICKFLIP: { id: 'SK8_TRICK_FLIP_TRIPLE_KICKFLIP', name: 'Triple Kickflip', points: 850, popForce: 1.12, flipX: Math.PI * 6, spinY: 0 },
  HEELFLIP: { id: 'SK8_TRICK_FLIP_HEELFLIP', name: 'Heelflip', points: 250, popForce: 1.02, flipX: -Math.PI * 2, spinY: 0 },
  DOUBLE_HEELFLIP: { id: 'SK8_TRICK_FLIP_DOUBLE_HEELFLIP', name: 'Double Heelflip', points: 500, popForce: 1.07, flipX: -Math.PI * 4, spinY: 0 },
  TRIPLE_HEELFLIP: { id: 'SK8_TRICK_FLIP_TRIPLE_HEELFLIP', name: 'Triple Heelflip', points: 850, popForce: 1.12, flipX: -Math.PI * 6, spinY: 0 },
  POP_SHUVIT: { id: 'SK8_TRICK_FLIP_POP_SHUVIT', name: 'Pop Shuvit', points: 220, popForce: 0.98, flipX: 0, spinY: -Math.PI },
  FS_POP_SHUVIT: { id: 'SK8_TRICK_FLIP_FS_POP_SHUVIT', name: 'FS Pop Shuvit', points: 240, popForce: 0.98, flipX: 0, spinY: Math.PI },
  SHUVIT_360: { id: 'SK8_TRICK_FLIP_360_POP_SHUVIT', name: '360 Pop Shuvit', points: 420, popForce: 1.03, flipX: 0, spinY: -Math.PI * 2 },
  FS_SHUVIT_360: { id: 'SK8_TRICK_FLIP_FS_360_POP_SHUVIT', name: 'FS 360 Shuvit', points: 440, popForce: 1.03, flipX: 0, spinY: Math.PI * 2 },
  VARIAL_KICKFLIP: { id: 'SK8_TRICK_FLIP_VARIAL_KICKFLIP', name: 'Varial Kickflip', points: 320, popForce: 1.02, flipX: Math.PI * 2, spinY: -Math.PI },
  VARIAL_HEELFLIP: { id: 'SK8_TRICK_FLIP_VARIAL_HEELFLIP', name: 'Varial Heelflip', points: 320, popForce: 1.02, flipX: -Math.PI * 2, spinY: Math.PI },
  TRE_FLIP: { id: 'SK8_TRICK_FLIP_360_FLIP', name: '360 Flip', points: 480, popForce: 1.06, flipX: Math.PI * 2, spinY: -Math.PI * 2 },
  LASER_FLIP: { id: 'SK8_TRICK_FLIP_360_INWARD_HEELFLIP', name: 'Laser Flip', points: 520, popForce: 1.06, flipX: -Math.PI * 2, spinY: Math.PI * 2 },
  HARDFLIP: { id: 'SK8_TRICK_FLIP_HARDFLIP', name: 'Hardflip', points: 400, popForce: 1.04, flipX: Math.PI * 2, spinY: Math.PI },
  HARDFLIP_360: { id: 'SK8_TRICK_FLIP_360_HARDFLIP', name: '360 Hardflip', points: 650, popForce: 1.08, flipX: Math.PI * 2, spinY: Math.PI * 2 },
  INWARD_HEELFLIP: { id: 'SK8_TRICK_FLIP_INWARD_HEELFLIP', name: 'Inward Heelflip', points: 400, popForce: 1.04, flipX: -Math.PI * 2, spinY: -Math.PI },
  INWARD_HEELFLIP_360: { id: 'SK8_TRICK_FLIP_360_INWARD', name: '360 Inward Heelflip', points: 650, popForce: 1.08, flipX: -Math.PI * 2, spinY: -Math.PI * 2 },
  NOLLIE: { id: 'SK8_TRICK_NOLLIE', name: 'Nollie', points: 130, popForce: 0.98, flipX: 0, spinY: 0, isNollie: true },
  NOLLIE_KICKFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_KICKFLIP', name: 'Nollie Kickflip', points: 300, popForce: 1.01, flipX: Math.PI * 2, spinY: 0, isNollie: true },
  NOLLIE_DOUBLE_KICKFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_DBL_KICK', name: 'Nollie Double Kickflip', points: 560, popForce: 1.06, flipX: Math.PI * 4, spinY: 0, isNollie: true },
  NOLLIE_HEELFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_HEELFLIP', name: 'Nollie Heelflip', points: 300, popForce: 1.01, flipX: -Math.PI * 2, spinY: 0, isNollie: true },
  NOLLIE_DOUBLE_HEELFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_DBL_HEEL', name: 'Nollie Double Heelflip', points: 560, popForce: 1.06, flipX: -Math.PI * 4, spinY: 0, isNollie: true },
  NOLLIE_POP_SHUVIT: { id: 'SK8_TRICK_FLIP_NOLLIE_SHUVIT', name: 'Nollie Pop Shuvit', points: 260, popForce: 0.98, flipX: 0, spinY: Math.PI, isNollie: true },
  NOLLIE_FS_SHUVIT: { id: 'SK8_TRICK_FLIP_NOLLIE_FS_SHUVIT', name: 'Nollie FS Shuvit', points: 280, popForce: 0.98, flipX: 0, spinY: -Math.PI, isNollie: true },
  NOLLIE_TRE_FLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_360_FLIP', name: 'Nollie 360 Flip', points: 550, popForce: 1.05, flipX: Math.PI * 2, spinY: -Math.PI * 2, isNollie: true },
  NOLLIE_LASER_FLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_LASER_FLIP', name: 'Nollie Laser Flip', points: 580, popForce: 1.05, flipX: -Math.PI * 2, spinY: Math.PI * 2, isNollie: true },
  NOLLIE_HARDFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_HARDFLIP', name: 'Nollie Hardflip', points: 460, popForce: 1.03, flipX: Math.PI * 2, spinY: Math.PI, isNollie: true },
  NOLLIE_INWARD_HEELFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_INWARD', name: 'Nollie Inward Heelflip', points: 460, popForce: 1.03, flipX: -Math.PI * 2, spinY: -Math.PI, isNollie: true }
};

export interface GrindPreset {
  name: string;
  points: number;
  pitchX: number;
  yawY: number;
  rollZ: number;
}

export const GRIND_CATALOG: GrindPreset[] = [
  { name: '50-50 Grind', points: 200, pitchX: 0, yawY: 0, rollZ: 0 },
  { name: '5-0 Grind', points: 240, pitchX: 0.25, yawY: 0, rollZ: 0 },
  { name: 'Nosegrind', points: 240, pitchX: -0.25, yawY: 0, rollZ: 0 },
  { name: 'BS Boardslide', points: 260, pitchX: 0, yawY: Math.PI / 2, rollZ: 0 },
  { name: 'FS Lipslide', points: 290, pitchX: 0, yawY: -Math.PI / 2, rollZ: 0 },
  { name: 'Crooked Grind', points: 310, pitchX: -0.2, yawY: 0.35, rollZ: 0.15 },
  { name: 'BS Smith Grind', points: 330, pitchX: 0.22, yawY: -0.45, rollZ: -0.25 },
  { name: 'FS Feeble Grind', points: 330, pitchX: 0.22, yawY: 0.45, rollZ: 0.25 },
  { name: 'BS Tailslide', points: 340, pitchX: 0, yawY: Math.PI / 2, rollZ: 0.18 },
  { name: 'FS Noseslide', points: 340, pitchX: 0, yawY: -Math.PI / 2, rollZ: -0.18 },
  { name: 'Bluntslide', points: 380, pitchX: 0.32, yawY: Math.PI / 2, rollZ: 0 }
];

export interface BoneSpec {
  id: string;
  label: string;
  thresholdG: number;
  points: number;
}

export const CRASH_BONES: BoneSpec[] = [
  { id: 'SKULL', label: 'Череп (Skull)', thresholdG: 14, points: 1200 },
  { id: 'NECK1', label: 'Шея (Neck)', thresholdG: 16, points: 1500 },
  { id: 'SPINE', label: 'Позвоночник (Spine)', thresholdG: 13, points: 1100 },
  { id: 'RIB', label: 'Ребра (Ribs)', thresholdG: 11, points: 750 },
  { id: 'PELVIS', label: 'Таз (Pelvis)', thresholdG: 12, points: 850 },
  { id: 'FEMUR', label: 'Бедро (Femur)', thresholdG: 10, points: 650 }
];
