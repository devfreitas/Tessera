import { $, esc, icons } from './dom';
import { S, curScene, sala, send } from './state';

type NoteTab = 'general' | 'npcs' | 'clues' | 'handout';

interface NotesPayload {
  v: 2;
  tabs: Record<'general' | 'npcs' | 'clues', string>;
}

const ENVELOPE_PREFIX = '__TESSERA_NOTES_V2__:';
let activeTab: NoteTab = 'general';
let viewMode: 'edit' | 'read' = 'edit';
let notesTimer: ReturnType<typeof setTimeout> | undefined;
let lastLoadedKey = '';

const isMaster = () => document.body.classList.contains('master');

function emptyTabs(): NotesPayload['tabs'] {
  return { general: '', npcs: '', clues: '' };
}

function parseMasterNotes(raw?: string): NotesPayload['tabs'] {
  if (!raw) return emptyTabs();
  if (raw.startsWith(ENVELOPE_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(ENVELOPE_PREFIX.length)) as Partial<NotesPayload>;
      return {
        general: String(parsed.tabs?.general || ''),
        npcs: String(parsed.tabs?.npcs || ''),
        clues: String(parsed.tabs?.clues || ''),
      };
    } catch {
      return { general: raw, npcs: '', clues: '' };
    }
  }
  return { general: raw, npcs: '', clues: '' };
}

function serializeMasterNotes(tabs: NotesPayload['tabs']): string {
  const hasAny = Boolean(tabs.general || tabs.npcs || tabs.clues);
  if (!hasAny) return '';
  return ENVELOPE_PREFIX + JSON.stringify({ v: 2, tabs });
}

function playerStorageKey(sceneId: string): string {
  return `tessera:player-notes:${sala}:${sceneId}`;
}

function loadPlayerTabs(sceneId: string): NotesPayload['tabs'] {
  try {
    const raw = localStorage.getItem(playerStorageKey(sceneId));
    if (!raw) return emptyTabs();
    const parsed = JSON.parse(raw) as Partial<NotesPayload['tabs']>;
    return {
      general: String(parsed.general || ''),
      npcs: String(parsed.npcs || ''),
      clues: String(parsed.clues || ''),
    };
  } catch {
    return emptyTabs();
  }
}

function savePlayerTabs(sceneId: string, tabs: NotesPayload['tabs']): void {
  try {
    localStorage.setItem(playerStorageKey(sceneId), JSON.stringify(tabs));
  } catch {
    /* ignore quota errors */
  }
}

function getCurrentTabs(): NotesPayload['tabs'] {
  const sc = curScene();
  if (!sc) return emptyTabs();
  return isMaster() ? parseMasterNotes(sc.notes) : loadPlayerTabs(sc.id);
}

function getActiveText(): string {
  const sc = curScene();
  if (!sc) return '';
  if (activeTab === 'handout') return sc.handout || '';
  return getCurrentTabs()[activeTab];
}

