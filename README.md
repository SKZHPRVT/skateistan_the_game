# Skateistan

3D-скейтбординг для **Telegram Mini Apps** на базе WebGL и WASM-физики.

## Основные возможности
- **Сенсорное управление трюками**: распознавание траекторий свайпов (Ollie, Nollie, Kickflip, Heelflip, Pop Shuvit, 360 Flip, Hardflip, Inward Heelflip, Manual, DarkCatch, Underflip).
- **Физика и грайнды**: симуляция скольжений по рейлам и граням (50-50, Darkslide) с тактильной отдачей через Telegram HapticFeedback.
- **Кастомизация деки по фото**: загрузка любого изображения из галереи смартфона на нижнюю плоскость 3D-деки.
- **Генератор спотов по фото**: автоматическое построение катабельной 3D-грани с коупингом из фотографии уличного объекта.
- **Crash Lab**: рэгдолл-физика падений с подсчетом перегрузок (G-force).

## Стек
- TypeScript + Vite
- Three.js
- Rapier3D (@dimforge/rapier3d-compat)
- @tma.js/sdk

## Запуск и сборка
- Установка зависимостей: `npm install`
- Дев-сервер: `npm run dev`
- Сборка продакшн-билда: `npm run build`
