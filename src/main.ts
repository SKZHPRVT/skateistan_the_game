import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { initTelegram, hapticImpact, hapticNotify, loadBestScore, saveBestScore } from './telegram';
import { FrameInput, ManualType, RailSegment } from './core/types';
import { FixedStepLoop } from './core/gameLoop';
import { SK8_CONSTANTS } from './physics/constants';
import { BoardPhysicsEngine } from './physics/boardPhysics';
import { CrashLabSystem } from './physics/crashLab';
import { TRICK_CATALOG } from './tricks/trickCatalog';
import { SetTrickAnalyzer } from './tricks/flickAnalyzer';
import { SkaterCharacter, computeDeckTransform } from './character/skaterMesh';
import { SkateCameraRig } from './camera/skateCamera';
import { SkateAudioEngine } from './audio/skateAudio';
import { createDefaultDeckTexture, applyPhotoToDeck } from './world/deckCustom';
import { buildSkateboardMesh } from './world/boardMesh';
import { scanSpotFromPhoto } from './world/spotScanner';
import { buildCityEnvironment, buildVertArenaPark, buildClassicFirstSpot } from './world/citySpot';
import { loadGlbSkatepark } from './world/parkLoader';

window.addEventListener('error', (e) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:60px;left:10px;right:10px;background:#7f1d1d;color:#fff;padding:10px;z-index:99999;font-size:12px;border-radius:8px;word-break:break-all;';
  box.textContent = 'ERR: ' + e.message;
  document.body.appendChild(box);
});
window.addEventListener('unhandledrejection', (e) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:110px;left:10px;right:10px;background:#7f1d1d;color:#fff;padding:10px;z-index:99999;font-size:12px;border-radius:8px;word-break:break-all;';
  box.textContent = 'PROMISE ERR: ' + String(e.reason);
  document.body.appendChild(box);
});

