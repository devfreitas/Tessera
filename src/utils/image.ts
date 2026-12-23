import { AVATAR_MAX_CHARS } from '../shared/avatar';

const readImage = (file: File) => new Promise<HTMLImageElement>((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const image = new window.Image();
  image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler essa imagem.')); };
  image.src = url;
});

/** Recorta o centro em quadrado e reduz para a foto de perfil da campanha (JPEG). */
export async function squareAvatar(file: File, background = '#1b1b1f'): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Escolha uma imagem JPEG, PNG ou WebP.');
  const img = await readImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  if (!side) throw new Error('Imagem inválida.');
  const size = Math.min(360, side);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.fillStyle = background;   // PNG transparente não vira preto
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
  for (const quality of [0.86, 0.76, 0.64, 0.5]) {
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= AVATAR_MAX_CHARS) return out;
  }
  throw new Error('A imagem é muito detalhada. Tente outra.');
}
