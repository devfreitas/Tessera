// Janela única de criação e edição do painel Documentos: a pessoa escolhe para onde o conteúdo vai.
import type { Handout } from '../../shared/types';
import { ARCHIVE_TEXT_MAX, ARCHIVE_TITLE_MAX, type ArchiveEntry } from '../../shared/archive';
import { fitImage } from '../../utils/image';
import { esc, icons, toast } from '../dom';
import { getPlayers } from '../table/chat';
import { S, send } from '../state';

export type Dest = 'mesa' | 'STORY' | 'CHARACTER' | 'PHOTO';

interface DestDef {
  label: string;
  hint: string;
  name: string;
  namePh: string;
  text: string;
  textPh: string;
  gmOnly: boolean;
}
const DESTS: Record<Dest, DestDef> = {
  mesa: {
    label: 'Documento da mesa',
    hint: 'Só quem você escolher vê.',
    name: 'Título',
    namePh: 'Ex.: Carta do barão',
    text: 'Conteúdo',
    textPh: 'O texto que os jogadores vão ler.',
    gmOnly: true,
  },
  STORY: {
    label: 'História',
    hint: 'Um capítulo que todos da campanha leem.',
    name: 'Título do capítulo',
    namePh: 'Ex.: O chamado de Valdris',
    text: 'Texto do capítulo',
    textPh: 'Acontecimentos, pistas e o que o grupo precisa lembrar.',
    gmOnly: true,
  },
  CHARACTER: {
    label: 'Personagem',
    hint: 'Todos da campanha podem conhecer.',
    name: 'Nome do personagem',
    namePh: 'Ex.: Elara, a guardiã',
    text: 'História e informações',
    textPh: 'Quem é, de onde vem, o que quer.',
    gmOnly: false,
  },
  PHOTO: {
    label: 'Galeria',
    hint: 'Uma imagem para todos da campanha.',
    name: 'Legenda',
    namePh: 'Ex.: O grupo em Porto Cinzento',
    text: '',
    textPh: '',
    gmOnly: false,
  },
};

const destsFor = (master: boolean): Dest[] => (Object.keys(DESTS) as Dest[]).filter((d) => master || !DESTS[d].gmOnly);

