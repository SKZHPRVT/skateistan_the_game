import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { initTelegram, hapticImpact, hapticNotify } from './telegram';
import { FlickController, ManualType } from './flick';
import { createDefaultDeckTexture, applyPhotoToDeck } from './deckCustom';
import { SK8_PHYSICS_TUNING, TRICK_CATALOG } from './physicsConfig';
import { CrashLabSystem } from './crashLab';
import { scanSpotFromPhoto } from './spotScanner';
import { buildCityEnvironment, RailSegment } from './citySpot';
import { SkatePhysicsEngine } from './skatePhysics';
import { loadGlbSkatepark } from './parkLoader';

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
        top: calc(8px + var(--tg-content-safe-area-inset-top, 0px));
        left: calc(14px + var(--tg-safe-area-inset-left, 0px));
        right: calc(14px + var(--tg-safe-area-inset-right, 0px));
        display: flex; justify-content: space-between; align-items: flex-start;
        pointer-events: none; z-index: 10;
      }
      .pill { background: rgba(15, 23, 42, 0.78); color: #fff; padding: 6px 12px; border-radius: 12px; font-weight: 800; font-size: 13px; border: 1px solid rgba(255,255,255,0.14); }
      #combo-line { font-size: 11px; color: #fde047; margin-top: 2px; min-height: 14px; }
      #state-val { font-size: 10px; color: #38bdf8; margin-top: 1px; letter-spacing: 0.5px; }
      #trick-banner { position: fixed; top: 18%; left: 50%; transform: translateX(-50%); font-size: 24px; font-weight: 900; color: #fff; text-shadow: 0 3px 12px rgba(0,0,0,0.8); pointer-events: none; opacity: 0; transition: opacity 0.15s, transform 0.15s; z-index: 15; text-align: center; }
      #trick-banner.show { opacity: 1; transform: translateX(-50%) scale(1.06); }
      .actions { display: flex; gap: 5px; pointer-events: auto; flex-wrap: wrap; justify-content: flex-end; }
      button.btn { border: none; border-radius: 10px; padding: 7px 9px; font-weight: 800; font-size: 10px; cursor: pointer; color: #fff; }
      #btn-stance { background: #0284c7; }
      #btn-park { background: #f59e0b; color: #0f172a; }
      #btn-spot { background: #8b5cf6; }
      #btn-deck { background: #10b981; }
      #btn-bail { background: #ef4444; }
      #btn-reset { background: #3b82f6; }

      #balance-meter {
        display: none; position: fixed; bottom: 138px; left: 50%; transform: translateX(-50%);
        width: 140px; height: 10px; border-radius: 6px; background: rgba(15, 23, 42, 0.72);
        border: 1.5px solid rgba(255,255,255,0.45); z-index: 12; pointer-events: none;
      }
      #balance-needle {
        position: absolute; top: -2px; left: 50%; width: 6px; height: 11px;
        background: #fde047; border-radius: 3px; transform: translateX(-50%);
      }

      .trig-btn {
        position: fixed; z-index: 8; width: 48px; height: 34px; border-radius: 12px;
        border: 1.5px solid rgba(255,255,255,0.38); background: rgba(15, 23, 42, 0.52);
        color: rgba(255,255,255,0.85); font-weight: 900; font-size: 11px;
        display: flex; align-items: center; justify-content: center; touch-action: none;
      }
      .trig-btn.active { background: rgba(56, 189, 248, 0.85); color: #0f172a; border-color: #fff; }
      #btn-lt { left: 26px; bottom: 154px; }
      #btn-rt { right: 26px; bottom: 154px; }
      #btn-foot {
        position: fixed; right: 154px; bottom: 26px; z-index: 8;
        width: 46px; height: 46px; border-radius: 50%;
        border: 1.5px solid rgba(255,255,255,0.42); background: rgba(16, 185, 129, 0.45);
        color: #fff; font-weight: 900; font-size: 10px;
        display: flex; align-items: center; justify-content: center; touch-action: none;
      }
      #btn-foot:active { background: rgba(16, 185, 129, 0.95); transform: scale(0.94); }

      #steer-zone { position: fixed; left: 0; bottom: 0; width: 42%; height: 68%; z-index: 5; touch-action: none; display: flex; align-items: flex-end; justify-content: flex-start; padding: 0 0 22px 26px; }
      #flick-zone { position: fixed; right: 0; bottom: 0; width: 42%; height: 68%; z-index: 5; touch-action: none; display: flex; align-items: flex-end; justify-content: flex-end; padding: 0 26px 22px 0; }

      .xbox-pad {
        position: relative; width: 116px; height: 116px; border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.4);
        background: radial-gradient(circle, rgba(15,23,42,0.42) 0%, rgba(15,23,42,0.16) 100%);
        display: flex; align-items: center; justify-content: center; pointer-events: none;
      }
      .stick-knob {
        position: absolute; width: 36px; height: 36px; border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.85);
        box-shadow: 0 2px 10px rgba(0,0,0,0.45);
        transition: opacity 0.1s;
      }
      #left-knob { background: rgba(56, 189, 248, 0.85); opacity: 0.7; }
      #stick-dot { background: rgba(253, 224, 71, 0.9); opacity: 0.7; }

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
      <div style="font-size:13px; color:#94a3b8; max-width:260px;">Левый стик — движение, правый — Flick-It, LT/RT — грабы, FOOT — Boneless/Footplant</div>
      <button class="btn" id="btn-skip-rotate" style="background:#334155; margin-top:8px;">Играть вертикально</button>
    </div>
    <div id="canvas-wrap"></div>
    <div id="hud">
      <div class="pill">
        <div>SCORE: <span id="score-val">0</span></div>
        <div id="combo-line"></div>
        <div id="state-val">READY • REGULAR</div>
      </div>
      <div class="actions">
        <button class="btn" id="btn-stance">REG</button>
        <button class="btn" id="btn-park">ПАРК .GLB</button>
        <button class="btn" id="btn-spot">СПОТ</button>
        <button class="btn" id="btn-deck">ДЕКА</button>
        <button class="btn" id="btn-bail">BAIL</button>
        <button class="btn" id="btn-reset">R</button>
      </div>
    </div>
    <div id="trick-banner">KICKFLIP</div>
    <div id="balance-meter"><div id="balance-needle"></div></div>
    <div class="trig-btn" id="btn-lt">LT</div>
    <div class="trig-btn" id="btn-rt">RT</div>
    <div id="btn-foot">FOOT</div>
    <div id="steer-zone"><div class="xbox-pad"><div class="stick-knob" id="left-knob"></div></div></div>
    <div id="flick-zone"><div class="xbox-pad"><div class="stick-knob" id="stick-dot"></div></div></div>
    <input type="file" id="park-input" accept=".glb,.gltf" style="display:none" />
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
  const balanceMeter = document.getElementById('balance-meter')!;
  const balanceNeedle = document.getElementById('balance-needle')!;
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
    bannerTimer = window.setTimeout(() => bannerEl.classList.remove('show'), 1050);
  }

  function addLineTrick(name: string, pts: number) {
    if (!name) return;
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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7dd3fc);
  scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0085);

  const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 200);
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  document.getElementById('canvas-wrap')!.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, 1.1));
  const sun = new THREE.DirectionalLight(0xfff7ed, 1.35);
  sun.position.set(22, 42, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const d = 32;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  let world = new RAPIER.World({ x: 0, y: SK8_PHYSICS_TUNING.gravity, z: 0 });
  const crashSystem = new CrashLabSystem();
  const skate = new SkatePhysicsEngine();
  let rails: RailSegment[] = [];

  const defaultGlb = await loadGlbSkatepark('./park.glb', world, scene);
  if (defaultGlb) {
    rails = defaultGlb.rails;
    skate.setSpawn(defaultGlb.spawnPoint);
    showBanner('3D СКЕЙТПАРК ЗАГРУЖЕН!', '#fbbf24');
  } else {
    rails = buildCityEnvironment(world, scene);
  }
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);
  const visualPivot = new THREE.Group();
  boardGroup.add(visualPivot);

  const gripMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const graphicMat = new THREE.MeshLambertMaterial({ map: createDefaultDeckTexture() });
  const woodEdgeMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });

  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.018, 0.82),
    [woodEdgeMat, woodEdgeMat, gripMat, graphicMat, woodEdgeMat, woodEdgeMat]
  );
  deckMesh.castShadow = true;
  visualPivot.add(deckMesh);

  const truckMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  [-0.24, 0.24].forEach((zOff) => {
    const truck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), truckMat);
    truck.position.set(0, -0.024, zOff);
    visualPivot.add(truck);
    [-0.11, 0.11].forEach((xOff) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.032, 8), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(xOff, -0.038, zOff);
      visualPivot.add(wheel);
    });
  });

  // Скелет скейтера (SkaterBodyPres + SkaterLeftHand / SkaterRightHand, кеды жестко на шкурке)
  const skaterGroup = new THREE.Group();
  boardGroup.add(skaterGroup);

  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.72, 0);
  skaterGroup.add(pelvisGroup);

  const upperBodyGroup = new THREE.Group();
  pelvisGroup.add(upperBodyGroup);

  const hoodieMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xfdba74 });
  const jeansMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6 });
  const capMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
  const shoeMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.44, 4, 8), hoodieMat);
  torso.position.set(0, 0.32, 0);
  torso.castShadow = true;
  upperBodyGroup.add(torso);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.38, 4, 6), hoodieMat);
  armL.position.set(-0.22, 0.30, 0.04);
  armL.rotation.z = 0.28;
  upperBodyGroup.add(armL);

  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.38, 4, 6), hoodieMat);
  armR.position.set(0.22, 0.30, -0.04);
  armR.rotation.z = -0.28;
  upperBodyGroup.add(armR);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
  head.position.set(0, 0.78, 0);
  head.castShadow = true;
  upperBodyGroup.add(head);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 10), capMat);
  cap.position.set(0, 0.84, 0);
  upperBodyGroup.add(cap);

  // Бедра от таза + кеды, привязанные к деке (чтобы ноги не проваливались под доску при приседе)
  const legFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.48, 4, 6), jeansMat);
  legFront.position.set(0, -0.32, -0.17);
  legFront.castShadow = true;
  pelvisGroup.add(legFront);

  const legBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.48, 4, 6), jeansMat);
  legBack.position.set(0, -0.32, 0.19);
  legBack.castShadow = true;
  pelvisGroup.add(legBack);

  const shoeFront = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.22), shoeMat);
  shoeFront.position.set(0, 0.05, -0.19);
  skaterGroup.add(shoeFront);

  const shoeBack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.22), shoeMat);
  shoeBack.position.set(0, 0.05, 0.21);
  skaterGroup.add(shoeBack);

  // Переключение родной стойки REGULAR / GOOFY
  const btnStance = document.getElementById('btn-stance')!;
  btnStance.addEventListener('click', () => {
    skate.isGoofy = !skate.isGoofy;
    btnStance.textContent = skate.isGoofy ? 'GFY' : 'REG';
    showBanner(skate.isGoofy ? 'STANCE: GOOFY' : 'STANCE: REGULAR', '#38bdf8');
    hapticImpact('light');
  });

  const parkInput = document.getElementById('park-input') as HTMLInputElement;
  document.getElementById('btn-park')!.addEventListener('click', () => parkInput.click());
  parkInput.addEventListener('change', async () => {
    const file = parkInput.files?.[0];
    if (!file) return;
    showBanner('ЗАГРУЗКА 3D ПАРКА...', '#fbbf24');
    const blobUrl = URL.createObjectURL(file);

    const toRemove: THREE.Object3D[] = [];
    scene.children.forEach((c) => {
      if (c !== boardGroup && !(c instanceof THREE.Light)) toRemove.push(c);
    });
    toRemove.forEach((c) => scene.remove(c));

    world = new RAPIER.World({ x: 0, y: SK8_PHYSICS_TUNING.gravity, z: 0 });
    const loaded = await loadGlbSkatepark(blobUrl, world, scene);
    URL.revokeObjectURL(blobUrl);

    if (loaded) {
      rails = loaded.rails;
      skate.setSpawn(loaded.spawnPoint);
      hapticNotify('success');
      showBanner(`ПАРК ЗАГРУЖЕН (РЕЙЛОВ: ${rails.length})`, '#4ade80');
    } else {
      rails = buildCityEnvironment(world, scene);
      skate.reset();
      showBanner('ОШИБКА ЧТЕНИЯ .GLB', '#f87171');
    }
  });

  const spotInput = document.getElementById('spot-input') as HTMLInputElement;
  document.getElementById('btn-spot')!.addEventListener('click', () => spotInput.click());
  spotInput.addEventListener('change', () => {
    const file = spotInput.files?.[0];
    if (!file) return;
    scanSpotFromPhoto(file, world, scene, skate.pos, (spot) => {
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

  let manualState: ManualType = 'NONE';
  let crouchInput = 0;

  function triggerBail() {
    if (crashSystem.active) return;
    skate.activeRail = null;
    manualState = 'NONE';
    balanceMeter.style.display = 'none';
    skaterGroup.visible = false;
    boardGroup.visible = false;
    stateEl.textContent = 'CRASH LAB!';
    failLine();
    crashSystem.startBail(world, scene, skate.pos, skate.vel);
  }

  function recoverFromBail(recoverPos: THREE.Vector3) {
    crashSystem.clear(world, scene);
    skaterGroup.visible = true;
    boardGroup.visible = true;
    manualState = 'NONE';
    crouchInput = 0;
    balanceMeter.style.display = 'none';
    skate.recoverAt(world, recoverPos);
    stateEl.textContent = `READY • ${skate.isGoofy ? 'GOOFY' : 'REGULAR'}`;
  }

  function resetSkater() {
    crashSystem.clear(world, scene);
    skaterGroup.visible = true;
    boardGroup.visible = true;
    manualState = 'NONE';
    crouchInput = 0;
    balanceMeter.style.display = 'none';
    linePoints = 0;
    lineMultiplier = 1;
    lineNames = [];
    comboEl.textContent = '';
    skate.reset();
    stateEl.textContent = `READY • ${skate.isGoofy ? 'GOOFY' : 'REGULAR'}`;
  }

  document.getElementById('btn-bail')!.addEventListener('click', triggerBail);
  document.getElementById('btn-reset')!.addEventListener('click', resetSkater);

  let stickX = 0;
  let stickY = 0;
  let leftTouchId: number | null = null;
  let leftStartX = 0;
  let leftStartY = 0;
  const steerZone = document.getElementById('steer-zone')!;
  const leftKnob = document.getElementById('left-knob')!;

  function updateLeftKnob(dx: number, dy: number, active: boolean) {
    if (!active) {
      leftKnob.style.transform = 'translate(0px, 0px)';
      leftKnob.style.opacity = '0.7';
      return;
    }
    const maxR = 40;
    const dist = Math.hypot(dx * 0.6, dy * 0.6);
    const scale = dist > maxR ? maxR / dist : 1;
    leftKnob.style.transform = `translate(${dx * 0.6 * scale}px, ${dy * 0.6 * scale}px)`;
    leftKnob.style.opacity = '1';
  }

  steerZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (leftTouchId !== null) return;
    const t = e.changedTouches[0];
    leftTouchId = t.identifier;
    leftStartX = t.clientX;
    leftStartY = t.clientY;
    updateLeftKnob(0, 0, true);
  }, { passive: false });

  steerZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (leftTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === leftTouchId) {
        const dx = t.clientX - leftStartX;
        const dy = t.clientY - leftStartY;
        stickX = Math.max(-1, Math.min(1, dx / 46));
        stickY = Math.max(-1, Math.min(1, -dy / 46));
        updateLeftKnob(dx, dy, true);
        break;
      }
    }
  }, { passive: false });

  const onLeftTouchEnd = (e: TouchEvent) => {
    if (leftTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === leftTouchId) {
        leftTouchId = null;
        stickX = 0;
        stickY = 0;
        updateLeftKnob(0, 0, false);
        break;
      }
    }
  };
  steerZone.addEventListener('touchend', onLeftTouchEnd);
  steerZone.addEventListener('touchcancel', onLeftTouchEnd);

  const flick = new FlickController(
    document.getElementById('flick-zone')!,
    document.getElementById('stick-dot')!,
    {
      isAirborne: () => !skate.isGrounded && !skate.activeRail,
      onManualChange: (m) => {
        if (skate.isGrounded && !skate.activeRail && !crashSystem.active) {
          manualState = m;
        }
      },
      onCrouchChange: (crouch) => {
        crouchInput = crouch;
      },
      onDarkcatch: () => {
        if (crashSystem.active || skate.isGrounded || skate.activeRail) return;
        if (skate.pendingTrick && Math.abs(skate.pendingTrick.flipX) > 0) {
          skate.isDarkCatch = true;
          skate.targetFlipX = Math.PI;
          skate.flipX = Math.PI;
          hapticImpact('rigid');
          showBanner(`DARKCATCH ${skate.pendingTrick.name.toUpperCase()}!`, '#c084fc');
        }
      },
      onAirFlip: (lateTrick) => {
        if (crashSystem.active || skate.isGrounded || skate.activeRail) return;
        skate.triggerAirLateFlip(lateTrick);
        hapticImpact('light');
        showBanner(`LATE ${lateTrick.name.toUpperCase()}!`, '#38bdf8');
      },
      onGrab: (grab, tweaked) => {
        if (crashSystem.active || skate.isGrounded || skate.activeRail) return;
        if (grab) {
          if (skate.activeGrab?.id !== grab.id || skate.isGrabTweaked !== tweaked) {
            skate.activeGrab = grab;
            skate.isGrabTweaked = tweaked;
            const label = tweaked ? `TWEAKED ${grab.name.toUpperCase()}` : grab.name.toUpperCase();
            addLineTrick(tweaked ? `Tweaked ${grab.name}` : grab.name, grab.points + (tweaked ? 90 : 0));
            hapticImpact('light');
            showBanner(label, '#f472b6');
          }
        } else {
          skate.activeGrab = null;
          skate.isGrabTweaked = false;
        }
      },
      onTrick: (trick, popMultiplier) => {
        if (crashSystem.active || (!skate.isGrounded && !skate.activeRail && manualState === 'NONE')) return;
        manualState = 'NONE';
        skate.triggerOllie(trick, popMultiplier);
        hapticImpact('medium');
        showBanner(trick.name.toUpperCase(), trick.isNollie ? '#38bdf8' : '#fde047');
      }
    }
  );

  const btnLt = document.getElementById('btn-lt')!;
  const btnRt = document.getElementById('btn-rt')!;
  const updateTriggerState = (side: 'LT' | 'RT', pressed: boolean) => {
    if (side === 'LT') {
      flick.ltPressed = pressed;
      btnLt.classList.toggle('active', pressed);
    } else {
      flick.rtPressed = pressed;
      btnRt.classList.toggle('active', pressed);
    }
    if (!pressed) {
      skate.activeGrab = null;
      skate.isGrabTweaked = false;
    } else if (flick.ltPressed && flick.rtPressed && !crashSystem.active) {
      addLineTrick(TRICK_CATALOG.SPECIAL_COFFIN.name, TRICK_CATALOG.SPECIAL_COFFIN.points);
      showBanner('COFFIN!', '#fb923c');
      hapticImpact('medium');
    }
  };

  btnLt.addEventListener('touchstart', (e) => { e.preventDefault(); updateTriggerState('LT', true); }, { passive: false });
  btnLt.addEventListener('touchend', (e) => { e.preventDefault(); updateTriggerState('LT', false); }, { passive: false });
  btnLt.addEventListener('mousedown', () => updateTriggerState('LT', true));
  btnLt.addEventListener('mouseup', () => updateTriggerState('LT', false));

  btnRt.addEventListener('touchstart', (e) => { e.preventDefault(); updateTriggerState('RT', true); }, { passive: false });
  btnRt.addEventListener('touchend', (e) => { e.preventDefault(); updateTriggerState('RT', false); }, { passive: false });
  btnRt.addEventListener('mousedown', () => updateTriggerState('RT', true));
  btnRt.addEventListener('mouseup', () => updateTriggerState('RT', false));

  const triggerFoot = () => {
    if (crashSystem.active) return;
    skate.triggerFootAction(stickX, stickY, rails, (tr) => {
      hapticImpact('heavy');
      showBanner(tr.name.toUpperCase(), '#34d399');
    });
  };
  document.getElementById('btn-foot')!.addEventListener('touchstart', (e) => { e.preventDefault(); triggerFoot(); }, { passive: false });
  document.getElementById('btn-foot')!.addEventListener('click', triggerFoot);

  const keys: Record<string, boolean> = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyQ') updateTriggerState('LT', true);
    if (e.code === 'KeyE') updateTriggerState('RT', true);
    if (e.code === 'Space') triggerFoot();
    if (e.code === 'KeyB') triggerBail();
    if (e.code === 'KeyR') resetSkater();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'KeyQ') updateTriggerState('LT', false);
    if (e.code === 'KeyE') updateTriggerState('RT', false);
  });

  const clock = new THREE.Clock();
  let grindTick = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (crashSystem.active) {
      world.step();
      crashSystem.update(
        dt,
        (boneLabel, gForce, pts) => {
          scoreEl.textContent = `${totalScore} (+${pts} CRASH)`;
          showBanner(`${boneLabel} • ${gForce}G!`, '#f87171');
        },
        (recoverPos) => {
          recoverFromBail(recoverPos);
        }
      );
    } else {
      let throttle = stickY;
      let steer = stickX;
      if (keys['KeyW'] || keys['ArrowUp']) throttle = 1;
      if (keys['KeyS'] || keys['ArrowDown']) throttle = -1;
      if (keys['KeyA'] || keys['ArrowLeft']) steer = -1;
      if (keys['KeyD'] || keys['ArrowRight']) steer = 1;

      const isCoffin = flick.ltPressed && flick.rtPressed && !skate.activeGrab;

      skate.step(dt, world, { throttle, steer, crouch: crouchInput, manual: manualState, coffin: isCoffin }, rails, {
        onLandTrick: (name, pts, clean) => {
          if (name) {
            addLineTrick(name, pts);
            hapticImpact(clean ? 'heavy' : 'medium');
          }
          if (manualState === 'NONE') bankLine();
        },
        onBail: () => triggerBail(),
        onGrindStart: (name, pts) => {
          addLineTrick(name, pts);
          hapticImpact('rigid');
          showBanner(name.toUpperCase(), '#fbbf24');
        },
        onGrindTick: (pts) => {
          linePoints += pts;
          comboEl.textContent = `${linePoints} × ${lineMultiplier} (${lineNames.slice(-2).join(' → ')})`;
          grindTick++;
          if (grindTick % 5 === 0) hapticImpact('rigid');
        },
        onPump: () => {
          stateEl.textContent = 'PUMPING!';
        },
        onWallride: (isWallie) => {
          if (isWallie) {
            addLineTrick('Wallie', 380);
            showBanner('WALLIE!', '#38bdf8');
          } else {
            addLineTrick('Wallride', 320);
            showBanner('WALLRIDE!', '#fbbf24');
          }
          hapticImpact('medium');
        },
        onPushStep: () => {
          hapticImpact('light');
        },
        onRevert: () => {
          addLineTrick('Revert', 140);
          showBanner('REVERT!', '#38bdf8');
          hapticImpact('medium');
        }
      });

      if (skate.activeRail || (skate.isGrounded && manualState !== 'NONE')) {
        balanceMeter.style.display = 'block';
        const bal = skate.activeRail ? skate.grindBalance : skate.manualBalance;
        const pct = 50 + THREE.MathUtils.clamp(bal, -1, 1) * 44;
        balanceNeedle.style.left = `${pct}%`;
        balanceNeedle.style.background = Math.abs(bal) > 0.72 ? '#f87171' : '#fde047';
      } else {
        balanceMeter.style.display = 'none';
      }

      // Стабильная кинематика скелета от таза (pelvisGroup): ноги не разматываются, кеды на деке!
      const grabPose = skate.activeGrab?.grabPose;
      const tweakMult = skate.isGrabTweaked ? 1.25 : 1.0;
      const pushKneeBend = skate.isPushing ? Math.sin(skate.pushPhase * Math.PI) * 0.12 : 0;
      const squat = grabPose
        ? Math.min(0.28, grabPose.legTuck * 0.7 * tweakMult)
        : Math.min(0.26, Math.max(crouchInput * 0.22, skate.landingCompress * 0.2, pushKneeBend));

      const effectiveGoofy = skate.isGoofy !== skate.switchStance;
      const stanceYaw = effectiveGoofy ? Math.PI : 0;

      if (isCoffin) {
        skaterGroup.position.set(0, 0.16, 0.05);
        skaterGroup.rotation.set(-Math.PI / 2.1, stanceYaw, 0);
        pelvisGroup.position.set(0, 0.72, 0);
        upperBodyGroup.rotation.set(0, 0, 0);
        legBack.rotation.x = 0;
        legBack.position.set(0, -0.32, 0.19);
        shoeBack.position.set(0, 0.05, 0.21);
      } else {
        skaterGroup.position.set(0, 0, 0);
        skaterGroup.rotation.set(0, stanceYaw, skate.boardRoll * 0.65);

        // При приседе опускается только таз, а бедра чуть сгибаются, кеды остаются на деке
        pelvisGroup.position.set(0, 0.72 - squat, 0);
        legFront.rotation.x = squat * 1.1;
        legFront.position.set(0, -0.32 + squat * 0.45, -0.17 - squat * 0.18);

        upperBodyGroup.rotation.set(
          squat * 1.3 + (skate.isPushing ? 0.2 : 0) + (grabPose ? grabPose.pitch * 0.35 : 0),
          skate.upperBodyYaw,
          0
        );

        // Цикл толчка ногой (Push Cycle)
        if (skate.isPushing) {
          const swing = Math.sin(skate.pushPhase * Math.PI * 2);
          const sideX = effectiveGoofy ? -0.22 : 0.22;
          legBack.rotation.x = swing * 0.68;
          legBack.position.set(sideX, -0.32 + squat * 0.4, 0.19 - swing * 0.16);
          shoeBack.position.set(sideX, 0.03 + Math.max(0, swing) * 0.08, 0.21 - swing * 0.34);
        } else {
          legBack.rotation.x = -squat * 1.1;
          legBack.position.set(0, -0.32 + squat * 0.45, 0.19 + squat * 0.18);
          shoeBack.position.set(0, 0.05, 0.21);
        }

        // IK-логика рук (SkaterLeftHand / SkaterRightHand) при грэбах
        if (grabPose) {
          // Одна рука тянется вниз к деке, вторая уходит в стиль-противовес
          const grabWithRight = flick.rtPressed;
          if (grabWithRight) {
            armR.rotation.set(-0.65, 0, -0.35);
            armL.rotation.set(0.25, 0, 0.45 + grabPose.armLift * 0.7);
          } else {
            armL.rotation.set(-0.65, 0, 0.35);
            armR.rotation.set(0.25, 0, -0.45 - grabPose.armLift * 0.7);
          }
        } else {
          const armLift = skate.activeRail ? 0.55 : 0;
          const pushArmSwing = skate.isPushing ? Math.sin(skate.pushPhase * Math.PI * 2) * 0.42 : 0;
          armL.rotation.set(pushArmSwing, 0, 0.28 + squat * 1.2 + armLift);
          armR.rotation.set(-pushArmSwing, 0, -0.28 - squat * 1.2 - armLift);
        }
      }

      const stanceLabel = effectiveGoofy ? 'GOOFY' : 'REGULAR';
      if (skate.activeRail) {
        stateEl.textContent = `${skate.activeGrind.name.toUpperCase()} • ${stanceLabel}`;
        visualPivot.position.set(0, 0, 0);
        visualPivot.rotation.set(skate.activeGrind.pitchX, skate.activeGrind.yawY, skate.activeGrind.rollZ + skate.boardRoll);
      } else {
        if (isCoffin) stateEl.textContent = `COFFIN • ${stanceLabel}`;
        else if (skate.isWallriding) stateEl.textContent = `WALLRIDE! • ${stanceLabel}`;
        else if (skate.activeGrab) stateEl.textContent = `${skate.isGrabTweaked ? 'TWEAKED ' : ''}${skate.activeGrab.name.toUpperCase()}`;
        else if (skate.isVertAir) stateEl.textContent = `VERT AIR • ${stanceLabel}`;
        else if (skate.isPowersliding) stateEl.textContent = `POWERSLIDE! • ${stanceLabel}`;
        else if (!skate.isGrounded) stateEl.textContent = `AIR • ${stanceLabel}`;
        else if (manualState !== 'NONE') stateEl.textContent = `${manualState} • ${stanceLabel}`;
        else stateEl.textContent = `${skate.isPushing ? 'PUSHING' : skate.vel.length() > 0.6 ? 'RIDING' : 'READY'} • ${stanceLabel}`;

        const gPitch = grabPose ? grabPose.pitch * 0.55 * tweakMult : 0;
        const gRoll = grabPose ? grabPose.roll * 0.55 * tweakMult : 0;
        const gYaw = grabPose ? grabPose.yaw * 0.55 * tweakMult : 0;

        // При грэбе дека чуть подтягивается к рукам скейтера
        visualPivot.position.y = grabPose ? 0.14 * tweakMult : 0;
        visualPivot.rotation.set(
          skate.boardPitch + gPitch,
          skate.spinY + skate.boardYawOffset + gYaw,
          skate.flipX + skate.boardRoll + gRoll
        );
      }

      boardGroup.position.copy(skate.pos);
      boardGroup.rotation.y = skate.yaw;
    }

    const camTarget = boardGroup.position;
    const speedZoom = Math.min(0.65, skate.vel.length() * 0.032);
    const camOffset = new THREE.Vector3(
      Math.sin(skate.yaw) * (3.2 + speedZoom),
      1.52 - skate.landingCompress * 0.14,
      Math.cos(skate.yaw) * (3.2 + speedZoom)
    );
    camera.position.lerp(camTarget.clone().add(camOffset), 0.18);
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
