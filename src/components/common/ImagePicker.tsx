import React, { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide';
import { Icon } from './Icon';

interface Props {
  /** imagem já escolhida (data: URL) */
  value: string | null;
  onFile: (file: File) => void;
}

/** Campo para escolher ou arrastar uma imagem. O desenho está em styles/filebox.css (o tabuleiro usa o mesmo). */
export const ImagePicker: React.FC<Props> = ({ value, onFile }) => {
  const [over, setOver] = useState(false);

  // soltar o arquivo fora do campo não pode fazer o navegador abrir a imagem e sair da página
  useEffect(() => {
    const stop = (e: DragEvent) => e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  return (
    <label
      className={`filebox${value ? ' has-image' : ''}${over ? ' is-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
      {value && <img src={value} alt="Prévia da imagem escolhida" />}
      <span className="filebox-icon">
        <Icon node={ImagePlus} />
      </span>
      <span className="filebox-title">{value ? 'Trocar imagem' : 'Escolher imagem'}</span>
      <span className="filebox-hint">ou arraste para cá (PNG, JPG ou WebP)</span>
    </label>
  );
};
