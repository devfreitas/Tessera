import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Image as ImageIcon, ImagePlus, Pencil, Play, Plus, Trash2, Users, X } from 'lucide';
import { Icon } from './Icon';
import { AppNav } from './AppNav';
import { CampaignAvatar } from './CampaignAvatar';
import { themeOf, themeStyle } from './themeStyle';
import type { CampaignItem, HomeUser } from './HomeScreen';
import './campaign.css';

export type ArchiveKind = 'STORY' | 'CHARACTER' | 'PHOTO';
export interface CampaignArchiveEntry {
  id: string;
  kind: ArchiveKind;
  title: string;
  content: string;
  imageData: string | null;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}
export interface ArchiveEntryInput { kind: ArchiveKind; title: string; content: string; imageData?: string | null }

interface CampaignArchiveScreenProps {
  campaign: CampaignItem;
  user: HomeUser;
  onBack: () => void;
  onCampaigns: () => void;
  onAbout: () => void;
  onLogout: () => void;
  onEnterBoard: () => void;
  onFetchEntries: (campaignId: string) => Promise<CampaignArchiveEntry[]>;
  onFetchVersion: (campaignId: string) => Promise<string>;
  onCreateEntry: (campaignId: string, input: ArchiveEntryInput) => Promise<CampaignArchiveEntry>;
  onUpdateEntry: (campaignId: string, entryId: string, input: ArchiveEntryInput) => Promise<CampaignArchiveEntry>;
  onDeleteEntry: (campaignId: string, entryId: string) => Promise<void>;
}

const SECTIONS = {
  STORY: { tab: 'História', icon: BookOpen, heading: 'A história até aqui', add: 'Novo capítulo', name: 'Título do capítulo', namePh: 'Ex.: O chamado de Valdris', text: 'Texto do capítulo', textPh: 'Acontecimentos, pistas e o que o grupo precisa lembrar.', emptyTitle: 'A história ainda não foi escrita' },
  CHARACTER: { tab: 'Personagens', icon: Users, heading: 'Personagens', add: 'Adicionar personagem', name: 'Nome do personagem', namePh: 'Ex.: Elara, a guardiã', text: 'História e informações', textPh: 'Quem é, de onde vem, o que quer.', emptyTitle: 'Ninguém se apresentou ainda' },
  PHOTO: { tab: 'Galeria', icon: ImageIcon, heading: 'Galeria', add: 'Publicar imagem', name: 'Legenda', namePh: 'Ex.: O grupo em Porto Cinzento', text: '', textPh: '', emptyTitle: 'A galeria está vazia' },
} as const;

async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('Não foi possível ler a imagem.')); reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => { const image = new window.Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error('Imagem inválida.')); image.src = source; });
  let max = 1280; let quality = 0.82;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const ratio = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(img.width * ratio)); canvas.height = Math.max(1, Math.round(img.height * ratio));
    const context = canvas.getContext('2d'); if (!context) throw new Error('Não foi possível processar a imagem.');
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const output = canvas.toDataURL('image/jpeg', quality);
    if (output.length <= 820_000) return output;
    max = Math.round(max * 0.82); quality = Math.max(0.48, quality - 0.06);
  }
  throw new Error('A imagem é muito grande. Tente uma foto menor.');
}

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const byDate = (a: CampaignArchiveEntry, b: CampaignArchiveEntry) => a.createdAt.localeCompare(b.createdAt);

