# SKATEISTAN — Пошаговый инженерный TODO-лист (сверка с эталоном Skate. / Skate 3)

Источник эталонных данных: `docs/REFERENCE_AUDIT.md` (распарсенные `skater.bin`, `skater.vlt`, `miscgame.big`, `db.big`).

---

## БЛОК 1. Ядро и физика скейтборда (`Sk8::Physics::DeckForceTuning`)
- [x] **1.1. Фиксированный шаг симуляции `120 Гц`** (`src/core/gameLoop.ts` — устраняет дергания физики при скачках FPS).
- [x] **1.2. Базовые константы движения и гравитации** (`src/physics/constants.ts`: `maxSpeed = 17.5`, `gravity = -20.0`, `frictionForce = 0.13`, `anticipationMinMs = 40`, `anticipationMaxMs = 470`, `flipAngularSpeed = 21.0`).
- [x] **1.3. Прогрессивный разгон толчками (`PushAttempts`) + кнопка `PUSH` под правый палец** (`src/physics/boardPhysics.ts` + `src/main.ts`).
- [x] **1.4. Инерция подвесок (`Truck Lean -> Turn`) + мертвая зона левого стика + `Foot Brake`** (`src/physics/boardPhysics.ts`).
- [x] **1.5. Пампинг радиусов и скатов (`Pumping` / `Pump Force`)** (`src/physics/boardPhysics.ts`).
- [x] **1.6. Выравнивание доски по углу склона при приземлении (`Landed Slope Match`) + `Speed Conservation Force` на выходе из радиуса** (`src/physics/boardPhysics.ts`).

---

## БЛОК 2. `Flick-It`, тайминги щелчка и 16 базовых флипов (`SetTrickAnalyzer`)
- [x] **2.1. Визуальный SVG-трейл правого стика (`Flick-It Trail`)** (`src/tricks/flickAnalyzer.ts`).
- [x] **2.2. Полная таблица из 16 флипов и шовитов (добавить `Varial Kickflip`, `Varial Heelflip`, `Nollie Varial Kick/Heel`, `Nollie Inward Heel`, `Nollie Laser Flip`)** (`src/tricks/trickCatalog.ts` + `src/tricks/flickAnalyzer.ts`).
- [x] **2.3. Реальная зависимость высоты прыжка (`Rear Foot Force` / `Front Foot Force`) и скорости крутки от времени удержания `ollie_antici` (`40..470 мс`)** (`src/physics/boardPhysics.ts`).
- [ ] **2.4. Вращение корпуса в воздухе (`180 / 360 / 540 / 720`) с предварительным закручиванием плеч (`Pre-Wind`) и докруткой при посадке (`Snap-to-Stance`)** (`src/physics/boardPhysics.ts`).

---

## БЛОК 3. Все 36 грайндов и слайдов `FS / BS` из `skater.bin` (`GRIND_CLASS`)
В эталоне (`docs/REFERENCE_AUDIT.md`) присутствуют все **36 парных Frontside/Backside грайндов и слайдов**:
`GRIND_BS_50_50, GRIND_BS_5_0, GRIND_BS_BLUNT_SLIDE, GRIND_BS_BOARD_SLIDE, GRIND_BS_CROOKED, GRIND_BS_FEEBLE, GRIND_BS_LIP_SLIDE, GRIND_BS_NOSE, GRIND_BS_NOSE_BLUNT, GRIND_BS_NOSE_SLIDE, GRIND_BS_OVER_CROOKED, GRIND_BS_OVER_WILLY, GRIND_BS_SALAD, GRIND_BS_SMITH, GRIND_BS_TAIL_SLIDE, GRIND_BS_WILLY, GRIND_CLASS, GRIND_FS_50_50, GRIND_FS_5_0, GRIND_FS_BLUNT_SLIDE, GRIND_FS_BOARD_SLIDE, GRIND_FS_CROOKED, GRIND_FS_FEEBLE, GRIND_FS_LIP_SLIDE, GRIND_FS_NOSE, GRIND_FS_NOSE_BLUNT, GRIND_FS_NOSE_SLIDE, GRIND_FS_OVER_CROOKED, GRIND_FS_OVER_WILLY, GRIND_FS_SALAD, GRIND_FS_SMITH, GRIND_FS_TAIL_SLIDE, GRIND_FS_WILLY`
- [x] **3.1. Полный каталог всех 36 `FS / BS` грайндов и слайдов с точными углами деки (`pitchX`, `yawY`, `rollZ`)** (`src/tricks/trickCatalog.ts`).
- [x] **3.2. Детектор стороны захода `Frontside (FS)` vs `Backside (BS)` относительно стойки (`Regular / Goofy`) и положения стиков в момент захвата рейла (`GrindAlignForce` / `BoardSlide Align Force`)** (`src/physics/boardPhysics.ts`).
- [x] **3.3. Полноценный выход с грайнда (`Ollie out`, `Kickflip / 360 Flip / Shuvit out`, `Side hop`)** (`src/physics/boardPhysics.ts`).

---

## БЛОК 4. Мануалы, Реверты, Верт-эиры и Грэбы (`MANUAL_CLASS`, `revert_class`, `GRAB_CLASS`)
- [x] **4.1. Мануалы (`Manual` / `Nose Manual`) с таймером `manualHoldTimer`, плавным входом после приземления без разрыва комбо и флипом на выходе** (`src/tricks/flickAnalyzer.ts` + `src/physics/boardPhysics.ts`).
- [x] **4.2. Верт-вылеты из квотерпайпа (`Vert Air`) с автоматическим захватом радиуса и чистым вкатыванием (`Transition Re-entry`)** (`src/physics/boardPhysics.ts`).
- [x] **4.3. Полный набор грэбов (`LT / RT` + правый стик + `Tweak`: `Indy`, `Melon`, `Method`, `Stalefish`, `Nosegrab`, `Tailgrab`, `Benihana`, `Rocket Air`, `Christ Air`, `One-Foot` / `No-Foot`)** (`src/tricks/trickCatalog.ts` + `src/character/skaterMesh.ts`).

---

## БЛОК 5. Персонаж, Камера и Звук (`SkaterBodyPres`, `1.shk`, `AudioSurfaceMap`)
- [x] **5.1. Анатомический скейтер без градиентов + гнутая 3D-дека с ноузом, тейлом и конкейвом** (`src/character/skaterMesh.ts` + `src/world/boardMesh.ts`).
- [x] **5.2. Плавный spring-damper интерполятор суставов скейтера** (`src/character/skaterMesh.ts`).
- [ ] **5.3. Камера оператора (`Low Cam` / `High Cam`) с кривыми из `data/camera/1.shk` и динамическим лагом при вылетах** (`src/camera/skateCamera.ts`).
- [ ] **5.4. Процедурный WebAudio-синтезатор звуков скейтборда (щелчок тейлом, качение колес по бетону, скрежет металла на грайнде, приземление)** (`src/audio/skateAudio.ts`).
