import { $, esc, icons, toast } from './dom';
import { COLS, ROWS, S, send } from './state';
import { MAP_PRESETS, presetOf } from '../shared/constants';
import { askChoice, askConfirm, askText } from './dialog';

function renderImportList(): void {
  const src = S.scenes.find(s => s.id === $<HTMLSelectElement>('impFrom').value);
  const toks = (src && src.tokens) || [];
  const here = new Set(S.tokens.map(x => x.gid || x.id));
  $<HTMLInputElement>('impAll').checked = true;
  $('impList').innerHTML = toks.length
    ? toks.map(t => `<label class="imp-item"><input type="checkbox" value="${esc(t.id)}" checked><span class="imp-dot" style="background:${esc(t.color)}"></span><span>${esc(t.name)}</span>${here.has(t.gid || t.id) ? '<small class="imp-here">(já está aqui)</small>' : ''}</label>`).join('')
    : '<span class="imp-empty">Nenhum personagem neste cenário.</span>';
  $('impCount').textContent = `${toks.length} encontrado(s)`;
}

export function initScenes(): void {
  $<HTMLSelectElement>('sceneSel').onchange = e => send({ type: 'switchScene', id: (e.target as HTMLSelectElement).value });
  $('sAdd').onclick = async () => {
    const n = await askText({ title: 'Novo cenário', label: 'Nome do cenário', placeholder: 'Ex.: Taverna do Javali', confirmText: 'Criar cenário' });
    if (n) send({ type: 'addScene', name: n });
  };
  $('sRen').onclick = async () => {
    const s = S.scenes.find(x => x.id === S.current);
    if (!s || !S.current) return;
    const n = await askText({ title: 'Renomear cenário', label: 'Novo nome', value: s.name, confirmText: 'Salvar' });
    if (n && n !== s.name) send({ type: 'renameScene', id: S.current, name: n });
  };
  $('sSize').onclick = async () => {
    if (!S.current) return;
    const cur = presetOf(COLS, ROWS);
    const v = await askChoice({
      title: 'Tamanho do mapa',
      message: cur ? `Este cenário é ${cur.label.toLowerCase()} (${COLS} × ${ROWS}).` : `Este cenário tem tamanho personalizado (${COLS} × ${ROWS}).`,
      choices: MAP_PRESETS.map(p => ({ label: `${p.label} (${p.cols} × ${p.rows}) - ${p.hint}`, value: p.key, primary: cur?.key === p.key })),
      cancelText: 'Cancelar',
    });
    const p = MAP_PRESETS.find(x => x.key === v);
    if (!p || (p.cols === COLS && p.rows === ROWS)) return;
    if ((p.cols < COLS || p.rows < ROWS) && !(await askConfirm({ title: 'Reduzir o mapa', message: 'Personagens, névoa e áreas fora do novo tamanho serão ajustados ou descartados.', confirmText: 'Reduzir', danger: true }))) return;
    send({ type: 'setGrid', cols: p.cols, rows: p.rows });
  };
  $('sDel').onclick = async () => {
    const s = S.scenes.find(x => x.id === S.current);
    if (!s || !S.current) return;
    const id = S.current;
    const ok = await askConfirm({ title: 'Excluir cenário', message: `“${s.name}” e os personagens dele serão apagados. Isso não pode ser desfeito.`, confirmText: 'Excluir', danger: true });
    if (ok) send({ type: 'deleteScene', id });
  };

  // trazer personagens de outro cenário
  $('impFrom').onchange = renderImportList;
  $('impAll').onchange = () => $('impList').querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(c => { c.checked = $<HTMLInputElement>('impAll').checked; });
  $('sImport').onclick = () => {
    const others = S.scenes.filter(s => s.id !== S.current);
    if (!others.length) return toast('Crie outro cenário primeiro para poder trazer personagens.');
    $('impFrom').innerHTML = others.map(s => `<option value="${esc(s.id)}">${esc(s.name)} (${(s.tokens || []).length})</option>`).join('');
    renderImportList();
    $('importModal').classList.add('open');
    icons();
  };
  $('impCancel').onclick = () => $('importModal').classList.remove('open');
  $('importModal').querySelectorAll<HTMLElement>('[data-imp]').forEach(b => b.onclick = () => {
    const ids = [...$('impList').querySelectorAll<HTMLInputElement>('input[type=checkbox]:checked')].map(c => c.value);
    if (!ids.length) return toast('Selecione ao menos um personagem.');
    send({ type: 'importTokens', fromSceneId: $<HTMLSelectElement>('impFrom').value, mode: b.dataset.imp as 'duplicate' | 'replace' | 'move', ids });
    $('importModal').classList.remove('open');
  });
}