function formatInlineMarkdown(escaped: string, query: string): string {
  let out = escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>');

  if (query) {
    const safeQ = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(${safeQ})`, 'gi'), '<mark>$1</mark>');
  }
  return out;
}

function renderMarkdownPreview(): void {
  const preview = $('notesPreview');
  const raw = getActiveText();
  const query = ($<HTMLInputElement>('notesSearchInput')?.value || '').trim();
  const editable = activeTab !== 'handout' || isMaster();

  if (!raw.trim()) {
    preview.innerHTML = `<div class="notes-empty">${
      activeTab === 'handout' && !isMaster()
        ? 'O Mestre ainda não publicou nada no Quadro da Mesa para este cenário.'
        : 'Nenhuma anotação nesta aba ainda. Clique em <b>Editar</b> ou use um modelo acima.'
    }</div>`;
    return;
  }

  const lines = raw.split('\n');
  const htmlLines = lines.map((line, lineIdx) => {
    const checkMatch = line.match(/^(\s*)-\s*\[( |x|X)\]\s*(.*)$/);
    if (checkMatch) {
      const checked = checkMatch[2].toLowerCase() === 'x';
      const label = formatInlineMarkdown(esc(checkMatch[3]), query);
      return `<label class="notes-chk ${checked ? 'done' : ''}"><input type="checkbox" data-line="${lineIdx}" ${
        checked ? 'checked' : ''
      } ${editable ? '' : 'disabled'}><span>${label || '&nbsp;'}</span></label>`;
    }

    if (line.startsWith('### ')) {
      return `<h4>${formatInlineMarkdown(esc(line.slice(4)), query)}</h4>`;
    }
    if (line.startsWith('## ')) {
      return `<h3>${formatInlineMarkdown(esc(line.slice(3)), query)}</h3>`;
    }
    if (line.startsWith('# ')) {
      return `<h2>${formatInlineMarkdown(esc(line.slice(2)), query)}</h2>`;
    }
    if (/^---+$/.test(line.trim())) {
      return '<hr>';
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      return `<div class="notes-li">• ${formatInlineMarkdown(esc(line.slice(2)), query)}</div>`;
    }
    if (!line.trim()) {
      return '<div class="notes-gap"></div>';
    }
    return `<p>${formatInlineMarkdown(esc(line), query)}</p>`;
  });

  preview.innerHTML = htmlLines.join('');

  preview.querySelectorAll<HTMLInputElement>('input[type="checkbox"][data-line]').forEach(cb => {
    cb.onchange = () => {
      const idx = Number(cb.dataset.line);
      const currentLines = getActiveText().split('\n');
      if (currentLines[idx] !== undefined) {
        currentLines[idx] = currentLines[idx].replace(
          /^(\s*-\s*\[)( |x|X)(\])/,
          `$1${cb.checked ? 'x' : ' '}$3`
        );
        persistTabContent(currentLines.join('\n'), true);
        renderMarkdownPreview();
      }
    };
  });
}

function updateSearchCounter(): void {
  const input = $<HTMLInputElement>('notesSearchInput');
  const badge = $('notesSearchCount');
  if (!input || !badge) return;
  const q = input.value.trim().toLowerCase();
  if (!q) {
    badge.textContent = '0';
    return;
  }
  const text = getActiveText().toLowerCase();
  let count = 0;
  let pos = 0;
  while ((pos = text.indexOf(q, pos)) !== -1) {
    count++;
    pos += q.length;
  }
  badge.textContent = String(count);
}

function updateStats(text: string): void {
  const stats = $('notesStats');
  if (stats) stats.textContent = `${text.length} caracteres`;
}

function syncUIState(forceReplaceTextarea = false): void {
  const sc = curScene();
  const txt = $<HTMLTextAreaElement>('notesTxt');
  const preview = $('notesPreview');
  const scopeHint = $('notesScopeHint');
  const tplBox = $('notesTemplates');
  const modeEditBtn = $('notesModeEdit');
  const modeReadBtn = $('notesModeRead');

  $('notesScene').textContent = sc ? sc.name : '';

  document.querySelectorAll<HTMLButtonElement>('#notes .ntab').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.ntab === activeTab);
  });

  const master = isMaster();
  const isHandout = activeTab === 'handout';
  const canEdit = !isHandout || master;

  if (!canEdit && viewMode === 'edit') {
    viewMode = 'read';
  }

  modeEditBtn.style.display = canEdit ? '' : 'none';
  tplBox.style.display = canEdit && viewMode === 'edit' ? 'inline-flex' : 'none';
  modeEditBtn.classList.toggle('on', viewMode === 'edit');
  modeReadBtn.classList.toggle('on', viewMode === 'read');

  if (isHandout) {
    scopeHint.textContent = master
      ? 'Quadro da Mesa · Tudo aqui é sincronizado em tempo real com todos os jogadores.'
      : 'Quadro da Mesa · Pistas, cartas e avisos publicados pelo Mestre.';
  } else {
    scopeHint.textContent = master
      ? 'Privado do Mestre · Apenas você visualiza esta aba neste cenário.'
      : 'Caderno Pessoal · Salvo no seu navegador para esta campanha.';
  }

  const value = getActiveText();
  const key = `${S.current}:${activeTab}:${master ? 'gm' : 'pl'}`;

  if (forceReplaceTextarea || lastLoadedKey !== key || document.activeElement !== txt) {
    txt.value = value;
  }
  lastLoadedKey = key;

  txt.readOnly = !canEdit;
  txt.style.display = viewMode === 'edit' ? 'block' : 'none';
  preview.style.display = viewMode === 'read' ? 'block' : 'none';

  if (viewMode === 'read') {
    renderMarkdownPreview();
  }
  updateStats(value);
  updateSearchCounter();
}

function persistTabContent(value: string, immediate = false): void {
  const sc = curScene();
  const id = S.current;
  if (!sc || !id) return;

  updateStats(value);
  updateSearchCounter();
  $('notesSt').textContent = 'Salvando…';

  if (activeTab === 'handout') {
    if (!isMaster()) return;
    sc.handout = value;
    clearTimeout(notesTimer);
    const commit = () => {
      send({ type: 'setHandout', id, handout: value });
      $('notesSt').textContent = 'Publicado para a mesa';
    };
    if (immediate) commit();
    else notesTimer = setTimeout(commit, 450);
    return;
  }

  if (isMaster()) {
    const tabs = parseMasterNotes(sc.notes);
    tabs[activeTab] = value;
    const serialized = serializeMasterNotes(tabs);
    sc.notes = serialized;
    clearTimeout(notesTimer);
    const commit = () => {
      send({ type: 'setNotes', id, notes: serialized });
      $('notesSt').textContent = 'Salvo automaticamente';
    };
    if (immediate) commit();
    else notesTimer = setTimeout(commit, 500);
  } else {
    const tabs = loadPlayerTabs(id);
    tabs[activeTab] = value;
    savePlayerTabs(id, tabs);
    $('notesSt').textContent = 'Salvo localmente';
  }
}

function insertTemplate(kind: string): void {
  const txt = $<HTMLTextAreaElement>('notesTxt');
  if (txt.readOnly) return;

  const today = new Date().toLocaleDateString('pt-BR');
  const templates: Record<string, string> = {
    session: `\n## Sessão · ${today}\n- [ ] Objetivo principal:\n- **Eventos-chave:** \n- **Recompensas / Pistas:** \n`,
    npc: `\n### NPC: Nome\n- **Papel / Facção:** \n- **Aparência & Trejeito:** \n- **Motivação / Segredo:** \n`,
    check: `\n- [ ] `,
  };

  const snippet = templates[kind] || '';
  const start = txt.selectionStart ?? txt.value.length;
  const end = txt.selectionEnd ?? txt.value.length;
  const next = txt.value.slice(0, start) + snippet + txt.value.slice(end);
  txt.value = next;

  if (viewMode !== 'edit') {
    viewMode = 'edit';
  }
  persistTabContent(next, true);
  syncUIState(true);
  txt.focus();
  const cursor = start + snippet.length;
  txt.setSelectionRange(cursor, cursor);
}

