import { GrindPreset, TrickDefinition } from '../core/types';

export const TRICK_CATALOG: Record<string, TrickDefinition> = {
  NOLLIE_LASER: { id: 'ID_TRICK_NOLLIE_LASER', name: 'Nollie Laser Flip', points: 420, flipX: -Math.PI * 2, spinY: Math.PI * 2, popForce: 1.04, isNollie: true },
  NOLLIE_TRE: { id: 'ID_TRICK_NOLLIE_TRE', name: 'Nollie 360 Flip', points: 400, flipX: Math.PI * 2, spinY: -Math.PI * 2, popForce: 1.04, isNollie: true },
  NOLLIE_SHUV: { id: 'ID_TRICK_NOLLIE_SHUV', name: 'Nollie Pop Shuvit', points: 170, flipX: 0, spinY: -Math.PI, popForce: 0.98, isNollie: true },
  NOLLIE_FS_SHUV: { id: 'ID_TRICK_NOLLIE_FS_SHUV', name: 'Nollie FS Pop Shuvit', points: 180, flipX: 0, spinY: Math.PI, popForce: 0.98, isNollie: true },
  // --- GROUND GRABS ---
  GROUND_FS_GRAB: {
    id: 'GROUND_FS_GRAB',
    name: 'FS Ground Grab',
    points: 120,
    flipX: 0,
    spinY: 0,
    popForce: 0,
    isGrab: true,
    grabPose: { pitch: 0.05, roll: 0.12, yaw: 0, armLift: 0.65, legTuck: 0.28 }
  },
  GROUND_BS_GRAB: {
    id: 'GROUND_BS_GRAB',
    name: 'BS Ground Grab',
    points: 130,
    flipX: 0,
    spinY: 0,
    popForce: 0,
    isGrab: true,
    grabPose: { pitch: 0.05, roll: -0.12, yaw: 0, armLift: 0.65, legTuck: 0.28 }
  },
  GROUND_DOUBLE_GRAB: {
    id: 'GROUND_DOUBLE_GRAB',
    name: 'Double Ground Grab',
    points: 180,
    flipX: 0,
    spinY: 0,
    popForce: 0,
    isGrab: true,
    grabPose: { pitch: 0.08, roll: 0, yaw: 0, armLift: 0.45, legTuck: 0.34 }
  },

  // --- QUARTERPIPE HANDPLANTS & LIP GRABS (RB) ---
  HANDPLANT: {
    id: 'ID_TRICK_LIP_HANDPLANT',
    name: 'Handplant',
    points: 450,
    flipX: 0,
    spinY: Math.PI,
    popForce: 1.0,
    isHandplant: true,
    grabPose: { pitch: 0.15, roll: 0, yaw: 0, armLift: 1.1, legTuck: 0.32 }
  },
  INVERT: {
    id: 'ID_TRICK_LIP_INVERT',
    name: 'Invert',
    points: 500,
    flipX: 0,
    spinY: Math.PI,
    popForce: 1.0,
    isHandplant: true,
    grabPose: { pitch: 0.28, roll: -0.25, yaw: 0.2, armLift: 1.2, legTuck: 0.42 }
  },
  SAD_PLANT: {
    id: 'ID_TRICK_LIP_SAD_PLANT',
    name: 'Sad Plant',
    points: 550,
    flipX: 0,
    spinY: Math.PI,
    popForce: 1.0,
    isHandplant: true,
    grabPose: { pitch: -0.22, roll: 0.35, yaw: 0.3, armLift: 1.3, legTuck: 0.22 }
  },
  EGGPLANT: {
    id: 'ID_TRICK_LIP_EGGPLANT',
    name: 'Eggplant',
    points: 550,
    flipX: 0,
    spinY: Math.PI,
    popForce: 1.0,
    isHandplant: true,
    grabPose: { pitch: 0.22, roll: 0.35, yaw: -0.3, armLift: 1.3, legTuck: 0.38 }
  },
  MILLER_FLIP: {
    id: 'ID_TRICK_LIP_MILLER_FLIP',
    name: 'Miller Flip',
    points: 650,
    flipX: 0,
    spinY: Math.PI * 2,
    popForce: 1.05,
    isHandplant: true,
    grabPose: { pitch: 0.18, roll: 0.42, yaw: 0.5, armLift: 1.25, legTuck: 0.35 }
  },

  // --- REGULAR OLLIE & SHUVITS ---
  OLLIE: { id: 'ID_TRICK_FLIP_OLLIE', name: 'Ollie', points: 150, flipX: 0, spinY: 0, popForce: 1.0 },
  POP_SHUVIT: { id: 'ID_TRICK_FLIP_POP_SHUVIT', name: 'Pop Shuvit', points: 200, flipX: 0, spinY: -Math.PI, popForce: 1.0 },
  FS_POP_SHUVIT: { id: 'ID_TRICK_FLIP_FS_POP_SHUVIT', name: 'FS Pop Shuvit', points: 200, flipX: 0, spinY: Math.PI, popForce: 1.0 },
  SHUVIT_360: { id: 'ID_TRICK_FLIP_360_POP_SHUVIT', name: '360 Pop Shuvit', points: 300, flipX: 0, spinY: -Math.PI * 2, popForce: 1.04 },
  FS_SHUVIT_360: { id: 'ID_TRICK_FLIP_FS_360_POP_SHUVIT', name: 'FS 360 Pop Shuvit', points: 300, flipX: 0, spinY: Math.PI * 2, popForce: 1.04 },

  // --- REGULAR FLIPS ---
  KICKFLIP: { id: 'ID_TRICK_FLIP_KICKFLIP', name: 'Kickflip', points: 250, flipX: Math.PI * 2, spinY: 0, popForce: 1.02 },
  HEELFLIP: { id: 'ID_TRICK_FLIP_HEELFLIP', name: 'Heelflip', points: 250, flipX: -Math.PI * 2, spinY: 0, popForce: 1.02 },
  DOUBLE_KICKFLIP: { id: 'ID_TRICK_FLIP_DOUBLE_KICKFLIP', name: 'Double Kickflip', points: 400, flipX: Math.PI * 4, spinY: 0, popForce: 1.08 },
  DOUBLE_HEELFLIP: { id: 'ID_TRICK_FLIP_DOUBLE_HEELFLIP', name: 'Double Heelflip', points: 400, flipX: -Math.PI * 4, spinY: 0, popForce: 1.08 },
  VARIAL_KICKFLIP: { id: 'ID_TRICK_FLIP_VARIAL_KICKFLIP', name: 'Varial Kickflip', points: 275, flipX: Math.PI * 2, spinY: -Math.PI, popForce: 1.04 },
  VARIAL_HEELFLIP: { id: 'ID_TRICK_FLIP_VARIAL_HEELFLIP', name: 'Varial Heelflip', points: 275, flipX: -Math.PI * 2, spinY: Math.PI, popForce: 1.04 },
  HARDFLIP: { id: 'ID_TRICK_FLIP_HARDFLIP', name: 'Hardflip', points: 300, flipX: Math.PI * 2, spinY: Math.PI, popForce: 1.06 },
  INWARD_HEEL: { id: 'ID_TRICK_FLIP_INWARD_HEELFLIP', name: 'Inward Heelflip', points: 300, flipX: -Math.PI * 2, spinY: -Math.PI, popForce: 1.06 },
  TRE_FLIP: { id: 'ID_TRICK_FLIP_360_FLIP', name: '360 Flip', points: 400, flipX: Math.PI * 2, spinY: -Math.PI * 2, popForce: 1.08 },
  FLIP_540: { id: 'ID_TRICK_FLIP_540_FLIP', name: '540 Flip', points: 550, flipX: Math.PI * 2, spinY: -Math.PI * 3, popForce: 1.12 },
  LASER_FLIP: { id: 'ID_TRICK_FLIP_LASER_FLIP', name: 'Laser Flip', points: 400, flipX: -Math.PI * 2, spinY: Math.PI * 2, popForce: 1.08 },
  HARDFLIP_360: { id: 'ID_TRICK_FLIP_360_HARDFLIP', name: '360 Hardflip', points: 450, flipX: Math.PI * 2, spinY: Math.PI * 2, popForce: 1.1 },
  INWARD_HEEL_360: { id: 'ID_TRICK_FLIP_360_INWARD_HEELFLIP', name: '360 Inward Heelflip', points: 450, flipX: -Math.PI * 2, spinY: -Math.PI * 2, popForce: 1.1 },

  // --- NOLLIE OLLIE & SHUVITS ---
  NOLLIE: { id: 'ID_TRICK_FLIP_NOLLIE', name: 'Nollie', points: 150, flipX: 0, spinY: 0, popForce: 0.96, isNollie: true },
  NOLLIE_POP_SHUVIT: { id: 'ID_TRICK_FLIP_NOLLIE_POP_SHUVIT', name: 'Nollie Pop Shuvit', points: 200, flipX: 0, spinY: Math.PI, popForce: 0.98, isNollie: true },
  NOLLIE_FS_POP_SHUVIT: { id: 'ID_TRICK_FLIP_NOLLIE_FS_POP_SHUVIT', name: 'Nollie FS Pop Shuvit', points: 200, flipX: 0, spinY: -Math.PI, popForce: 0.98, isNollie: true },
  NOLLIE_360_SHUVIT: { id: 'ID_TRICK_FLIP_NOLLIE_360_POP_SHUVIT', name: 'Nollie 360 Pop Shuvit', points: 300, flipX: 0, spinY: Math.PI * 2, popForce: 1.0, isNollie: true },
  NOLLIE_FS_360_SHUVIT: { id: 'ID_TRICK_FLIP_NOLLIE_FS_360_POP_SHUVIT', name: 'Nollie FS 360 Pop Shuvit', points: 300, flipX: 0, spinY: -Math.PI * 2, popForce: 1.0, isNollie: true },

  // --- NOLLIE FLIPS ---
  NOLLIE_KICKFLIP: { id: 'ID_TRICK_FLIP_NOLLIE_KICKFLIP', name: 'Nollie Kickflip', points: 250, flipX: Math.PI * 2, spinY: 0, popForce: 1.0, isNollie: true },
  NOLLIE_HEELFLIP: { id: 'ID_TRICK_FLIP_NOLLIE_HEELFLIP', name: 'Nollie Heelflip', points: 250, flipX: -Math.PI * 2, spinY: 0, popForce: 1.0, isNollie: true },
  NOLLIE_DOUBLE_KICKFLIP: { id: 'ID_TRICK_FLIP_NOLLIE_DOUBLE_KICKFLIP', name: 'Nollie Double Kickflip', points: 400, flipX: Math.PI * 4, spinY: 0, popForce: 1.04, isNollie: true },
  NOLLIE_DOUBLE_HEELFLIP: { id: 'ID_TRICK_FLIP_NOLLIE_DOUBLE_HEELFLIP', name: 'Nollie Double Heelflip', points: 400, flipX: -Math.PI * 4, spinY: 0, popForce: 1.04, isNollie: true },
  NOLLIE_VARIAL_KICKFLIP: { id: 'ID_TRICK_FLIP_NOLLIE_VARIAL_KICKFLIP', name: 'Nollie Varial Kickflip', points: 275, flipX: Math.PI * 2, spinY: Math.PI, popForce: 1.02, isNollie: true },
  NOLLIE_VARIAL_HEELFLIP: { id: 'ID_TRICK_FLIP_NOLLIE_VARIAL_HEELFLIP', name: 'Nollie Varial Heelflip', points: 275, flipX: -Math.PI * 2, spinY: -Math.PI, popForce: 1.02, isNollie: true },
  NOLLIE_HARDFLIP: { id: 'ID_TRICK_FLIP_NOLLIE_HARDFLIP', name: 'Nollie Hardflip', points: 300, flipX: Math.PI * 2, spinY: -Math.PI, popForce: 1.04, isNollie: true },
  NOLLIE_INWARD_HEEL: { id: 'ID_TRICK_FLIP_NOLLIE_INWARD_HEELFLIP', name: 'Nollie Inward Heelflip', points: 300, flipX: -Math.PI * 2, spinY: Math.PI, popForce: 1.04, isNollie: true },
  NOLLIE_360_FLIP: { id: 'ID_TRICK_FLIP_NOLLIE_360_FLIP', name: 'Nollie 360 Flip', points: 400, flipX: Math.PI * 2, spinY: Math.PI * 2, popForce: 1.06, isNollie: true },
  NOLLIE_LASER_FLIP: { id: 'ID_TRICK_FLIP_NOLLIE_LASER_FLIP', name: 'Nollie Laser Flip', points: 400, flipX: -Math.PI * 2, spinY: -Math.PI * 2, popForce: 1.06, isNollie: true },

  // --- LATE FLIPS & UNDERFLIPS ---
  LATE_KICKFLIP: { id: 'ID_TRICK_FLIP_LATE_KICKFLIP', name: 'Kickflip', points: 260, flipX: Math.PI * 2, spinY: 0, popForce: 1.0 },
  LATE_HEELFLIP: { id: 'ID_TRICK_FLIP_LATE_HEELFLIP', name: 'Heelflip', points: 260, flipX: -Math.PI * 2, spinY: 0, popForce: 1.0 },
  LATE_SHUVIT: { id: 'ID_TRICK_FLIP_LATE_SHUVIT', name: 'Shuvit', points: 220, flipX: 0, spinY: -Math.PI, popForce: 1.0 },
  LATE_FS_SHUVIT: { id: 'ID_TRICK_FLIP_LATE_FS_SHUVIT', name: 'FS Shuvit', points: 220, flipX: 0, spinY: Math.PI, popForce: 1.0 },
  LATE_BACKFOOT_KICKFLIP: { id: 'LATE_BACKFOOT_KICKFLIP', name: 'Backfoot Kickflip', points: 340, flipX: Math.PI * 2, spinY: 0, popForce: 1.0 },
  LATE_BACKFOOT_HEELFLIP: { id: 'LATE_BACKFOOT_HEELFLIP', name: 'Backfoot Heelflip', points: 340, flipX: -Math.PI * 2, spinY: 0, popForce: 1.0 },
  UNDERFLIP_KICK: { id: 'ID_TRICK_UNDERFLIP_KICK', name: 'Kickflip Underflip', points: 420, flipX: -Math.PI * 2, spinY: 0, popForce: 1.0 },
  UNDERFLIP_HEEL: { id: 'ID_TRICK_UNDERFLIP_HEEL', name: 'Heelflip Underflip', points: 420, flipX: Math.PI * 2, spinY: 0, popForce: 1.0 },

  // --- FOOTPLANTS & NO COMPLY ---
  BONELESS: { id: 'BONELESS', name: 'Boneless', points: 275, flipX: 0, spinY: 0, popForce: 1.24 },
  NO_COMPLY: { id: 'NO_COMPLY', name: 'No Comply', points: 250, flipX: 0, spinY: Math.PI, popForce: 1.15 },
  FASTPLANT: { id: 'FASTPLANT', name: 'Fastplant', points: 275, flipX: 0, spinY: 0, popForce: 1.20 },
  FOOTPLANT: { id: 'FOOTPLANT', name: 'Footplant', points: 300, flipX: 0, spinY: 0, popForce: 1.22 },
  HIPPIE_JUMP: { id: 'HIPPIE_JUMP', name: 'Hippie Jump', points: 200, flipX: 0, spinY: 0, popForce: 1.12 },
  ONE_FOOT_OLLIE: { id: 'T_1FtAirOllie', name: 'One-Foot Ollie', points: 290, flipX: 0, spinY: 0, popForce: 1.16 },

  // --- AIR GRABS (FULL SKATE 1/3 SET) ---
  GRAB_INDY: {
    id: 'ID_TRICK_GRAB_BS_GRAB',
    name: 'Indy Grab',
    points: 250,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.75, legTuck: 0.25, pitch: 0.14, roll: -0.22, yaw: 0 }
  },
  GRAB_MELON: {
    id: 'ID_TRICK_GRAB_FS_GRAB',
    name: 'Melon Grab',
    points: 250,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.78, legTuck: 0.26, pitch: -0.14, roll: 0.25, yaw: 0.12 }
  },
  GRAB_MUTE: {
    id: 'ID_TRICK_GRAB_MUTE_GRAB',
    name: 'Mute Grab',
    points: 275,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.82, legTuck: 0.28, pitch: 0.12, roll: 0.18, yaw: -0.22 }
  },
  GRAB_METHOD: {
    id: 'ID_TRICK_GRAB_METHOD',
    name: 'Method Air',
    points: 350,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 1.05, legTuck: 0.34, pitch: -0.36, roll: 0.48, yaw: 0.35 }
  },
  GRAB_JAPAN: {
    id: 'ID_TRICK_GRAB_JAPAN',
    name: 'Japan Air',
    points: 350,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 1.0, legTuck: 0.35, pitch: -0.28, roll: 0.52, yaw: -0.32 }
  },
  GRAB_NOSEGRAB: {
    id: 'ID_TRICK_GRAB_NOSE_GRAB',
    name: 'Nosegrab',
    points: 250,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.72, legTuck: 0.25, pitch: 0.36, roll: 0, yaw: 0 }
  },
  GRAB_TAILGRAB: {
    id: 'ID_TRICK_GRAB_TAIL_GRAB',
    name: 'Tailgrab',
    points: 250,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.72, legTuck: 0.25, pitch: -0.38, roll: 0, yaw: 0 }
  },
  GRAB_STALEFISH: {
    id: 'ID_TRICK_GRAB_STALE_GRAB',
    name: 'Stalefish',
    points: 300,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.88, legTuck: 0.28, pitch: -0.18, roll: -0.34, yaw: -0.25 }
  },
  GRAB_NOSEBONE: {
    id: 'ID_TRICK_GRAB_NOSEBONE',
    name: 'Nosebone',
    points: 325,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.85, legTuck: 0.30, pitch: 0.45, roll: 0.15, yaw: 0.1 }
  },
  GRAB_TAILBONE: {
    id: 'ID_TRICK_GRAB_TAILBONE',
    name: 'Tailbone',
    points: 325,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.85, legTuck: 0.30, pitch: -0.45, roll: -0.15, yaw: -0.1 }
  },
  GRAB_TUCK_KNEE: {
    id: 'ID_TRICK_GRAB_TUCK_KNEE',
    name: 'Tuck Knee',
    points: 300,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.8, legTuck: 0.38, pitch: 0.22, roll: 0.25, yaw: 0.15 }
  },
  GRAB_STIFFY: {
    id: 'ID_TRICK_GRAB_STIFFY',
    name: 'Stiffy',
    points: 350,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.9, legTuck: 0.12, pitch: -0.25, roll: -0.35, yaw: 0.25 }
  },
  GRAB_SEATBELT: {
    id: 'ID_TRICK_GRAB_SEATBELT',
    name: 'Seatbelt Grab',
    points: 360,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.92, legTuck: 0.30, pitch: 0.28, roll: -0.36, yaw: -0.42 }
  },
  GRAB_CRAIL: {
    id: 'ID_TRICK_GRAB_CRAIL',
    name: 'Crail Grab',
    points: 340,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.88, legTuck: 0.28, pitch: 0.34, roll: 0.26, yaw: 0.28 }
  },
  GRAB_CROSS_BONE: {
    id: 'GRAB_CROSS_BONE',
    name: 'Cross Bone',
    points: 360,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { pitch: -0.22, roll: 0.32, yaw: 0.48, armLift: 0.90, legTuck: 0.30 }
  },
  GRAB_BENIHANA: {
    id: 'GRAB_BENIHANA',
    name: 'Benihana',
    points: 400,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 1.15, legTuck: 0.32, pitch: -0.38, roll: -0.42, yaw: -0.38 }
  },
  GRAB_AIRWALK: {
    id: 'GRAB_AIRWALK',
    name: 'Airwalk',
    points: 440,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 1.10, legTuck: 0.20, pitch: -0.30, roll: 0.24, yaw: 0.30 }
  },
  GRAB_ONE_FOOT_AIR: {
    id: 'T_1FtAir',
    name: 'One-Foot Air',
    points: 340,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { pitch: -0.10, roll: 0.14, yaw: 0.12, armLift: 0.85, legTuck: 0.28 }
  },
  GRAB_CANNONBALL: {
    id: 'T_BoardDoubleGrabs',
    name: 'Cannonball',
    points: 380,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { pitch: 0.22, roll: 0, yaw: 0, armLift: 0.65, legTuck: 0.42 }
  },
  GRAB_NO_FOOT_AIR: {
    id: 'GRAB_NO_FOOT_AIR',
    name: 'No-Foot Air',
    points: 420,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { pitch: -0.18, roll: 0.12, yaw: 0.15, armLift: 0.85, legTuck: 0.36 }
  },
  GRAB_ROCKET: {
    id: 'ID_TRICK_GRAB_ROCKET_AIR',
    name: 'Rocket Air',
    points: 425,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 0.85, legTuck: 0.36, pitch: 0.58, roll: 0, yaw: 0 }
  },
  GRAB_ROCKET_AIR: {
    id: 'ID_TRICK_GRAB_ROCKET_AIR',
    name: 'Rocket Air',
    points: 420,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { pitch: -0.62, roll: 0, yaw: 0, armLift: 0.95, legTuck: 0.36 }
  },
  SPECIAL_SUPERMAN: {
    id: 'ID_TRICK_GRAB_SUPERMAN',
    name: 'Superman',
    points: 520,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { pitch: -0.45, roll: 0, yaw: 0, armLift: 1.0, legTuck: 0.05 }
  },
  GRAB_CHRIST_AIR: {
    id: 'ID_TRICK_GRAB_CHRIST_AIR',
    name: 'Christ Air',
    points: 500,
    flipX: 0,
    spinY: 0,
    popForce: 1.0,
    isGrab: true,
    grabPose: { armLift: 1.5, legTuck: 0.1, pitch: 0.15, roll: 0, yaw: 0 }
  },
  SPECIAL_COFFIN: {
    id: 'ID_TRICK_GRAB_COFFIN',
    name: 'Coffin',
    points: 400,
    flipX: 0,
    spinY: 0,
    popForce: 1.0
  }
};

