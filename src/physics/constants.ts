// Эталонные константы EA Black Box (Sk8::Physics::DeckForceTuning + skater.vlt @ 0x4db48 / 0x58248 / 0x6b2e8 / 0x3ec40)
export const SK8_CONSTANTS = {
  // 17 сил DeckForceTuning
  frictionForce: 0.13,          // 0 Friction Force — скейтерский накат
  slideFrictionForce: 0.42,     // 1 Slide Friction Force
  brakeForce: 15.0,             // 2 Brake Force
  pushForce: 9.75,              // 3 Push Force
  frontFootForce: 7.35,         // 4 Front Foot Force (Nollie pop)
  rearFootForce: 7.85,          // 5 Rear Foot Force (Ollie pop)
  speedConservationForce: 0.94, // 6 Speed Conservation Force
  manualCorrectiveForce: 1.55,  // 7 Manual Corrective Force
  pumpForce: 8.8,               // 8 Pump Force
  powerslideForce: 4.4,         // 9 Powerslide Force
  grindBalanceForce: 1.85,      // 10 GrindBalanceForce
  grindAlignForce: 0.62,        // 11 GrindAlignForce
  boardSlideAlignForce: 0.68,   // 12/13 BoardSlide Align Force

  // Общие константы движения
  gravity: -18.8,
  maxSpeed: 12.2,
  turnRate: 2.35,
  bodySpinRate: 5.9,

  // Эталонные тайминги SetTrickAnalyzer из skater.vlt (@ 0x6b2e8: 0.04s, @ 0x58248: 0.47s, @ 0x3ec40: 21.0)
  anticipationMinMs: 40,        // 0.04 сек минимальный присед ollie_antici
  anticipationMaxMs: 470,       // 0.47 сек максимальный заряд щелчка
  flipAngularSpeed: 19.5,       // 19.5–21.0 рад/с линейная крутка флипа до пика прыжка (0.32s)
  catchThresholdRad: 0.22,      // Порог ловли доски ногами в воздухе (Catch)
  autoRecoverDelaySec: 2.0      // Авто-восстановление после Bail
};
