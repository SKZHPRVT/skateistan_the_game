export interface DeckForceTuning {
  gravity: number;
  frictionForce: number;
  slideFrictionForce: number;
  brakeForce: number;
  pushForce: number;
  frontFootForce: number;
  rearFootForce: number;
  speedConservationForce: number;
  manualCorrectiveForce: number;
  pumpForce: number;
  powerslideForce: number;
  grindBalanceForce: number;
  grindAlignForce: number;
  boardSlideAlignForce: number;
  wallForce: number;
  maxSpeed: number;
  turnRate: number;
  bodySpinRate: number;
}

export const SK8_PHYSICS_TUNING: DeckForceTuning = {
  gravity: -21.2,
  frictionForce: 0.32,
  slideFrictionForce: 1.15,
  brakeForce: 15.5,
  pushForce: 12.2,
  frontFootForce: 7.9,
  rearFootForce: 8.2,
  speedConservationForce: 0.94,
  manualCorrectiveForce: 4.2,
  pumpForce: 7.4,
  powerslideForce: 3.8,
  grindBalanceForce: 2.4,
  grindAlignForce: 0.56,
  boardSlideAlignForce: 0.38,
  wallForce: 9.5,
  maxSpeed: 20.0,
  turnRate: 2.25,
  bodySpinRate: 5.5
};

export type TrickCategory = 'FLIP' | 'GRAB' | 'SPECIAL' | 'GRIND' | 'MANUAL';

export interface TrickDefinition {
  id: string;
  name: string;
  category: TrickCategory;
  points: number;
  popForce: number;
  flipX: number;
  spinY: number;
  isNollie?: boolean;
  grabPose?: { pitch: number; roll: number; yaw: number; armLift: number; legTuck: number };
}

