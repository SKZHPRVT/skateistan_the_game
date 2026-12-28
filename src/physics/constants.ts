// Выкопанные константы EA Black Box (Sk8::Physics::DeckForceTuning + SetTrickAnalyzer)
export const SK8_CONSTANTS = {
  // 17 сил DeckForceTuning
  frictionForce: 0.13,          // 0 Friction Force — долгий скейтерский накат
  slideFrictionForce: 0.42,     // 1 Slide Friction Force
  brakeForce: 15.0,             // 2 Brake Force
  pushForce: 19.5,              // 3 Push Force
  frontFootForce: 7.5,          // 4 Front Foot Force (Nollie pop)
  rearFootForce: 8.1,           // 5 Rear Foot Force (Ollie pop)
  speedConservationForce: 0.94, // 6 Speed Conservation Force
  manualCorrectiveForce: 1.55,  // 7 Manul Corrective Force
  pumpForce: 8.6,               // 8 Pump Force
  powerslideForce: 4.4,         // 9 Powerslide Force
  grindBalanceForce: 1.9,       // 10 GrindBalanceForce
  grindAlignForce: 0.58,        // 11 GrindAlignForce
  boardSlideAlignForce: 0.65,   // 12/13 BoardSlide Align Force

  // Общие константы движения
  gravity: -20.5,
  maxSpeed: 18.8,
  turnRate: 2.35,
  bodySpinRate: 6.1,

  // Тайминги SetTrickAnalyzer (ollie_antici, флипы и catch)
  anticipationMinMs: 85,        // Минимальный присед ollie_antici
  anticipationMaxMs: 360,       // Максимальный заряд щелчка
  flipAngularSpeed: 19.5,       // Быстрая крутка флипа до вершины прыжка
  catchThresholdRad: 0.16,      // Порог ловли доски ногами в воздухе (Catch)
  autoRecoverDelaySec: 2.1      // Авто-восстановление после Bail
};