/** janela simples com fundo escuro; `keep` decide se Esc ou clique fora podem fechar */
export function modal(html: string, wide = false, keep?: () => boolean): { box: HTMLElement; close: () => void } {
  const back = document.createElement('div');
  back.className = 'dlg-back';
  back.innerHTML = `<div class="dlg ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  const box = back.firstElementChild as HTMLElement;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (!keep?.()) close();
    }
  };
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    back.classList.remove('in');
    setTimeout(() => back.remove(), 140);
  };
  document.addEventListener('keydown', onKey, true);
  back.addEventListener('mousedown', (e) => {
    if (e.target === back && !keep?.()) close();
  });
  document.body.appendChild(back);
  icons();
  requestAnimationFrame(() => back.classList.add('in'));
  return { box, close };
}

interface Opts {
  dest: Dest;
  handout?: Handout;
  entry?: ArchiveEntry;
  /** grava no arquivo da campanha; lança com a mensagem do servidor */
  saveEntry: (
    entry: ArchiveEntry | undefined,
    body: { kind: ArchiveEntry['kind']; title: string; content: string; imageData: string | null },
  ) => Promise<void>;
  onDone?: (dest: Dest) => void;
}

export function compose({ dest: initial, handout, entry, saveEntry, onDone }: Opts): void {
  const editing = !!(handout || entry);
  const options = editing ? [initial] : destsFor(S.master);
  let dest: Dest = options.includes(initial) ? initial : options[0];
  let kind: 'text' | 'image' = handout?.kind ?? 'text';
  let imageData = handout?.kind === 'image' ? handout.body : (entry?.imageData ?? '');
  let dirty = false,
    busy = false;
  const online = getPlayers().filter((p) => p.role === 'PLAYER');
  const chosen = new Set(handout && Array.isArray(handout.to) ? handout.to : []);
  const audience0 = !handout ? 'all' : handout.to === 'all' ? 'all' : handout.to.length ? 'some' : 'draft';

  const { box, close } = modal(
    `
    <h3>${editing ? 'Editar' : 'Criar'}</h3>
    ${editing ? '' : `<div class="dlg-field"><span>Onde publicar</span><div class="cp-dest" role="radiogroup" aria-label="Onde publicar">${options.map((d) => `<button type="button" role="radio" data-dest="${d}">${DESTS[d].label}</button>`).join('')}</div><small id="cpHint"></small></div>`}
    <label class="dlg-field"><span id="cpNameLabel"></span><input id="cpTitle" type="text" value="${esc(handout?.title ?? entry?.title ?? '')}"></label>
    <div class="ho-seg" id="cpKind" role="radiogroup" aria-label="Tipo"><button type="button" data-k="text">Texto</button><button type="button" data-k="image">Imagem</button></div>
    <label class="dlg-field" id="cpTextWrap"><span id="cpTextLabel"></span><textarea id="cpBody" rows="7">${esc(handout?.kind === 'text' ? handout.body : (entry?.content ?? ''))}</textarea></label>
    <div class="dlg-field" id="cpImgWrap"><span id="cpImgLabel">Imagem</span>
      <label class="filebox${imageData ? ' has-image' : ''}" id="cpDrop">
        <input id="cpFile" type="file" accept="image/png,image/jpeg,image/webp">
        <img id="cpPrev" alt="Prévia da imagem escolhida" ${imageData ? `src="${imageData}"` : ''}>
        <span class="filebox-icon"><span data-lucide="image-plus"></span></span>
        <span class="filebox-title" id="cpFileTitle">${imageData ? 'Trocar imagem' : 'Escolher imagem'}</span>
        <span class="filebox-hint">ou arraste para cá (PNG, JPG ou WebP)</span>
      </label>
    </div>
    <div class="dlg-field" id="cpAud"><span>Quem pode ver</span>
      <div class="ho-aud">
        <label><input type="radio" name="cpAud" value="all"> Todos os jogadores</label>
        <label><input type="radio" name="cpAud" value="some"> Jogadores escolhidos</label>
        <div id="cpPick" class="ho-pick">${online.length ? online.map((p) => `<label><input type="checkbox" value="${esc(p.id)}" ${chosen.has(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('') : '<small>Nenhum jogador conectado agora. Quem estiver online aparece aqui.</small>'}</div>
        <label><input type="radio" name="cpAud" value="draft"> Rascunho (só eu vejo)</label>
      </div>
    </div>
    <small class="dlg-err" id="cpErr" role="alert" hidden></small>
    <div class="dlg-actions"><button type="button" data-cancel>Cancelar</button><button type="button" data-ok class="pri">${editing ? 'Salvar' : 'Publicar'}</button></div>`,
    true,
    () => dirty || busy,
  ); // não perde um capítulo digitado por um clique fora

  const q = <T extends HTMLElement>(s: string) => box.querySelector(s) as T;
  const title = q<HTMLInputElement>('#cpTitle'),
    body = q<HTMLTextAreaElement>('#cpBody');
  const fail = (t: string) => {
    const e = q('#cpErr');
    e.textContent = t;
    e.hidden = !t;
  };
  const show = (s: string, on: boolean) => {
    q(s).style.display = on ? '' : 'none';
  };

  const sync = () => {
    const def = DESTS[dest],
      mesa = dest === 'mesa';
    box.querySelectorAll<HTMLElement>('[data-dest]').forEach((b) => {
      const on = b.dataset.dest === dest;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
    box.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => b.classList.toggle('on', b.dataset.k === kind));
    if (!editing) q('#cpHint').textContent = def.hint;
    q('#cpNameLabel').textContent = def.name;
    title.placeholder = def.namePh;
    title.maxLength = mesa ? 60 : ARCHIVE_TITLE_MAX;
    q('#cpTextLabel').textContent = def.text;
    body.placeholder = def.textPh;
    body.maxLength = mesa ? 8000 : ARCHIVE_TEXT_MAX;
    q('#cpImgLabel').textContent = dest === 'CHARACTER' ? 'Retrato (opcional)' : 'Imagem';
    show('#cpKind', mesa);
    show('#cpTextWrap', mesa ? kind === 'text' : dest !== 'PHOTO');
    show('#cpImgWrap', mesa ? kind === 'image' : dest !== 'STORY');
    show('#cpAud', mesa);
    show('#cpPick', box.querySelector<HTMLInputElement>('input[name=cpAud]:checked')?.value === 'some');
  };

  box.querySelectorAll<HTMLInputElement>('input[name=cpAud]').forEach((r) => {
    r.checked = r.value === audience0;
    r.onchange = sync;
  });
  box.querySelectorAll<HTMLElement>('[data-dest]').forEach(
    (b) =>
      (b.onclick = () => {
        dest = b.dataset.dest as Dest;
        fail('');
        sync();
      }),
  );
  box.querySelectorAll<HTMLElement>('[data-k]').forEach(
    (b) =>
      (b.onclick = () => {
        kind = b.dataset.k as 'text' | 'image';
        sync();
      }),
  );
  box.addEventListener('input', () => {
    dirty = true;
  });
  const pick = async (f?: File) => {
    if (!f) return;
    try {
      imageData = await fitImage(f);
      q<HTMLImageElement>('#cpPrev').src = imageData;
      q('#cpDrop').classList.add('has-image');
      q('#cpFileTitle').textContent = 'Trocar imagem';
      dirty = true;
      fail('');
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Não foi possível usar essa imagem.');
    }
  };
  q<HTMLInputElement>('#cpFile').onchange = (e) => {
    const input = e.target as HTMLInputElement;
    void pick(input.files?.[0]);
    input.value = '';
  };
  // arrastar e soltar; fora do campo, o navegador não pode abrir o arquivo e sair da mesa
  const drop = q('#cpDrop');
  const backdrop = box.parentElement as HTMLElement;
  backdrop.addEventListener('dragover', (e) => e.preventDefault());
  backdrop.addEventListener('drop', (e) => e.preventDefault());
  drop.addEventListener('dragover', () => drop.classList.add('is-over'));
  drop.addEventListener('dragleave', (e) => {
    if (!drop.contains(e.relatedTarget as Node | null)) drop.classList.remove('is-over');
  });
  drop.addEventListener('drop', (e) => {
    drop.classList.remove('is-over');
    void pick(e.dataTransfer?.files[0]);
  });
  q('[data-cancel]').onclick = close;
  q('[data-ok]').onclick = async () => {
    const name = title.value.trim(),
      text = body.value.trim();
    if (!name)
      return fail(dest === 'CHARACTER' ? 'Dê um nome ao personagem.' : 'Adicione um título antes de publicar.');
    if (dest === 'mesa') {
      const content = kind === 'image' ? imageData : body.value;
      if (!content.trim()) return fail(kind === 'image' ? 'Escolha uma imagem.' : 'Escreva o conteúdo.');
      const mode = box.querySelector<HTMLInputElement>('input[name=cpAud]:checked')?.value;
      const to: 'all' | string[] =
        mode === 'all'
          ? 'all'
          : mode === 'some'
            ? [...box.querySelectorAll<HTMLInputElement>('#cpPick input:checked')].map((i) => i.value)
            : [];
      send({ type: 'handoutSave', id: handout?.id, title: name, kind, body: content, to });
    } else {
      if (dest !== 'PHOTO' && !text) return fail('Escreva o texto antes de publicar.');
      if (dest === 'PHOTO' && !imageData) return fail('Escolha uma imagem para publicar.');
      const ok = q<HTMLButtonElement>('[data-ok]');
      busy = true;
      ok.disabled = true;
      fail('');
      try {
        await saveEntry(entry, {
          kind: dest,
          title: name,
          content: dest === 'PHOTO' ? '' : text,
          imageData: dest === 'STORY' ? (entry?.imageData ?? null) : imageData || null,
        });
      } catch (err) {
        fail(err instanceof Error ? err.message : 'Não foi possível salvar.');
        busy = false;
        ok.disabled = false;
        return;
      }
      toast(editing ? 'Alterações salvas.' : `Publicado em ${esc(DESTS[dest].label)}.`);
    }
    close();
    onDone?.(dest);
  };
  sync();
  setTimeout(() => title.focus(), 60);
}