export const TRICK_CATALOG: Record<string, TrickDefinition> = {
  // --- OLLIE & FLIPS ---
  OLLIE: { id: 'SK8_OLLIE', name: 'Ollie', category: 'FLIP', points: 100, popForce: 1.0, flipX: 0, spinY: 0 },
  KICKFLIP: { id: 'SK8_KICKFLIP', name: 'Kickflip', category: 'FLIP', points: 250, popForce: 1.02, flipX: Math.PI * 2, spinY: 0 },
  DOUBLE_KICKFLIP: { id: 'SK8_DBL_KICK', name: 'Double Kickflip', category: 'FLIP', points: 500, popForce: 1.06, flipX: Math.PI * 4, spinY: 0 },
  TRIPLE_KICKFLIP: { id: 'SK8_TRP_KICK', name: 'Triple Kickflip', category: 'FLIP', points: 850, popForce: 1.1, flipX: Math.PI * 6, spinY: 0 },
  QUAD_KICKFLIP: { id: 'SK8_QUAD_KICK', name: 'Quadruple Kickflip', category: 'FLIP', points: 1300, popForce: 1.14, flipX: Math.PI * 8, spinY: 0 },

  HEELFLIP: { id: 'SK8_HEELFLIP', name: 'Heelflip', category: 'FLIP', points: 250, popForce: 1.02, flipX: -Math.PI * 2, spinY: 0 },
  DOUBLE_HEELFLIP: { id: 'SK8_DBL_HEEL', name: 'Double Heelflip', category: 'FLIP', points: 500, popForce: 1.06, flipX: -Math.PI * 4, spinY: 0 },
  TRIPLE_HEELFLIP: { id: 'SK8_TRP_HEEL', name: 'Triple Heelflip', category: 'FLIP', points: 850, popForce: 1.1, flipX: -Math.PI * 6, spinY: 0 },
  QUAD_HEELFLIP: { id: 'SK8_QUAD_HEEL', name: 'Quadruple Heelflip', category: 'FLIP', points: 1300, popForce: 1.14, flipX: -Math.PI * 8, spinY: 0 },

  POP_SHUVIT: { id: 'SK8_SHUVIT', name: 'Pop Shuvit', category: 'FLIP', points: 220, popForce: 0.98, flipX: 0, spinY: -Math.PI },
  FS_POP_SHUVIT: { id: 'SK8_FS_SHUVIT', name: 'FS Pop Shuvit', category: 'FLIP', points: 240, popForce: 0.98, flipX: 0, spinY: Math.PI },
  SHUVIT_360: { id: 'SK8_360_SHUVIT', name: '360 Pop Shuvit', category: 'FLIP', points: 420, popForce: 1.03, flipX: 0, spinY: -Math.PI * 2 },
  FS_SHUVIT_360: { id: 'SK8_FS_360_SHUVIT', name: 'FS 360 Pop Shuvit', category: 'FLIP', points: 440, popForce: 1.03, flipX: 0, spinY: Math.PI * 2 },

  VARIAL_KICKFLIP: { id: 'SK8_VARIAL_KICK', name: 'Varial Kickflip', category: 'FLIP', points: 320, popForce: 1.02, flipX: Math.PI * 2, spinY: -Math.PI },
  VARIAL_HEELFLIP: { id: 'SK8_VARIAL_HEEL', name: 'Varial Heelflip', category: 'FLIP', points: 320, popForce: 1.02, flipX: -Math.PI * 2, spinY: Math.PI },
  TRE_FLIP: { id: 'SK8_360_FLIP', name: '360 Flip', category: 'FLIP', points: 480, popForce: 1.06, flipX: Math.PI * 2, spinY: -Math.PI * 2 },
  LASER_FLIP: { id: 'SK8_LASER_FLIP', name: 'Laser Flip', category: 'FLIP', points: 520, popForce: 1.06, flipX: -Math.PI * 2, spinY: Math.PI * 2 },
  HARDFLIP: { id: 'SK8_HARDFLIP', name: 'Hardflip', category: 'FLIP', points: 400, popForce: 1.04, flipX: Math.PI * 2, spinY: Math.PI },
  HARDFLIP_360: { id: 'SK8_360_HARDFLIP', name: '360 Hardflip', category: 'FLIP', points: 680, popForce: 1.08, flipX: Math.PI * 2, spinY: Math.PI * 2 },
  INWARD_HEELFLIP: { id: 'SK8_INWARD_HEEL', name: 'Inward Heelflip', category: 'FLIP', points: 400, popForce: 1.04, flipX: -Math.PI * 2, spinY: -Math.PI },
  INWARD_HEELFLIP_360: { id: 'SK8_360_INWARD', name: '360 Inward Heelflip', category: 'FLIP', points: 680, popForce: 1.08, flipX: -Math.PI * 2, spinY: -Math.PI * 2 },

  // --- NOLLIE ЛИНЕЙКА ---
  NOLLIE: { id: 'SK8_NOLLIE', name: 'Nollie', category: 'FLIP', points: 130, popForce: 0.97, flipX: 0, spinY: 0, isNollie: true },
  NOLLIE_KICKFLIP: { id: 'SK8_NOLLIE_KICK', name: 'Nollie Kickflip', category: 'FLIP', points: 300, popForce: 1.0, flipX: Math.PI * 2, spinY: 0, isNollie: true },
  NOLLIE_DOUBLE_KICKFLIP: { id: 'SK8_NOLLIE_DBL_KICK', name: 'Nollie Double Kickflip', category: 'FLIP', points: 560, popForce: 1.04, flipX: Math.PI * 4, spinY: 0, isNollie: true },
  NOLLIE_TRIPLE_KICKFLIP: { id: 'SK8_NOLLIE_TRP_KICK', name: 'Nollie Triple Kickflip', category: 'FLIP', points: 920, popForce: 1.08, flipX: Math.PI * 6, spinY: 0, isNollie: true },
  NOLLIE_QUAD_KICKFLIP: { id: 'SK8_NOLLIE_QUAD_KICK', name: 'Nollie Quadruple Kickflip', category: 'FLIP', points: 1400, popForce: 1.12, flipX: Math.PI * 8, spinY: 0, isNollie: true },
  NOLLIE_HEELFLIP: { id: 'SK8_NOLLIE_HEEL', name: 'Nollie Heelflip', category: 'FLIP', points: 300, popForce: 1.0, flipX: -Math.PI * 2, spinY: 0, isNollie: true },
  NOLLIE_DOUBLE_HEELFLIP: { id: 'SK8_NOLLIE_DBL_HEEL', name: 'Nollie Double Heelflip', category: 'FLIP', points: 560, popForce: 1.04, flipX: -Math.PI * 4, spinY: 0, isNollie: true },
  NOLLIE_TRIPLE_HEELFLIP: { id: 'SK8_NOLLIE_TRP_HEEL', name: 'Nollie Triple Heelflip', category: 'FLIP', points: 920, popForce: 1.08, flipX: -Math.PI * 6, spinY: 0, isNollie: true },
  NOLLIE_QUAD_HEELFLIP: { id: 'SK8_NOLLIE_QUAD_HEEL', name: 'Nollie Quadruple Heelflip', category: 'FLIP', points: 1400, popForce: 1.12, flipX: -Math.PI * 8, spinY: 0, isNollie: true },
  NOLLIE_POP_SHUVIT: { id: 'SK8_NOLLIE_SHUVIT', name: 'Nollie Pop Shuvit', category: 'FLIP', points: 260, popForce: 0.97, flipX: 0, spinY: Math.PI, isNollie: true },
  NOLLIE_FS_SHUVIT: { id: 'SK8_NOLLIE_FS_SHUVIT', name: 'Nollie FS Pop Shuvit', category: 'FLIP', points: 280, popForce: 0.97, flipX: 0, spinY: -Math.PI, isNollie: true },
  NOLLIE_360_SHUVIT: { id: 'SK8_NOLLIE_360_SHUV', name: 'Nollie 360 Pop Shuvit', category: 'FLIP', points: 480, popForce: 1.02, flipX: 0, spinY: Math.PI * 2, isNollie: true },
  NOLLIE_FS_360_SHUVIT: { id: 'SK8_NOLLIE_FS360_SHUV', name: 'Nollie FS 360 Pop Shuvit', category: 'FLIP', points: 500, popForce: 1.02, flipX: 0, spinY: -Math.PI * 2, isNollie: true },
  NOLLIE_VARIAL_KICKFLIP: { id: 'SK8_NOLLIE_VAR_KICK', name: 'Nollie Varial Kickflip', category: 'FLIP', points: 360, popForce: 1.01, flipX: Math.PI * 2, spinY: Math.PI, isNollie: true },
  NOLLIE_VARIAL_HEELFLIP: { id: 'SK8_NOLLIE_VAR_HEEL', name: 'Nollie Varial Heelflip', category: 'FLIP', points: 360, popForce: 1.01, flipX: -Math.PI * 2, spinY: -Math.PI, isNollie: true },
  NOLLIE_TRE_FLIP: { id: 'SK8_NOLLIE_360_FLIP', name: 'Nollie 360 Flip', category: 'FLIP', points: 550, popForce: 1.04, flipX: Math.PI * 2, spinY: -Math.PI * 2, isNollie: true },
  NOLLIE_LASER_FLIP: { id: 'SK8_NOLLIE_LASER', name: 'Nollie Laser Flip', category: 'FLIP', points: 580, popForce: 1.04, flipX: -Math.PI * 2, spinY: Math.PI * 2, isNollie: true },
  NOLLIE_HARDFLIP: { id: 'SK8_NOLLIE_HARDFLIP', name: 'Nollie Hardflip', category: 'FLIP', points: 460, popForce: 1.02, flipX: Math.PI * 2, spinY: Math.PI, isNollie: true },
  NOLLIE_360_HARDFLIP: { id: 'SK8_NOLLIE_360_HARD', name: 'Nollie 360 Hardflip', category: 'FLIP', points: 740, popForce: 1.06, flipX: Math.PI * 2, spinY: Math.PI * 2, isNollie: true },
  NOLLIE_INWARD_HEELFLIP: { id: 'SK8_NOLLIE_INWARD', name: 'Nollie Inward Heelflip', category: 'FLIP', points: 460, popForce: 1.02, flipX: -Math.PI * 2, spinY: -Math.PI, isNollie: true },
  NOLLIE_360_INWARD_HEELFLIP: { id: 'SK8_NOLLIE_360_INW', name: 'Nollie 360 Inward Heelflip', category: 'FLIP', points: 740, popForce: 1.06, flipX: -Math.PI * 2, spinY: -Math.PI * 2, isNollie: true },

  // --- FOOTPLANTS & SPECIALS (LeftAndBottomButton / BothTriggers) ---
  NO_COMPLY: { id: 'SK8_NO_COMPLY', name: 'No Comply 180', category: 'SPECIAL', points: 280, popForce: 1.04, flipX: 0, spinY: Math.PI },
  BONELESS: { id: 'SK8_BONELESS', name: 'Boneless', category: 'SPECIAL', points: 340, popForce: 1.22, flipX: 0, spinY: 0 },
  FASTPLANT: { id: 'SK8_FASTPLANT', name: 'Fastplant', category: 'SPECIAL', points: 360, popForce: 1.25, flipX: 0, spinY: 0 },
  FOOTPLANT: { id: 'SK8_FOOTPLANT', name: 'Footplant', category: 'SPECIAL', points: 420, popForce: 1.15, flipX: 0, spinY: 0 },
  HIPPIE_JUMP: { id: 'SK8_HIPPIE_JUMP', name: 'Hippie Jump', category: 'SPECIAL', points: 250, popForce: 0.95, flipX: 0, spinY: 0 },
  WALLRIDE: { id: 'SK8_WALLRIDE', name: 'Wallride', category: 'SPECIAL', points: 320, popForce: 1.0, flipX: 0, spinY: 0 },
  WALLIE: { id: 'SK8_WALLIE', name: 'Wallie', category: 'SPECIAL', points: 380, popForce: 1.18, flipX: 0, spinY: 0 },

  // --- GRABS & TWEAKS (RightAnalogTrigger / BothTriggers) ---
  GRAB_INDY: { id: 'SK8_INDY', name: 'Indy', category: 'GRAB', points: 220, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: 0.1, roll: 0.45, yaw: 0, armLift: 0.2, legTuck: 0.35 } },
  GRAB_MUTE: { id: 'SK8_MUTE', name: 'Mute', category: 'GRAB', points: 240, popForce: 1.0, flipX: 0, spinY: 0.25, grabPose: { pitch: -0.1, roll: -0.45, yaw: 0.25, armLift: 0.2, legTuck: 0.35 } },
  GRAB_MELON: { id: 'SK8_MELON', name: 'Melon', category: 'GRAB', points: 240, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: 0.15, roll: -0.55, yaw: 0, armLift: 0.7, legTuck: 0.38 } },
  GRAB_METHOD: { id: 'SK8_METHOD', name: 'Method', category: 'GRAB', points: 320, popForce: 1.0, flipX: 0, spinY: 0.35, grabPose: { pitch: 0.48, roll: -0.75, yaw: 0.35, armLift: 1.1, legTuck: 0.48 } },
  GRAB_STALEFISH: { id: 'SK8_STALEFISH', name: 'Stalefish', category: 'GRAB', points: 260, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: -0.15, roll: 0.55, yaw: 0, armLift: 0.7, legTuck: 0.38 } },
  GRAB_NOSEGRAB: { id: 'SK8_NOSEGRAB', name: 'Nosegrab', category: 'GRAB', points: 220, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: -0.52, roll: 0, yaw: 0, armLift: 0.3, legTuck: 0.36 } },
  GRAB_TAILGRAB: { id: 'SK8_TAILGRAB', name: 'Tailgrab', category: 'GRAB', points: 220, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: 0.52, roll: 0, yaw: 0, armLift: 0.3, legTuck: 0.36 } },
  GRAB_CRAIL: { id: 'SK8_CRAIL', name: 'Crail', category: 'GRAB', points: 290, popForce: 1.0, flipX: 0, spinY: -0.3, grabPose: { pitch: -0.55, roll: 0.4, yaw: -0.3, armLift: 0.85, legTuck: 0.42 } },
  GRAB_ROCKET: { id: 'SK8_ROCKET', name: 'Rocket Air', category: 'GRAB', points: 310, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: -0.82, roll: 0, yaw: 0, armLift: 0.4, legTuck: 0.45 } },
  GRAB_SEATBELT: { id: 'SK8_SEATBELT', name: 'Seatbelt', category: 'GRAB', points: 300, popForce: 1.0, flipX: 0, spinY: 0.35, grabPose: { pitch: -0.45, roll: -0.45, yaw: 0.35, armLift: 0.9, legTuck: 0.42 } },
  GRAB_STIFFY: { id: 'SK8_STIFFY', name: 'Stiffy', category: 'GRAB', points: 330, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: 0.1, roll: 0.65, yaw: 0, armLift: 0.95, legTuck: 0.5 } },
  GRAB_BENIHANA: { id: 'SK8_BENIHANA', name: 'Benihana', category: 'GRAB', points: 340, popForce: 1.0, flipX: 0, spinY: 0.25, grabPose: { pitch: 0.65, roll: 0.45, yaw: 0.25, armLift: 1.0, legTuck: 0.45 } },
  GRAB_JUDO: { id: 'SK8_JUDO', name: 'Judo Air', category: 'GRAB', points: 380, popForce: 1.0, flipX: 0, spinY: -0.4, grabPose: { pitch: -0.35, roll: -0.68, yaw: -0.4, armLift: 1.15, legTuck: 0.5 } },
  GRAB_MADONNA: { id: 'SK8_MADONNA', name: 'Madonna', category: 'GRAB', points: 400, popForce: 1.0, flipX: 0, spinY: 0.45, grabPose: { pitch: -0.5, roll: 0.72, yaw: 0.45, armLift: 1.2, legTuck: 0.5 } },
  GRAB_CHRIST_AIR: { id: 'SK8_CHRIST_AIR', name: 'Christ Air', category: 'GRAB', points: 550, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: 0.15, roll: 0.85, yaw: 0, armLift: 1.45, legTuck: 0.15 } },
  GRAB_MIRACLE_WHIP: { id: 'SK8_MIRACLE_WHIP', name: 'Miracle Whip', category: 'GRAB', points: 650, popForce: 1.0, flipX: Math.PI * 2, spinY: 0, grabPose: { pitch: 0.25, roll: 0.9, yaw: 0, armLift: 1.5, legTuck: 0.2 } },
  GRAB_SUPERDUDE: { id: 'SK8_SUPERDUDE', name: 'Superdude', category: 'GRAB', points: 600, popForce: 1.0, flipX: 0, spinY: 0, grabPose: { pitch: -0.85, roll: 0, yaw: 0, armLift: 1.4, legTuck: 0.1 } },
  SPECIAL_COFFIN: { id: 'SK8_COFFIN', name: 'Coffin', category: 'SPECIAL', points: 350, popForce: 1.0, flipX: 0, spinY: 0 }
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
  { name: 'BS Crooked Grind', points: 310, pitchX: -0.22, yawY: 0.36, rollZ: 0.16 },
  { name: 'FS Overcrook', points: 340, pitchX: -0.22, yawY: -0.38, rollZ: -0.18 },
  { name: 'BS Smith Grind', points: 330, pitchX: 0.22, yawY: -0.45, rollZ: -0.25 },
  { name: 'FS Feeble Grind', points: 330, pitchX: 0.22, yawY: 0.45, rollZ: 0.25 },
  { name: 'BS Salad Grind', points: 350, pitchX: 0.24, yawY: 0.36, rollZ: 0.16 },
  { name: 'FS Suski Grind', points: 350, pitchX: 0.24, yawY: -0.36, rollZ: -0.16 },
  { name: 'BS Willy Grind', points: 360, pitchX: -0.24, yawY: -0.45, rollZ: 0.22 },
  { name: 'FS Losi Grind', points: 370, pitchX: -0.24, yawY: 0.45, rollZ: -0.22 },
  { name: 'BS Tailslide', points: 340, pitchX: 0, yawY: Math.PI / 2, rollZ: 0.18 },
  { name: 'FS Noseslide', points: 340, pitchX: 0, yawY: -Math.PI / 2, rollZ: -0.18 },
  { name: 'BS Bluntslide', points: 390, pitchX: 0.34, yawY: Math.PI / 2, rollZ: 0 },
  { name: 'FS Noseblunt Slide', points: 410, pitchX: -0.34, yawY: -Math.PI / 2, rollZ: 0 }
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