async function bootstrap() {
  initTelegram();
  await RAPIER.init();

  const app = document.getElementById('app')!;
  app.innerHTML = `
    <style>
      * { box-sizing: border-box; user-select: none; -webkit-user-select: none; margin: 0; padding: 0; }
      body, html { width: 100%; height: 100%; overflow: hidden; overscroll-behavior: none; touch-action: none; background: #0f172a; font-family: system-ui, -apple-system, sans-serif; }
      #canvas-wrap, #canvas-wrap canvas { position: fixed; inset: 0; width: 100vw !important; height: 100vh !important; display: block; }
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
      #btn-cam { background: #6366f1; }
            #btn-park { background: #f59e0b; color: #0f172a; }
      #btn-parks-menu { background: #0284c7; color: #fff; }
      #parks-dropdown { position: fixed; top: 44px; right: 12px; z-index: 30; display: none; flex-direction: column; gap: 6px; background: rgba(15, 23, 42, 0.94); border: 1px solid rgba(255,255,255,0.22); border-radius: 10px; padding: 8px; backdrop-filter: blur(8px); }
      #parks-dropdown.open { display: flex; }
      .park-opt { background: rgba(30, 41, 59, 0.95); color: #f8fafc; border: 1px solid rgba(255,255,255,0.18); border-radius: 7px; padding: 7px 11px; font-size: 11px; font-weight: 800; text-align: left; cursor: pointer; }
      #btn-spot { background: #8b5cf6; }
      #btn-deck { background: #10b981; }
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
        position: fixed; z-index: 8; width: 56px; height: 38px; border-radius: 12px;
        border: 1.5px solid rgba(255,255,255,0.38); background: rgba(15, 23, 42, 0.52);
        color: rgba(255,255,255,0.85); font-weight: 900; font-size: 11px;
        display: flex; align-items: center; justify-content: center; touch-action: none;
      }
      .trig-btn.active { background: rgba(56, 189, 248, 0.85); color: #0f172a; border-color: #fff; }
      #btn-lt { left: calc(24px + var(--tg-safe-area-inset-left, 0px)); bottom: calc(172px + var(--tg-safe-area-inset-bottom, 0px)); }
      #btn-rt { right: calc(22px + var(--tg-safe-area-inset-right, 0px)); bottom: calc(172px + var(--tg-safe-area-inset-bottom, 0px)); }
      #btn-rb { right: calc(96px + var(--tg-safe-area-inset-right, 0px)); bottom: calc(166px + var(--tg-safe-area-inset-bottom, 0px)); border-color: #facc15; color: #fde047; }
      #btn-foot {
        position: fixed; right: calc(170px + var(--tg-safe-area-inset-right, 0px)); bottom: calc(34px + var(--tg-safe-area-inset-bottom, 0px)); z-index: 8;
        width: 50px; height: 50px; border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.65); background: rgba(16, 185, 129, 0.48);
        color: #fff; font-weight: 900; font-size: 11px; letter-spacing: 0.4px;
        display: flex; align-items: center; justify-content: center; user-select: none; touch-action: none;
      }
      #btn-foot:active { background: rgba(16, 185, 129, 0.95); transform: scale(0.94); }
      #btn-walk {
        position: fixed; right: calc(166px + var(--tg-safe-area-inset-right, 0px)); bottom: calc(112px + var(--tg-safe-area-inset-bottom, 0px)); z-index: 8;
        width: 50px; height: 50px; border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.65); background: rgba(245, 158, 11, 0.45);
        color: #fff; font-weight: 900; font-size: 11px; letter-spacing: 0.4px;
        display: flex; align-items: center; justify-content: center; user-select: none; touch-action: none;
      }
      #btn-walk.active, #btn-walk:active { background: rgba(245, 158, 11, 0.95); color: #0f172a; transform: scale(0.94); }
      #steer-zone { position: fixed; left: 0; bottom: 0; width: 42%; height: 68%; z-index: 5; touch-action: none; display: flex; align-items: flex-end; justify-content: flex-start; padding: 0 0 calc(22px + var(--tg-safe-area-inset-bottom, 0px)) calc(26px + var(--tg-safe-area-inset-left, 0px)); }
      #flick-zone { position: fixed; right: 0; bottom: 0; width: 42%; height: 68%; z-index: 5; touch-action: none; display: flex; align-items: flex-end; justify-content: flex-end; padding: 0 calc(26px + var(--tg-safe-area-inset-right, 0px)) calc(22px + var(--tg-safe-area-inset-bottom, 0px)) 0; }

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
        <div>SCORE: <span id="score-val">0</span> <span style="color:#94a3b8;font-size:11px;margin-left:6px;">BEST: <span id="best-val">0</span></span></div>
        <div id="combo-line"></div>
        <div id="state-val">READY</div>
      </div>
      <div class="actions">
        <button class="btn" id="btn-stance" style="background:#ec4899;">GOOFY</button>
        <button class="btn" id="btn-cam">LOW CAM</button>
                <button class="btn" id="btn-parks-menu">ПАРКИ ▾</button>
        <button class="btn" id="btn-spot">СПОТ</button>
        <button class="btn" id="btn-deck">ДЕКА</button>
                <button class="btn" id="btn-reset">R</button>
      </div>
    </div>
    <div id="trick-banner">KICKFLIP</div>
    <div id="balance-meter"><div id="balance-needle"></div></div>
    <div class="trig-btn" id="btn-lt">LT</div>
    <div class="trig-btn" id="btn-rb">RB</div>
    <div class="trig-btn" id="btn-rt">RT</div>
        <div id="btn-walk">WALK</div>
    <div id="btn-foot">FOOT</div>
    <div id="steer-zone"><div class="xbox-pad"><div class="stick-knob" id="left-knob"></div></div></div>
    <div id="flick-zone"><div class="xbox-pad"><div class="stick-knob" id="stick-dot"></div></div></div>
    <div id="parks-dropdown">
      <button class="park-opt" id="opt-park-3ddd">1. Граффити-Плаза + Пул (Основной)</button>
      <button class="park-opt" id="opt-park-vert">2. Стрит + Верт-Халфпайп Арена</button>
      <button class="park-opt" id="opt-park-classic">3. Классический Стрит-Спот (Первый)</button>
    </div>
    <input type="file" id="park-input" accept=".glb,.gltf" style="display:none" />
    <input type="file" id="deck-input" accept="image/*" style="display:none" />
    <input type="file" id="spot-input" accept="image/*" style="display:none" />
  `;

  document.getElementById('btn-skip-rotate')!.addEventListener('click', () => {
    document.getElementById('rotate-overlay')!.style.setProperty('display', 'none', 'important');
  });

  const scoreEl = document.getElementById('score-val')!;
  const bestEl = document.getElementById('best-val')!;
  let bestScore = 0;
  loadBestScore((b) => { bestScore = b; bestEl.textContent = String(b); });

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
      if (totalScore > bestScore) { bestScore = totalScore; bestEl.textContent = String(bestScore); saveBestScore(bestScore); }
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

  const initW = Math.max(window.innerWidth || document.documentElement.clientWidth || 360, 1);
  const initH = Math.max(window.innerHeight || document.documentElement.clientHeight || 640, 1);
  const camera = new THREE.PerspectiveCamera(75, initW / initH, 0.1, 200);
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  }
  renderer.setSize(initW, initH);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  document.getElementById('canvas-wrap')!.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, 1.1));
  const sun = new THREE.DirectionalLight(0xfff7ed, 1.35);
  sun.position.set(38, 26, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const d = 32;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  let world = new RAPIER.World({ x: 0, y: SK8_CONSTANTS.gravity, z: 0 });
  const crashSystem = new CrashLabSystem();
  const skate = new BoardPhysicsEngine();
  const camRig = new SkateCameraRig();
  const audio = new SkateAudioEngine();
  window.addEventListener('touchstart', () => audio.unlock(), { passive: true });
  window.addEventListener('mousedown', () => audio.unlock());
  let rails: RailSegment[] = [];

  rails = buildCityEnvironment(world, scene);
  world.step();
  skate.parkBounds = { minX: -30.8, maxX: 29.0, minZ: -44.8, maxZ: 14.8 };
  skate.setSpawn(new THREE.Vector3(-2, 0.15, 6));
  camRig.snapTo(skate.pos, skate.yaw);
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);
  const { pivot: visualPivot, graphicMat } = buildSkateboardMesh(createDefaultDeckTexture());
  boardGroup.add(visualPivot);

  const character = new SkaterCharacter();
  character.root.position.copy(skate.pos);
  boardGroup.position.copy(skate.pos);
  scene.add(character.root);

  const btnStance = document.getElementById('btn-stance')!;
  btnStance.addEventListener('click', () => {
    skate.isGoofy = !skate.isGoofy;
    btnStance.textContent = skate.isGoofy ? 'GOOFY' : 'REGULAR';
    hapticImpact('light');
  });

  const btnCam = document.getElementById('btn-cam')!;
  btnCam.addEventListener('click', () => {
    const isLow = camRig.toggleMode();
    btnCam.textContent = isLow ? 'LOW CAM' : 'HIGH CAM';
    hapticImpact('light');
  });

  const parkInput = document.getElementById('park-input') as HTMLInputElement;
  const parksDropdown = document.getElementById('parks-dropdown')!;
  const btnParksMenu = document.getElementById('btn-parks-menu')!;
  btnParksMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    parksDropdown.classList.toggle('open');
  });
  document.addEventListener('click', () => parksDropdown.classList.remove('open'));

  const clearCurrentWorldObjects = () => {
    // Очищаем статические меши и тела прошлого парка перед загрузкой выбранного
    for (let i = scene.children.length - 1; i >= 0; i--) {
      const child = scene.children[i];
      if (child !== character.root && child !== boardGroup && !(child instanceof THREE.Light) && !(child instanceof THREE.Camera)) {
        scene.remove(child);
      }
    }
    world.bodies.forEach((rb) => {
      if (rb.isFixed()) world.removeRigidBody(rb);
    });
  };

  document.getElementById('opt-park-3ddd')!.addEventListener('click', () => {
    parksDropdown.classList.remove('open');
    clearCurrentWorldObjects();
    rails = buildCityEnvironment(world, scene);
    world.step();
    skate.parkBounds = { minX: -30.8, maxX: 29.0, minZ: -44.8, maxZ: 14.8 };
    skate.setSpawn(new THREE.Vector3(-2, 0.15, 6));
    showBanner('ГРАФФИТИ-ПЛАЗА + ПУЛ', '#facc15');
  });

  document.getElementById('opt-park-vert')!.addEventListener('click', () => {
    parksDropdown.classList.remove('open');
    clearCurrentWorldObjects();
    rails = buildVertArenaPark(world, scene);
    world.step();
    skate.parkBounds = { minX: -36.2, maxX: 32.5, minZ: -68.2, maxZ: 20.2 };
    skate.setSpawn(new THREE.Vector3(0, 0.25, 10));
    showBanner('СТРИТ + ВЕРТ-ХАЛФПАЙП АРЕНА', '#38bdf8');
  });

  document.getElementById('opt-park-classic')!.addEventListener('click', () => {
    parksDropdown.classList.remove('open');
    clearCurrentWorldObjects();
    rails = buildClassicFirstSpot(world, scene);
    world.step();
    skate.parkBounds = { minX: -26.5, maxX: 26.5, minZ: -58.0, maxZ: 28.0 };
    skate.setSpawn(new THREE.Vector3(0, 0.25, 14));
    showBanner('КЛАССИЧЕСКИЙ СТРИТ-СПОТ', '#4ade80');
  });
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

    world = new RAPIER.World({ x: 0, y: SK8_CONSTANTS.gravity, z: 0 });
    const loaded = await loadGlbSkatepark(blobUrl, world, scene);
    URL.revokeObjectURL(blobUrl);

    if (loaded) {
      rails = loaded.rails;
      skate.setParkBounds(loaded.bounds);
      skate.setSpawn(loaded.spawnPoint);
      camRig.snapTo(skate.pos, skate.yaw);
      hapticNotify('success');
      showBanner(`ПАРК ЗАГРУЖЕН (РЕЙЛОВ: ${rails.length})`, '#4ade80');
    } else {
      rails = buildCityEnvironment(world, scene);
  world.step();
  skate.parkBounds = { minX: -30.8, maxX: 29.0, minZ: -44.8, maxZ: 14.8 };
  skate.setSpawn(new THREE.Vector3(-2, 0.15, 6));
      skate.reset();
    character.root.visible = true;
    boardGroup.visible = true;
    character.root.position.copy(skate.pos);
    boardGroup.position.copy(skate.pos);
      camRig.snapTo(skate.pos, skate.yaw);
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
  let crouchBiasInput = 0;

  function triggerBail() {
    if (crashSystem.active) return;
    skate.activeRail = null;
    manualState = 'NONE';
    balanceMeter.style.display = 'none';
    character.root.visible = false;
    boardGroup.visible = false;
    stateEl.textContent = 'CRASH LAB!';
    failLine();
    character.root.visible = false;
    boardGroup.visible = false;
    crashSystem.startBail(world, scene, skate.pos, skate.vel);
  }

  function recoverFromBail(recoverPos: THREE.Vector3) {
    crashSystem.clear(world, scene);
    character.root.visible = true;
    boardGroup.visible = true;
    manualState = 'NONE';
    crouchInput = 0;
    balanceMeter.style.display = 'none';
    skate.recoverAt(world, recoverPos);
    character.root.visible = true;
    boardGroup.visible = true;
    character.root.position.copy(skate.pos);
    boardGroup.position.copy(skate.pos);
    camRig.snapTo(skate.pos, skate.yaw);
    stateEl.textContent = `READY • ${skate.isGoofy ? 'GOOFY' : 'REGULAR'}`;
  }

  function resetSkater() {
    crashSystem.clear(world, scene);
    character.root.visible = true;
    boardGroup.visible = true;
    manualState = 'NONE';
    crouchInput = 0;
    balanceMeter.style.display = 'none';
    linePoints = 0;
    lineMultiplier = 1;
    lineNames = [];
    comboEl.textContent = '';
    skate.reset();
    character.root.visible = true;
    boardGroup.visible = true;
    character.root.position.copy(skate.pos);
    boardGroup.position.copy(skate.pos);
    camRig.snapTo(skate.pos, skate.yaw);
    stateEl.textContent = `READY • ${skate.isGoofy ? 'GOOFY' : 'REGULAR'}`;
  }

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

  const analyzer = new SetTrickAnalyzer(
    document.getElementById('flick-zone')!,
    document.getElementById('stick-dot')!,
    {
      isAirborne: () => !skate.isGrounded && !skate.activeRail,
      isFlippingInAir: () => skate.isActivelyFlipping(),
      onManualChange: (m) => {
        if (skate.isGrounded && !skate.activeRail && !crashSystem.active) {
          manualState = m;
        }
      },
      onCrouchChange: (crouch, bias) => {
        crouchInput = crouch;
        crouchBiasInput = bias;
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
      onAirFlip: (lateTrick, isUnderflip) => {
        if (crashSystem.active || skate.isGrounded || skate.activeRail) return;
        skate.triggerAirLateFlip(lateTrick, isUnderflip);
        hapticImpact('light');
        showBanner(`${isUnderflip ? '' : 'LATE '}${lateTrick.name.toUpperCase()}!`, '#38bdf8');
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

  const btnRb = document.getElementById('btn-rb')!;
  const setRbPressed = (pressed: boolean) => {
    analyzer.rbPressed = pressed;
    btnRb.classList.toggle('active', pressed);
    if (pressed && !skate.isGrounded && !skate.activeHandplant) stateEl.textContent = 'RB: READY FOR COPING!';
  };
  btnRb.addEventListener('touchstart', (e) => { e.preventDefault(); setRbPressed(true); }, { passive: false });
  btnRb.addEventListener('touchend', (e) => { e.preventDefault(); setRbPressed(false); }, { passive: false });
  btnRb.addEventListener('mousedown', () => setRbPressed(true));
  btnRb.addEventListener('mouseup', () => setRbPressed(false));

  analyzer.isGoofyStance = () => skate.isGoofy;
  const btnLt = document.getElementById('btn-lt')!;
  const btnRt = document.getElementById('btn-rt')!;
  const updateTriggerState = (side: 'LT' | 'RT', pressed: boolean) => {
    if (side === 'LT') {
      analyzer.ltPressed = pressed;
      btnLt.classList.toggle('active', pressed);
    } else {
      analyzer.rtPressed = pressed;
      btnRt.classList.toggle('active', pressed);
    }
    if (crashSystem.active) return;

    if (!analyzer.ltPressed && !analyzer.rtPressed) {
      if (skate.isGrounded && skate.activeGrab?.id.startsWith('GROUND_')) {
        addLineTrick(skate.activeGrab.name, skate.activeGrab.points);
      }
      skate.activeGrab = null;
      skate.isGrabTweaked = false;
      return;
    }

    if (skate.activeRail !== null) {
      const grindGrab = analyzer.rtPressed ? TRICK_CATALOG.GRAB_NOSEGRAB : TRICK_CATALOG.GRAB_TAILGRAB;
      skate.activeGrab = grindGrab;
      addLineTrick(`Grind ${grindGrab.name}`, 150);
      showBanner(`GRIND ${grindGrab.name.toUpperCase()}`, '#f59e0b');
      hapticImpact('light');
      return;
    }

    if (!skate.isGrounded) {
      const grab = analyzer.ltPressed && analyzer.rtPressed
        ? TRICK_CATALOG.GROUND_DOUBLE_GRAB
        : analyzer.rtPressed
          ? TRICK_CATALOG.GRAB_INDY
          : TRICK_CATALOG.GRAB_MELON;
      skate.activeGrab = grab;
      skate.registerAirGrab(grab);
      showBanner(grab.name.toUpperCase(), '#38bdf8');
      hapticImpact('light');
    } else {
      if (analyzer.ltPressed && analyzer.rtPressed) {
        skate.activeGrab = TRICK_CATALOG.GROUND_DOUBLE_GRAB;
        showBanner('DOUBLE GRAB (STICK DOWN = COFFIN)', '#fb923c');
        hapticImpact('medium');
      } else {
        const gGrab = analyzer.rtPressed ? TRICK_CATALOG.GROUND_FS_GRAB : TRICK_CATALOG.GROUND_BS_GRAB;
        skate.activeGrab = gGrab;
        showBanner(gGrab.name.toUpperCase(), '#38bdf8');
        hapticImpact('light');
      }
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
  let pushBtnHeld = false;
  const btnWalk = document.getElementById('btn-walk')!;
  const toggleWalkMode = () => {
    if (crashSystem.active) return;
    hapticImpact('medium');
    const nowWalking = skate.toggleOffBoard({
      onLandTrick: () => {},
      onBail: () => {},
      onGrindStart: () => {},
      onGrindTick: () => {},
      onPump: () => {},
      onWallride: () => {},
      onPushStep: () => {},
      onRevert: () => {},
      onCatch: () => { audio.playCatch(); hapticImpact('heavy'); },
      onHandplantStart: () => {}
    });
    btnWalk.textContent = nowWalking ? 'CAVE\nMAN' : 'WALK';
    btnWalk.classList.toggle('active', nowWalking);
    showBanner(nowWalking ? 'OFF-BOARD (WALK / RUN)' : 'CAVEMAN!', '#fbbf24');
  };
  btnWalk.addEventListener('touchstart', (e) => { e.preventDefault(); toggleWalkMode(); }, { passive: false });
  btnWalk.addEventListener('click', (e) => { e.preventDefault(); toggleWalkMode(); });

  document.getElementById('btn-foot')!.addEventListener('touchstart', (e) => { e.preventDefault(); triggerFoot(); }, { passive: false });
  document.getElementById('btn-foot')!.addEventListener('click', triggerFoot);

  const keys: Record<string, boolean> = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyQ') updateTriggerState('LT', true);
    if (e.code === 'KeyF' || e.code === 'ShiftRight') setRbPressed(true);
    if (e.code === 'KeyE') updateTriggerState('RT', true);
    if (e.code === 'Space') triggerFoot();
    if (e.code === 'KeyY') toggleWalkMode();
    if (e.code === 'KeyB') triggerBail();
    if (e.code === 'KeyR') resetSkater();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'KeyQ') updateTriggerState('LT', false);
    if (e.code === 'KeyF' || e.code === 'ShiftRight') setRbPressed(false);
    if (e.code === 'KeyE') updateTriggerState('RT', false);
  });

  function readInput(): FrameInput {
    let throttle = stickY;
    let steer = stickX;
    if (keys['KeyW'] || keys['ArrowUp']) throttle = 1;
    if (keys['KeyS'] || keys['ArrowDown']) throttle = -1;
    if (keys['KeyA'] || keys['ArrowLeft']) steer = -1;
    if (keys['KeyD'] || keys['ArrowRight']) steer = 1;

    return {
      throttle,
      steer,
      crouch: crouchInput,
      crouchBias: crouchBiasInput,
      pushHeld: pushBtnHeld || !!keys['KeyX'] || !!keys['ShiftLeft'],
      manual: manualState,
      coffin: analyzer.ltPressed && analyzer.rtPressed && (crouchInput > 0.2 || stickY < -0.25),
      ltPressed: analyzer.ltPressed,
      rtPressed: analyzer.rtPressed,
      rbPressed: analyzer.rbPressed
    };
  }

  let grindTick = 0;
  let lastRenderTime = performance.now() / 1000;
  let visualTravelYaw = skate.yaw;

  // Фиксированный шаг физики 120 Гц (полностью устраняет дергания на телефоне!)
  const loop = new FixedStepLoop(
    (fixedDt) => {
      if (crashSystem.active) {
        world.step();
        crashSystem.update(
          fixedDt,
          (boneLabel, gForce, pts) => {
            scoreEl.textContent = `${totalScore} (+${pts} CRASH)`;
            showBanner(`${boneLabel} • ${gForce}G!`, '#f87171');
          },
          (recoverPos) => {
            recoverFromBail(recoverPos);
          }
        );
        return;
      }

      const input = readInput();
      skate.step(fixedDt, world, input, rails, {
        onLandTrick: (name, pts, clean) => {
          audio.playLand(0.65);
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
          if (grindTick % 10 === 0) hapticImpact('rigid');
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
        },
        onCatch: () => {
          hapticImpact('light');
        },
        onHandplantStart: (name, pts) => {
          addLineTrick(name, pts);
          hapticImpact('heavy');
          showBanner(`${name.toUpperCase()}!`, '#facc15');
        }
      });
    },
    (_alpha, elapsedSec) => {
      const frameDt = Math.max(0.001, elapsedSec - lastRenderTime);
      lastRenderTime = elapsedSec;

      const input = readInput();
      const snap = skate.getSnapshot(input, crashSystem.active);

      if (!crashSystem.active) {
        if (snap.state === 'GRINDING' || snap.state === 'MANUALING') {
          balanceMeter.style.display = 'block';
          const bal = snap.state === 'GRINDING' ? snap.grindBalance : snap.manualBalance;
          const pct = 50 + THREE.MathUtils.clamp(bal, -1, 1) * 44;
          balanceNeedle.style.left = `${pct}%`;
          balanceNeedle.style.background = Math.abs(bal) > 0.72 ? '#f87171' : '#fde047';
        } else {
          balanceMeter.style.display = 'none';
        }

        const hSpd = Math.hypot(snap.vel.x, snap.vel.z);
        const forwardCourseYaw = snap.yaw;
        if (!snap.isGrounded && !snap.isOffBoard) {
          visualTravelYaw = snap.yaw;
        } else if (hSpd > 0.85 && input.throttle >= -0.3) {
          visualTravelYaw = Math.atan2(-snap.vel.x, -snap.vel.z);
        } else {
          visualTravelYaw = forwardCourseYaw;
        }
        character.root.position.copy(snap.pos);
        character.update(snap, elapsedSec, frameDt);
        if (!snap.isOffBoard && snap.state !== 'COFFIN' && snap.state !== 'HANDPLANT') {
          character.root.rotation.set(snap.airPitchSpin, visualTravelYaw, snap.boardRoll * 0.65);
        }

        const stanceLabel = snap.isGoofy ? 'GOOFY' : 'REGULAR';
        if (snap.isOffBoard) {
          stateEl.textContent = snap.speed > 0.4 ? 'RUNNING (OFF-BOARD)' : 'WALKING (OFF-BOARD)';
          if (boardGroup.parent !== character.rightHandSocket) {
            character.rightHandSocket.add(boardGroup);
          }
          boardGroup.position.set(0, 0, 0.21);
          boardGroup.rotation.set(0, 0, 0);
          visualPivot.position.set(0, 0, 0);
          visualPivot.rotation.set(0, 0, 0);
        } else {
          if (boardGroup.parent !== scene) {
            scene.add(boardGroup);
          }
          if (snap.state === 'HANDPLANT') stateEl.textContent = `${snap.handplantName.toUpperCase()}`;
          else if (snap.state === 'GRINDING') stateEl.textContent = `${snap.activeGrind.name.toUpperCase()}`;
          else if (snap.state === 'COFFIN') stateEl.textContent = `COFFIN`;
          else if (snap.state === 'WALLRIDE') stateEl.textContent = `WALLRIDE!`;
          else if (snap.activeGrab) stateEl.textContent = `${snap.isGrabTweaked ? 'TWEAKED ' : ''}${snap.activeGrab.name.toUpperCase()}`;
          else if (snap.isVertAir) stateEl.textContent = `VERT AIR`;
          else if (snap.state === 'POWERSLIDE') stateEl.textContent = `POWERSLIDE!`;
          else if (!snap.isGrounded) stateEl.textContent = `${snap.isCaught ? 'CAUGHT • ' : 'AIR • '}${stanceLabel}`;
          else if (snap.state === 'MANUALING') stateEl.textContent = `${input.manual}`;
          else stateEl.textContent = `${snap.isPushing ? 'PUSHING' : snap.speed > 0.6 ? 'RIDING' : 'READY'}`;

          const deckTf = computeDeckTransform(snap);
          boardGroup.position.copy(snap.pos);
          boardGroup.rotation.set(0, snap.yaw, 0);
          visualPivot.position.copy(deckTf.pos);
          visualPivot.rotation.copy(deckTf.euler);
        }
      }

      const curW = window.innerWidth || document.documentElement.clientWidth;
      const curH = window.innerHeight || document.documentElement.clientHeight;
      if (curW > 0 && curH > 0 && (renderer.domElement.width !== Math.floor(curW * renderer.getPixelRatio()) || renderer.domElement.height !== Math.floor(curH * renderer.getPixelRatio()))) {
        camera.aspect = curW / curH;
        camera.updateProjectionMatrix();
        renderer.setSize(curW, curH);
      }
      audio.update(snap, frameDt);
      camRig.update(camera, snap, frameDt, world);
      renderer.render(scene, camera);
    }
  );

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  loop.start();
}

bootstrap();
