// Utilitários de DOM usados por todos os módulos do tabuleiro.
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  CloudFog,
  DoorOpen,
  Copy,
  Dices,
  Download,
  Grid3x3,
  Hash,
  Heart,
  HeartPulse,
  Image,
  ImageOff,
  ImagePlus,
  KeyRound,
  Lock,
  Maximize2,
  Move,
  NotebookPen,
  Palette,
  Pencil,
  Pipette,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Ruler,
  ScrollText,
  Search,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Unlock,
  UserPlus,
  Users,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  createIcons,
  Eye,
  UsersRound,
  FileText,
  MessageSquare,
  Send,
  SkipForward,
  Swords,
  ChevronDown,
  ChevronUp,
} from 'lucide';

/** só os ícones realmente usados em board.html e nos módulos (mantém o bundle pequeno) */
const ICONS = {
  ArrowRight,
  BadgeCheck,
  Camera,
  CloudFog,
  DoorOpen,
  Copy,
  Dices,
  Download,
  Grid3x3,
  Hash,
  Heart,
  HeartPulse,
  Image,
  ImageOff,
  ImagePlus,
  KeyRound,
  Lock,
  Maximize2,
  Move,
  NotebookPen,
  Palette,
  Pencil,
  Pipette,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Ruler,
  ScrollText,
  Search,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Unlock,
  UserPlus,
  Users,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  Eye,
  UsersRound,
  FileText,
  MessageSquare,
  Send,
  SkipForward,
  Swords,
  ChevronDown,
  ChevronUp,
};

/** busca um elemento do markup do tabuleiro pelo id (falha cedo se o id não existir) */
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} não encontrado no markup do tabuleiro`);
  return el as T;
}
export const $svg = (id: string) => $<HTMLElement>(id) as unknown as SVGElement;

export const icons = (): void => {
  try {
    createIcons({ icons: ICONS });
  } catch {
    /* ícones são só enfeite */
  }
};

export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

export const ls = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string): void {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* modo privado */
    }
  },
};

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let toastTimer: ReturnType<typeof setTimeout> | undefined;
/** aviso rápido no canto da tela (aceita HTML já escapado) */
export function toast(html: string): void {
  const t = $('toast');
  t.innerHTML = html;
  t.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.style.display = 'none';
  }, 4500);
}
