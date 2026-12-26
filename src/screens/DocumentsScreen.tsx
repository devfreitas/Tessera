import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Image, Pencil, Play, Plus, Trash2, Users } from 'lucide';
import { Icon } from '../components/common/Icon';
import { ImagePicker } from '../components/common/ImagePicker';
import { AppNav } from '../components/common/AppNav';
import { themeOf, themeStyle } from '../components/campaign/themeStyle';
import type { CampaignItem, HomeUser } from '../app/types';
import {
  ARCHIVE_TEXT_MAX,
  ARCHIVE_TITLE_MAX,
  canEditEntry,
  type ArchiveEntry,
  type ArchiveKind,
} from '../shared/archive';
import { fitImage } from '../utils/image';

const KINDS: Record<
  ArchiveKind,
  {
    tab: string;
    icon: typeof BookOpen;
    title: string;
    hint: string;
    create: string;
    name: string;
    text: string;
    empty: string;
  }
> = {
  STORY: {
    tab: 'História',
    icon: BookOpen,
    title: 'A história até aqui',
    hint: 'Capítulos, acontecimentos e o que o grupo precisa lembrar.',
    create: 'Novo capítulo',
    name: 'Título do capítulo',
    text: 'Texto do capítulo',
    empty: 'Nenhum capítulo publicado ainda.',
  },
  CHARACTER: {
    tab: 'Personagens',
    icon: Users,
    title: 'Personagens da campanha',
    hint: 'Cada jogador pode apresentar os seus, com retrato e descrição.',
    create: 'Adicionar personagem',
    name: 'Nome do personagem',
    text: 'História e informações',
    empty: 'Ninguém se apresentou ainda.',
  },
  PHOTO: {
    tab: 'Galeria',
    icon: Image,
    title: 'Imagens compartilhadas',
    hint: 'Referências e lembranças publicadas pelos participantes.',
    create: 'Publicar imagem',
    name: 'Legenda',
    text: '',
    empty: 'A galeria está vazia.',
  },
};
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok)
    throw new Error((data as { message?: string } | null)?.message || 'Não foi possível concluir. Tente de novo.');
  return data as T;
}

interface Draft {
  entry?: ArchiveEntry;
  kind: ArchiveKind;
  title: string;
  content: string;
  imageData: string | null;
}
interface Props {
  campaign: CampaignItem;
  user: HomeUser;
  onBack: () => void;
  onCampaigns: () => void;
  onEnterBoard: () => void;
  onAbout: () => void;
  onLogout: () => void;
}