export const GRIND_CATALOG: Record<string, GrindPreset> = {
  GRIND_FS_50_50: { name: 'FS 50-50', points: 200, pitchX: 0, yawY: 0, rollZ: 0 },
  GRIND_BS_50_50: { name: 'BS 50-50', points: 200, pitchX: 0, yawY: 0, rollZ: 0 },
  GRIND_FS_5_0: { name: 'FS 5-0', points: 250, pitchX: 0.24, yawY: 0, rollZ: 0 },
  GRIND_BS_5_0: { name: 'BS 5-0', points: 250, pitchX: 0.24, yawY: 0, rollZ: 0 },
  GRIND_FS_NOSE: { name: 'FS Nosegrind', points: 250, pitchX: -0.24, yawY: 0, rollZ: 0 },
  GRIND_BS_NOSE: { name: 'BS Nosegrind', points: 250, pitchX: -0.24, yawY: 0, rollZ: 0 },
  GRIND_FS_CROOKED: { name: 'FS Crooked', points: 320, pitchX: -0.22, yawY: 0.36, rollZ: 0.16 },
  GRIND_BS_CROOKED: { name: 'BS Crooked', points: 320, pitchX: -0.22, yawY: -0.36, rollZ: -0.16 },
  GRIND_FS_OVER_CROOKED: { name: 'FS Overcrook', points: 350, pitchX: -0.22, yawY: -0.38, rollZ: -0.18 },
  GRIND_BS_OVER_CROOKED: { name: 'BS Overcrook', points: 350, pitchX: -0.22, yawY: 0.38, rollZ: 0.18 },
  GRIND_FS_FEEBLE: { name: 'FS Feeble', points: 300, pitchX: 0.18, yawY: 0.35, rollZ: 0.20 },
  GRIND_BS_FEEBLE: { name: 'BS Feeble', points: 300, pitchX: 0.18, yawY: -0.35, rollZ: -0.20 },
  GRIND_FS_SMITH: { name: 'FS Smith', points: 300, pitchX: 0.18, yawY: -0.35, rollZ: -0.20 },
  GRIND_BS_SMITH: { name: 'BS Smith', points: 300, pitchX: 0.18, yawY: 0.35, rollZ: 0.20 },
  GRIND_FS_SALAD: { name: 'FS Salad', points: 320, pitchX: 0.20, yawY: 0.28, rollZ: 0.14 },
  GRIND_BS_SALAD: { name: 'BS Salad', points: 320, pitchX: 0.20, yawY: -0.28, rollZ: -0.14 },
  GRIND_FS_WILLY: { name: 'FS Willy', points: 310, pitchX: -0.18, yawY: 0.32, rollZ: 0.18 },
  GRIND_BS_WILLY: { name: 'BS Willy', points: 310, pitchX: -0.18, yawY: -0.32, rollZ: -0.18 },
  GRIND_FS_OVER_WILLY: { name: 'FS Overwilly', points: 340, pitchX: -0.18, yawY: -0.34, rollZ: 0.20 },
  GRIND_BS_OVER_WILLY: { name: 'BS Overwilly', points: 340, pitchX: -0.18, yawY: 0.34, rollZ: 0.20 },
  GRIND_FS_BOARD_SLIDE: { name: 'FS Boardslide', points: 220, pitchX: 0, yawY: Math.PI / 2, rollZ: 0 },
  GRIND_BS_BOARD_SLIDE: { name: 'BS Boardslide', points: 220, pitchX: 0, yawY: -Math.PI / 2, rollZ: 0 },
  GRIND_FS_LIP_SLIDE: { name: 'FS Lipslide', points: 260, pitchX: 0, yawY: -Math.PI / 2, rollZ: 0.08 },
  GRIND_BS_LIP_SLIDE: { name: 'BS Lipslide', points: 260, pitchX: 0, yawY: Math.PI / 2, rollZ: -0.08 },
  GRIND_FS_TAIL_SLIDE: { name: 'FS Tailslide', points: 280, pitchX: 0.14, yawY: Math.PI / 2, rollZ: 0.08 },
  GRIND_BS_TAIL_SLIDE: { name: 'BS Tailslide', points: 280, pitchX: 0.14, yawY: -Math.PI / 2, rollZ: -0.08 },
  GRIND_FS_NOSE_SLIDE: { name: 'FS Noseslide', points: 280, pitchX: -0.14, yawY: -Math.PI / 2, rollZ: -0.08 },
  GRIND_BS_NOSE_SLIDE: { name: 'BS Noseslide', points: 280, pitchX: -0.14, yawY: Math.PI / 2, rollZ: 0.08 },
  GRIND_FS_BLUNT_SLIDE: { name: 'FS Bluntslide', points: 380, pitchX: 0.42, yawY: Math.PI / 2, rollZ: 0.14 },
  GRIND_BS_BLUNT_SLIDE: { name: 'BS Bluntslide', points: 380, pitchX: 0.42, yawY: -Math.PI / 2, rollZ: -0.14 },
  GRIND_FS_NOSE_BLUNT: { name: 'FS Noseblunt', points: 400, pitchX: -0.42, yawY: -Math.PI / 2, rollZ: -0.14 },
  GRIND_BS_NOSE_BLUNT: { name: 'BS Noseblunt', points: 400, pitchX: -0.42, yawY: Math.PI / 2, rollZ: 0.14 },
  GRIND_BS_DARKSLIDE: { name: 'BS Darkslide', points: 420, pitchX: 0, yawY: Math.PI / 2, rollZ: Math.PI }
};
