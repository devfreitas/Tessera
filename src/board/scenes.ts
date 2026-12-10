import { $, esc, icons, toast } from './dom';
import { S, send } from './state';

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
  $('sAdd').onclick = () => { const n = prompt('Nome do novo cenário:'); if (n !== null) send({ type: 'addScene', name: n }); };
  $('sRen').onclick = () => {
    const s = S.scenes.find(x => x.id === S.current), n = s && prompt('Novo nome:', s.name);
    if (n && S.current) send({ type: 'renameScene', id: S.current, name: n });
  };
  $('sDel').onclick = () => {
    const s = S.scenes.find(x => x.id === S.current);
    if (s && S.current && confirm('Excluir o cenário "' + s.name + '"?')) send({ type: 'deleteScene', id: S.current });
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
