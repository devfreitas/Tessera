// Chat da mesa: mensagens públicas, sussurros (Mestre ↔ jogador) e atalho /r para rolar dados.
import { setPresence } from './presence';
import type { ChatMsg, PlayerInfo } from '../../shared/types';
import { $, esc, icons } from '../dom';
import { S, getPlayerAccountName, send } from '../state';
import { closePanel, togglePanel } from '../ui/panels';

let msgs: ChatMsg[] = [];
let players: PlayerInfo[] = [];
let unread = 0;

export const getPlayers = (): PlayerInfo[] => players;
const isOpen = () => $('chatPanel').classList.contains('open');

const hhmm = (ts: number) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function bubble(m: ChatMsg): string {
  const mine = m.fromId === S.me;
  const whisper = m.to
    ? `<span class="cw">${mine ? `sussurro para ${esc(m.toName || 'Mestre')}` : 'sussurro para você'}</span>`
    : '';
  return (
    `<div class="cm ${mine ? 'mine' : ''} ${m.to ? 'whisper' : ''} ${m.role === 'GM' ? 'gm' : ''}">` +
    `<div class="ch"><b>${esc(m.from)}${m.role === 'GM' ? ' <em>Mestre</em>' : ''}</b>${whisper}<small>${hhmm(m.ts)}</small></div>` +
    `<div class="ct">${esc(m.text)}</div></div>`
  );
}

function renderList(stick = true): void {
  const el = $('chatList');
  const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  el.innerHTML = msgs.length
    ? msgs.map(bubble).join('')
    : '<div class="cempty">Nenhuma mensagem ainda. Diga olá!</div>';
  if (stick || atBottom) el.scrollTop = el.scrollHeight;
}

function renderRecipients(): void {
  const sel = $<HTMLSelectElement>('chatTo');
  const prev = sel.value;
  const opts = S.master
    ? [
        `<option value="">Para todos</option>`,
        ...players
          .filter((p) => p.role === 'PLAYER')
          .map((p) => `<option value="${esc(p.id)}">Sussurrar para ${esc(p.name)}</option>`),
      ]
    : [`<option value="">Para todos</option>`, `<option value="gm">Sussurrar para o Mestre</option>`];
  sel.innerHTML = opts.join('');
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

function updateBadge(): void {
  const b = $('chatBadge');
  b.hidden = unread === 0;
  b.textContent = unread > 9 ? '9+' : String(unread);
}

export function setPlayers(p: PlayerInfo[]): void {
  players = p;
  renderRecipients();
  setPresence(p);
}
export function setChatHistory(list: ChatMsg[]): void {
  msgs = list;
  renderList();
  renderRecipients();
}
export function addChat(m: ChatMsg): void {
  msgs.push(m);
  if (msgs.length > 200) msgs.shift();
  renderList(m.fromId === S.me);
  if (m.fromId !== S.me && !isOpen()) {
    unread++;
    updateBadge();
  }
}

function submit(): void {
  const input = $<HTMLInputElement>('chatIn');
  const text = input.value.trim();
  if (!text) return;
  const roll = text.match(/^\/r(?:oll)?\s+(.+)$/i);
  if (roll) send({ type: 'roll', expr: roll[1].trim(), name: getPlayerAccountName() || 'Jogador' });
  else send({ type: 'chat', text, to: $<HTMLSelectElement>('chatTo').value || undefined });
  input.value = '';
}

export function initChat(): void {
  $('chatBtn').onclick = () => {
    if (togglePanel('chatPanel')) {
      unread = 0;
      updateBadge();
      renderList();
      icons();
      setTimeout(() => $('chatIn').focus(), 50);
    }
  };
  $('chatX').onclick = () => closePanel('chatPanel');
  $('chatSend').onclick = submit;
  $('chatIn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
    if (e.key === 'Escape') closePanel('chatPanel');
    e.stopPropagation();
  });
  renderRecipients();
  renderList();
}
