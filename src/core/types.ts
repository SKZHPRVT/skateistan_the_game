import * as THREE from 'three';

export type ManualType = 'NONE' | 'MANUAL' | 'NOSE_MANUAL';
export type GrabSide = 'NONE' | 'LT' | 'RT' | 'BOTH' | 'RB';

export type SkaterActionState =
  | 'IDLE'
  | 'PUSHING'
  | 'CRUISING'
  | 'CROUCH_ANTICIPATION'
  | 'AIR_ASCENT'
  | 'AIR_APEX'
  | 'AIR_CAUGHT'
  | 'GRINDING'
  | 'HANDPLANT'
  | 'MANUALING'
  | 'POWERSLIDE'
  | 'WALLRIDE'
  | 'COFFIN'
  | 'BAIL';

export interface RailSegment {
  x: number;
  xStart?: number;
  xEnd?: number;
  yStart: number;
  yEnd: number;
  zStart: number;
  zEnd: number;
}

export interface GrabPoseSpec {
  armLift: number;
  legTuck: number;
  pitch: number;
  roll: number;
  yaw: number;
}

export interface TrickDefinition {
  id: string;
  name: string;
  points: number;
  flipX: number;
  spinY: number;
  popForce: number;
  isNollie?: boolean;
  isGrab?: boolean;
  isHandplant?: boolean;
  grabPose?: GrabPoseSpec;
}

export interface GrindPreset {
  name: string;
  points: number;
  pitchX: number;
  yawY: number;
  rollZ: number;
}

export interface FrameInput {
  throttle: number;
  steer: number;
  crouch: number;
  crouchBias: number;
  pushHeld: boolean;
  manual: ManualType;
  coffin: boolean;
  ltPressed: boolean;
  rtPressed: boolean;
  rbPressed: boolean;
}

export interface SkaterSnapshot {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  speed: number;
  steer: number;
  crouch: number;
  crouchBias: number;
  pushHeld: boolean;
  landingCompress: number;
  catchPulse: number;
  state: SkaterActionState;
  isGrounded: boolean;
  isPushing: boolean;
  pushPhase: number;
  isGoofy: boolean;
  isSwitch: boolean;
  upperBodyYaw: number;
  boardRoll: number;
  boardPitch: number;
  popSnapPitch: number;
  flipX: number;
  spinY: number;
  boardYawOffset: number;
  airProgress: number;
  isCaught: boolean;
  activeGrab: TrickDefinition | null;
  isGrabTweaked: boolean;
  grabSide: GrabSide;
  activeGrind: GrindPreset;
  grindBalance: number;
  manualBalance: number;
  isVertAir: boolean;
  isPowersliding: boolean;
  isWallriding: boolean;
  isOffBoard: boolean;
  walkPhase: number;
  airPitchSpin: number;
  handplantProgress: number;
  handplantName: string;
}
