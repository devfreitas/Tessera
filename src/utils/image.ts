import { AVATAR_MAX_CHARS } from '../shared/avatar';

/** lê como data: URL, que continua válida enquanto a imagem é exibida no ajuste (e é aceita pela CSP) */
const readImage = (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const fail = () => reject(new Error('Não foi possível ler essa imagem.'));
    const reader = new FileReader();
    reader.onerror = fail;
    reader.onload = () => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = fail;
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

/** abre um arquivo de foto aceito (JPEG, PNG ou WebP) */
export async function openPhoto(file: File): Promise<HTMLImageElement> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Escolha uma imagem JPEG, PNG ou WebP.');
  const img = await readImage(file);
  if (!Math.min(img.naturalWidth, img.naturalHeight)) throw new Error('Imagem inválida.');
  return img;
}

/** grava um quadrado da imagem como JPEG pequeno o bastante para foto de perfil */
export function squareFrom(
  img: HTMLImageElement,
  { sx, sy, side }: { sx: number; sy: number; side: number },
  background = '#1b1b1f',
): string {
  const size = Math.max(1, Math.min(360, Math.round(side)));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.fillStyle = background; // PNG transparente não vira preto
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  for (const quality of [0.86, 0.76, 0.64, 0.5]) {
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= AVATAR_MAX_CHARS) return out;
  }
  throw new Error('A imagem é muito detalhada. Tente outra.');
}

/** Recorta o centro em quadrado, para a foto de perfil da campanha. */
export async function squareAvatar(file: File, background?: string): Promise<string> {
  const img = await openPhoto(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  return squareFrom(img, { sx: (img.naturalWidth - side) / 2, sy: (img.naturalHeight - side) / 2, side }, background);
}

/** reduz uma imagem dos Documentos para caber no limite do servidor (~850 mil caracteres em base64) */
export async function fitImage(file: File): Promise<string> {
  const img = await openPhoto(file);
  let max = 1400,
    quality = 0.85;
  for (let attempt = 0; attempt < 7; attempt++) {
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length < 820_000) return out;
    max *= 0.78;
    quality = Math.max(0.55, quality - 0.05);
  }
  throw new Error('Imagem grande demais.');
}