function exportNotebookMarkdown(): void {
  const sc = curScene();
  const tabs = getCurrentTabs();
  const sceneTitle = sc?.name || 'Cenario';
  const handout = sc?.handout || '';

  const content = [
    `# TESSERA · Caderno de Notas (${sceneTitle})`,
    `Exportado em ${new Date().toLocaleString('pt-BR')}`,
    '',
    '## Geral',
    tabs.general || '_Sem anotações._',
    '',
    '## NPCs & Ficha',
    tabs.npcs || '_Sem anotações._',
    '',
    '## Missões & Pistas',
    tabs.clues || '_Sem anotações._',
    '',
    '## Quadro da Mesa (Compartilhado)',
    handout || '_Sem publicações._',
    '',
  ].join('\n');

  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tessera-notas-${sceneTitle.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function loadNotes(): void {
  syncUIState(true);
}

export function refreshNotesFromSync(): void {
  if ($('notes').style.display === 'flex' && activeTab === 'handout') {
    syncUIState(true);
  }
}

export function initNotes(): void {
  const txt = $<HTMLTextAreaElement>('notesTxt');

  txt.oninput = () => {
    persistTabContent(txt.value, false);
  };

  document.querySelectorAll<HTMLButtonElement>('#notes .ntab').forEach(btn => {
    btn.onclick = () => {
      const next = (btn.dataset.ntab as NoteTab) || 'general';
      activeTab = next;
      if (next === 'handout' && !isMaster()) viewMode = 'read';
      syncUIState(true);
    };
  });

  $('notesModeEdit').onclick = () => {
    if (activeTab === 'handout' && !isMaster()) return;
    viewMode = 'edit';
    syncUIState(true);
    txt.focus();
  };

  $('notesModeRead').onclick = () => {
    viewMode = 'read';
    syncUIState(true);
  };

  document.querySelectorAll<HTMLButtonElement>('#notesTemplates button[data-tpl]').forEach(btn => {
    btn.onclick = () => insertTemplate(btn.dataset.tpl || '');
  });

  $('notesSearchBtn').onclick = () => {
    const bar = $('notesSearchBar');
    const opening = bar.style.display === 'none';
    bar.style.display = opening ? 'flex' : 'none';
    if (opening) {
      const inp = $<HTMLInputElement>('notesSearchInput');
      inp.focus();
      inp.select();
    } else {
      $<HTMLInputElement>('notesSearchInput').value = '';
      if (viewMode === 'read') renderMarkdownPreview();
      updateSearchCounter();
    }
  };

  $('notesSearchClose').onclick = () => {
    $('notesSearchBar').style.display = 'none';
    $<HTMLInputElement>('notesSearchInput').value = '';
    if (viewMode === 'read') renderMarkdownPreview();
    updateSearchCounter();
  };

  $<HTMLInputElement>('notesSearchInput').oninput = () => {
    updateSearchCounter();
    if (viewMode === 'read') renderMarkdownPreview();
  };

  $('notesExportBtn').onclick = () => exportNotebookMarkdown();

  $('notesBtn').onclick = () => {
    const open = $('notes').style.display !== 'flex';
    $('notes').style.display = open ? 'flex' : 'none';
    if (open) {
      syncUIState(true);
      icons();
    }
  };

  $('notesX').onclick = () => {
    $('notes').style.display = 'none';
  };
}
