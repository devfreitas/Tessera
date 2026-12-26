import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide';
import { Icon } from './Icon';
import { CROP_MAX_ZOOM, clampCrop, cropRect, cropScale, type Crop } from '../../utils/crop';
import { squareFrom } from '../../utils/image';

const FRAME = 240;
const CENTER: Crop = { zoom: 1, x: 0, y: 0 };

interface Props {
  image: HTMLImageElement;
  initial?: Crop;
  onUse: (dataUrl: string, crop: Crop) => void;
  onCancel: () => void;
}

/** A pessoa arrasta e aproxima a foto; o que fica dentro do círculo é o que aparece no perfil. */
export const PhotoCropper: React.FC<Props> = ({ image, initial = CENTER, onUse, onCancel }) => {
  const width = image.naturalWidth,
    height = image.naturalHeight;
  const [crop, setCrop] = useState(initial);
  const [error, setError] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; from: Crop } | null>(null);

  const move = (next: (c: Crop) => Crop) => setCrop((c) => clampCrop(next(c), width, height, FRAME));
  const zoomTo = (zoom: (z: number) => number) =>
    move((c) => {
      const z = Math.min(CROP_MAX_ZOOM, Math.max(1, zoom(c.zoom)));
      return { zoom: z, x: c.x * (z / c.zoom), y: c.y * (z / c.zoom) }; // aproxima em torno do centro do quadro
    });

  // a roda do mouse precisa de um ouvinte não passivo para a página não rolar junto
  const wheel = useRef(zoomTo);
  wheel.current = zoomTo;
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    el.focus();
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      wheel.current((z) => z * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 24 : 6;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (arrows[e.key]) {
      e.preventDefault();
      move((c) => ({ ...c, x: c.x + arrows[e.key][0], y: c.y + arrows[e.key][1] }));
    } else if (e.key === '+' || e.key === '=') zoomTo((z) => z * 1.1);
    else if (e.key === '-') zoomTo((z) => z / 1.1);
  };

  const scale = cropScale(crop.zoom, width, height, FRAME);
  const use = () => {
    try {
      onUse(squareFrom(image, cropRect(crop, width, height, FRAME)), crop);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível processar a imagem.');
    }
  };

  return (
    <div className="tc-crop">
      <div
        ref={stage}
        className="tc-crop-stage"
        style={{ width: FRAME, height: FRAME }}
        tabIndex={0}
        role="group"
        aria-label="Enquadramento da foto. Arraste ou use as setas para mover; mais e menos para o zoom."
        onKeyDown={onKey}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, from: crop };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) move((c) => ({ ...c, x: d.from.x + e.clientX - d.x, y: d.from.y + e.clientY - d.y }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <img
          src={image.src}
          alt=""
          draggable={false}
          style={{
            width: width * scale,
            height: height * scale,
            left: FRAME / 2 + crop.x - (width * scale) / 2,
            top: FRAME / 2 + crop.y - (height * scale) / 2,
          }}
        />
        <i aria-hidden="true" />
      </div>
      <label className="tc-crop-zoom">
        <Icon node={ZoomOut} size="16" />
        <input
          type="range"
          min={1}
          max={CROP_MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          aria-label="Zoom"
          onChange={(e) => zoomTo(() => Number(e.target.value))}
        />
        <Icon node={ZoomIn} size="16" />
      </label>
      <p className="tc-crop-hint">Arraste para enquadrar. O que está dentro do círculo aparece no seu perfil.</p>
      {error && (
        <p className="tc-error" role="alert">
          {error}
        </p>
      )}
      <div className="tc-dialog-actions">
        <button type="button" className="tc-btn line" onClick={() => setCrop(CENTER)}>
          Centralizar
        </button>
        <button type="button" className="tc-btn line" onClick={onCancel}>
          Voltar
        </button>
        <button type="button" className="tc-btn fill" onClick={use}>
          Usar foto
        </button>
      </div>
    </div>
  );
};
