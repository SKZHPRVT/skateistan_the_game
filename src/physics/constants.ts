// Фактические константы EA Black Box (Sk8::Physics::DeckForceTuning + skater.vlt @ 0x4db48 / 0x58248 / 0x6b2e8)
export const SK8_CONSTANTS = {
  // 17 сил DeckForceTuning
  frictionForce: 0.13,          // 0 Friction Force — долгий скейтерский накат
  slideFrictionForce: 0.42,     // 1 Slide Friction Force
  brakeForce: 15.0,             // 2 Brake Force
  pushForce: 9.75,              // 3 Push Force
  frontFootForce: 6.25,          // 4 Front Foot Force (Nollie pop)
  rearFootForce: 6.75,           // 5 Rear Foot Force (Ollie pop)
  speedConservationForce: 0.94, // 6 Speed Conservation Force
  manualCorrectiveForce: 1.55,  // 7 Manul Corrective Force
  pumpForce: 8.6,               // 8 Pump Force
  powerslideForce: 4.4,         // 9 Powerslide Force
  grindBalanceForce: 1.9,       // 10 GrindBalanceForce
  grindAlignForce: 0.58,        // 11 GrindAlignForce
  boardSlideAlignForce: 0.65,   // 12/13 BoardSlide Align Force

  // Общие константы движения (skater.vlt @ 0x4db48: maxSpeed=17.0, gravity=20.0)
  gravity: -20.0,
  maxSpeed: 11.5,
  turnRate: 2.35,
  bodySpinRate: 5.8,

  // Фактические тайминги SetTrickAnalyzer из skater.vlt (@ 0x6b2e8: 0.04s, @ 0x58248: 0.47s, @ 0x3ec40: 21.0)
  anticipationMinMs: 40,        // 0.04 сек минимальный присед ollie_antici
  anticipationMaxMs: 470,       // 0.47 сек максимальный заряд щелчка
  flipAngularSpeed: 21.0,       // 21.0 рад/с крутка флипа до вершины прыжка (0.31-0.34s)
  catchThresholdRad: 0.16,      // Порог ловли доски ногами в воздухе (Catch)
  autoRecoverDelaySec: 2.1      // Авто-восстановление после Bail
};
