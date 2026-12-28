import * as THREE from 'three';

export function createDefaultDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Яркий стритовый дизайн по умолчанию
  const grad = ctx.createLinearGradient(0, 0, 512, 1024);
  grad.addColorStop(0, '#ff4d00');
  grad.addColorStop(0.5, '#ffcc00');
  grad.addColorStop(1, '#111111');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(256, 512);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('SKATEISTAN', 0, 20);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function applyPhotoToDeck(file: File, onReady: (tex: THREE.CanvasTexture) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d')!;

      // Авто-поворот, если пользователь сфоткал деку горизонтально
      if (img.width > img.height) {
        ctx.save();
        ctx.translate(256, 512);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, -512, -256, 1024, 512);
        ctx.restore();
      } else {
        ctx.drawImage(img, 0, 0, 512, 1024);
      }

      // Легкие потертости по центру от бордслайдов для реализма
      ctx.fillStyle = 'rgba(220, 200, 170, 0.14)';
      ctx.fillRect(40, 380, 432, 260);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      onReady(tex);
    };
    img.src = reader.result as string;
  };
  reader.readAsDataURL(file);
}
