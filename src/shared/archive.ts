/** História, personagens e galeria da campanha (abertos pela ferramenta Documentos, dentro da mesa). */
export type ArchiveKind = 'STORY' | 'CHARACTER' | 'PHOTO';

export interface ArchiveEntry {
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

export interface ArchiveEntryInput {
  kind: ArchiveKind;
  title: string;
  content: string;
  imageData?: string | null;
}

export const ARCHIVE_TITLE_MAX = 100;
export const ARCHIVE_TEXT_MAX = 12000;

/** as mesmas regras do servidor: a história é do Mestre; o resto, de quem publicou ou do Mestre */
export const canEditEntry = (
  entry: Pick<ArchiveEntry, 'kind' | 'authorId'>,
  userId: string | null,
  master: boolean,
): boolean => master || (entry.kind !== 'STORY' && entry.authorId === userId);