/** Página com os mesmos Documentos da mesa: história, personagens e galeria. */
export const DocumentsScreen: React.FC<Props> = ({
  campaign,
  user,
  onBack,
  onCampaigns,
  onEnterBoard,
  onAbout,
  onLogout,
}) => {
  const campaignId = campaign.id,
    userId = user.id,
    isGM = campaign.role === 'GM';
  const theme = themeOf(campaign.theme);
  const [entries, setEntries] = useState<ArchiveEntry[] | null>(null);
  const [kind, setKind] = useState<ArchiveKind>('STORY');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const url = `/api/campaigns/${encodeURIComponent(campaignId)}/archive`;

  const load = useCallback(async () => {
    try {
      setEntries((await call<{ entries: ArchiveEntry[] }>(url)).entries);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [url]);

  useEffect(() => {
    void load();
    // o que for publicado na mesa aparece aqui
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const go = (next: { kind?: ArchiveKind; draft?: Draft | null }) => {
    if (next.kind) setKind(next.kind);
    setDraft(next.draft ?? null);
    setAsking(null);
    setError('');
  };

  const list = (entries ?? []).filter((e) => e.kind === kind).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (kind !== 'STORY') list.reverse(); // capítulos na ordem em que foram escritos
  const canCreate = isGM || kind !== 'STORY';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const title = draft.title.trim(),
      content = draft.kind === 'PHOTO' ? '' : draft.content.trim();
    if (!title) return setError('Adicione um título antes de publicar.');
    if (draft.kind !== 'PHOTO' && !content) return setError('Escreva o texto antes de publicar.');
    if (draft.kind === 'PHOTO' && !draft.imageData) return setError('Escolha uma imagem para publicar.');
    setBusy(true);
    setError('');
    try {
      await call(draft.entry ? `${url}/${draft.entry.id}` : url, draft.entry ? 'PATCH' : 'POST', {
        kind: draft.kind,
        title,
        content,
        imageData: draft.imageData,
      });
      await load();
      go({});
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (entry: ArchiveEntry) => {
    setBusy(true);
    try {
      await call(`${url}/${entry.id}`, 'DELETE');
      await load();
      setAsking(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const imageData = await fitImage(file);
      setDraft((d) => d && { ...d, imageData });
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const info = KINDS[kind];
  return (
    <div className="tc-app tc-themed" style={themeStyle(campaign.theme)}>
      <AppNav user={user} active="campaigns" onCampaigns={onCampaigns} onAbout={onAbout} onLogout={onLogout} />
      <main className="tc-wrap tc-docs">
        <button type="button" className="tc-link" onClick={onBack}>
          <Icon node={ArrowLeft} size="14" /> Voltar para a campanha
        </button>
        <header className="tc-docs-hero" style={{ backgroundImage: `url(/temas/${theme.id}.jpg)` }}>
          <div>
            <h1>{campaign.name}</h1>
            <p>A história, os personagens e as imagens da jornada. É o mesmo conteúdo dos Documentos da mesa.</p>
            <button type="button" className="tc-btn fill sm" onClick={onEnterBoard}>
              <Icon node={Play} size="14" /> {isGM ? 'Iniciar Board' : 'Entrar no Board'}
            </button>
          </div>
        </header>

        <nav className="tc-docs-tabs" aria-label="Seções dos documentos">
          {(Object.keys(KINDS) as ArchiveKind[]).map((k) => (
            <button key={k} type="button" aria-pressed={k === kind} onClick={() => go({ kind: k })}>
              <Icon node={KINDS[k].icon} size="16" /> {KINDS[k].tab}
            </button>
          ))}
        </nav>

        <div className="tc-docs-title">
          <div>
            <h2>{info.title}</h2>
            <p>{info.hint}</p>
          </div>
          {canCreate && !draft && (
            <button
              type="button"
              className="tc-btn fill"
              onClick={() => go({ draft: { kind, title: '', content: '', imageData: null } })}
            >
              <Icon node={Plus} size="16" /> {info.create}
            </button>
          )}
        </div>
        {error && (
          <p className="tc-error" role="alert">
            {error}
          </p>
        )}

        {draft && (
          <form className="tc-docs-form" onSubmit={save}>
            <label className="tc-field">
              {KINDS[draft.kind].name}
              <input
                className="tc-input"
                autoFocus
                maxLength={ARCHIVE_TITLE_MAX}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            {draft.kind !== 'PHOTO' && (
              <label className="tc-field">
                {KINDS[draft.kind].text}
                <textarea
                  className="tc-input"
                  rows={8}
                  maxLength={ARCHIVE_TEXT_MAX}
                  value={draft.content}
                  onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                />
              </label>
            )}
            {draft.kind !== 'STORY' && (
              <div className="tc-field">
                {draft.kind === 'CHARACTER' ? 'Retrato (opcional)' : 'Imagem'}
                <ImagePicker value={draft.imageData} onFile={(file) => void pick(file)} />
              </div>
            )}
            <div className="tc-dialog-actions">
              <button type="button" className="tc-btn line" onClick={() => go({})} disabled={busy}>
                Cancelar
              </button>
              <button type="submit" className="tc-btn fill" disabled={busy}>
                {busy ? 'Salvando…' : draft.entry ? 'Salvar' : 'Publicar'}
              </button>
            </div>
          </form>
        )}

        {!entries ? (
          <p className="tc-muted">{error ? '' : 'Abrindo…'}</p>
        ) : !list.length ? (
          !draft && (
            <div className="tc-empty">
              <Icon node={info.icon} size="26" />
              <p>{info.empty}</p>
            </div>
          )
        ) : (
          <div className={`tc-docs-grid ${kind.toLowerCase()}`}>
            {list.map((entry) => (
              <article key={entry.id}>
                {entry.imageData && <img src={entry.imageData} alt={entry.title} loading="lazy" />}
                <div className="body">
                  <small>
                    {entry.authorName}, {day(entry.createdAt)}
                  </small>
                  <h3>{entry.title}</h3>
                  {entry.content && <p>{entry.content}</p>}
                </div>
                {canEditEntry(entry, userId, isGM) && (
                  <footer>
                    {asking === entry.id ? (
                      <>
                        <span>Excluir para todos?</span>
                        <button type="button" className="tc-btn line sm" onClick={() => setAsking(null)}>
                          Não
                        </button>
                        <button
                          type="button"
                          className="tc-btn fill sm"
                          disabled={busy}
                          onClick={() => void remove(entry)}
                        >
                          Sim, excluir
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="tc-btn line sm"
                          onClick={() => {
                            go({
                              draft: {
                                entry,
                                kind: entry.kind,
                                title: entry.title,
                                content: entry.content,
                                imageData: entry.imageData,
                              },
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <Icon node={Pencil} size="14" /> Editar
                        </button>
                        <button type="button" className="tc-btn line sm" onClick={() => setAsking(entry.id)}>
                          <Icon node={Trash2} size="14" /> Excluir
                        </button>
                      </>
                    )}
                  </footer>
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
