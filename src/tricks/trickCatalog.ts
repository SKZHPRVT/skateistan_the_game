import { GrindPreset, TrickDefinition } from '../core/types';

export const TRICK_CATALOG: Record<string, TrickDefinition> = {
  OLLIE: { id: 'OLLIE', name: 'Ollie', points: 100, flipX: 0, spinY: 0, popForce: 1.0 },
  NOLLIE: { id: 'NOLLIE', name: 'Nollie', points: 120, flipX: 0, spinY: 0, popForce: 0.98, isNollie: true },
  KICKFLIP: { id: 'KICKFLIP', name: 'Kickflip', points: 220, flipX: Math.PI * 2, spinY: 0, popForce: 1.04 },
  HEELFLIP: { id: 'HEELFLIP', name: 'Heelflip', points: 220, flipX: -Math.PI * 2, spinY: 0, popForce: 1.04 },
  POP_SHUVIT: { id: 'POP_SHUVIT', name: 'Pop Shuvit', points: 200, flipX: 0, spinY: -Math.PI, popForce: 1.02 },
  FS_POP_SHUVIT: { id: 'FS_POP_SHUVIT', name: 'FS Pop Shuvit', points: 210, flipX: 0, spinY: Math.PI, popForce: 1.02 },
  TRE_FLIP: { id: 'TRE_FLIP', name: '360 Flip', points: 360, flipX: Math.PI * 2, spinY: -Math.PI * 2, popForce: 1.08 },
  LASER_FLIP: { id: 'LASER_FLIP', name: 'Laser Flip', points: 380, flipX: -Math.PI * 2, spinY: Math.PI * 2, popForce: 1.08 },
  HARDFLIP: { id: 'HARDFLIP', name: 'Hardflip', points: 330, flipX: Math.PI * 2, spinY: Math.PI, popForce: 1.06 },
  INWARD_HEEL: { id: 'INWARD_HEEL', name: 'Inward Heelflip', points: 340, flipX: -Math.PI * 2, spinY: -Math.PI, popForce: 1.06 },
  VARIAL_KICK: { id: 'VARIAL_KICK', name: 'Varial Kickflip', points: 270, flipX: Math.PI * 2, spinY: -Math.PI, popForce: 1.04 },
  VARIAL_HEEL: { id: 'VARIAL_HEEL', name: 'Varial Heelflip', points: 270, flipX: -Math.PI * 2, spinY: Math.PI, popForce: 1.04 },

  NOLLIE_KICKFLIP: { id: 'NOLLIE_KICKFLIP', name: 'Nollie Kickflip', points: 250, flipX: Math.PI * 2, spinY: 0, popForce: 1.02, isNollie: true },
  NOLLIE_HEELFLIP: { id: 'NOLLIE_HEELFLIP', name: 'Nollie Heelflip', points: 250, flipX: -Math.PI * 2, spinY: 0, popForce: 1.02, isNollie: true },
  NOLLIE_360_FLIP: { id: 'NOLLIE_360_FLIP', name: 'Nollie 360 Flip', points: 400, flipX: Math.PI * 2, spinY: Math.PI * 2, popForce: 1.06, isNollie: true },
  NOLLIE_HARDFLIP: { id: 'NOLLIE_HARDFLIP', name: 'Nollie Hardflip', points: 360, flipX: Math.PI * 2, spinY: -Math.PI, popForce: 1.04, isNollie: true },

  GRAB_INDY: { id: 'GRAB_INDY', name: 'Indy Grab', points: 240, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 0.9, legTuck: 0.3, pitch: 0.12, roll: 0.35, yaw: 0.1 } },
  GRAB_MELON: { id: 'GRAB_MELON', name: 'Melon Grab', points: 250, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 0.95, legTuck: 0.32, pitch: -0.1, roll: -0.4, yaw: -0.12 } },
  GRAB_METHOD: { id: 'GRAB_METHOD', name: 'Method', points: 320, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 1.2, legTuck: 0.38, pitch: -0.35, roll: -0.58, yaw: -0.3 } },
  GRAB_STALEFISH: { id: 'GRAB_STALEFISH', name: 'Stalefish', points: 290, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 1.1, legTuck: 0.34, pitch: 0.2, roll: 0.5, yaw: 0.25 } },
  GRAB_NOSEGRAB: { id: 'GRAB_NOSEGRAB', name: 'Nosegrab', points: 260, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 0.85, legTuck: 0.28, pitch: 0.45, roll: 0.08, yaw: 0 } },
  GRAB_TAILGRAB: { id: 'GRAB_TAILGRAB', name: 'Tailgrab', points: 260, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 0.85, legTuck: 0.28, pitch: -0.45, roll: -0.08, yaw: 0 } },
  GRAB_BENIHANA: { id: 'GRAB_BENIHANA', name: 'Benihana', points: 340, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 1.25, legTuck: 0.4, pitch: -0.48, roll: 0.45, yaw: 0.35 } },
  GRAB_ROCKET: { id: 'GRAB_ROCKET', name: 'Rocket Air', points: 350, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 1.1, legTuck: 0.36, pitch: 0.72, roll: 0, yaw: 0 } },
  GRAB_CHRIST_AIR: { id: 'GRAB_CHRIST_AIR', name: 'Christ Air', points: 450, flipX: 0, spinY: 0, popForce: 1.0, isGrab: true, grabPose: { armLift: 1.5, legTuck: 0.1, pitch: 0.15, roll: 0, yaw: 0 } },

  BONELESS: { id: 'BONELESS', name: 'Boneless', points: 310, flipX: 0, spinY: 0, popForce: 1.26 },
  NO_COMPLY: { id: 'NO_COMPLY', name: 'No Comply 180', points: 300, flipX: 0, spinY: Math.PI, popForce: 1.14 },
  FASTPLANT: { id: 'FASTPLANT', name: 'Fastplant', points: 320, flipX: 0, spinY: 0, popForce: 1.24 },
  HIPPIE_JUMP: { id: 'HIPPIE_JUMP', name: 'Hippie Jump', points: 240, flipX: 0, spinY: 0, popForce: 1.08 },
  FOOTPLANT: { id: 'FOOTPLANT', name: 'Footplant', points: 360, flipX: 0, spinY: 0, popForce: 1.18 },
  SPECIAL_COFFIN: { id: 'SPECIAL_COFFIN', name: 'Coffin', points: 280, flipX: 0, spinY: 0, popForce: 0 }
};

