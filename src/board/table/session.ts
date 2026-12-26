import { closePanel, togglePanel } from '../ui/panels';
import { $, esc, icons, toast } from '../dom';
import { RT, S, sala, send } from '../state';

/** relatório da sessão: cada evento vira uma linha no painel e entra no CSV */
export function addLog(type: string, actor: string, detail: string): void {
  if (!RT.sessionActive) return;
  const entry = { time: new Date().toLocaleTimeString('pt-BR'), type, actor, detail };
  RT.sessionLog.push(entry);
  const el = document.createElement('div');
  el.className = 'le';
  el.innerHTML = `<small>${entry.time} · ${esc(entry.type)}</small><b>${esc(entry.actor)}</b>: ${esc(entry.detail)}`;
  const list = $('logList');
  list.appendChild(el);
  list.scrollTop = list.scrollHeight;
}

export function clearSessionLog(): void {
  RT.sessionLog = [];
  $('dlog').innerHTML = '';
  $('logList').innerHTML = '';
}

/** código da sala sempre visível ao lado do botão de sessão; clique copia */
function initRoomBadge(): void {
  const badge = document.getElementById('roomBadge');
  if (!badge) return;
  if (!sala) {
    badge.style.display = 'none';
    return;
  }
  badge.innerHTML = `<span data-lucide="hash"></span><span class="lbl">Sala</span><b>${esc(sala.toUpperCase())}</b><span data-lucide="copy" class="cp"></span>`;
  badge.onclick = async () => {
    try {
      await navigator.clipboard.writeText(sala.toUpperCase());
      toast('Código da sala copiado.');
    } catch {
      toast(`Código da sala: ${sala.toUpperCase()}`);
    }
  };
  icons();
}

/** o botão do centro "escorrega" até o canto: o botão fixo parte de onde o do centro estava */
export function slideStartButton(apply: () => void): void {
  const from = document.getElementById('gateStart')?.getBoundingClientRect();
  apply();
  const btn = document.getElementById('sessionBtn');
  if (!btn || !from?.width || !S.master) return;
  const to = btn.getBoundingClientRect();
  if (!to.width) return;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2),
    dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const bar = btn.closest<HTMLElement>('.bar');
  if (bar) bar.style.zIndex = '200';
  btn.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})` },
      { transform: 'none' },
    ],
    { duration: 420, easing: 'cubic-bezier(.25, .8, .25, 1)' },
  ).onfinish = () => {
    if (bar) bar.style.zIndex = '';
  };
}

export function initSession(): void {
  $('gateStart').onclick = () => {
    if (S.master) send({ type: 'sessionStart' });
  };
  initRoomBadge();
  $('sessionBtn').onclick = () => {
    if (!RT.sessionActive) {
      if (!S.master) return toast('Aguardando o Mestre iniciar a sessão.');
      send({ type: 'sessionStart' });
      return;
    }
    if (!S.master) return toast('Somente o Mestre pode finalizar a sessão.');
    $('endSummary').textContent = `${RT.sessionLog.length} evento(s) registrado(s) nesta sessão.`;
    const ok = $<HTMLButtonElement>('confirmEnd');
    ok.disabled = true;
    ok.style.opacity = '.5';
    $('endModal').classList.add('open');
  };
  $('cancelEnd').onclick = () => $('endModal').classList.remove('open');
  $('dlCsv').onclick = () => {
    const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = [
      'Hora;Tipo;Personagem/Jogador;Detalhe',
      ...RT.sessionLog.map((e) => [e.time, e.type, e.actor, e.detail].map(q).join(';')),
    ];
    const blob = new Blob(['﻿' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `relatorio-sessao-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    const ok = $<HTMLButtonElement>('confirmEnd');
    ok.disabled = false;
    ok.style.opacity = '1';
  };
  $('confirmEnd').onclick = () => {
    send({ type: 'sessionEnd' });
    $('endModal').classList.remove('open');
  };
  $('logBtn').onclick = () => {
    togglePanel('logPanel');
  };
  $('logX').onclick = () => closePanel('logPanel');
}
