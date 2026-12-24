import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pencil, Plus, Trash2, X } from 'lucide';
import { Icon } from './Icon';
import { ARCHIVE_TEXT_MAX, ARCHIVE_TITLE_MAX, canEditEntry, type ArchiveEntry, type ArchiveKind } from '../shared/archive';
import { fitImage } from '../utils/image';
import './app-shell.css';

const KINDS: Record<ArchiveKind, { tab: string; name: string; text: string; empty: string }> = {
  STORY: { tab: 'História', name: 'Título do capítulo', text: 'Texto do capítulo', empty: 'Nenhum capítulo publicado ainda.' },
  CHARACTER: { tab: 'Personagens', name: 'Nome do personagem', text: 'História e informações', empty: 'Ninguém se apresentou ainda.' },
  PHOTO: { tab: 'Galeria', name: 'Legenda', text: '', empty: 'A galeria está vazia.' },
};
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error((data as { message?: string } | null)?.message || 'Não foi possível concluir. Tente de novo.');
  return data as T;
}

interface Draft { entry?: ArchiveEntry; kind: ArchiveKind; title: string; content: string; imageData: string | null }
interface Props { campaignId: string; userId: string; isGM: boolean; onClose: () => void }

/** Os mesmos Documentos da mesa (história, personagens e galeria), abertos pela página da campanha. */
export const DocumentsDialog: React.FC<Props> = ({ campaignId, userId, isGM, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [entries, setEntries] = useState<ArchiveEntry[] | null>(null);
  const [kind, setKind] = useState<ArchiveKind>('STORY');
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const url = `/api/campaigns/${encodeURIComponent(campaignId)}/archive`;

  const load = useCallback(async () => {
    try { setEntries((await call<{ entries: ArchiveEntry[] }>(url)).entries); }
    catch (e) { setError((e as Error).message); }
  }, [url]);

  useEffect(() => {
    ref.current?.showModal();
    void load();
    // o que for publicado na mesa enquanto a janela está aberta aparece aqui
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const go = (next: { kind?: ArchiveKind; open?: string | null; draft?: Draft | null }) => {
    if (next.kind) setKind(next.kind);
    setOpenId(next.open ?? null); setDraft(next.draft ?? null); setAsking(false); setError('');
  };
  const back = () => { if (draft) go({ open: draft.entry?.id }); else if (openId) go({}); else onClose(); };

  const list = (entries ?? []).filter((e) => e.kind === kind).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (kind !== 'STORY') list.reverse();   // capítulos na ordem em que foram escritos
  const open = entries?.find((e) => e.id === openId);
  const canCreate = isGM || kind !== 'STORY';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const title = draft.title.trim(), content = draft.kind === 'PHOTO' ? '' : draft.content.trim();
    if (!title) return setError('Adicione um título antes de publicar.');
    if (draft.kind !== 'PHOTO' && !content) return setError('Escreva o texto antes de publicar.');
    if (draft.kind === 'PHOTO' && !draft.imageData) return setError('Escolha uma imagem para publicar.');
    setBusy(true); setError('');
    try {
      await call(draft.entry ? `${url}/${draft.entry.id}` : url, draft.entry ? 'PATCH' : 'POST', { kind: draft.kind, title, content, imageData: draft.imageData });
      await load();
      go({});
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const remove = async (entry: ArchiveEntry) => {
    setBusy(true);
    try { await call(`${url}/${entry.id}`, 'DELETE'); await load(); go({}); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const pick = async (file?: File) => {
    if (!file) return;
    try { const imageData = await fitImage(file); setDraft((d) => d && { ...d, imageData }); setError(''); }
    catch (e) { setError((e as Error).message); }
  };

  return (
    <dialog ref={ref} className="tc-dialog tc-docs" aria-labelledby="docs-titulo"
      onCancel={(e) => { e.preventDefault(); back(); }}
      onMouseDown={(e) => { if (e.target === ref.current && !draft) onClose(); }}>
      <div className="tc-docs-body">
        <div className="tc-dialog-head">
          <h2 id="docs-titulo">Documentos</h2>
          <button type="button" onClick={onClose} aria-label="Fechar"><Icon node={X} size="18" /></button>
        </div>
        <div className="tc-docs-tabs" role="tablist">
          {(Object.keys(KINDS) as ArchiveKind[]).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === kind} onClick={() => go({ kind: k })}>{KINDS[k].tab}</button>
          ))}
        </div>
        {error && <p className="tc-error" role="alert">{error}</p>}

        {draft ? (
          <form className="tc-docs-form" onSubmit={save}>
            <label className="tc-field">{KINDS[draft.kind].name}
              <input className="tc-input" autoFocus maxLength={ARCHIVE_TITLE_MAX} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </label>
            {draft.kind !== 'PHOTO' && (
              <label className="tc-field">{KINDS[draft.kind].text}
                <textarea className="tc-input" rows={8} maxLength={ARCHIVE_TEXT_MAX} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
              </label>
            )}
            {draft.kind !== 'STORY' && (
              <label className="tc-field">{draft.kind === 'CHARACTER' ? 'Retrato (opcional)' : 'Imagem'}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void pick(e.target.files?.[0])} />
                {draft.imageData && <img className="tc-docs-img" src={draft.imageData} alt="Prévia da imagem escolhida" />}
              </label>
            )}
            <div className="tc-dialog-actions">
              <button type="button" className="tc-btn line" onClick={back} disabled={busy}>Cancelar</button>
              <button type="submit" className="tc-btn fill" disabled={busy}>{busy ? 'Salvando…' : draft.entry ? 'Salvar' : 'Publicar'}</button>
            </div>
          </form>
        ) : open ? (
          <article className="tc-docs-view">
            <button type="button" className="tc-link" onClick={back}><Icon node={ArrowLeft} size="14" /> Voltar</button>
            <h3>{open.title}</h3>
            <small>{open.authorName}, {day(open.createdAt)}</small>
            {open.imageData && <img className="tc-docs-img" src={open.imageData} alt={open.title} />}
            {open.content && <p>{open.content}</p>}
            {canEditEntry(open, userId, isGM) && (
              <div className="tc-dialog-actions">
                {asking ? (
                  <>
                    <span>Excluir para todos da campanha?</span>
                    <button type="button" className="tc-btn line sm" onClick={() => setAsking(false)}>Não</button>
                    <button type="button" className="tc-btn fill sm" disabled={busy} onClick={() => void remove(open)}>Sim, excluir</button>
                  </>
                ) : (
                  <>
                    <button type="button" className="tc-btn line sm" onClick={() => setAsking(true)}><Icon node={Trash2} size="14" /> Excluir</button>
                    <button type="button" className="tc-btn line sm" onClick={() => go({ open: open.id, draft: { entry: open, kind: open.kind, title: open.title, content: open.content, imageData: open.imageData } })}><Icon node={Pencil} size="14" /> Editar</button>
                  </>
                )}
              </div>
            )}
          </article>
        ) : (
          <>
            {canCreate && <button type="button" className="tc-btn fill sm tc-docs-new" onClick={() => go({ draft: { kind, title: '', content: '', imageData: null } })}><Icon node={Plus} size="14" /> Criar</button>}
            {!entries ? <p className="tc-muted">{error ? '' : 'Abrindo…'}</p>
              : !list.length ? <p className="tc-muted">{KINDS[kind].empty}</p>
              : (
                <ul className={kind === 'PHOTO' ? 'tc-docs-grid' : 'tc-docs-list'}>
                  {list.map((e, i) => (
                    <li key={e.id}>
                      <button type="button" onClick={() => go({ open: e.id })}>
                        {e.imageData ? <img src={e.imageData} alt="" /> : <span className="mark">{kind === 'STORY' ? i + 1 : e.title.slice(0, 1).toUpperCase()}</span>}
                        <span><b>{e.title}</b><small>{kind === 'STORY' ? day(e.createdAt) : e.authorName}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </>
        )}
      </div>
    </dialog>
  );
};