export const GRIND_CATALOG: GrindPreset[] = [
  { name: '50-50 Grind', points: 180, pitchX: 0, yawY: 0, rollZ: 0 },
  { name: '5-0 Grind', points: 220, pitchX: 0.24, yawY: 0, rollZ: 0 },
  { name: 'Nosegrind', points: 230, pitchX: -0.24, yawY: 0, rollZ: 0 },
  { name: 'BS Boardslide', points: 210, pitchX: 0, yawY: Math.PI / 2, rollZ: 0.08 },
  { name: 'FS Lipslide', points: 240, pitchX: 0, yawY: -Math.PI / 2, rollZ: -0.08 },
  { name: 'FS Tailslide', points: 260, pitchX: 0.15, yawY: Math.PI / 2, rollZ: 0.06 },
  { name: 'BS Noseslide', points: 260, pitchX: -0.15, yawY: -Math.PI / 2, rollZ: -0.06 },
  { name: 'FS Feeble', points: 270, pitchX: 0.18, yawY: 0.35, rollZ: -0.22 },
  { name: 'BS Smith', points: 280, pitchX: 0.18, yawY: -0.35, rollZ: 0.22 },
  { name: 'BS Salad', points: 290, pitchX: 0.22, yawY: -0.28, rollZ: 0.18 }
];
