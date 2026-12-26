// Ajuste da foto do personagem: arrastar para enquadrar, zoom por controle ou roda do mouse.
// Gera o mesmo JPEG 192×192 que o corte automático gerava (cabe no limite de imagem de peão do servidor).
import { $, icons } from '../dom';

const VIEW = 260,
  OUT = 192;

export function cropImage(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.onload = () => start(img, url, resolve);
    img.src = url;
  });
}

function start(img: HTMLImageElement, url: string, resolve: (v: string | null) => void): void {
  const base = VIEW / Math.min(img.width, img.height); // escala em que a imagem apenas cobre o quadro
  let zoom = 1,
    ox = 0,
    oy = 0; // ox/oy: deslocamento do centro da imagem

  const clampPos = () => {
    const mx = Math.max(0, (img.width * base * zoom - VIEW) / 2),
      my = Math.max(0, (img.height * base * zoom - VIEW) / 2);
    ox = Math.max(-mx, Math.min(mx, ox));
    oy = Math.max(-my, Math.min(my, oy));
  };
  const draw = (c: HTMLCanvasElement, size: number) => {
    const g = c.getContext('2d')!,
      k = size / VIEW,
      s = base * zoom * k;
    g.fillStyle = '#222329';
    g.fillRect(0, 0, size, size); // fundo para PNG com transparência
    g.drawImage(
      img,
      size / 2 + ox * k - (img.width * s) / 2,
      size / 2 + oy * k - (img.height * s) / 2,
      img.width * s,
      img.height * s,
    );
  };

  const back = document.createElement('div');
  back.className = 'dlg-back';
  back.innerHTML = `
  <div class="dlg crop" role="dialog" aria-modal="true" aria-label="Ajustar foto">
    <h3>Ajustar foto</h3>
    <p class="dlg-msg">Arraste para enquadrar e use o zoom. A parte dentro do círculo é a que aparece no peão.</p>
    <div class="crop-stage" id="cropStage"><canvas id="cropCv" width="${VIEW}" height="${VIEW}"></canvas><i class="crop-ring"></i></div>
    <label class="crop-zoom"><span data-lucide="zoom-out"></span><input id="cropZoom" type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><span data-lucide="zoom-in"></span></label>
    <div class="dlg-actions"><button type="button" data-reset>Centralizar</button><button type="button" data-cancel>Cancelar</button><button type="button" class="pri" data-ok>Usar foto</button></div>
  </div>`;
  document.body.appendChild(back);
  const cv = $<HTMLCanvasElement>('cropCv'),
    stage = $('cropStage'),
    range = $<HTMLInputElement>('cropZoom');
  const render = () => {
    clampPos();
    draw(cv, VIEW);
  };
  render();

  const setZoom = (z: number) => {
    zoom = Math.max(1, Math.min(4, z));
    range.value = String(zoom);
    render();
  };
  range.oninput = () => setZoom(Number(range.value));
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      setZoom(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    },
    { passive: false },
  );

  let drag: { x: number; y: number; ox: number; oy: number } | null = null;
  stage.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, ox, oy };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('drag');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    ox = drag.ox + e.clientX - drag.x;
    oy = drag.oy + e.clientY - drag.y;
    render();
  });
  const end = () => {
    drag = null;
    stage.classList.remove('drag');
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  const finish = (v: string | null) => {
    document.removeEventListener('keydown', onKey, true);
    URL.revokeObjectURL(url);
    back.classList.add('out');
    setTimeout(() => back.remove(), 140);
    resolve(v);
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finish(null);
    } else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) {
      e.preventDefault();
      e.stopPropagation();
      confirm();
    }
  }
  const confirm = () => {
    const o = document.createElement('canvas');
    o.width = o.height = OUT;
    draw(o, OUT);
    finish(o.toDataURL('image/jpeg', 0.85));
  };
  document.addEventListener('keydown', onKey, true);
  back.addEventListener('mousedown', (e) => {
    if (e.target === back) finish(null);
  });
  back.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-ok]')) confirm();
    else if (t.closest('[data-cancel]')) finish(null);
    else if (t.closest('[data-reset]')) {
      ox = oy = 0;
      setZoom(1);
    }
  });
  icons();
  requestAnimationFrame(() => back.classList.add('in'));
}
