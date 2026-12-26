/**
 * Tamanho do mapa: é uma configuração da campanha (tela de configurações), não da mesa.
 * Ao aplicar, todos os cenários passam a ter o mesmo tamanho.
 */
import { clampDim, dimsOf } from '../../src/shared/constants';
import type { Scene } from '../../src/shared/types';
import { sendScene } from './net';
import { flush, rooms } from './room';
import { KEY, store } from '../core/store';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** redimensiona um cenário; devolve false se ele já tinha esse tamanho */
export function resizeScene(scenes: Scene[], sc: Scene, toCols: number, toRows: number): boolean {
  const { cols, rows } = dimsOf(sc),
    nc = clampDim(toCols),
    nr = clampDim(toRows);
  if (nc === cols && nr === rows) return false;
  // a névoa e os peões acompanham o canto superior esquerdo; o que sair do mapa é recortado
  sc.fog = (sc.fog || [])
    .filter((i) => i % cols < nc && Math.floor(i / cols) < nr)
    .map((i) => Math.floor(i / cols) * nc + (i % cols));
  (sc.tokens || []).forEach((t) => {
    const z = t.size || 1;
    t.col = clamp(t.col, 0, nc - z);
    t.row = clamp(t.row, 0, nr - z);
  });
  (sc.areas || []).forEach((a) => {
    a.x = Math.min(a.x, nc);
    a.y = Math.min(a.y, nr);
  });
  if (sc.portals) {
    sc.portals = sc.portals.filter((p) => p.col < nc && p.row < nr);
    if (!sc.portals.length) delete sc.portals;
  }
  for (const o of scenes)
    if (o.portals)
      for (const p of o.portals)
        if (p.to === sc.id) {
          p.tc = Math.min(p.tc, nc - 1);
          p.tr = Math.min(p.tr, nr - 1);
        }
  if (nc === 21 && nr === 12) {
    delete sc.cols;
    delete sc.rows;
  } else {
    sc.cols = nc;
    sc.rows = nr;
  }
  return true;
}

const resizeAll = (scenes: Scene[], cols: number, rows: number) =>
  scenes.reduce((changed, sc) => resizeScene(scenes, sc, cols, rows) || changed, false);

/**
 * Aplica o tamanho a todos os cenários da campanha. Com a mesa aberta, quem está nela vê na hora.
 * Com a mesa fechada, altera o estado gravado; erros de leitura sobem, para nunca sobrescrever cenários.
 */
export async function applyMapSize(campaignId: string, cols: number, rows: number): Promise<void> {
  let live = rooms.get(campaignId);
  if (!live) {
    const raw = await store.get(KEY(campaignId));
    live = rooms.get(campaignId); // alguém pode ter aberto a mesa enquanto líamos
    if (!live) {
      if (!raw) return; // mesa nunca aberta: o tamanho vale quando ela nascer
      const state = JSON.parse(raw) as { scenes?: Scene[] };
      if (state.scenes && resizeAll(state.scenes, cols, rows)) await store.set(KEY(campaignId), JSON.stringify(state));
      return;
    }
  }
  await live.ready;
  if (!resizeAll(live.scenes, cols, rows)) return;
  live.undo = live.undo.filter((u) => u.t !== 'fog' && u.t !== 'move'); // desfazer de antes já não vale
  sendScene(live);
  await flush(live);
}