export const CampaignArchiveScreen: React.FC<CampaignArchiveScreenProps> = ({
  campaign, user, onBack, onCampaigns, onAbout, onLogout, onEnterBoard,
  onFetchEntries, onFetchVersion, onCreateEntry, onUpdateEntry, onDeleteEntry,
}) => {
  const [entries, setEntries] = useState<CampaignArchiveEntry[]>([]);
  const [tab, setTab] = useState<ArchiveKind>('STORY');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageData, setImageData] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<CampaignArchiveEntry | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const versionRef = useRef('');
  const theme = themeOf(campaign.theme);
  const isGM = campaign.role === 'GM';
  const section = SECTIONS[tab];
  const canCreate = tab !== 'STORY' || isGM;
  // capítulos na ordem em que foram escritos; o resto, do mais novo para o mais antigo
  const visible = entries.filter((e) => e.kind === tab).sort((a, b) => (tab === 'STORY' ? byDate(a, b) : byDate(b, a)));

  const refresh = useCallback(async () => {
    try {
      setEntries(await onFetchEntries(campaign.id));
      setLoadError('');
    } catch (err) { setLoadError(err instanceof Error ? err.message : 'Não foi possível abrir os documentos.'); }
  }, [campaign.id, onFetchEntries]);

  // a cada 15s pergunta só a "versão"; o conteúdo (com imagens) volta a ser baixado apenas quando muda
  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const version = await onFetchVersion(campaign.id);
        if (alive && version !== versionRef.current) { versionRef.current = version; await refresh(); }
      } catch { /* tenta de novo no próximo ciclo */ }
    };
    setLoading(true);
    void (async () => {
      try { versionRef.current = await onFetchVersion(campaign.id); } catch { versionRef.current = ''; }
      await refresh();
      if (alive) setLoading(false);
    })();
    const timer = window.setInterval(() => { if (!document.hidden) void check(); }, 15000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [campaign.id, onFetchVersion, refresh]);

  useEffect(() => {
    if (!zoom) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(null); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [zoom]);

  const resetForm = () => { setTitle(''); setContent(''); setImageData(''); setShowForm(false); setEditingId(null); setError(''); };
  const selectTab = (next: ArchiveKind) => { setTab(next); resetForm(); setConfirmId(null); };
  const editEntry = (entry: CampaignArchiveEntry) => {
    setTitle(entry.title); setContent(entry.content); setImageData(entry.imageData || '');
    setEditingId(entry.id); setShowForm(true); setError(''); setConfirmId(null);
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30);
  };
  const handleFile = async (file?: File) => {
    if (!file) return;
    setError('');
    try { setImageData(await compressImage(file)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível usar essa imagem.'); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) { setError(tab === 'CHARACTER' ? 'Dê um nome ao personagem.' : 'Adicione um título antes de salvar.'); return; }
    if (tab !== 'PHOTO' && !content.trim()) { setError('Escreva o texto antes de salvar.'); return; }
    if (tab === 'PHOTO' && !imageData) { setError('Escolha uma imagem para publicar.'); return; }
    setBusy(true); setError('');
    try {
      const payload = { kind: tab, title: title.trim(), content: content.trim(), imageData: imageData || null };
      if (editingId) {
        const entry = await onUpdateEntry(campaign.id, editingId, payload);
        setEntries((current) => current.map((item) => (item.id === entry.id ? entry : item)));
      } else {
        const entry = await onCreateEntry(campaign.id, payload);
        setEntries((current) => [entry, ...current]);
      }
      resetForm();
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível salvar.'); }
    finally { setBusy(false); }
  };
  const remove = async (entry: CampaignArchiveEntry) => {
    setBusy(true); setError('');
    try {
      await onDeleteEntry(campaign.id, entry.id);
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setConfirmId(null);
      if (editingId === entry.id) resetForm();
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível excluir.'); }
    finally { setBusy(false); }
  };

  const actions = (entry: CampaignArchiveEntry) => (entry.authorId === user.id || isGM) && (entry.kind !== 'STORY' || isGM) && (
    <div className="tc-entry-actions">
      {confirmId === entry.id ? (
        <>
          <span>Excluir?</span>
          <button type="button" className="danger" disabled={busy} onClick={() => void remove(entry)}>Sim</button>
          <button type="button" onClick={() => setConfirmId(null)}>Não</button>
        </>
      ) : (
        <>
          <button type="button" onClick={() => editEntry(entry)} disabled={busy} aria-label={`Editar ${entry.title}`} title="Editar"><Icon node={Pencil} size="15" /></button>
          <button type="button" onClick={() => setConfirmId(entry.id)} disabled={busy} aria-label={`Excluir ${entry.title}`} title="Excluir"><Icon node={Trash2} size="15" /></button>
        </>
      )}
    </div>
  );

  return (
    <div className="tc-app tc-themed" style={themeStyle(campaign.theme)}>
      <AppNav user={user} active="documents" onCampaigns={onCampaigns} onDocuments={() => window.scrollTo({ top: 0, behavior: 'smooth' })} onAbout={onAbout} onLogout={onLogout} />
      <div className="tc-banner short" style={{ backgroundImage: `url(/temas/${theme.id}.jpg)` }} aria-hidden="true" />

      <main className="tc-wrap tc-archive">
        <button type="button" className="tc-link tc-back" onClick={onBack}><Icon node={ArrowLeft} size="15" /> Voltar à campanha</button>
        <div className="tc-archive-head">
          <div className="tc-photo small"><CampaignAvatar name={campaign.name} src={campaign.avatar} className="tc-photo-img" /></div>
          <div className="tc-head-text">
            <h1 title={campaign.name}>{campaign.name}</h1>
            <p className="tc-muted">{isGM ? 'Você escreve a história. Os jogadores apresentam personagens e imagens.' : 'Apresente seu personagem e compartilhe imagens com o grupo.'}</p>
          </div>
          <button type="button" className="tc-btn line" onClick={onEnterBoard}><Icon node={Play} size="15" /> {isGM ? 'Iniciar Board' : 'Entrar no Board'}</button>
        </div>

        <div className="tc-tabs" role="tablist" aria-label="Seções dos documentos">
          {(Object.keys(SECTIONS) as ArchiveKind[]).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => selectTab(k)}>
              <Icon node={SECTIONS[k].icon} size="15" /> {SECTIONS[k].tab}{!loading && <small>{entries.filter((e) => e.kind === k).length}</small>}
            </button>
          ))}
        </div>

        <section className="tc-archive-body" role="tabpanel">
          <div className="tc-section-head">
            <h2>{section.heading}</h2>
            {canCreate && (
              <button type="button" className={`tc-btn ${showForm ? 'line' : 'fill'}`} onClick={() => (showForm ? resetForm() : setShowForm(true))}>
                <Icon node={showForm ? X : Plus} size="15" /> {showForm ? 'Fechar' : section.add}
              </button>
            )}
          </div>

          {showForm && (
            <form className="tc-form" onSubmit={submit} ref={formRef}>
              <label><span>{section.name}</span><input className="tc-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={section.namePh} autoFocus /></label>
              {tab !== 'PHOTO' && <label><span>{section.text}</span><textarea className="tc-input" value={content} onChange={(e) => setContent(e.target.value)} rows={7} maxLength={12000} placeholder={section.textPh} /></label>}
              {tab !== 'STORY' && (
                <div className="tc-file">
                  {imageData && <img src={imageData} alt="Prévia da imagem escolhida" />}
                  <button type="button" className="tc-btn line sm" onClick={() => fileRef.current?.click()}><Icon node={ImagePlus} size="15" /> {imageData ? 'Trocar imagem' : tab === 'CHARACTER' ? 'Escolher retrato (opcional)' : 'Escolher imagem'}</button>
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void handleFile(f); }} />
                </div>
              )}
              {error && <p className="tc-error" role="alert">{error}</p>}
              <div className="tc-form-foot">
                <small>Todos os participantes da campanha veem o que for publicado.</small>
                <button type="submit" className="tc-btn fill" disabled={busy}>{busy ? 'Salvando…' : editingId ? 'Salvar alterações' : 'Publicar'}</button>
              </div>
            </form>
          )}

          {error && !showForm && <p className="tc-error" role="alert">{error}</p>}
          {loadError && <p className="tc-error" role="alert">{loadError} <button type="button" className="tc-link" onClick={() => void refresh()}>Tentar de novo</button></p>}

          {loading ? <p className="tc-muted">Abrindo os documentos…</p>
            : visible.length === 0 ? (
              !loadError && (
                <div className="tc-empty">
                  <h3>{section.emptyTitle}</h3>
                  <p>{tab === 'STORY' ? (isGM ? 'Comece pelo primeiro capítulo para dar contexto à aventura.' : 'Quando o Mestre publicar um capítulo, ele aparece aqui.') : tab === 'CHARACTER' ? 'Apresente seu personagem para o grupo conhecer a história dele.' : 'Publique a primeira imagem da campanha.'}</p>
                </div>
              )
            ) : tab === 'STORY' ? (
              <ol className="tc-chapters">
                {visible.map((entry) => (
                  <li key={entry.id}>
                    <time dateTime={entry.createdAt}>{dateLabel(entry.createdAt)}</time>
                    <article>
                      <h3>{entry.title}</h3>
                      <p className="by">{entry.authorName}</p>
                      {entry.imageData && <img src={entry.imageData} alt="" loading="lazy" />}
                      <p className="body">{entry.content}</p>
                      {actions(entry)}
                    </article>
                  </li>
                ))}
              </ol>
            ) : (
              <ul className={`tc-cards ${tab === 'PHOTO' ? 'photos' : 'people'}`}>
                {visible.map((entry) => (
                  <li key={entry.id}>
                    {entry.imageData
                      ? <button type="button" className="media" onClick={() => setZoom(entry)} aria-label={`Ampliar ${entry.title}`}><img src={entry.imageData} alt="" loading="lazy" /></button>
                      : <span className="media none" aria-hidden="true">{Array.from(entry.title)[0]?.toUpperCase()}</span>}
                    <div className="tx">
                      <h3>{entry.title}</h3>
                      <p className="by">{entry.authorName}, {dateLabel(entry.createdAt)}</p>
                      {entry.content && (entry.content.length > 220
                        ? <details><summary>Ler a história</summary><p className="body">{entry.content}</p></details>
                        : <p className="body">{entry.content}</p>)}
                    </div>
                    {actions(entry)}
                  </li>
                ))}
              </ul>
            )}
        </section>
      </main>

      {zoom?.imageData && (
        <div className="tc-zoom" role="dialog" aria-modal="true" aria-label={zoom.title} onClick={() => setZoom(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={zoom.imageData} alt={zoom.title} />
            <figcaption>{zoom.title}</figcaption>
          </figure>
          <button type="button" onClick={() => setZoom(null)} aria-label="Fechar" autoFocus><Icon node={X} size="22" /></button>
        </div>
      )}
    </div>
  );
};
