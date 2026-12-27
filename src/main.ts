import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { initTelegram, hapticImpact, hapticNotify } from './telegram';
import { FlickController, ManualType } from './flick';
import { createDefaultDeckTexture, applyPhotoToDeck } from './deckCustom';
import { SK8_PHYSICS_TUNING, TrickDefinition } from './physicsConfig';
import { CrashLabSystem } from './crashLab';
import { scanSpotFromPhoto } from './spotScanner';
import { buildCityEnvironment, RailSegment } from './citySpot';

async function bootstrap() {
  initTelegram();
  await RAPIER.init();

  const app = document.getElementById('app')!;
  app.innerHTML = `
    <style>
      * { box-sizing: border-box; user-select: none; -webkit-user-select: none; margin: 0; padding: 0; }
      body, html { width: 100%; height: 100%; overflow: hidden; background: #0f172a; font-family: system-ui, -apple-system, sans-serif; }
      #canvas-wrap { position: fixed; inset: 0; }
      #hud {
        position: fixed;
        top: calc(10px + var(--tg-content-safe-area-inset-top, 0px));
        left: calc(14px + var(--tg-safe-area-inset-left, 0px));
        right: calc(14px + var(--tg-safe-area-inset-right, 0px));
        display: flex; justify-content: space-between; align-items: flex-start;
        pointer-events: none; z-index: 10;
      }
      .pill { background: rgba(15, 23, 42, 0.78); backdrop-filter: blur(10px); color: #fff; padding: 7px 13px; border-radius: 12px; font-weight: 800; font-size: 13px; border: 1px solid rgba(255,255,255,0.12); }
      #combo-line { font-size: 11px; color: #fde047; margin-top: 2px; min-height: 14px; }
      #state-val { font-size: 10px; color: #38bdf8; margin-top: 1px; letter-spacing: 0.5px; }
      #trick-banner { position: fixed; top: 22%; left: 50%; transform: translateX(-50%); font-size: 26px; font-weight: 900; color: #fff; text-shadow: 0 3px 14px rgba(0,0,0,0.75); letter-spacing: 0.5px; pointer-events: none; opacity: 0; transition: opacity 0.16s, transform 0.16s; z-index: 15; text-align: center; }
      #trick-banner.show { opacity: 1; transform: translateX(-50%) scale(1.06); }
      .actions { display: flex; gap: 6px; pointer-events: auto; }
      button.btn { border: none; border-radius: 10px; padding: 8px 11px; font-weight: 800; font-size: 11px; cursor: pointer; color: #fff; box-shadow: 0 4px 12px rgba(0,0,0,0.28); }
      #btn-spot { background: #8b5cf6; }
      #btn-deck { background: #10b981; }
      #btn-bail { background: #ef4444; }
      #btn-reset { background: #3b82f6; }
      #steer-zone { position: fixed; left: 0; bottom: 0; width: 45%; height: 68%; z-index: 5; touch-action: none; }
      #flick-zone { position: fixed; right: 0; bottom: 0; width: 50%; height: 72%; z-index: 5; touch-action: none; display: flex; align-items: flex-end; justify-content: flex-end; padding: 0 36px 24px 0; }
      #deck-pad { position: relative; width: 64px; height: 144px; border: 2px solid rgba(255,255,255,0.55); border-radius: 32px; background: rgba(15,23,42,0.28); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; pointer-events: none; }
      #stick-dot { position: absolute; width: 22px; height: 22px; border-radius: 50%; background: #fde047; box-shadow: 0 0 12px rgba(253,224,71,0.95); opacity: 0.5; transition: opacity 0.1s; }
      #steer-hint { position: fixed; left: 22px; bottom: 18px; color: rgba(255,255,255,0.8); font-size: 11px; font-weight: 800; pointer-events: none; text-shadow: 0 1px 4px rgba(0,0,0,0.7); }
      #rotate-overlay {
        display: none; position: fixed; inset: 0; z-index: 999;
        background: rgba(15, 23, 42, 0.94); color: #fff;
        flex-direction: column; align-items: center; justify-content: center;
        text-align: center; padding: 24px; gap: 14px;
      }
      @media (orientation: portrait) and (max-width: 768px) {
        #rotate-overlay { display: flex; }
      }
    </style>
    <div id="rotate-overlay">
      <div style="font-size:44px;">📱↻</div>
      <div style="font-size:18px; font-weight:900;">ПОВЕРНИ ТЕЛЕФОН ГОРИЗОНТАЛЬНО</div>
      <div style="font-size:13px; color:#94a3b8; max-width:260px;">Левый палец — руль и разгон, правый палец — свайпы трюков Flick-it</div>
      <button class="btn" id="btn-skip-rotate" style="background:#334155; margin-top:8px;">Играть вертикально</button>
    </div>
    <div id="canvas-wrap"></div>
    <div id="hud">
      <div class="pill">
        <div>SCORE: <span id="score-val">0</span></div>
        <div id="combo-line"></div>
        <div id="state-val">CRUISING</div>
      </div>
      <div class="actions">
        <button class="btn" id="btn-spot">СПОТ</button>
        <button class="btn" id="btn-deck">ДЕКА</button>
        <button class="btn" id="btn-bail">BAIL</button>
        <button class="btn" id="btn-reset">R</button>
      </div>
    </div>
    <div id="trick-banner">KICKFLIP</div>
    <div id="steer-zone"></div>
    <div id="steer-hint">⬅ КАРВ / 180-360<br>ТАП = PUSH</div>
    <div id="flick-zone"><div id="deck-pad"><div id="stick-dot"></div></div></div>
    <input type="file" id="deck-input" accept="image/*" style="display:none" />
    <input type="file" id="spot-input" accept="image/*" style="display:none" />
  `;

  document.getElementById('btn-skip-rotate')!.addEventListener('click', () => {
    document.getElementById('rotate-overlay')!.style.setProperty('display', 'none', 'important');
  });

  const scoreEl = document.getElementById('score-val')!;
  const comboEl = document.getElementById('combo-line')!;
  const stateEl = document.getElementById('state-val')!;
  const bannerEl = document.getElementById('trick-banner')!;
  let totalScore = 0;
  let linePoints = 0;
  let lineMultiplier = 1;
  let lineNames: string[] = [];
  let bannerTimer: number | undefined;

  function showBanner(text: string, color = '#ffffff') {
    bannerEl.textContent = text;
    bannerEl.style.color = color;
    bannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => bannerEl.classList.remove('show'), 1100);
  }

  function addLineTrick(name: string, pts: number) {
    linePoints += pts;
    if (lineNames[lineNames.length - 1] !== name) {
      lineNames.push(name);
      lineMultiplier = Math.min(5, lineNames.length);
    }
    comboEl.textContent = `${linePoints} × ${lineMultiplier} (${lineNames.slice(-2).join(' → ')})`;
  }

  function bankLine() {
    if (linePoints > 0) {
      const gained = linePoints * lineMultiplier;
      totalScore += gained;
      scoreEl.textContent = String(totalScore);
      showBanner(`+${gained} PTS!`, '#4ade80');
      hapticNotify('success');
    }
    linePoints = 0;
    lineMultiplier = 1;
    lineNames = [];
    comboEl.textContent = '';
  }

  function failLine() {
    if (linePoints > 0) {
      showBanner(`BAIL! -${linePoints * lineMultiplier}`, '#f87171');
    }
    linePoints = 0;
    lineMultiplier = 1;
    lineNames = [];
    comboEl.textContent = '';
  }

  // --- Сцена и Городское освещение ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7dd3fc);
  scene.fog = new THREE.FogExp2(0x7dd3fc, 0.009);

  const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 220);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('canvas-wrap')!.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, 0.95));

  const sun = new THREE.DirectionalLight(0xfff7ed, 1.55);
  sun.position.set(28, 52, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const d = 48;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  const world = new RAPIER.World({ x: 0, y: SK8_PHYSICS_TUNING.gravity, z: 0 });
  const crashSystem = new CrashLabSystem();

  // Строим город и получаем все грайнд-рейлы (ровные и наклонные)
  const rails: RailSegment[] = buildCityEnvironment(world, scene);

  // --- Скейтборд и Скейтер ---
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);
  const visualPivot = new THREE.Group();
  boardGroup.add(visualPivot);

  const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 });
  const graphicMat = new THREE.MeshStandardMaterial({ map: createDefaultDeckTexture(), roughness: 0.4 });
  const woodEdgeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });

  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.018, 0.82),
    [woodEdgeMat, woodEdgeMat, gripMat, graphicMat, woodEdgeMat, woodEdgeMat]
  );
  deckMesh.castShadow = true;
  visualPivot.add(deckMesh);

  const truckMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  [-0.24, 0.24].forEach((zOff) => {
    const truck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), truckMat);
    truck.position.set(0, -0.024, zOff);
    visualPivot.add(truck);
    [-0.11, 0.11].forEach((xOff) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.032, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(xOff, -0.038, zOff);
      visualPivot.add(wheel);
    });
  });

  // Стилизованный скейтер в кепке и худи
  const skaterGroup = new THREE.Group();
  boardGroup.add(skaterGroup);
  const hoodieMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.44, 6, 12), hoodieMat);
  torso.position.set(0, 1.04, 0);
  torso.castShadow = true;
  skaterGroup.add(torso);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.38, 4, 8), hoodieMat);
  armL.position.set(-0.22, 1.02, 0.04);
  armL.rotation.z = 0.28;
  skaterGroup.add(armL);

  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.38, 4, 8), hoodieMat);
  armR.position.set(0.22, 1.02, -0.04);
  armR.rotation.z = -0.28;
  skaterGroup.add(armR);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), skinMat);
  head.position.set(0, 1.5, 0);
  head.castShadow = true;
  skaterGroup.add(head);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 12), capMat);
  cap.position.set(0, 1.56, 0);
  skaterGroup.add(cap);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.46, 4, 8), jeansMat);
  legL.position.set(0, 0.42, 0.16);
  legL.castShadow = true;
  skaterGroup.add(legL);

  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.46, 4, 8), jeansMat);
  legR.position.set(0, 0.42, -0.16);
  legR.castShadow = true;
  skaterGroup.add(legR);

  // Сканер спота и деки по фото
  const spotInput = document.getElementById('spot-input') as HTMLInputElement;
  document.getElementById('btn-spot')!.addEventListener('click', () => spotInput.click());
  spotInput.addEventListener('change', () => {
    const file = spotInput.files?.[0];
    if (!file) return;
    const p = boardBody.translation();
    scanSpotFromPhoto(file, world, scene, p, (spot) => {
      rails.push({
        x: spot.railLine.x,
        yStart: spot.railLine.y,
        yEnd: spot.railLine.y,
        zStart: spot.railLine.zMin,
        zEnd: spot.railLine.zMax
      });
      hapticNotify('success');
      showBanner('СПОТ ОТСКАНИРОВАН!', '#a78bfa');
    });
  });

  const deckInput = document.getElementById('deck-input') as HTMLInputElement;
  document.getElementById('btn-deck')!.addEventListener('click', () => deckInput.click());
  deckInput.addEventListener('change', () => {
    const file = deckInput.files?.[0];
    if (!file) return;
    applyPhotoToDeck(file, (newTex) => {
      graphicMat.map = newTex;
      graphicMat.needsUpdate = true;
      hapticNotify('success');
      showBanner('НОВАЯ ДЕКА В КОЛЛЕКЦИИ!', '#34d399');
    });
  });

  const boardBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, 0.25, 14)
      .setLinearDamping(SK8_PHYSICS_TUNING.rollingFriction)
      .lockRotations()
  );
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.14, 0.06, 0.42).setFriction(0.05), boardBody);

  let yaw = 0;
  let bodyAirSpin = 0;
  let isGrounded = false;
  let activeRail: RailSegment | null = null;
  let isDarkslide = false;
  let isDarkCatch = false;
  let manualState: ManualType = 'NONE';
  let pendingTrick: TrickDefinition | null = null;
  let flipAngleX = 0;
  let spinAngleY = 0;
  let targetFlipX = 0;
  let targetSpinY = 0;
  let grindTick = 0;

  function triggerBail() {
    if (crashSystem.active) return;
    activeRail = null;
    manualState = 'NONE';
    skaterGroup.visible = false;
    stateEl.textContent = 'CRASH LAB!';
    failLine();

    const pos = boardBody.translation();
    const vel = boardBody.linvel();
    crashSystem.startBail(world, scene, pos, vel);
  }

  function resetSkater() {
    crashSystem.clear(world, scene);
    skaterGroup.visible = true;
    activeRail = null;
    isDarkslide = false;
    isDarkCatch = false;
    manualState = 'NONE';
    pendingTrick = null;
    flipAngleX = 0;
    spinAngleY = 0;
    targetFlipX = 0;
    targetSpinY = 0;
    yaw = 0;
    bodyAirSpin = 0;
    linePoints = 0;
    lineMultiplier = 1;
    lineNames = [];
    comboEl.textContent = '';

    boardBody.setTranslation({ x: 0, y: 0.3, z: 14 }, true);
    boardBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    stateEl.textContent = 'CRUISING';
  }

  document.getElementById('btn-bail')!.addEventListener('click', triggerBail);
  document.getElementById('btn-reset')!.addEventListener('click', resetSkater);

  // --- Левая зона: Карвинг + Вращение 180/360 в воздухе + Push ---
  let steerInput = 0;
  let steerStartX = 0;
  let steerTouchTime = 0;
  const steerZone = document.getElementById('steer-zone')!;

  function pushBoard() {
    if (crashSystem.active) return;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const cur = boardBody.linvel();
    const speed = Math.hypot(cur.x, cur.z);
    if (speed < SK8_PHYSICS_TUNING.maxSpeed) {
      boardBody.setLinvel({
        x: cur.x + forward.x * SK8_PHYSICS_TUNING.pushImpulse,
        y: cur.y,
        z: cur.z + forward.z * SK8_PHYSICS_TUNING.pushImpulse
      }, true);
      hapticImpact('light');
      showBanner('PUSH', '#93c5fd');
    }
  }

  steerZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    steerStartX = e.touches[0].clientX;
    steerTouchTime = performance.now();
  }, { passive: false });

  steerZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const dx = e.touches[0].clientX - steerStartX;
    steerInput = Math.max(-1, Math.min(1, dx / 52));
  }, { passive: false });

  steerZone.addEventListener('touchend', () => {
    if (performance.now() - steerTouchTime < 185 && Math.abs(steerInput) < 0.25) {
      pushBoard();
    }
    steerInput = 0;
  });

  const keys: Record<string, boolean> = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') pushBoard();
    if (e.code === 'KeyB') triggerBail();
    if (e.code === 'KeyR') resetSkater();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // --- Flick-it контроллер ---
  new FlickController(
    document.getElementById('flick-zone')!,
    document.getElementById('stick-dot')!,
    {
      isAirborne: () => !isGrounded && !activeRail,
      onManualChange: (m) => {
        if (isGrounded && !activeRail && !crashSystem.active) {
          manualState = m;
          if (m !== 'NONE') stateEl.textContent = m === 'MANUAL' ? 'MANUAL' : 'NOSE MANUAL';
        }
      },
      onCrouchChange: (crouch) => {
        skaterGroup.position.y = -crouch * 0.24;
        torso.rotation.x = crouch * 0.36;
        armL.rotation.z = 0.28 + crouch * 0.45;
        armR.rotation.z = -0.28 - crouch * 0.45;
      },
      onAirAction: (action) => {
        if (crashSystem.active || isGrounded || activeRail) return;
        if (action === 'DARKCATCH' && pendingTrick && Math.abs(pendingTrick.flipX) > 0) {
          isDarkCatch = true;
          targetFlipX = Math.PI;
          flipAngleX = Math.PI;
          hapticImpact('rigid');
          showBanner(`DARKCATCH ${pendingTrick.name.toUpperCase()}!`, '#c084fc');
        } else if (action === 'UNDERFLIP' && pendingTrick) {
          targetFlipX += Math.PI * 2;
          hapticImpact('light');
          showBanner(`${pendingTrick.name.toUpperCase()} UNDERFLIP!`, '#38bdf8');
        }
      },
      onTrick: (trick, popMultiplier) => {
        if (crashSystem.active || (!isGrounded && !activeRail && manualState === 'NONE')) return;
        isGrounded = false;
        activeRail = null;
        isDarkslide = false;
        isDarkCatch = false;
        manualState = 'NONE';
        pendingTrick = trick;
        targetFlipX = trick.flipX;
        targetSpinY = trick.spinY;
        flipAngleX = 0;
        spinAngleY = 0;
        bodyAirSpin = 0;

        const vel = boardBody.linvel();
        boardBody.setLinvel({
          x: vel.x,
          y: SK8_PHYSICS_TUNING.ollieBaseVelocity * trick.popForce * popMultiplier,
          z: vel.z
        }, true);
        hapticImpact('medium');
        showBanner(trick.name.toUpperCase(), '#fde047');
      }
    }
  );

  // --- Главный цикл ---
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    world.step();

    if (crashSystem.active) {
      crashSystem.update(dt, (boneLabel, gForce, pts) => {
        scoreEl.textContent = `${totalScore} (+${pts} CRASH)`;
        showBanner(`${boneLabel} • ${gForce}G!`, '#f87171');
      });
    } else {
      const pos = boardBody.translation();
      const vel = boardBody.linvel();

      const ray = new RAPIER.Ray({ x: pos.x, y: pos.y + 0.06, z: pos.z }, { x: 0, y: -1, z: 0 });
      const hit = world.castRay(ray, 0.18, true, undefined, undefined, undefined, boardBody);
      const wasGrounded = isGrounded;
      isGrounded = hit !== null && vel.y <= 0.6;

      if (isGrounded && !wasGrounded) {
        if (isDarkCatch) {
          triggerBail();
        } else if (pendingTrick) {
          const flipOk = Math.abs(flipAngleX - targetFlipX) < 0.72;
          const spinOk = Math.abs(spinAngleY - targetSpinY) < 0.72;
          if (flipOk && spinOk) {
            const spinDeg = Math.round(Math.abs(bodyAirSpin) / Math.PI) * 180;
            const prefix = spinDeg >= 180 ? `${spinDeg} ` : '';
            addLineTrick(`${prefix}${pendingTrick.name}`, pendingTrick.points + spinDeg);
            hapticImpact('heavy');
            if (manualState === 'NONE') bankLine();
          } else {
            triggerBail();
          }
        } else if (manualState === 'NONE') {
          bankLine();
        }
        pendingTrick = null;
        flipAngleX = 0;
        spinAngleY = 0;
        bodyAirSpin = 0;
      }

      // Проверка магнита на ровные и наклонные рейлы / бордюры
      if (!isGrounded && vel.y < 0.8) {
        for (const r of rails) {
          const zMin = Math.min(r.zStart, r.zEnd);
          const zMax = Math.max(r.zStart, r.zEnd);
          if (pos.z >= zMin && pos.z <= zMax) {
            const t = r.zEnd === r.zStart ? 0 : (pos.z - r.zStart) / (r.zEnd - r.zStart);
            const railY = r.yStart + (r.yEnd - r.yStart) * t;
            if (Math.abs(pos.x - r.x) < SK8_PHYSICS_TUNING.grindSnapRadiusX && Math.abs(pos.y - railY) < SK8_PHYSICS_TUNING.grindSnapRadiusY) {
              activeRail = r;
              isDarkslide = isDarkCatch;
              isDarkCatch = false;
              if (pendingTrick) {
                addLineTrick(pendingTrick.name, pendingTrick.points);
                pendingTrick = null;
              }
              flipAngleX = isDarkslide ? Math.PI : 0;
              spinAngleY = isDarkslide ? Math.PI / 2 : 0;
              addLineTrick(isDarkslide ? 'BS Darkslide' : '50-50 Grind', isDarkslide ? 350 : 200);
              stateEl.textContent = isDarkslide ? 'DARKSLIDE!' : '50-50 GRIND!';
              break;
            }
          }
        }
      }

      if (activeRail) {
        const zMin = Math.min(activeRail.zStart, activeRail.zEnd);
        const zMax = Math.max(activeRail.zStart, activeRail.zEnd);
        if (pos.z < zMin || pos.z > zMax) {
          activeRail = null;
          isDarkslide = false;
          flipAngleX = 0;
          spinAngleY = 0;
          stateEl.textContent = 'AIR';
        } else {
          const t = activeRail.zEnd === activeRail.zStart ? 0 : (pos.z - activeRail.zStart) / (activeRail.zEnd - activeRail.zStart);
          const railY = activeRail.yStart + (activeRail.yEnd - activeRail.yStart) * t;
          const dirZ = vel.z <= 0 ? -1 : 1;
          boardBody.setTranslation({ x: activeRail.x, y: railY + 0.08, z: pos.z }, true);
          boardBody.setLinvel({ x: 0, y: 0, z: dirZ * SK8_PHYSICS_TUNING.grindSpeed }, true);
          linePoints += 4;
          comboEl.textContent = `${linePoints} × ${lineMultiplier} (${lineNames.slice(-2).join(' → ')})`;
          grindTick++;
          if (grindTick % 5 === 0) hapticImpact('rigid');
        }
      } else if (manualState !== 'NONE' && isGrounded) {
        linePoints += 2;
        comboEl.textContent = `${linePoints} × ${lineMultiplier} (${manualState})`;
      } else if (!activeRail) {
        stateEl.textContent = isGrounded ? 'CRUISING' : 'AIR';
      }

      let turn = steerInput;
      if (keys['KeyA'] || keys['ArrowLeft']) turn = -1;
      if (keys['KeyD'] || keys['ArrowRight']) turn = 1;

      if (Math.abs(turn) > 0.05 && !activeRail) {
        if (isGrounded) {
          yaw -= turn * SK8_PHYSICS_TUNING.turnRate * dt;
          const speed = Math.hypot(vel.x, vel.z);
          if (speed > 0.4) {
            boardBody.setLinvel({
              x: -Math.sin(yaw) * speed,
              y: vel.y,
              z: -Math.cos(yaw) * speed
            }, true);
          }
        } else {
          const dSpin = -turn * SK8_PHYSICS_TUNING.bodySpinRate * dt;
          yaw += dSpin;
          bodyAirSpin += dSpin;
        }
      }

      if (!isGrounded && !activeRail && pendingTrick && !isDarkCatch) {
        flipAngleX += (targetFlipX - flipAngleX) * Math.min(1, dt * 11);
        spinAngleY += (targetSpinY - spinAngleY) * Math.min(1, dt * 11);
      }

      let manualPitch = 0;
      if (isGrounded && manualState === 'MANUAL') manualPitch = 0.24;
      if (isGrounded && manualState === 'NOSE_MANUAL') manualPitch = -0.24;

      visualPivot.rotation.set(manualPitch, spinAngleY, flipAngleX);
      skaterGroup.rotation.z = -turn * 0.14;
      if (activeRail) {
        armL.rotation.z = 0.95;
        armR.rotation.z = -0.95;
      }

      boardGroup.position.set(pos.x, pos.y, pos.z);
      boardGroup.rotation.y = yaw;
    }

    const camTarget = boardGroup.position;
    const camOffset = new THREE.Vector3(Math.sin(yaw) * 3.3, 1.6, Math.cos(yaw) * 3.3);
    camera.position.lerp(camTarget.clone().add(camOffset), 0.15);
    camera.lookAt(camTarget.x, camTarget.y + 0.88, camTarget.z);

    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  animate();
}

bootstrap();
