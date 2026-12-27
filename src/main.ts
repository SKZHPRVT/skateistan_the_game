import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { initTelegram, hapticImpact, hapticNotify } from './telegram';
import { FlickController, ManualType } from './flick';
import { createDefaultDeckTexture, applyPhotoToDeck } from './deckCustom';
import { SK8_PHYSICS_TUNING, TrickDefinition } from './physicsConfig';
import { CrashLabSystem } from './crashLab';
import { scanSpotFromPhoto } from './spotScanner';

async function bootstrap() {
  initTelegram();
  await RAPIER.init();

  const app = document.getElementById('app')!;
  app.innerHTML = `
    <style>
      * { box-sizing: border-box; user-select: none; -webkit-user-select: none; margin: 0; padding: 0; }
      body, html { width: 100%; height: 100%; overflow: hidden; background: #87ceeb; font-family: system-ui, -apple-system, sans-serif; }
      #canvas-wrap { position: fixed; inset: 0; }
      #hud { position: fixed; top: 12px; left: 12px; right: 12px; display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none; z-index: 10; }
      .pill { background: rgba(15, 23, 42, 0.82); backdrop-filter: blur(8px); color: #fff; padding: 9px 14px; border-radius: 14px; font-weight: 800; font-size: 14px; box-shadow: 0 4px 14px rgba(0,0,0,0.22); }
      #combo-line { font-size: 12px; color: #fde047; margin-top: 2px; min-height: 16px; }
      #state-val { font-size: 11px; color: #93c5fd; margin-top: 2px; }
      #trick-banner { position: fixed; top: 20%; left: 50%; transform: translateX(-50%); font-size: 26px; font-weight: 900; color: #fff; text-shadow: 0 3px 14px rgba(0,0,0,0.7); letter-spacing: 0.5px; pointer-events: none; opacity: 0; transition: opacity 0.18s, transform 0.18s; z-index: 15; text-align: center; }
      #trick-banner.show { opacity: 1; transform: translateX(-50%) scale(1.06); }
      .actions { display: flex; gap: 8px; pointer-events: auto; }
      button.btn { border: none; border-radius: 12px; padding: 9px 12px; font-weight: 800; font-size: 12px; cursor: pointer; color: #fff; box-shadow: 0 4px 12px rgba(0,0,0,0.25); }
      #btn-bail { background: #ef4444; }
      #btn-reset { background: #3b82f6; }
      #btn-deck { background: #10b981; }
      #steer-zone { position: fixed; left: 0; bottom: 0; width: 48%; height: 42%; z-index: 5; touch-action: none; }
      #flick-zone { position: fixed; right: 0; bottom: 0; width: 52%; height: 46%; z-index: 5; touch-action: none; display: flex; align-items: center; justify-content: center; }
      #deck-pad { position: relative; width: 68px; height: 156px; border: 2px solid rgba(255,255,255,0.6); border-radius: 34px; background: rgba(15,23,42,0.22); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.85); font-size: 10px; font-weight: 800; text-align: center; pointer-events: none; }
      #stick-dot { position: absolute; width: 22px; height: 22px; border-radius: 50%; background: #fde047; box-shadow: 0 0 12px rgba(253,224,71,0.9); opacity: 0.45; transition: opacity 0.1s; }
      #steer-hint { position: fixed; left: 16px; bottom: 20px; color: rgba(255,255,255,0.85); font-size: 11px; font-weight: 800; pointer-events: none; text-shadow: 0 1px 4px rgba(0,0,0,0.6); }
    </style>
    <div id="canvas-wrap"></div>
    <div id="hud">
      <div class="pill">
        <div>SCORE: <span id="score-val">0</span></div>
        <div id="combo-line"></div>
        <div id="state-val">CRUISING</div>
      </div>
      <div class="actions">
        <button class="btn" id="btn-spot" style="background:#8b5cf6">СПОТ (ФОТО)</button>
        <button class="btn" id="btn-deck">ДЕКА (ФОТО)</button>
        <button class="btn" id="btn-bail">BAIL</button>
        <button class="btn" id="btn-reset">R</button>
      </div>
    </div>
    <div id="trick-banner">KICKFLIP</div>
    <div id="steer-zone"></div>
    <div id="steer-hint">⬅ КАРВ / В ВОЗДУХЕ: 180-360<br>ТАП = PUSH</div>
    <div id="flick-zone"><div id="deck-pad"><div id="stick-dot"></div></div></div>
    <input type="file" id="deck-input" accept="image/*" style="display:none" />
    <input type="file" id="spot-input" accept="image/*" style="display:none" />
  `;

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
    bannerTimer = window.setTimeout(() => bannerEl.classList.remove('show'), 1150);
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

  // --- Сцена ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88c9f9);
  scene.fog = new THREE.Fog(0x88c9f9, 45, 150);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 200);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('canvas-wrap')!.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d99ae, 0.92));

  const sun = new THREE.DirectionalLight(0xfff5e4, 1.5);
  sun.position.set(25, 45, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const d = 38;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  const world = new RAPIER.World({ x: 0, y: SK8_PHYSICS_TUNING.gravity, z: 0 });
  const crashSystem = new CrashLabSystem();

  function addParkBox(w: number, h: number, d: number, x: number, y: number, z: number, color: number, rotX = 0) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05 })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);

    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, y, z)
        .setRotation({ x: Math.sin(rotX / 2), y: 0, z: 0, w: Math.cos(rotX / 2) })
    );
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.15), rb);
  }

  // Бетонная плаза, фанбокс, ступени и два рейла
  addParkBox(140, 1, 180, 0, -0.5, 0, 0xd8dce3);
  const grid = new THREE.GridHelper(140, 45, 0x9aa5b4, 0xb8c1cc);
  grid.position.y = 0.01;
  scene.add(grid);

  // Фанбокс + мануал-пэд
  addParkBox(5, 0.75, 7, 0, 0.375, -14, 0xcbd5e1);
  addParkBox(5, 0.75, 4.5, 0, 0.14, -8.5, 0xcbd5e1, -0.17);
  addParkBox(5, 0.75, 4.5, 0, 0.14, -19.5, 0xcbd5e1, 0.17);

  // Рейл справа и рейл слева
  const rails = [
    { x: 4.5, y: 0.55, z: -15, len: 16 },
    { x: -4.8, y: 0.48, z: -26, len: 14 }
  ];
  rails.forEach((r) => {
    const rGeo = new THREE.CylinderGeometry(0.06, 0.06, r.len, 12);
    rGeo.rotateX(Math.PI / 2);
    const rMesh = new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.25 }));
    rMesh.position.set(r.x, r.y, r.z);
    rMesh.castShadow = true;
    scene.add(rMesh);
    addParkBox(0.08, r.y, 0.08, r.x, r.y / 2, r.z - r.len / 2 + 0.6, 0x334155);
    addParkBox(0.08, r.y, 0.08, r.x, r.y / 2, r.z + r.len / 2 - 0.6, 0x334155);
  });

  // --- Скейтборд и Скейтер ---
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);
  const visualPivot = new THREE.Group();
  boardGroup.add(visualPivot);

  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 });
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

  const skaterGroup = new THREE.Group();
  boardGroup.add(skaterGroup);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.45, 6, 12), bodyMat);
  torso.position.set(0, 1.05, 0);
  torso.castShadow = true;
  skaterGroup.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), skinMat);
  head.position.set(0, 1.52, 0);
  head.castShadow = true;
  skaterGroup.add(head);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.48, 4, 8), pantsMat);
  legL.position.set(0, 0.42, 0.16);
  skaterGroup.add(legL);

  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.48, 4, 8), pantsMat);
  legR.position.set(0, 0.42, -0.16);
  skaterGroup.add(legR);

  
  const spotInput = document.getElementById('spot-input') as HTMLInputElement;
  document.getElementById('btn-spot')!.addEventListener('click', () => spotInput.click());
  spotInput.addEventListener('change', () => {
    const file = spotInput.files?.[0];
    if (!file) return;
    const p = boardBody.translation();
    scanSpotFromPhoto(file, world, scene, p, (spot) => {
      rails.push({
        x: spot.railLine.x,
        y: spot.railLine.y,
        z: (spot.railLine.zMin + spot.railLine.zMax) / 2,
        len: spot.railLine.zMax - spot.railLine.zMin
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
      .setTranslation(0, 0.25, 10)
      .setLinearDamping(SK8_PHYSICS_TUNING.rollingFriction)
      .lockRotations()
  );
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.14, 0.06, 0.42).setFriction(0.05), boardBody);

  let yaw = 0;
  let bodyAirSpin = 0;
  let isGrounded = false;
  let activeRail: typeof rails[0] | null = null;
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

    boardBody.setTranslation({ x: 0, y: 0.3, z: 10 }, true);
    boardBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    stateEl.textContent = 'CRUISING';
  }

  document.getElementById('btn-bail')!.addEventListener('click', triggerBail);
  document.getElementById('btn-reset')!.addEventListener('click', resetSkater);

  // --- Левая зона: Карвинг + Повороты тела 180/360 в воздухе + Push ---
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
          if (m !== 'NONE') {
            stateEl.textContent = m === 'MANUAL' ? 'MANUAL' : 'NOSE MANUAL';
          }
        }
      },
      onCrouchChange: (crouch) => {
        skaterGroup.position.y = -crouch * 0.22;
        torso.rotation.x = crouch * 0.35;
      },
      onAirAction: (action) => {
        if (crashSystem.active || isGrounded || activeRail) return;
        if (action === 'DARKCATCH' && pendingTrick && Math.abs(pendingTrick.flipX) > 0) {
          // Фишка симулятора: ловля доски шкуркой вниз!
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

  // --- Игровой цикл ---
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

      const ray = new RAPIER.Ray({ x: pos.x, y: pos.y + 0.05, z: pos.z }, { x: 0, y: -1, z: 0 });
      const hit = world.castRay(ray, 0.16, true, undefined, undefined, undefined, boardBody);
      const wasGrounded = isGrounded;
      isGrounded = hit !== null && vel.y <= 0.5;

      // Приземление после прыжка
      if (isGrounded && !wasGrounded) {
        if (isDarkCatch) {
          // Приземлился на бетон шкуркой вниз -> падение!
          triggerBail();
        } else if (pendingTrick) {
          const flipOk = Math.abs(flipAngleX - targetFlipX) < 0.7;
          const spinOk = Math.abs(spinAngleY - targetSpinY) < 0.7;
          if (flipOk && spinOk) {
            const spinDeg = Math.round(Math.abs(bodyAirSpin) / Math.PI) * 180;
            const prefix = spinDeg >= 180 ? `${spinDeg} ` : '';
            addLineTrick(`${prefix}${pendingTrick.name}`, pendingTrick.points + spinDeg);
            hapticImpact('heavy');
            if (manualState === 'NONE') {
              bankLine();
            }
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

      // Проверка магнита на грайнд-рейлы
      if (!isGrounded && vel.y < 0.5) {
        for (const r of rails) {
          const nearX = Math.abs(pos.x - r.x) < SK8_PHYSICS_TUNING.grindSnapRadiusX;
          const nearY = Math.abs(pos.y - r.y) < SK8_PHYSICS_TUNING.grindSnapRadiusY;
          const nearZ = Math.abs(pos.z - r.z) < r.len / 2;
          if (nearX && nearY && nearZ) {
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

      if (activeRail) {
        if (Math.abs(pos.z - activeRail.z) >= activeRail.len / 2) {
          activeRail = null;
          isDarkslide = false;
          flipAngleX = 0;
          spinAngleY = 0;
          stateEl.textContent = 'AIR';
        } else {
          const dirZ = vel.z <= 0 ? -1 : 1;
          boardBody.setTranslation({ x: activeRail.x, y: activeRail.y + 0.08, z: pos.z }, true);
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

      // Повороты на земле (карвинг) и вращение тела 180/360 в воздухе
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

      // Вращение доски при флипах + наклон при Manual / Nose Manual
      if (!isGrounded && !activeRail && pendingTrick && !isDarkCatch) {
        flipAngleX += (targetFlipX - flipAngleX) * Math.min(1, dt * 11);
        spinAngleY += (targetSpinY - spinAngleY) * Math.min(1, dt * 11);
      }

      let manualPitch = 0;
      if (isGrounded && manualState === 'MANUAL') manualPitch = 0.24;
      if (isGrounded && manualState === 'NOSE_MANUAL') manualPitch = -0.24;

      visualPivot.rotation.set(manualPitch, spinAngleY, flipAngleX);
      skaterGroup.rotation.z = -turn * 0.14;

      boardGroup.position.set(pos.x, pos.y, pos.z);
      boardGroup.rotation.y = yaw;
    }

    const camTarget = boardGroup.position;
    const camOffset = new THREE.Vector3(Math.sin(yaw) * 3.15, 1.55, Math.cos(yaw) * 3.15);
    camera.position.lerp(camTarget.clone().add(camOffset), 0.14);
    camera.lookAt(camTarget.x, camTarget.y + 0.85, camTarget.z);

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
