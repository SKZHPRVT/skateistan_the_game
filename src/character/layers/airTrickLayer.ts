import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Эталонный MotionGraph воздуха (EA T_Ollie / T_Kickflip):
 * 1) Takeoff/Pop (0..0.18): щелчок задней ногой, взмах рук вверх
 * 2) InAir/Flip (0.18..0.68): поджатие коленей + вытяжка флипа передней ногой
 * 3) Catch (isCaught): резкий выстрел ног вниз на болты деки
 */
export function evaluateAirTrickPose(
  snap: SkaterSnapshot,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const sw = snap.isGoofy === snap.isSwitch;
  const sideSign = sw ? -1 : 1;
  const deckYaw = standEuler.y;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
  const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

  const isSomersault = Math.abs(snap.airPitchSpin) > 0.12;
  const isFlipping = Math.abs(snap.flipX) > 0.1 || Math.abs(snap.spinY) > 0.1;
  const flipDir = Math.sign(snap.flipX); // +1 Kickflip, -1 Heelflip

  let airTuck = 0;
  if (snap.airProgress < 0.18) {
    // Фаза 1: Щелчок (Pop) — передняя нога тянет ноуз вверх, задняя выпрямлена в щелчке
    const popT = snap.airProgress / 0.18;
    airTuck = 0.08 + popT * 0.14;
    if (sw) {
      footLWorld.y += 0.16 * (1 - popT * 0.3);
      footRWorld.y -= 0.04 * (1 - popT);
    } else {
      footRWorld.y += 0.16 * (1 - popT * 0.3);
      footLWorld.y -= 0.04 * (1 - popT);
    }
  } else if (!snap.isCaught) {
    // Фаза 2: Полет и крутка — максимальное поджатие коленей + вытяжка флипа
    const flightT = Math.min(1, (snap.airProgress - 0.18) / 0.55);
    airTuck = 0.22 + Math.sin(flightT * Math.PI) * 0.14;
    const flipClearance = isFlipping ? 0.15 : 0.04;
    footLWorld.y += airTuck * 0.54 + flipClearance;
    footRWorld.y += airTuck * 0.54 + flipClearance;

    // Характерная вытяжка передней ноги при Kickflip / Heelflip
    if (flipDir !== 0) {
      const flickExt = Math.sin(Math.min(1, flightT * 1.6) * Math.PI) * 0.11;
      if (sw) {
        footLWorld.x -= flipDir * flickExt;
        footLWorld.z -= 0.06;
      } else {
        footRWorld.x += flipDir * flickExt;
        footRWorld.z -= 0.06;
      }
    }
  } else {
    // Фаза 3: Catch! Ноги жёстко прижимают доску к болтам с легкой амортизацией
    airTuck = Math.max(0.05, 0.13 - snap.catchPulse * 0.07);
  }

  const squat = isSomersault ? 0.42 : Math.min(0.40, 0.11 + airTuck);
  const pelvisYaw = 1.22 * sideSign + deckYaw * 0.78 + snap.upperBodyYaw * 0.38;

  const pelvisPos = new THREE.Vector3(
    snap.steer * 0.06,
    0.81 + deckPos.y - squat * 0.62,
    0
  );

  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.32,
    pelvisYaw,
    -snap.steer * 0.18
  );

  const forwardLean = isSomersault ? 0.68 : (0.18 + squat * 0.76);
  const spineRot = new THREE.Vector3(
    -forwardLean,
    -0.24 * sideSign + snap.upperBodyYaw * 0.70,
    -snap.steer * 0.14
  );

  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    -(pelvisYaw - 0.24 * sideSign) - snap.upperBodyYaw * 0.52,
    0
  );

  const footLYaw = -0.52 * sideSign + deckYaw * 0.25;
  const footRYaw = 0.12 * sideSign + deckYaw * 0.25;

  // Руки: резкий взмах вверх на щелчке, стабилизация на пике и прижатие при Catch
  const popArc = Math.sin(Math.min(1, snap.airProgress / 0.52) * Math.PI);
  const catchDrop = snap.isCaught ? 0.18 : 0;
  const armSpread = 0.58 + popArc * 0.46 - catchDrop;
  const armFwd = 0.24 - popArc * 0.40;
  const armLRot = isSomersault ? new THREE.Vector3(1.18, 0, -0.22) : new THREE.Vector3(armFwd, 0, -armSpread);
  const armRRot = isSomersault ? new THREE.Vector3(1.18, 0, 0.22) : new THREE.Vector3(armFwd * 0.65, 0, armSpread);
  const elbowBend = -0.58 + popArc * 0.24;

  return {
    pelvisPos,
    pelvisRot,
    spineRot,
    headRot,
    footLWorld,
    footRWorld,
    footLYaw,
    footRYaw,
    armLRot,
    elbowLX: elbowBend,
    armRRot,
    elbowRX: elbowBend
  };
}
