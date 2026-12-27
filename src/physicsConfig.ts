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
  pushImpulse: 4.4,
  maxSpeed: 17.5,
  rollingFriction: 0.22,
  powerslideFriction: 1.85,
  turnRate: 2.25,
  bodySpinRate: 5.4,
  ollieBaseVelocity: 7.6,
  grindSnapRadiusX: 0.52,
  grindSnapRadiusY: 0.34,
  grindSpeed: 8.2
};

export interface TrickDefinition {
  id: string;
  name: string;
  points: number;
  popForce: number;
  flipX: number; // вращение вокруг продольной оси (kickflip / heelflip)
  spinY: number; // вращение вокруг вертикальной оси (shuvit / 360)
  isNollie?: boolean;
}

export const TRICK_CATALOG: Record<string, TrickDefinition> = {
  OLLIE: { id: 'SK8_TRICK_OLLIE', name: 'Ollie', points: 100, popForce: 1.0, flipX: 0, spinY: 0 },
  KICKFLIP: { id: 'SK8_TRICK_FLIP_KICKFLIP', name: 'Kickflip', points: 250, popForce: 1.02, flipX: Math.PI * 2, spinY: 0 },
  DOUBLE_KICKFLIP: { id: 'SK8_TRICK_FLIP_DOUBLE_KICKFLIP', name: 'Double Kickflip', points: 500, popForce: 1.08, flipX: Math.PI * 4, spinY: 0 },
  HEELFLIP: { id: 'SK8_TRICK_FLIP_HEELFLIP', name: 'Heelflip', points: 250, popForce: 1.02, flipX: -Math.PI * 2, spinY: 0 },
  DOUBLE_HEELFLIP: { id: 'SK8_TRICK_FLIP_DOUBLE_HEELFLIP', name: 'Double Heelflip', points: 500, popForce: 1.08, flipX: -Math.PI * 4, spinY: 0 },
  POP_SHUVIT: { id: 'SK8_TRICK_FLIP_POP_SHUVIT', name: 'Pop Shuvit', points: 220, popForce: 0.98, flipX: 0, spinY: -Math.PI },
  FS_POP_SHUVIT: { id: 'SK8_TRICK_FLIP_FS_POP_SHUVIT', name: 'FS Pop Shuvit', points: 240, popForce: 0.98, flipX: 0, spinY: Math.PI },
  TRE_FLIP: { id: 'SK8_TRICK_FLIP_360_FLIP', name: '360 Flip', points: 450, popForce: 1.05, flipX: Math.PI * 2, spinY: -Math.PI * 2 },
  LASER_FLIP: { id: 'SK8_TRICK_FLIP_360_INWARD_HEELFLIP', name: 'Laser Flip', points: 480, popForce: 1.05, flipX: -Math.PI * 2, spinY: Math.PI * 2 },
  HARDFLIP: { id: 'SK8_TRICK_FLIP_HARDFLIP', name: 'Hardflip', points: 380, popForce: 1.04, flipX: Math.PI * 2, spinY: Math.PI },
  INWARD_HEELFLIP: { id: 'SK8_TRICK_FLIP_INWARD_HEELFLIP', name: 'Inward Heelflip', points: 380, popForce: 1.04, flipX: -Math.PI * 2, spinY: -Math.PI },

  // Nollie ветка
  NOLLIE: { id: 'SK8_TRICK_NOLLIE', name: 'Nollie', points: 130, popForce: 0.98, flipX: 0, spinY: 0, isNollie: true },
  NOLLIE_KICKFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_KICKFLIP', name: 'Nollie Kickflip', points: 300, popForce: 1.0, flipX: Math.PI * 2, spinY: 0, isNollie: true },
  NOLLIE_HEELFLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_HEELFLIP', name: 'Nollie Heelflip', points: 300, popForce: 1.0, flipX: -Math.PI * 2, spinY: 0, isNollie: true },
  NOLLIE_TRE_FLIP: { id: 'SK8_TRICK_FLIP_NOLLIE_360_FLIP', name: 'Nollie 360 Flip', points: 520, popForce: 1.04, flipX: Math.PI * 2, spinY: -Math.PI * 2, isNollie: true }
};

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
